import { buildApp } from './app.ts'
import { defaultDbPath, openDb } from './db.ts'
import { createSender } from './mail.ts'

const { app } = await buildApp({
  db: openDb(defaultDbPath()),
  sendMail: createSender(),
  publicUrl: process.env.PUBLIC_URL,
  behindProxy: process.env.TRUST_PROXY === '1',
  logger: true,
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close().then(() => process.exit(0)))
}
await app.listen({ port: Number(process.env.API_PORT ?? 3001), host: process.env.HOST ?? '127.0.0.1' })
