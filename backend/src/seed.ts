// Demo logins and opening hours for local development only.
import { setAccount } from './auth.ts'
import { defaultDbPath, openDb, transaction } from './db.ts'
import { specialistIds } from './practice.ts'
import { slotStarts, today } from './time.ts'

if (process.env.NODE_ENV === 'production') throw new Error('The seed creates known passwords. Never run it in production.')

const DEMO_PASSWORD = 'pass'
const db = openDb(defaultDbPath())
const now = Date.now()

for (const [index, id] of specialistIds.entries()) {
  const login = `spec${index + 1}`
  await setAccount(db, id, login, `${id}@example.com`, DEMO_PASSWORD)
  const starts = slotStarts({
    weekdays: [[1, 2, 4], [2, 3, 5], [1, 3, 5]][index % 3]!,
    from: '09:00',
    to: '15:00',
    startDate: today(now).toString(),
    weeks: 6,
  })
  const insert = db.prepare('INSERT INTO open_slots VALUES (?, ?) ON CONFLICT DO NOTHING')
  transaction(db, () => starts.filter((start) => start > now).forEach((start) => insert.run(id, start)))
  console.log(`${login}: ${id}`)
}
console.log('Demo password for all of them: see DEMO_PASSWORD in backend/src/seed.ts')
