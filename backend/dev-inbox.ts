// Development only: shows the emails written to data/outbox. It is a separate program, not
// part of the API, because these emails contain full patient details.
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const DIR = 'data/outbox'
const PORT = 3002

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

async function readMails() {
  const files = (await readdir(DIR).catch(() => [])).filter((name) => name.endsWith('.txt')).sort().reverse()
  return Promise.all(
    files.map(async (name) => {
      const raw = await readFile(`${DIR}/${name}`, 'utf8')
      const split = raw.indexOf('\n\n')
      const header = (key: string) => new RegExp(`^${key}: (.*)$`, 'm').exec(raw.slice(0, split))?.[1] ?? ''
      return { raw, sent: new Date(parseInt(name)), to: header('To'), subject: header('Subject'), body: raw.slice(split).trim() }
    }),
  )
}

const page = (mails: Awaited<ReturnType<typeof readMails>>, query: string) => `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Test inbox</title>
<style>
  body { margin: 0 auto; max-width: 760px; padding: 32px 16px; font: 16px/1.5 Georgia, serif; color: #33200f; }
  h1 { margin: 0; font-size: 30px; }
  input { box-sizing: border-box; width: 100%; margin: 16px 0; padding: 11px 12px; font: inherit; border: 1px solid #a98a76; border-radius: 6px; }
  details { border-top: 1px solid #ecd8c6; }
  summary { padding: 14px 0; cursor: pointer; overflow-wrap: anywhere; }
  summary small { display: block; color: #765a48; font-size: 14px; }
  pre { margin: 0 0 20px; padding: 18px; border-radius: 6px; background: #fdf0e3; font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
<h1>Test inbox</h1>
<p>Every email the app has written, newest first. Nothing here was really sent.</p>
<form><input id="q" name="q" type="search" aria-label="Search emails" placeholder="Search, for example JT 0812" value="${escape(query)}"></form>
${mails
  .map(
    (mail, i) => `<details${i === 0 ? ' open' : ''}><summary><b>${escape(mail.subject)}</b>
<small>To ${escape(mail.to)}, ${mail.sent.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'medium' })}</small></summary>
<pre>${escape(mail.body)}</pre></details>`,
  )
  .join('')}
${mails.length ? '' : `<p>${query ? 'No emails match.' : 'No emails yet. Book a visit to create one.'}</p>`}
<script>addEventListener('focus', () => document.activeElement.id === 'q' || location.reload())</script>`

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  if (url.pathname !== '/') return void response.writeHead(404).end()
  const query = url.searchParams.get('q')?.trim() ?? ''
  const mails = (await readMails()).filter((mail) => mail.raw.toLowerCase().includes(query.toLowerCase()))
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(page(mails, query))
}).listen(PORT, 'localhost', () => console.log(`Test inbox: http://localhost:${PORT}`))
