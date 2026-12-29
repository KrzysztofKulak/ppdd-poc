import type { ReactNode } from 'react'
import { addDays, dayOf, formatDay, mondayOf, today } from './dates.ts'

type Props<T> = {
  items: T[]
  week: string // the Monday
  onWeek: (monday: string) => void
  render: (item: T) => ReactNode
  empty: string
}

export function WeekCalendar<T extends { start: string }>({ items, week, onWeek, render, empty }: Props<T>) {
  const byDay = Map.groupBy(items, (item) => dayOf(item.start))
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))
  const nextWeek = addDays(week, 7)
  const nextItem = items.find((item) => dayOf(item.start) >= nextWeek)
  const isEmpty = days.every((day) => !byDay.has(day))

  return (
    <section className="calendar" aria-label="Calendar">
      <header>
        <h3 aria-live="polite">
          {formatDay(week, { day: 'numeric', month: 'long' })} to {formatDay(days[6]!, { day: 'numeric', month: 'long' })}
        </h3>
        <div className="pager">
          <button type="button" onClick={() => onWeek(addDays(week, -7))} disabled={week <= mondayOf(today())}>
            Previous
          </button>
          <button type="button" onClick={() => onWeek(nextWeek)} disabled={!nextItem && isEmpty}>
            Next
          </button>
        </div>
      </header>
      {isEmpty ? (
        <div className="empty">
          <p>{empty}</p>
          {nextItem && (
            <button type="button" className="link" onClick={() => onWeek(mondayOf(dayOf(nextItem.start)))}>
              Go to {formatDay(dayOf(nextItem.start), { day: 'numeric', month: 'long' })}
            </button>
          )}
        </div>
      ) : (
        <ol className="week">
          {days.map((day) => (
            <li key={day} className={byDay.has(day) ? undefined : 'none'} aria-current={day === today() ? 'date' : undefined}>
              <h4>
                {formatDay(day, { weekday: 'short' })} <span>{formatDay(day, { day: 'numeric' })}</span>
              </h4>
              <div className="slots">{byDay.get(day)?.map(render)}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
