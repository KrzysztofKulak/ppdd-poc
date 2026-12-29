import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type Db = DatabaseSync

// All instants are stored as epoch milliseconds.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS accounts (
  specialist_id TEXT PRIMARY KEY,
  login         TEXT NOT NULL COLLATE NOCASE,
  email         TEXT NOT NULL, -- where booking emails go
  password_hash TEXT NOT NULL
) STRICT;

CREATE UNIQUE INDEX IF NOT EXISTS one_account_per_login ON accounts (login COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash    TEXT PRIMARY KEY,
  specialist_id TEXT NOT NULL REFERENCES accounts(specialist_id) ON DELETE CASCADE,
  expires_at    INTEGER NOT NULL
) STRICT;

-- One row per hour a specialist offers. Weekly rules add or remove rows in bulk.
CREATE TABLE IF NOT EXISTS open_slots (
  specialist_id TEXT NOT NULL REFERENCES accounts(specialist_id),
  start         INTEGER NOT NULL,
  PRIMARY KEY (specialist_id, start)
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS bookings (
  id            TEXT PRIMARY KEY,
  specialist_id TEXT NOT NULL REFERENCES accounts(specialist_id),
  start         INTEGER NOT NULL,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT NOT NULL,
  message       TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'expired')),
  created_at    INTEGER NOT NULL,
  expires_at    INTEGER, -- set while pending, NULL once confirmed
  privacy_version TEXT -- privacy notice the patient confirmed at created_at, NULL if booked by the specialist
) STRICT;

-- The database itself refuses a double booking.
CREATE UNIQUE INDEX IF NOT EXISTS one_live_booking_per_slot
  ON bookings (specialist_id, start) WHERE status IN ('pending', 'confirmed');

-- Emails are queued in the same transaction as the booking, then deleted once sent.
CREATE TABLE IF NOT EXISTS outbox (
  id           INTEGER PRIMARY KEY,
  recipient    TEXT NOT NULL,
  subject      TEXT NOT NULL,
  body         TEXT NOT NULL,
  attempts     INTEGER NOT NULL DEFAULT 0,
  next_attempt INTEGER NOT NULL
) STRICT;
`

export const defaultDbPath = () => process.env.DB_PATH ?? 'data/booking.db'

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  db.exec(SCHEMA)
  // Databases made before the privacy notice lack this column.
  const columns = db.prepare('PRAGMA table_info(bookings)').all() as { name: string }[]
  if (!columns.some(({ name }) => name === 'privacy_version')) db.exec('ALTER TABLE bookings ADD COLUMN privacy_version TEXT')
  return db
}

export function transaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
