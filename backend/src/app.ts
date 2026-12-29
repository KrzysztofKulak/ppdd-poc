import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import cookie from '@fastify/cookie'
import rateLimit from '@fastify/rate-limit'
import fastifyStatic from '@fastify/static'
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { logIn, logOut, SESSION_MS, specialistForToken } from './auth.ts'
import { type Db, transaction } from './db.ts'
import {
  type Booking,
  bookedBySpecialistForPatient,
  bookingConfirmedForPatient,
  bookingConfirmedForSpecialist,
  bookingReceivedForPatient,
  createOutboxFlusher,
  enqueue,
  newBookingForSpecialist,
  type SendMail,
} from './mail.ts'
import { meetingPlaceholder } from './meeting.ts'
import { maskPatient, parsePatientRef } from './patient.ts'
import { PRIVACY_VERSION } from './practice.ts'
import { dayStart, isBefore, isOnSlotGrid, slotStarts, today, type WeeklyRule } from './time.ts'

const HOLD_MS = 24 * 60 * 60 * 1000
const COOKIE = 'session'

type Options = {
  db: Db
  sendMail: SendMail
  clock?: () => number
  publicUrl?: string
  logger?: boolean
  behindProxy?: boolean
}

type Range = { from: string; to: string }

const rangeQuery = {
  type: 'object',
  required: ['from', 'to'],
  properties: { from: { type: 'string', format: 'date' }, to: { type: 'string', format: 'date' } },
}

// A slot is taken by a confirmed booking, or by a pending one whose 24 hours are not up.
const FREE_SLOTS = `
  SELECT start FROM open_slots o
  WHERE specialist_id = :specialistId AND start >= :from AND start < :to AND start > :now
    AND NOT EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.specialist_id = o.specialist_id AND b.start = o.start
        AND (b.status = 'confirmed' OR (b.status = 'pending' AND b.expires_at > :now)))
  ORDER BY start`

export async function buildApp({
  db,
  sendMail,
  clock = Date.now,
  publicUrl = 'http://localhost:5173',
  logger = false,
  behindProxy = false,
}: Options) {
  const app = Fastify({
    logger,
    bodyLimit: 16 * 1024,
    // Trust exactly one hop, so clients cannot fake their IP to dodge rate limits.
    trustProxy: behindProxy ? (_address: string, hop: number) => hop === 0 : false,
  })
  await app.register(cookie)
  await app.register(rateLimit, { global: false })

  const flushOutbox = createOutboxFlusher(db, sendMail, clock, (error) => app.log.error(error, 'Email failed'))
  const retryTimer = setInterval(flushOutbox, 30_000)
  retryTimer.unref()
  app.addHook('onClose', async () => {
    clearInterval(retryTimer)
    await flushOutbox()
  })

  const fail = (reply: FastifyReply, status: number, message: string) => reply.code(status).send({ message })

  const freeSlots = (specialistId: string, range: Range, now: number) =>
    (
      db
        .prepare(FREE_SLOTS)
        .all({ specialistId, from: dayStart(range.from), to: dayStart(range.to), now }) as { start: number }[]
    ).map((row) => new Date(row.start).toISOString())

  /** Stores a booking and returns the specialist's email, or null if the slot is not free. Run in a transaction. */
  const takeSlot = (booking: Booking, status: 'pending' | 'confirmed', now: number, privacyVersion: string | null = null) => {
    const account = db
      .prepare(
        `SELECT a.email FROM accounts a JOIN open_slots o USING (specialist_id)
         WHERE a.specialist_id = ? AND o.start = ? AND o.start > ?`,
      )
      .get(booking.specialistId, booking.start, now) as { email: string } | undefined
    if (!account) return null

    db.prepare(
      `UPDATE bookings SET status = 'expired'
       WHERE specialist_id = ? AND start = ? AND status = 'pending' AND expires_at <= ?`,
    ).run(booking.specialistId, booking.start, now)
    // The unique index on live bookings turns a taken slot into zero inserted rows.
    const { changes } = db
      .prepare(
        `INSERT INTO bookings VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (specialist_id, start) WHERE status IN ('pending', 'confirmed') DO NOTHING`,
      )
      .run(
        randomUUID(), booking.specialistId, booking.start, booking.name, booking.email,
        booking.phone, booking.message, status, now, status === 'pending' ? now + HOLD_MS : null,
        privacyVersion,
      )
    return changes === 0 ? null : account.email
  }

  /** Everyone who has ever booked with this specialist, most recent booking first. */
  const patientsOf = (specialistId: string) =>
    db
      .prepare('SELECT name, email, phone FROM bookings WHERE specialist_id = ? ORDER BY created_at DESC, rowid DESC')
      .all(specialistId) as { name: string; email: string; phone: string }[]

  // --- Public ---

  app.get<{ Params: { id: string }; Querystring: Range }>(
    '/api/specialists/:id/slots',
    { schema: { querystring: rangeQuery } },
    async (request) => ({ free: freeSlots(request.params.id, request.query, clock()) }),
  )

  app.post<{
    Body: {
      specialistId: string; start: string; name: string; email: string; phone: string; message: string
      privacyVersion: string
    }
  }>(
    '/api/bookings',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 hour' } },
      schema: {
        body: {
          type: 'object',
          required: ['specialistId', 'start', 'name', 'email', 'phone', 'privacyVersion'],
          additionalProperties: false,
          properties: {
            specialistId: { type: 'string', maxLength: 100 },
            start: { type: 'string', format: 'date-time' },
            name: { type: 'string', maxLength: 120, pattern: '\\S' },
            email: { type: 'string', format: 'email', maxLength: 254 },
            phone: { type: 'string', maxLength: 30, pattern: '^\\+?[\\d\\s().-]+$' },
            message: { type: 'string', maxLength: 2000, default: '' },
            privacyVersion: { type: 'string', maxLength: 40 },
          },
        },
      },
    },
    async (request, reply) => {
      const now = clock()
      const start = Date.parse(request.body.start)
      const booking = { ...request.body, start, name: request.body.name.trim(), message: request.body.message.trim() }
      // A tab left open since before the notice changed would confirm the old text.
      if (request.body.privacyVersion !== PRIVACY_VERSION) {
        return fail(reply, 400, 'Klauzula informacyjna się zmieniła. Odśwież stronę i zapoznaj się z nową wersją.')
      }
      const digits = booking.phone.replace(/\D/g, '').length
      if (digits < 7 || digits > 15) return fail(reply, 400, 'Enter a phone number with 7 to 15 digits.')

      const booked = transaction(db, () => {
        const specialistEmail = takeSlot(booking, 'pending', now, PRIVACY_VERSION)
        if (!specialistEmail) return false
        enqueue(db, newBookingForSpecialist(specialistEmail, booking, publicUrl), now)
        enqueue(db, bookingReceivedForPatient(booking), now)
        return true
      })
      if (!booked) return fail(reply, 409, 'That time is no longer free. Please pick another.')

      void flushOutbox()
      return reply.code(201).send({
        start: new Date(start).toISOString(),
        heldUntil: new Date(now + HOLD_MS).toISOString(),
      })
    },
  )

  // --- Session ---

  const cookieOptions = {
    path: '/api',
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  } as const

  app.post<{ Body: { login: string; password: string } }>(
    '/api/session',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: {
        body: {
          type: 'object',
          required: ['login', 'password'],
          properties: { login: { type: 'string', maxLength: 254 }, password: { type: 'string', maxLength: 200 } },
        },
      },
    },
    async (request, reply) => {
      const session = await logIn(db, request.body.login.trim(), request.body.password, clock())
      if (!session) return fail(reply, 401, 'Login or password is incorrect.')
      reply.setCookie(COOKIE, session.token, { ...cookieOptions, maxAge: SESSION_MS / 1000 })
      return { specialistId: session.specialistId }
    },
  )

  app.delete('/api/session', async (request, reply) => {
    const token = request.cookies[COOKIE]
    if (token) logOut(db, token)
    return reply.clearCookie(COOKIE, cookieOptions).code(204).send()
  })

  // --- Logged-in specialist. Every query below is limited to their own rows. ---

  await app.register(async (own) => {
    const currentSpecialist = new WeakMap<FastifyRequest, string>()
    own.addHook('onRequest', async (request, reply) => {
      const id = specialistForToken(db, request.cookies[COOKIE], clock())
      if (!id) return fail(reply, 401, 'Please log in.')
      currentSpecialist.set(request, id)
      reply.header('cache-control', 'no-store')
    })

    own.get('/api/me', async (request) => ({ specialistId: currentSpecialist.get(request)! }))

    own.get<{ Querystring: Range }>('/api/me/calendar', { schema: { querystring: rangeQuery } }, async (request) => {
      const now = clock()
      const specialistId = currentSpecialist.get(request)!
      const rows = db
        .prepare(
          `SELECT id, start, status, expires_at, name, phone FROM bookings
           WHERE specialist_id = ? AND start >= ? AND start < ?
             AND (status = 'confirmed' OR (status = 'pending' AND expires_at > ?))
           ORDER BY start`,
        )
        .all(specialistId, dayStart(request.query.from), dayStart(request.query.to), now) as {
        id: string; start: number; status: 'pending' | 'confirmed'; expires_at: number | null; name: string; phone: string
      }[]
      return {
        free: freeSlots(specialistId, request.query, now),
        bookings: rows.map((row) => ({
          id: row.id,
          start: new Date(row.start).toISOString(),
          status: row.status,
          heldUntil: row.expires_at && new Date(row.expires_at).toISOString(),
          patient: maskPatient(row),
        })),
      }
    })

    own.get('/api/me/patients', async (request) => {
      const refs = patientsOf(currentSpecialist.get(request)!).map(maskPatient)
      return { patients: [...new Map(refs.map((ref) => [ref.initials + ref.phoneLast4, ref])).values()] }
    })

    // A specialist booking their own time needs no further confirmation, so it is confirmed at once.
    own.post<{ Body: { start: string; patient: string } }>(
      '/api/me/bookings',
      {
        schema: {
          body: {
            type: 'object',
            required: ['start', 'patient'],
            additionalProperties: false,
            properties: { start: { type: 'string', format: 'date-time' }, patient: { type: 'string', maxLength: 20 } },
          },
        },
      },
      async (request, reply) => {
        const now = clock()
        const specialistId = currentSpecialist.get(request)!
        const ref = parsePatientRef(request.body.patient)
        if (!ref) return fail(reply, 400, 'Write the initials and the last 4 digits of the phone, such as JT 0812.')

        // If two patients share a reference, the one who booked most recently is used.
        const patient = patientsOf(specialistId).find((candidate) => {
          const masked = maskPatient(candidate)
          return masked.initials === ref.initials && masked.phoneLast4 === ref.phoneLast4
        })
        if (!patient) return fail(reply, 404, 'None of your patients match that. They need to have booked with you before.')

        const booking = { ...patient, specialistId, start: Date.parse(request.body.start), message: '' }
        const booked = transaction(db, () => {
          const specialistEmail = takeSlot(booking, 'confirmed', now)
          if (!specialistEmail) return false
          const meeting = meetingPlaceholder()
          enqueue(db, bookedBySpecialistForPatient(booking, meeting), now)
          enqueue(db, bookingConfirmedForSpecialist(specialistEmail, booking, meeting), now)
          return true
        })
        if (!booked) return fail(reply, 409, 'That time is no longer free. Please pick another.')

        void flushOutbox()
        return reply.code(201).send({ start: new Date(booking.start).toISOString(), patient: ref })
      },
    )

    own.post<{ Params: { id: string } }>('/api/me/bookings/:id/confirm', async (request, reply) => {
      const now = clock()
      const outcome = transaction(db, () => {
        const booking = db
          .prepare(
            `SELECT b.specialist_id AS specialistId, b.start, b.name, b.email, b.phone, b.message,
                    b.status, b.expires_at, a.email AS specialistEmail
             FROM bookings b JOIN accounts a USING (specialist_id)
             WHERE b.id = ? AND b.specialist_id = ?`,
          )
          .get(request.params.id, currentSpecialist.get(request)!) as
          | (Booking & { status: string; expires_at: number | null; specialistEmail: string })
          | undefined
        if (!booking) return 'missing'
        if (booking.status === 'confirmed') return 'confirmed'
        if (booking.status === 'expired' || booking.expires_at! <= now) return 'expired'

        db.prepare(`UPDATE bookings SET status = 'confirmed', expires_at = NULL WHERE id = ?`).run(request.params.id)
        const meeting = meetingPlaceholder()
        enqueue(db, bookingConfirmedForPatient(booking, meeting), now)
        enqueue(db, bookingConfirmedForSpecialist(booking.specialistEmail, booking, meeting), now)
        return 'confirmed'
      })
      if (outcome === 'missing') return fail(reply, 404, 'Booking not found.')
      if (outcome === 'expired') return fail(reply, 409, 'The 24 hours ran out, so this booking has lapsed.')
      void flushOutbox()
      return { status: 'confirmed' }
    })

    own.post<{ Body: Omit<WeeklyRule, 'startDate'> & { action: 'add' | 'remove'; startDate?: string } }>(
      '/api/me/availability',
      {
        schema: {
          body: {
            type: 'object',
            required: ['action', 'weekdays', 'from', 'to', 'weeks'],
            additionalProperties: false,
            properties: {
              action: { enum: ['add', 'remove'] },
              weekdays: {
                type: 'array', minItems: 1, maxItems: 7, uniqueItems: true,
                items: { type: 'integer', minimum: 1, maximum: 7 },
              },
              from: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
              to: { type: 'string', pattern: '^(([01]\\d|2[0-3]):[0-5]\\d|24:00)$' },
              startDate: { type: 'string', format: 'date' },
              weeks: { type: 'integer', minimum: 1, maximum: 52 },
            },
          },
        },
      },
      async (request, reply) => {
        const { action, ...input } = request.body
        const now = clock()
        const currentDay = today(now)
        const rule = { ...input, startDate: input.startDate ?? currentDay.toString() }
        if (!isBefore(rule.from, rule.to)) return fail(reply, 400, 'The end time must be after the start time.')
        if (!isOnSlotGrid(rule.from) || !isOnSlotGrid(rule.to)) return fail(reply, 400, 'Use full slot times.')
        if (rule.startDate > currentDay.add({ years: 1 }).toString()) {
          return fail(reply, 400, 'The start date can be at most a year ahead.')
        }

        const statement = db.prepare(
          action === 'add'
            ? 'INSERT INTO open_slots VALUES (?, ?) ON CONFLICT DO NOTHING'
            : 'DELETE FROM open_slots WHERE specialist_id = ? AND start = ?',
        )
        const changed = transaction(db, () =>
          slotStarts(rule)
            .filter((start) => start > now)
            .reduce((sum, start) => sum + Number(statement.run(currentSpecialist.get(request)!, start).changes), 0),
        )
        return { changed }
      },
    )
  })

  // --- Built frontend, when present ---

  const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url))
  const hasFrontend = existsSync(dist)
  if (hasFrontend) await app.register(fastifyStatic, { root: dist })
  app.setNotFoundHandler((request, reply) =>
    hasFrontend && request.method === 'GET' && !request.url.startsWith('/api/')
      ? reply.sendFile('index.html')
      : fail(reply, 404, 'Not found.'),
  )

  return { app, flushOutbox }
}
