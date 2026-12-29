import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, type Booking, type Calendar, messageOf, type PatientRef } from './api.ts'
import { addDays, calendarRange, formatDay, longDate, mondayOf, timeOf, today } from './dates.ts'
import { findSpecialist } from './practice.ts'
import { WeekCalendar } from './WeekCalendar.tsx'

export function SpecialistPage() {
  // undefined while checking for an existing session, null when logged out
  const [id, setId] = useState<string | null>()
  const [error, setError] = useState('')

  useEffect(() => {
    api.me().then(
      (me) => setId(me.specialistId),
      (caught) => {
        if (!(caught instanceof ApiError && caught.status === 401)) setError(messageOf(caught))
        setId(null)
      },
    )
  }, [])

  if (id === undefined) return <div className="empty">Loading…</div>
  if (id === null) return <LogIn onLogIn={setId} initialError={error} />
  return <Dashboard name={findSpecialist(id)?.name ?? id} onLoggedOut={() => setId(null)} />
}

function LogIn({ onLogIn, initialError }: { onLogIn: (id: string) => void; initialError: string }) {
  const [error, setError] = useState(initialError)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      onLogIn((await api.logIn(String(data.get('login')), String(data.get('password')))).specialistId)
    } catch (caught) {
      setError(messageOf(caught))
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <h1>Specialist log in</h1>
      <form onSubmit={submit}>
        <label>
          Login
          <input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>Log in</button>
      </form>
    </div>
  )
}

function Dashboard({ name, onLoggedOut }: { name: string; onLoggedOut: () => void }) {
  const [calendar, setCalendar] = useState<Calendar | null>(null)
  const [week, setWeek] = useState(() => mondayOf(today()))
  const [error, setError] = useState('')
  const [patients, setPatients] = useState<PatientRef[]>([])
  const [bookingSlot, setBookingSlot] = useState<string | null>(null)
  const [asking, setAsking] = useState<Booking | null>(null)
  const [notice, setNotice] = useState('')

  const report = useCallback(
    (caught: unknown) => {
      if (caught instanceof ApiError && caught.status === 401) onLoggedOut()
      else setError(messageOf(caught))
    },
    [onLoggedOut],
  )

  const load = useCallback(async () => {
    try {
      const { from, to } = calendarRange()
      const [calendar, known] = await Promise.all([api.calendar(from, to), api.patients()])
      setCalendar(calendar)
      setPatients(known.patients)
    } catch (caught) {
      report(caught)
    }
  }, [report])

  useEffect(() => void load(), [load])

  const confirm = async (booking: Booking) => {
    setError('')
    setNotice('')
    try {
      await api.confirm(booking.id)
      setNotice(`Confirmed ${longDate(booking.start)}. You and the patient will both get an email.`)
    } catch (caught) {
      report(caught)
    }
    await load()
    setAsking(null)
  }

  const logOut = () => api.logOut().then(onLoggedOut, report)

  const pending = calendar?.bookings.filter((booking) => booking.status === 'pending') ?? []
  const items = calendar
    ? [...calendar.free.map((start) => ({ start, booking: null })), ...calendar.bookings.map((booking) => ({ start: booking.start, booking }))]
        .sort((a, b) => a.start.localeCompare(b.start))
    : []

  return (
    <div className="dashboard">
      <div className="heading">
        <h1>{name}</h1>
        <button type="button" className="link" onClick={logOut}>Log out</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="notice" role="status">{notice}</p>
      {asking && <ConfirmDialog booking={asking} onConfirm={() => confirm(asking)} onClose={() => setAsking(null)} />}
      {bookingSlot && (
        <BookDialog
          start={bookingSlot}
          patients={patients}
          onClose={() => setBookingSlot(null)}
          onBooked={(patient) => {
            setBookingSlot(null)
            setError('')
            setNotice(`Booked ${patient.initials} ${patient.phoneLast4} for ${longDate(bookingSlot)}. You will both get an email.`)
            void load()
          }}
          onFailed={(caught) => {
            setBookingSlot(null)
            setNotice('')
            report(caught)
            void load()
          }}
        />
      )}
      {!calendar && !error && <p className="empty">Loading your calendar…</p>}
      {calendar && (
        <div className="columns">
          <div>
            {pending.length > 0 && (
              <section className="pending">
                <h2>Waiting for you to confirm</h2>
                <ul>
                  {pending.map((booking) => (
                    <li key={booking.id}>
                      <div>
                        <strong>{longDate(booking.start)}</strong>
                        <span>
                          {booking.patient.initials}, phone ending {booking.patient.phoneLast4}. Held until{' '}
                          {longDate(booking.heldUntil!)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="primary"
                        aria-label={`Confirm ${longDate(booking.start)}`}
                        onClick={() => setAsking(booking)}
                      >
                        Confirm
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <WeekCalendar
              items={items}
              week={week}
              onWeek={setWeek}
              empty="No hours open this week."
              render={({ start, booking }) =>
                booking ? (
                  <div className={`entry ${booking.status}`} key={start}>
                    <b>{timeOf(start)}</b>
                    <span>{booking.patient.initials} {booking.patient.phoneLast4}</span>
                    <small>{booking.status === 'pending' ? 'On hold' : 'Confirmed'}</small>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="entry"
                    key={start}
                    aria-label={`Book a patient for ${longDate(start)}`}
                    onClick={() => setBookingSlot(start)}
                  >
                    <b>{timeOf(start)}</b>
                    <small>Free</small>
                  </button>
                )
              }
            />
          </div>
          <HoursForm onChanged={load} onError={report} />
        </div>
      )}
    </div>
  )
}

type ModalProps = { title: string; busy: boolean; onClose: () => void; children: ReactNode }

function Modal({ title, busy, onClose, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="modal-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <h2 id="modal-title">{title}</h2>
      {children}
    </dialog>
  )
}

function ConfirmDialog({ booking, onConfirm, onClose }: { booking: Booking; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal title="Confirm this visit?" busy={busy} onClose={onClose}>
      <p className="when">{longDate(booking.start)}</p>
      <p>
        {booking.patient.initials}, phone ending {booking.patient.phoneLast4}
      </p>
      <p>The time will be blocked for good, and you and the patient will both get an email with the meeting details.</p>
      <div className="actions">
        <button type="button" className="secondary" disabled={busy} onClick={onClose}>Not yet</button>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            void onConfirm()
          }}
        >
          {busy ? 'Confirming…' : 'Confirm visit'}
        </button>
      </div>
    </Modal>
  )
}

type BookDialogProps = {
  start: string
  patients: PatientRef[]
  onBooked: (patient: PatientRef) => void
  onFailed: (error: unknown) => void
  onClose: () => void
}

function BookDialog({ start, patients, onBooked, onFailed, onClose }: BookDialogProps) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const patient = String(new FormData(event.currentTarget).get('patient'))
    setBusy(true)
    setProblem('')
    try {
      onBooked((await api.bookPatient(start, patient)).patient)
    } catch (caught) {
      // A wrong reference can be corrected here; a taken slot or lost session cannot.
      if (caught instanceof ApiError && [400, 404].includes(caught.status)) {
        setProblem(caught.message)
        setBusy(false)
      } else onFailed(caught)
    }
  }

  return (
    <Modal title="Book a patient" busy={busy} onClose={onClose}>
      <p className="when">{longDate(start)}</p>
      <form onSubmit={submit}>
        <label>
          Initials and last 4 digits of the phone
          <input name="patient" list="patients" placeholder="JT 0812" required maxLength={20} autoComplete="off" spellCheck={false} />
        </label>
        <datalist id="patients">
          {patients.map(({ initials, phoneLast4 }) => <option key={initials + phoneLast4} value={`${initials} ${phoneLast4}`} />)}
        </datalist>
        {problem && <p className="error" role="alert">{problem}</p>}
        <p>The visit is confirmed right away, and you and the patient will both get an email with the meeting details.</p>
        <div className="actions">
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? 'Booking…' : 'Book visit'}</button>
        </div>
      </form>
    </Modal>
  )
}

const WEEKDAYS = Array.from({ length: 7 }, (_, i) => ({
  value: i + 1,
  label: formatDay(addDays('2024-01-01', i), { weekday: 'short' }), // 2024-01-01 was a Monday
}))
const hour = (h: number) => `${String(h).padStart(2, '0')}:00`

function HoursForm({ onChanged, onError }: { onChanged: () => Promise<void>; onError: (error: unknown) => void }) {
  const [result, setResult] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
    const data = new FormData(event.currentTarget)
    const action = submitter.value as 'add' | 'remove'
    const weekdays = data.getAll('weekday').map(Number)
    setResult('')
    setProblem('')
    if (!weekdays.length) return setProblem('Pick at least one day.')

    setBusy(true)
    try {
      const { changed } = await api.changeAvailability({
        action,
        weekdays,
        from: String(data.get('from')),
        to: String(data.get('to')),
        startDate: String(data.get('startDate')),
        weeks: Number(data.get('weeks')),
      })
      const times = `${changed} ${changed === 1 ? 'time' : 'times'}`
      setResult(changed === 0 ? 'Nothing to change: your hours already match.' : action === 'add' ? `Added ${times}.` : `Removed ${times}.`)
      await onChanged()
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 400) setProblem(caught.message)
      else onError(caught)
    }
    setBusy(false)
  }

  return (
    <form className="hours" onSubmit={submit}>
      <h2>Change your hours</h2>
      <fieldset className="days">
        <legend>Every</legend>
        {WEEKDAYS.map(({ value, label }) => (
          <label key={value}>
            <input type="checkbox" name="weekday" value={value} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <label>
        From
        <select name="from" defaultValue="09:00">
          {Array.from({ length: 24 }, (_, h) => <option key={h}>{hour(h)}</option>)}
        </select>
      </label>
      <label>
        To
        <select name="to" defaultValue="17:00">
          {Array.from({ length: 24 }, (_, h) => <option key={h}>{hour(h + 1)}</option>)}
        </select>
      </label>
      <label>
        Starting
        <input type="date" name="startDate" required defaultValue={today()} min={today()} max={addDays(today(), 365)} />
      </label>
      <label>
        Number of weeks
        <input type="number" name="weeks" required defaultValue={4} min={1} max={52} />
      </label>
      {problem && <p className="error wide" role="alert">{problem}</p>}
      <p className="wide" role="status">{result}</p>
      <div className="wide actions">
        <button className="primary" value="add" disabled={busy}>Add hours</button>
        <button className="secondary" value="remove" disabled={busy}>Remove hours</button>
      </div>
      <p className="wide hint">Removing hours never cancels a visit that is already booked.</p>
    </form>
  )
}
