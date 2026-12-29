import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { buildApp } from '../src/app.ts'
import { setAccount } from '../src/auth.ts'
import { openDb } from '../src/db.ts'
import type { Mail } from '../src/mail.ts'
import { maskPatient } from '../src/patient.ts'
import { PRIVACY_VERSION } from '../src/practice.ts'

const HOUR = 3_600_000
const RANGE = 'from=2027-01-01&to=2027-12-31'
const START = '2027-01-11T08:00:00.000Z' // Monday 09:00 in Warsaw
const PATIENT = { name: 'Jan Maria Kowalski', email: 'jan@example.com', phone: '+48 600 700 812', message: 'Sore knee' }

async function setup(t: TestContext) {
  const db = openDb(':memory:')
  const state = { now: Date.parse('2027-01-08T10:00:00Z'), mails: [] as Mail[], mailDown: false }
  for (const id of ['dr-beetlejuice', 'weird-grandpa']) await setAccount(db, id, `login-${id}`, `${id}@example.com`, 'pw')
  const { app, flushOutbox } = await buildApp({
    db,
    clock: () => state.now,
    sendMail: async (mail) => {
      if (state.mailDown) throw new Error('SMTP down')
      state.mails.push(mail)
    },
  })
  t.after(() => app.close())

  const logIn = async (id: string) => {
    const res = await app.inject({ method: 'POST', url: '/api/session', payload: { login: `login-${id}`, password: 'pw' } })
    assert.equal(res.statusCode, 200)
    const cookies = { session: res.cookies[0]!.value }
    return {
      get: (url: string) => app.inject({ url, cookies }),
      post: (url: string, payload?: object) => app.inject({ method: 'POST', url, cookies, payload }),
      delete: (url: string) => app.inject({ method: 'DELETE', url, cookies }),
    }
  }
  const own = await logIn('dr-beetlejuice')
  const rule = { action: 'add', weekdays: [1], from: '09:00', to: '11:00', weeks: 2 }
  assert.deepEqual((await own.post('/api/me/availability', rule)).json(), { changed: 4 })

  const free = async () => (await app.inject(`/api/specialists/dr-beetlejuice/slots?${RANGE}`)).json().free as string[]
  const book = (over: object = {}) =>
    app.inject({ method: 'POST', url: '/api/bookings', payload: { specialistId: 'dr-beetlejuice', start: START, ...PATIENT, privacyVersion: PRIVACY_VERSION, ...over } })
  const calendar = async () => (await own.get(`/api/me/calendar?${RANGE}`)).json()
  return { app, flushOutbox, db, state, logIn, own, rule, free, book, calendar }
}

test('booking holds the slot, stores the patient and emails both sides', async (t) => {
  const { flushOutbox, db, state, free, book } = await setup(t)
  const res = await book()
  assert.equal(res.statusCode, 201)
  assert.deepEqual(Object.keys(res.json()), ['start', 'heldUntil'])
  assert.ok(!(await free()).includes(START))
  assert.equal((await book()).statusCode, 409)

  const row = db.prepare('SELECT name, email, phone, message FROM bookings').get()
  assert.deepEqual({ ...row }, PATIENT)

  await flushOutbox()
  assert.deepEqual(state.mails.map((m) => m.to), ['dr-beetlejuice@example.com', 'jan@example.com'])
  for (const detail of Object.values(PATIENT)) assert.ok(state.mails[0]!.text.includes(detail), detail)
  assert.match(state.mails[0]!.subject, /^JK 0812: /)
  assert.doesNotMatch(state.mails[1]!.text, /Kowalski|Sore knee/)
})

test('booking needs the current privacy notice and records its version', async (t) => {
  const { db, free, book } = await setup(t)
  assert.equal((await book({ privacyVersion: undefined })).statusCode, 400)
  assert.equal((await book({ privacyVersion: 'old' })).statusCode, 400)
  assert.ok((await free()).includes(START))
  assert.equal((await book()).statusCode, 201)
  assert.deepEqual({ ...db.prepare('SELECT privacy_version FROM bookings').get() }, { privacy_version: PRIVACY_VERSION })
})

test('an unconfirmed hold lapses after 24 hours', async (t) => {
  const { state, logIn, free, book, calendar } = await setup(t)
  await book()
  const [{ id }] = (await calendar()).bookings
  state.now += 24 * HOUR - 1
  assert.ok(!(await free()).includes(START))
  state.now += 1
  assert.ok((await free()).includes(START))
  const own = await logIn('dr-beetlejuice') // the first session has run out by now
  assert.equal((await own.post(`/api/me/bookings/${id}/confirm`)).statusCode, 409)
  assert.equal((await book()).statusCode, 201)
})

test('confirming blocks the slot for good and emails both sides once', async (t) => {
  const { flushOutbox, state, own, free, book, calendar } = await setup(t)
  await book()
  const [{ id }] = (await calendar()).bookings
  assert.equal((await own.post(`/api/me/bookings/${id}/confirm`)).statusCode, 200)
  assert.equal((await own.post(`/api/me/bookings/${id}/confirm`)).statusCode, 200)
  await flushOutbox()
  const confirmations = state.mails.slice(2) // the first two were sent when the booking was made
  assert.deepEqual(confirmations.map((m) => m.to), ['jan@example.com', 'dr-beetlejuice@example.com'])
  for (const mail of confirmations) assert.match(mail.text, /Google Meet/)
  assert.ok(confirmations[1]!.text.includes(PATIENT.phone))
  assert.match(confirmations[1]!.subject, /^JK 0812: /)
  state.now += 48 * HOUR
  assert.ok(!(await free()).includes(START))
  assert.equal((await book()).statusCode, 409)
})

test('a specialist sees only initials and four digits, and only their own patients', async (t) => {
  const { logIn, own, book, calendar } = await setup(t)
  await book()
  const { bookings } = await calendar()
  assert.deepEqual(bookings[0].patient, { initials: 'JK', phoneLast4: '0812' })
  assert.deepEqual(Object.keys(bookings[0]).sort(), ['heldUntil', 'id', 'patient', 'start', 'status'])

  const other = await logIn('weird-grandpa')
  assert.deepEqual((await other.get(`/api/me/calendar?${RANGE}`)).json().bookings, [])
  assert.equal((await other.post(`/api/me/bookings/${bookings[0].id}/confirm`)).statusCode, 404)
  assert.equal((await own.delete('/api/session')).statusCode, 204)
  assert.equal((await own.get(`/api/me/calendar?${RANGE}`)).statusCode, 401)
})

test('removing hours closes free slots but keeps bookings', async (t) => {
  const { own, rule, free, book, calendar } = await setup(t)
  await book()
  const removed = await own.post('/api/me/availability', { ...rule, action: 'remove', weeks: 1 })
  assert.deepEqual(removed.json(), { changed: 2 })
  assert.deepEqual(await free(), ['2027-01-18T08:00:00.000Z', '2027-01-18T09:00:00.000Z'])
  assert.equal((await calendar()).bookings.length, 1)
})

test('weekly hours keep their local time across a daylight saving change', async (t) => {
  const { own, rule, free } = await setup(t)
  await own.post('/api/me/availability', { ...rule, to: '10:00', startDate: '2027-03-22' })
  assert.deepEqual((await free()).slice(-2), ['2027-03-22T08:00:00.000Z', '2027-03-29T07:00:00.000Z'])
})

test('bad input is refused', async (t) => {
  const { app, own, rule, book } = await setup(t)
  for (const over of [{ email: 'nope' }, { phone: '12-34' }, { phone: 'call me' }, { name: '  ' }]) {
    assert.equal((await book(over)).statusCode, 400, JSON.stringify(over))
  }
  assert.equal((await book({ start: '2027-01-11T03:00:00Z' })).statusCode, 409)
  assert.equal((await own.post('/api/me/availability', { ...rule, from: '12:00' })).statusCode, 400)
  assert.equal((await own.post('/api/me/availability', { ...rule, from: '09:30' })).statusCode, 400)
  const login = await app.inject({ method: 'POST', url: '/api/session', payload: { login: 'login-dr-beetlejuice', password: 'x' } })
  assert.equal(login.statusCode, 401)
})

test('a specialist books a known patient by initials and four digits', async (t) => {
  const { flushOutbox, db, state, logIn, own, free, book } = await setup(t)
  const NEXT = '2027-01-18T08:00:00.000Z'
  await book()
  await flushOutbox()
  state.mails.length = 0

  assert.deepEqual((await own.get('/api/me/patients')).json(), { patients: [{ initials: 'JK', phoneLast4: '0812' }] })
  assert.equal((await own.post('/api/me/bookings', { start: NEXT, patient: 'XX 0812' })).statusCode, 404)
  assert.equal((await own.post('/api/me/bookings', { start: NEXT, patient: 'Jan' })).statusCode, 400)
  assert.equal((await own.post('/api/me/bookings', { start: START, patient: 'JK 0812' })).statusCode, 409)

  const res = await own.post('/api/me/bookings', { start: NEXT, patient: 'jk0812' })
  assert.equal(res.statusCode, 201)
  assert.doesNotMatch(res.body, /Kowalski|jan@|600/)
  assert.ok(!(await free()).includes(NEXT))
  const row = db.prepare('SELECT name, email, phone, status FROM bookings WHERE start = ?').get(Date.parse(NEXT))
  assert.deepEqual({ ...row }, { name: PATIENT.name, email: PATIENT.email, phone: PATIENT.phone, status: 'confirmed' })
  await flushOutbox()
  assert.deepEqual(state.mails.map((m) => m.to), ['jan@example.com', 'dr-beetlejuice@example.com'])

  // Another specialist cannot reach this patient.
  const other = await logIn('weird-grandpa')
  await other.post('/api/me/availability', { action: 'add', weekdays: [1], from: '09:00', to: '10:00', weeks: 2 })
  assert.deepEqual((await other.get('/api/me/patients')).json(), { patients: [] })
  assert.equal((await other.post('/api/me/bookings', { start: NEXT, patient: 'JK 0812' })).statusCode, 404)
})

test('a failed email is retried and does not lose the booking', async (t) => {
  const { flushOutbox, state, book } = await setup(t)
  state.mailDown = true
  assert.equal((await book()).statusCode, 201)
  await flushOutbox()
  assert.equal(state.mails.length, 0)
  state.mailDown = false
  state.now += HOUR
  await flushOutbox()
  assert.equal(state.mails.length, 2)
})

test('there is no endpoint for specialist data', async (t) => {
  const { app } = await setup(t)
  for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const) {
    for (const url of ['/api/specialists', '/api/specialists/dr-beetlejuice']) {
      assert.equal((await app.inject({ method, url })).statusCode, 404)
    }
  }
})

test('patient masking handles single names and accents', () => {
  assert.deepEqual(maskPatient({ name: ' łucja ', phone: '600-700-008' }), { initials: 'Ł', phoneLast4: '0008' })
})
