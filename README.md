# Booking

Patients pick a specialist and book a time. Specialists log in to confirm bookings and set their hours.

Background, decisions and open questions are in [KONTEKST.md](KONTEKST.md) (in Polish).

- `config/practice.json`: practice name, timezone, slot length, page texts and prices, the "Co robimy" services and who offers them, public specialist profiles
- `backend/`: Fastify API with a SQLite database (`backend/data/booking.db`)
- `frontend/`: React and Vite. `/` is the banner, which scrolls into the team at `/zespol`, `/umow-wizyte` is booking, `/specialist` is the log-in area, which the site does not link to (only emails to specialists do). All views are listed in `src/router.tsx`

## Run it

Needs Node 26 or newer.

```bash
npm install
npm run seed   # demo logins and opening hours, development only
npm run dev    # http://localhost:5173
```

The demo logins are in `backend/src/seed.ts`. Without `SMTP_URL`, emails are written to `backend/data/outbox/` instead of being sent. Read them at http://localhost:3002, which only runs with `npm run dev`.

`npm test` runs the API tests and `npm run typecheck` checks both packages.

## Rules

- A booking holds its slot for 24 hours. If it is not confirmed by then, the slot is free again.
- A confirmed booking blocks the slot for good. Both sides get an email with a Google Meet placeholder (`backend/src/meeting.ts`).
- A specialist can book a free slot for anyone who has booked with them before, using initials and last 4 digits. That booking is confirmed at once. If two patients share a reference, the one who booked most recently is used.
- Hours are added or removed for chosen weekdays over a number of weeks. Removing hours never cancels a booking.
- The API returns no specialist data beyond their id. Profiles are built into the frontend from `config/practice.json`.
- The API returns only a patient's initials and the last 4 digits of their phone, and only to their own specialist.
- The email to the specialist has the patient's full name, phone, email and message, so they can get in touch. Its subject starts with the patient's reference, such as `JT 0812`, so it is easy to search for.

## Privacy notice

Patients must tick that they have read the notice at `/klauzula-informacyjna` before booking. Its text is in `frontend/src/PrivacyPage.tsx`; the practice's details are under `privacy` in `config/practice.json`. Fill in everything in square brackets before going live. Change `privacy.version` whenever the text changes: each booking stores the version confirmed, and `created_at` is when.

## API

| Request | Who | What |
| --- | --- | --- |
| `GET /api/specialists/:id/slots?from&to` | anyone | Free start times |
| `POST /api/bookings` | anyone | Hold a slot |
| `POST /api/session`, `DELETE /api/session` | anyone | Log in, log out |
| `GET /api/me` | specialist | Own id |
| `GET /api/me/calendar?from&to` | specialist | Free times and masked bookings |
| `POST /api/me/bookings/:id/confirm` | specialist | Confirm a held booking |
| `GET /api/me/patients` | specialist | Own patients as initials and last 4 digits |
| `POST /api/me/bookings` | specialist | Book a free slot for a known patient, such as `JT 0812` |
| `POST /api/me/availability` | specialist | Add or remove weekly hours |

## Specialists

Put a photo with a transparent background in `frontend/public/specialists/` and add the profile, with its `photo` path, `tags` (picked from the `tags` list in the same file, which sets the order of the team filter) and `bio` paragraphs, to `config/practice.json`. Then rebuild the frontend and create the login. This prints a new password once; running it again resets it.

```bash
npm run set-account -- <specialist-id> <login> <email>
```

## Production

Copy `backend/.env.example` to `backend/.env` and set `SMTP_URL`, `MAIL_FROM` and `PUBLIC_URL`. `npm run build && npm start` serves the API and the built frontend from one port. Put it behind HTTPS, since the session cookie requires it.
