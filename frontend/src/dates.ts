import { practice } from './practice.ts'

// Days are "YYYY-MM-DD" strings in the practice's timezone, whatever the visitor's own is.
const timeZone = practice.timezone
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' })
const longFormat = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'long', day: 'numeric', month: 'long' })

export const dayOf = (iso: string | Date) => dayFormat.format(new Date(iso))
export const timeOf = (iso: string) => timeFormat.format(new Date(iso))
export const longDate = (iso: string) => `${longFormat.format(new Date(iso))}, ${timeOf(iso)}`
const longFormatPl = new Intl.DateTimeFormat('pl-PL', { timeZone, weekday: 'long', day: 'numeric', month: 'long' })
export const longDatePl = (iso: string) => `${longFormatPl.format(new Date(iso))}, ${timeOf(iso)}`
export const today = () => dayOf(new Date())

export function addDays(day: string, count: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))

export const formatDay = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))

/** Everything the calendar can show: this week plus a little over a year. */
export const calendarRange = () => {
  const from = mondayOf(today())
  return { from, to: addDays(from, 53 * 7) }
}
