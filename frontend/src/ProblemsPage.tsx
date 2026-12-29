import { useEffect, useRef, useState } from 'react'
import { findSpecialist, practice } from './practice.ts'
import { bookingPath, Link } from './router.tsx'
import { scrollBehavior } from './scroll.ts'

export function ProblemsPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  // The first tile is open from the start; the page scrolls only after a click.
  const clicked = useRef(false)
  const details = useRef<HTMLDivElement>(null)
  const open = openIndex === null ? undefined : practice.problems[openIndex]
  const experts = open?.specialistIds.flatMap((id) => findSpecialist(id) ?? []) ?? []

  // Braces matter: newer browsers return a promise here, which React would take for a cleanup function.
  useEffect(() => {
    if (clicked.current && openIndex !== null) details.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
  }, [openIndex])

  return (
    <div className="page problems">
      <h1>Co robimy</h1>
      <ul>
        {practice.problems.map(({ title }, index) => (
          <li key={title}>
            <button
              type="button"
              aria-expanded={index === openIndex}
              aria-controls="problem-details"
              onClick={() => {
                clicked.current = true
                setOpenIndex(index === openIndex ? null : index)
              }}
            >
              {title}
            </button>
          </li>
        ))}
      </ul>
      <div id="problem-details" ref={details}>
        {open && (
          <div className="problem">
            <h2>{open.title}</h2>
            <p>{open.description}</p>
            <div className="experts">
              {experts.map((specialist) => (
                <Link href={bookingPath(specialist.id)} className="expert" key={specialist.id}>
                  <img src={specialist.photo} alt="" />
                  <span>
                    <b>{specialist.name}</b>
                    {specialist.title}
                    <u>Umów wizytę</u>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
