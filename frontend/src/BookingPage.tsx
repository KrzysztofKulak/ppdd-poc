import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, messageOf } from './api.ts'
import { calendarRange, dayOf, longDate, mondayOf, timeOf, today } from './dates.ts'
import { practice, type Specialist } from './practice.ts'
import { bookingPath, Link, paths } from './router.tsx'
import { scrollBehavior } from './scroll.ts'
import { WeekCalendar } from './WeekCalendar.tsx'

export function BookingPage({ selected }: { selected: Specialist | undefined }) {
  return (
    <div className="page booking">
      <h1>Umów wizytę</h1>
      <nav className="picker" aria-label="Specjaliści">
        {practice.specialists.map((specialist) => (
          <Link
            key={specialist.id}
            href={bookingPath(specialist.id)}
            aria-current={specialist === selected ? 'true' : undefined}
          >
            <img src={specialist.photo} alt="" />
            <span>
              <b>{specialist.name}</b>
              {specialist.title}
            </span>
          </Link>
        ))}
      </nav>
      {selected ? <SpecialistPanel key={selected.id} specialist={selected} /> : <NobodySelected />}
    </div>
  )
}

function NobodySelected() {
  return (
    <div className="nobody">
      <div className="ghost" aria-hidden="true">
        {Array.from({ length: 35 }, (_, i) => <i key={i} />)}
      </div>
      <p>wybierz kurwa eksperta xd</p>
    </div>
  )
}

function SpecialistPanel({ specialist }: { specialist: Specialist }) {
  const [free, setFree] = useState<string[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [week, setWeek] = useState(() => mondayOf(today()))
  const [slot, setSlot] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [done, setDone] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoadError('')
    try {
      const { from, to } = calendarRange()
      const result = await api.freeSlots(specialist.id, from, to)
      setFree(result.free)
      return result.free
    } catch (error) {
      setLoadError(messageOf(error))
    }
  }, [specialist.id])

  useEffect(() => {
    // Open on the first week that has something to offer.
    void load().then((slots) => slots?.[0] && setWeek(mondayOf(dayOf(slots[0]))))
  }, [load])

  const panel = useRef<HTMLDivElement>(null)
  const ready = free !== null || loadError !== ''
  useEffect(() => {
    // On small screens the calendar sits below the list, so bring it into view.
    if (ready && matchMedia('(max-width: 860px)').matches) {
      panel.current?.scrollIntoView({ block: 'start', behavior: scrollBehavior() })
    }
  }, [ready])

  return (
    <div className="panel" ref={panel}>
      <h2>{specialist.name}</h2>
      {done ? (
        <BookingDone
          start={done}
          specialist={specialist}
          onAgain={() => {
            setDone(null)
            void load()
          }}
        />
      ) : (
        <>
          {notice && <p className="error" role="alert">{notice}</p>}
          {loadError && (
            <p className="error" role="alert">
              {loadError}{' '}
              <button type="button" className="link" onClick={() => void load()}>Try again</button>
            </p>
          )}
          {!free && !loadError && <p className="empty">Loading free times…</p>}
          {free && (
            <WeekCalendar
              items={free.map((start) => ({ start }))}
              week={week}
              onWeek={(monday) => {
                setWeek(monday)
                setSlot(null)
              }}
              empty={free.length ? 'No free times this week.' : 'No free times at the moment. Please check back later.'}
              render={({ start }) => (
                <button
                  type="button"
                  className="slot"
                  key={start}
                  aria-label={longDate(start)}
                  aria-pressed={slot === start}
                  onClick={() => {
                    setSlot(start)
                    setNotice('')
                  }}
                >
                  {timeOf(start)}
                </button>
              )}
            />
          )}
          {slot && (
            <BookingForm
              start={slot}
              specialist={specialist}
              onDone={() => {
                setDone(slot)
                setSlot(null)
              }}
              onTaken={(message) => {
                setSlot(null)
                setNotice(message)
                void load()
              }}
            />
          )}
        </>
      )}
    </div>
  )
}

type FormProps = {
  start: string
  specialist: Specialist
  onDone: () => void
  onTaken: (message: string) => void
}

function BookingForm({ start, specialist, onDone, onTaken }: FormProps) {
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  // Braces matter: newer browsers return a promise here, which React would take for a cleanup function.
  useEffect(() => {
    form.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
  }, [start])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (name: string) => String(data.get(name)).trim()
    setSending(true)
    setError('')
    try {
      await api.book({
        specialistId: specialist.id,
        start,
        name: field('name'),
        email: field('email'),
        phone: field('phone'),
        message: field('message'),
        privacyVersion: practice.privacy.version,
      })
      onDone()
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) return onTaken(caught.message)
      setError(messageOf(caught))
      setSending(false)
    }
  }

  return (
    <form className="details" ref={form} onSubmit={submit}>
      <h3>{longDate(start)}</h3>
      <label>
        Name and surname
        <input name="name" autoComplete="name" required maxLength={120} pattern=".*\S.*" />
      </label>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required maxLength={254} />
      </label>
      <label>
        Phone number
        <input name="phone" type="tel" autoComplete="tel" required maxLength={30} />
      </label>
      <label className="wide">
        Message (optional)
        <textarea name="message" rows={3} maxLength={2000} />
      </label>
      <div className="wide privacy" lang="pl">
        <p>
          Administratorem danych jest {practice.privacy.controller}. Przetwarzamy je, aby umówić i zrealizować wizytę,
          prowadzić dokumentację medyczną i rozliczyć świadczenie. Ma Pani/Pan m.in. prawo dostępu do danych, ich
          sprostowania oraz wniesienia skargi do Prezesa UODO.
        </p>
        <div className="confirm">
          <input id="privacy" type="checkbox" required />
          <label htmlFor="privacy">
            Oświadczam, że zapoznałam/zapoznałem się z{' '}
            <a href={paths.privacy} target="_blank" rel="noopener">klauzulą informacyjną o przetwarzaniu danych osobowych</a>.
          </label>
        </div>
      </div>
      {error && <p className="error wide" role="alert">{error}</p>}
      <div className="wide submit">
        <button className="primary" disabled={sending}>{sending ? 'Booking…' : 'Book this time'}</button>
        <p>We hold the time for 24 hours while {specialist.name} confirms it.</p>
      </div>
    </form>
  )
}

function BookingDone({ start, specialist, onAgain }: { start: string; specialist: Specialist; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [])
  return (
    <section className="done">
      <h3 ref={heading} tabIndex={-1}>Your time is on hold</h3>
      <p className="when">{longDate(start)}</p>
      <p>{specialist.name} has 24 hours to confirm. We will email you now, and again once it is confirmed.</p>
      <button type="button" className="link" onClick={onAgain}>Book another time</button>
    </section>
  )
}
