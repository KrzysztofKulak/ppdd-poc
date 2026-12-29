import { useEffect, useState } from 'react'
import { practice } from './practice.ts'
import { Link, paths } from './router.tsx'

const LINKS = [
  { href: paths.problems, label: 'Co robimy' },
  { href: paths.team, label: 'Zespół' },
  { href: paths.prices, label: 'Cennik' },
  { href: paths.remote, label: 'O terapii zdalnej' },
]

// "Name: tagline" is set on two lines, like a logo.
const [brand, tagline] = practice.name.split(': ')

export function SiteHeader({ path }: { path: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [path])
  const current = (href: string) => (path === href ? 'page' : undefined)

  return (
    <header className="site" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <Link href={paths.home} className="brand" aria-label={practice.name}>
        <img src="/icon.svg" alt="" />
        <span>
          {brand}
          {tagline && <small>{tagline}</small>}
        </span>
      </Link>
      <nav id="site-menu" aria-label="Menu" className={open ? 'open' : undefined}>
        {LINKS.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={current(href)} onClick={() => setOpen(false)}>{label}</Link>
        ))}
      </nav>
      <Link href={paths.booking} className="cta">Umów wizytę</Link>
      <button type="button" className="menu" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
        Menu
      </button>
    </header>
  )
}
