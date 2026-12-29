import { useEffect, useLayoutEffect, useRef } from 'react'
import { practice } from './practice.ts'
import { Room } from './Room.tsx'
import { Link, paths, replacePath, TEAM_SECTION } from './router.tsx'
import { scrollBehavior } from './scroll.ts'
import { Sun } from './Sun.tsx'
import { TeamSection } from './TeamSection.tsx'

/** One page with two addresses: "/" is the banner, "/zespol" is the team below it. */
export function HomePage() {
  const team = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (location.pathname.startsWith(paths.team)) team.current?.scrollIntoView({ behavior: 'instant' })
  }, [])

  useEffect(() => {
    // The team counts as shown once it crosses the middle of the window.
    const observer = new IntersectionObserver(
      ([entry]) => {
        const stillHere = [paths.home, paths.team].includes(location.pathname.replace(/\/+$/, '') || '/')
        if (stillHere) replacePath(entry!.isIntersecting ? paths.team : paths.home)
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    observer.observe(team.current!)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <section className="hero">
        <Room />
        <div className="hero-text">
          <img className="logo" src="/logo.svg" alt="Centrum Terapii Dzień Dobry" width="1536" height="2160" />
          <h1>{practice.welcome}</h1>
          <Link href={paths.booking} className="cta">Umów wizytę</Link>
        </div>
        <Link href={paths.team} className="more" aria-label="Zespół" />
      </section>
      <section id={TEAM_SECTION} className="page team" ref={team}>
        <TeamSection />
        <button type="button" className="to-top" onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}>
          <Sun />
          <span>Idź na górę</span>
        </button>
      </section>
    </>
  )
}
