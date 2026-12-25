import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'

const selector = 'a[href][aria-label]'
const ease = 'cubic-bezier(.2,.8,.2,1)'

type Search = { prefix: string; time: number; link: HTMLAnchorElement | null }

function moveFocus(event: KeyboardEvent<HTMLDivElement>, search: Search) {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.defaultPrevented) return
  const { target, key, currentTarget } = event
  if (!(target instanceof HTMLAnchorElement) || !target.matches(selector)) return
  const keys = ['ArrowUp','ArrowDown','Home','End']
  const typing = /^[a-z0-9]$/i.test(key) && !event.nativeEvent.isComposing
  if (!keys.includes(key) && !typing) return
  const links = Array.from(currentTarget.querySelectorAll<HTMLAnchorElement>(selector))
    .filter(link => link.getClientRects().length && link.getAttribute('aria-disabled') !== 'true')
  const index = links.indexOf(target)
  if (index < 0) return
  event.preventDefault()
  let next = key === 'Home' ? 0 : key === 'End' ? links.length - 1 : index + (key === 'ArrowDown' ? 1 : -1)
  if (typing) {
    const letter = key.toLowerCase()
    const prefix = search.link === target && event.timeStamp - search.time < 700 ? search.prefix : ''
    search.prefix = prefix === letter ? letter : prefix + letter
    search.time = event.timeStamp
    // Repeated initials cycle. More letters narrow the current match.
    const start = index + (search.prefix.length === 1 ? 1 : 0)
    const match = links.slice(start).concat(links.slice(0, start)).find(link =>
      link.getAttribute('aria-label')?.trim().toLowerCase().startsWith(search.prefix))
    search.link = match ?? null
    if (!match) return
    next = links.indexOf(match)
  } else search.link = null
  const link = links[next]
  if (!link) return
  link.focus({ preventScroll: true })
  link.scrollIntoView({ block: 'nearest', behavior: 'instant' })
}

/** Animate only the selection surface. Keep anchors and tooltips in normal flow. */
export function useSidebarMotion(path: string) {
  const search = useRef<Search>({ prefix: '', time: 0, link: null })
  const ref = useRef<HTMLDivElement>(null)
  const previous = useRef<HTMLAnchorElement | null>(null)
  useLayoutEffect(() => {
    const container = ref.current
    if (!container) return
    const current = container.querySelector<HTMLAnchorElement>('a[aria-current="page"]')
    const last = previous.current
    previous.current = current
    if (!current || current === last) return
    const rect = current.getBoundingClientRect()
    const bounds = container.getBoundingClientRect()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
      current.scrollIntoView({ block: 'nearest', behavior: reduced || !last ? 'instant' : 'smooth' })
    }
    if (!last?.isConnected || reduced || !current.animate) return
    const delta = last.getBoundingClientRect().top - rect.top
    const distance = Math.min(Math.abs(delta), 84) * Math.sign(delta)
    const animation = current.animate([
      { transform: 'translateY(' + distance + 'px)', opacity: Math.abs(delta) > 84 ? 0 : .8 },
      { transform: 'translateY(0)', opacity: 1 },
    ], { duration: 225, easing: ease, pseudoElement: '::before' })
    return () => animation.cancel()
  }, [path])
  return { ref, onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => moveFocus(event, search.current), 'data-desktop-links': '' }
}
