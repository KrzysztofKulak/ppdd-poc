import { SLOT_MINUTES, TIMEZONE } from './practice.ts'

export const today = (now: number) =>
  Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(TIMEZONE).toPlainDate()

/** Midnight at the start of a calendar day in the practice's timezone. */
export const dayStart = (date: string) =>
  Temporal.PlainDate.from(date).toZonedDateTime(TIMEZONE).epochMilliseconds

export const formatStart = (ms: number) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: TIMEZONE }).format(ms)

export type WeeklyRule = {
  weekdays: number[] // 1 = Monday ... 7 = Sunday
  from: string // "09:00"
  to: string // "17:00", or "24:00" for midnight
  startDate: string
  weeks: number
}

const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h! * 60 + m!
}

/**
 * Every slot start covered by a weekly rule. Works on wall-clock time, so 09:00 stays
 * 09:00 across a daylight saving change.
 */
export function slotStarts(rule: WeeklyRule): number[] {
  const first = Temporal.PlainDate.from(rule.startDate)
  const starts = new Set<number>()
  for (let day = 0; day < rule.weeks * 7; day++) {
    const date = first.add({ days: day })
    if (!rule.weekdays.includes(date.dayOfWeek)) continue
    for (let m = minutes(rule.from); m + SLOT_MINUTES <= minutes(rule.to); m += SLOT_MINUTES) {
      const plainTime = Temporal.PlainTime.from({ hour: Math.floor(m / 60), minute: m % 60 })
      starts.add(date.toZonedDateTime({ timeZone: TIMEZONE, plainTime }).epochMilliseconds)
    }
  }
  return [...starts]
}

export const isOnSlotGrid = (time: string) => minutes(time) % SLOT_MINUTES === 0
export const isBefore = (a: string, b: string) => minutes(a) < minutes(b)
