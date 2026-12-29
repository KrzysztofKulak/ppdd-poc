import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Db } from './db.ts'

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>
export const SESSION_MS = 12 * 60 * 60 * 1000

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await scryptAsync(password, salt, 64)).toString('hex')}`
}

async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':').map((part) => Buffer.from(part, 'hex'))
  return timingSafeEqual(await scryptAsync(password, salt!, 64), hash!)
}

// Checked when the login is unknown, so response time does not reveal which logins exist.
const decoyHash = await hashPassword(randomBytes(16).toString('hex'))

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export async function logIn(db: Db, login: string, password: string, now: number) {
  const account = db.prepare('SELECT specialist_id, password_hash FROM accounts WHERE login = ? COLLATE NOCASE').get(login) as
    | { specialist_id: string; password_hash: string }
    | undefined
  const valid = await verifyPassword(password, account?.password_hash ?? decoyHash)
  if (!account || !valid) return null

  const token = randomBytes(32).toString('base64url')
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hashToken(token), account.specialist_id, now + SESSION_MS)
  return { token, specialistId: account.specialist_id }
}

export function specialistForToken(db: Db, token: string | undefined, now: number) {
  if (!token) return null
  const row = db
    .prepare('SELECT specialist_id FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .get(hashToken(token), now) as { specialist_id: string } | undefined
  return row?.specialist_id ?? null
}

export const logOut = (db: Db, token: string) =>
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))

export async function setAccount(db: Db, specialistId: string, login: string, email: string, password: string) {
  db.prepare(
    `INSERT INTO accounts (specialist_id, login, email, password_hash) VALUES (?, ?, ?, ?)
     ON CONFLICT (specialist_id) DO UPDATE
     SET login = excluded.login, email = excluded.email, password_hash = excluded.password_hash`,
  ).run(specialistId, login, email, await hashPassword(password))
  db.prepare('DELETE FROM sessions WHERE specialist_id = ?').run(specialistId)
}
