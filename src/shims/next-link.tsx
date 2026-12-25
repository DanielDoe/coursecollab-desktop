import { prefetchPageModule } from '../router/page-resolver'
import { forwardRef, useEffect, useRef, type AnchorHTMLAttributes } from 'react'
import { Link as RouterLink } from 'react-router-dom'

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: string
  replace?: boolean
  prefetch?: boolean
  scroll?: boolean
}

const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, replace, prefetch, scroll: _scroll, ...rest },
  ref,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancel = () => clearTimeout(timer.current)
  useEffect(() => cancel, [href])
  const warm = () => {
    cancel()
    if (prefetch !== false) timer.current = setTimeout(() => prefetchPageModule(href), 100)
  }
  if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:')) {
    return <a ref={ref} href={href} {...rest} />
  }

  return <RouterLink ref={ref} to={href} replace={replace} {...rest}
    onMouseEnter={event => { rest.onMouseEnter?.(event); if (!event.defaultPrevented) warm() }}
    onMouseLeave={event => { cancel(); rest.onMouseLeave?.(event) }}
    onFocus={event => { rest.onFocus?.(event); if (!event.defaultPrevented) warm() }}
    onBlur={event => { cancel(); rest.onBlur?.(event) }}
  />
})

export default Link
