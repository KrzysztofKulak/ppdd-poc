import { type ComponentProps, type MouseEvent, useSyncExternalStore } from 'react'
import { scrollBehavior } from './scroll.ts'

export const paths = {
  home: '/',
  problems: '/pomagamy',
  team: '/zespol',
  prices: '/cennik',
  remote: '/terapia-zdalna',
  booking: '/umow-wizyte',
  privacy: '/klauzula-informacyjna',
  account: '/specialist',
}
export const bookingPath = (specialistId: string) => `${paths.booking}/${specialistId}`

const subscribe = (onChange: () => void) => {
  addEventListener('popstate', onChange)
  return () => removeEventListener('popstate', onChange)
}

/** The current path, without a trailing slash. */
export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname.replace(/\/+$/, '') || '/')

export const TEAM_SECTION = 'team'

// The banner and the team share a page, and so do all booking addresses.
const viewOf = (path: string) => path.split('/')[1] || paths.team.slice(1)

export function navigate(to: string) {
  const sameView = viewOf(to) === viewOf(location.pathname)
  if (to !== location.pathname) history.pushState(null, '', to)
  // After the push, so that the old entry keeps its scroll position; before the new view places itself.
  if (!sameView) scrollTo({ top: 0, behavior: 'instant' })
  dispatchEvent(new PopStateEvent('popstate'))
  if (!sameView) return
  if (to === paths.home) scrollTo({ top: 0, behavior: scrollBehavior() })
  if (to === paths.team) document.getElementById(TEAM_SECTION)?.scrollIntoView({ behavior: scrollBehavior() })
}

/** Updates the address to match what is on screen, without scrolling or adding a history entry. */
export function replacePath(to: string) {
  if (to === location.pathname) return
  history.replaceState(null, '', to)
  dispatchEvent(new PopStateEvent('popstate'))
}

/** An ordinary link that switches view without reloading the page. */
export function Link({ href, onClick, ...rest }: ComponentProps<'a'> & { href: string }) {
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    // Leave "open in new tab" and similar clicks to the browser.
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(href)
  }
  return <a href={href} onClick={follow} {...rest} />
}
