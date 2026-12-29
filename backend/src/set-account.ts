// Creates or resets a specialist's login. There is deliberately no API for this.
import { randomBytes } from 'node:crypto'
import { setAccount } from './auth.ts'
import { defaultDbPath, openDb } from './db.ts'
import { specialistIds } from './practice.ts'

const [id, login, email] = process.argv.slice(2)
if (!id || !login || !email?.includes('@') || !specialistIds.includes(id)) {
  console.error(`Usage: npm run set-account -- <specialist-id> <login> <email>\nIds in config/practice.json: ${specialistIds.join(', ')}`)
  process.exit(1)
}
const password = randomBytes(12).toString('base64url')
await setAccount(openDb(defaultDbPath()), id, login, email, password)
console.log(`Account set for ${login}. Password, shown only once: ${password}`)
