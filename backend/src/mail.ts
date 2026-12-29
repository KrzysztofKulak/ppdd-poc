import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import nodemailer from 'nodemailer'
import type { Db } from './db.ts'
import { maskPatient } from './patient.ts'
import { PRACTICE_NAME, specialistName } from './practice.ts'
import { formatStart } from './time.ts'

export type Mail = { to: string; subject: string; text: string }
export type SendMail = (mail: Mail) => Promise<void>

const MAX_ATTEMPTS = 10

export type Booking = { specialistId: string; start: number; name: string; email: string; phone: string; message: string }

// The API never returns full contact details, so a stolen session cannot be used to collect them.
// Specialists look them up in their mailbox instead, searching for the reference in the subject.
const reference = (booking: Booking) => {
  const { initials, phoneLast4 } = maskPatient(booking)
  return `${initials} ${phoneLast4}`
}
const contactDetails = (booking: Booking) => `Phone: ${booking.phone}\nEmail: ${booking.email}`

export const newBookingForSpecialist = (to: string, booking: Booking, publicUrl: string): Mail => ({
  to,
  subject: `${reference(booking)}: new booking to confirm, ${formatStart(booking.start)}`,
  text: [
    `${booking.name} asked for ${formatStart(booking.start)}.`,
    contactDetails(booking),
    booking.message && `Their message:\n${booking.message}`,
    `The time is held for 24 hours. Confirm it here, or it opens up again:\n${publicUrl}/specialist`,
  ]
    .filter(Boolean)
    .join('\n\n'),
})

// Patient emails never repeat text from the form. Anyone can type someone else's address
// there, and echoing their words would let them send messages in the practice's name.
export const bookingReceivedForPatient = (booking: Booking): Mail => ({
  to: booking.email,
  subject: `We received your booking: ${formatStart(booking.start)}`,
  text: [
    'Hello,',
    `We are holding ${formatStart(booking.start)} with ${specialistName(booking.specialistId)} for you.`,
    'The specialist has 24 hours to confirm. We will email you when they do. If they do not, the booking lapses and you can pick another time.',
    'If you did not make this booking, you can ignore this email.',
    PRACTICE_NAME,
  ].join('\n\n'),
})

export const bookingConfirmedForPatient = (booking: Booking, meeting: string): Mail => ({
  to: booking.email,
  subject: `Confirmed: ${formatStart(booking.start)}`,
  text: [
    'Hello,',
    `${specialistName(booking.specialistId)} confirmed your visit on ${formatStart(booking.start)}.`,
    `Join on Google Meet: ${meeting}`,
    PRACTICE_NAME,
  ].join('\n\n'),
})

export const bookingConfirmedForSpecialist = (to: string, booking: Booking, meeting: string): Mail => ({
  to,
  subject: `${reference(booking)}: visit confirmed, ${formatStart(booking.start)}`,
  text: [
    `Your visit with ${booking.name} on ${formatStart(booking.start)} is confirmed.`,
    `Join on Google Meet: ${meeting}`,
    contactDetails(booking),
    booking.message && `Their message:\n${booking.message}`,
  ]
    .filter(Boolean)
    .join('\n\n'),
})

export const bookedBySpecialistForPatient = (booking: Booking, meeting: string): Mail => ({
  to: booking.email,
  subject: `Your visit: ${formatStart(booking.start)}`,
  text: [
    'Hello,',
    `${specialistName(booking.specialistId)} booked a visit for you on ${formatStart(booking.start)}. It is confirmed, so you do not need to do anything.`,
    `Join on Google Meet: ${meeting}`,
    PRACTICE_NAME,
  ].join('\n\n'),
})

export const enqueue = (db: Db, mail: Mail, now: number) =>
  db
    .prepare('INSERT INTO outbox (recipient, subject, body, next_attempt) VALUES (?, ?, ?, ?)')
    .run(mail.to, mail.subject, mail.text, now)

/** Returns a function that sends everything due. Failures are retried with growing delays. */
export function createOutboxFlusher(db: Db, send: SendMail, clock: () => number, onError: (error: unknown) => void) {
  let running: Promise<void> | null = null
  let again = false

  const drain = async () => {
    do {
      again = false
      const due = db
        .prepare('SELECT * FROM outbox WHERE next_attempt <= ? AND attempts < ? ORDER BY id')
        .all(clock(), MAX_ATTEMPTS) as { id: number; recipient: string; subject: string; body: string; attempts: number }[]
      for (const mail of due) {
        try {
          await send({ to: mail.recipient, subject: mail.subject, text: mail.body })
          db.prepare('DELETE FROM outbox WHERE id = ?').run(mail.id)
        } catch (error) {
          const delay = Math.min(2 ** mail.attempts, 60) * 60_000
          db.prepare('UPDATE outbox SET attempts = attempts + 1, next_attempt = ? WHERE id = ?').run(clock() + delay, mail.id)
          onError(error)
        }
      }
    } while (again)
  }

  return () => {
    if (running) again = true
    else running = drain().finally(() => (running = null))
    return running!
  }
}

export function createSender(): SendMail {
  // Kept as separate fields so nodemailer escapes punctuation in the name, such as a colon.
  const from = { name: PRACTICE_NAME, address: process.env.MAIL_FROM ?? 'no-reply@example.com' }

  if (process.env.SMTP_URL) {
    const transport = nodemailer.createTransport(process.env.SMTP_URL)
    return async (mail) => void (await transport.sendMail({ from, ...mail }))
  }
  if (process.env.NODE_ENV === 'production') throw new Error('SMTP_URL is required in production')

  return async (mail) => {
    const dir = 'data/outbox'
    await mkdir(dir, { recursive: true })
    const file = join(dir, `${Date.now()}-${randomUUID().slice(0, 8)}.txt`)
    await writeFile(file, `From: ${from.name} <${from.address}>\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`)
    console.log(`Email written to backend/${file}`)
  }
}
