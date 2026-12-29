import { Fragment, useEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { calendarRange, longDatePl } from './dates.ts'
import { practice, type Specialist } from './practice.ts'
import { bookingPath, Link } from './router.tsx'
import { scrollBehavior } from './scroll.ts'

export function TeamSection() {
  const [filter, setFilter] = useState<string[]>([])
  const roster = useRef<HTMLDivElement>(null)

  const choose = (tags: string[]) => {
    setFilter(tags)
    // From further down the page, go back up to where the matches start.
    const top = roster.current?.getBoundingClientRect().top ?? 0
    if (top < 0) roster.current?.scrollIntoView({ behavior: scrollBehavior() })
  }
  const toggle = (tag: string) =>
    choose(filter.includes(tag) ? filter.filter((other) => other !== tag) : [...filter, tag])

  // People who have every chosen tag come first, the others follow after a wider gap.
  const matches = ({ tags }: Specialist) => filter.every((tag) => tags.includes(tag))
  const matching = practice.specialists.filter(matches)
  const others = practice.specialists.filter((specialist) => !matches(specialist))

  return (
    <>
      <h2>Zespół</h2>
      <p className="lead">{practice.teamIntro}</p>
      <p className="about">{practice.about}</p>
      <div className="roster" ref={roster}>
        <div className="tags filter" role="group" aria-label="Filtruj specjalistów">
          {practice.tags.map((tag) => (
            <button
              type="button"
              key={tag}
              className="tag"
              aria-pressed={filter.includes(tag)}
              onClick={() => toggle(tag)}
            >
              {tag}
            </button>
          ))}
          {/* Keeps its place while hidden, so nothing jumps when it appears. */}
          <button type="button" className={filter.length ? 'clear' : 'clear unused'} onClick={() => choose([])}>
            <span aria-hidden="true">✕ </span>Wyczyść filtry
          </button>
        </div>
        <div>
          <p role="status">{!matching.length && 'Nikt z zespołu nie ma wszystkich wybranych tagów.'}</p>
          <ul className="people">
            {[...matching, ...others].map((specialist) => (
              <Fragment key={specialist.id}>
                {specialist === others[0] && <li className="divider"><h3>inne kurwy jebane</h3></li>}
                <Person specialist={specialist} filter={filter} onTag={toggle} />
              </Fragment>
            ))}
          </ul>
        </div>
      </div>
    </>
  )
}

function Person({ specialist, filter, onTag }: {
  specialist: Specialist
  filter: string[]
  onTag: (tag: string) => void
}) {
  const [open, setOpen] = useState(false)
  const bioId = `bio-${specialist.id}`

  return (
    <li>
      <img src={specialist.photo} alt={specialist.name} />
      <div>
        <h3>{specialist.name}</h3>
        <p className="role">{specialist.title}</p>
        <p>{specialist.description}</p>
        <ul className="tags" aria-label="Specjalizacje">
          {specialist.tags.map((tag) => (
            <li key={tag}>
              <button type="button" className="tag" aria-pressed={filter.includes(tag)} onClick={() => onTag(tag)}>
                {tag}
              </button>
            </li>
          ))}
        </ul>
        <NextVisit specialist={specialist} />
        <div className="visit-links">
          <Link href={bookingPath(specialist.id)} className="cta" aria-label={`Umów wizytę: ${specialist.name}`}>
            Umów wizytę
          </Link>
          <button
            type="button"
            className="read-more"
            aria-expanded={open}
            aria-controls={bioId}
            aria-label={`${open ? 'Czytaj mniej' : 'Czytaj więcej'}: ${specialist.name}`}
            onClick={() => setOpen(!open)}
          >
            {open ? 'czytaj mniej' : 'czytaj więcej'}
          </button>
        </div>
        <div id={bioId} className="bio" hidden={!open}>
          {specialist.bio.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </div>
    </li>
  )
}

function NextVisit({ specialist }: { specialist: Specialist }) {
  const [text, setText] = useState('sprawdzamy…')

  useEffect(() => {
    let current = true
    const { from, to } = calendarRange()
    api.freeSlots(specialist.id, from, to).then(
      ({ free }) => current && setText(free[0] ? longDatePl(free[0]) : 'brak wolnych terminów'),
      () => current && setText('nie udało się sprawdzić'),
    )
    return () => {
      current = false
    }
  }, [specialist.id])

  return <p className="next">Najbliższa wizyta: <b>{text}</b></p>
}
