import '@fontsource-variable/alegreya'
import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BookingPage } from './BookingPage.tsx'
import { HomePage } from './HomePage.tsx'
import { PricesPage, RemotePage } from './InfoPages.tsx'
import { findSpecialist, practice } from './practice.ts'
import { PrivacyPage } from './PrivacyPage.tsx'
import { ProblemsPage } from './ProblemsPage.tsx'
import { Link, paths, usePath } from './router.tsx'
import { SiteHeader } from './SiteHeader.tsx'
import { SpecialistPage } from './SpecialistPage.tsx'
import './styles.css'

function view(path: string) {
  switch (path) {
    case paths.home: return { page: <HomePage /> }
    case paths.problems: return { title: 'Co robimy', page: <ProblemsPage /> }
    case paths.team: return { title: 'Zespół', page: <HomePage /> }
    case paths.prices: return { title: 'Cennik', page: <PricesPage /> }
    case paths.remote: return { title: 'O terapii zdalnej', page: <RemotePage /> }
    case paths.privacy: return { title: 'Klauzula informacyjna', page: <PrivacyPage /> }
    case paths.account: return { title: 'Konto', page: <SpecialistPage /> }
  }
  if (path === paths.booking || path.startsWith(`${paths.booking}/`)) {
    const specialist = findSpecialist(path.slice(paths.booking.length + 1))
    return { title: 'Umów wizytę', page: <BookingPage selected={specialist} /> }
  }
  return {
    title: 'Nie ma takiej strony',
    page: (
      <div className="page narrow">
        <h1>Nie ma takiej strony</h1>
        <Link href={paths.home}>Wróć na początek</Link>
      </div>
    ),
  }
}

function App() {
  const path = usePath()
  const { title, page } = view(path)
  useEffect(() => {
    document.title = title ? `${title} | ${practice.name}` : practice.name
  }, [title])

  return (
    <>
      <SiteHeader path={path} />
      <main className={path === paths.home || path === paths.team ? undefined : 'below-bar'}>{page}</main>
      <footer>All times are in the {practice.timezone.split('/').at(-1)!.replace('_', ' ')} timezone. <Link href={paths.privacy}>Klauzula informacyjna RODO</Link></footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
