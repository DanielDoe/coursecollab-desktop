import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, useMemo, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'
import { useLocation, Navigate, Link } from 'react-router-dom'
import { RecoveryBoundary, RecoveryPanel, usePageRevision } from './Recovery'
import { ModulePageSkeleton } from '@/components/student/dashboard-v2/ModulePageSkeleton'
import { RouteParamsContext } from '@/src/shims/next-navigation'
import {
  defaultDesktopPath,
  extractRouteParams,
  getLayoutLoader,
  getPageLoader,
  resetPageLoad,
  prefetchPageModule,
  resolveDesktopPathname,
  resolveLayoutChain,
  resolvePageModule,
} from './page-resolver'

function LoadingFallback({ retry }: { retry?: () => void }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 12000)
    return () => window.clearTimeout(timer)
  }, [])
  if (slow) return <RecoveryPanel slow retry={retry} />
  return <ModulePageSkeleton className="min-h-[280px]" />
}

function RouteModuleShell({ children }: { children: ReactNode }) {
  const element = useRef<HTMLDivElement>(null)
  const previousIndex = useRef<number | undefined>(undefined)
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const node = element.current
    const index = window.history.state?.idx
    const prior = previousIndex.current
    previousIndex.current = index
    if (prior === undefined || typeof index !== 'number') return
    const offset = Math.sign(index - prior) * 10
    if (!node?.animate || !pathname.includes('/dashboard') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animation = node.animate(
      [{ opacity: .8, translate: offset ? `${offset}px 0` : '0 4px' }, { opacity: 1, translate: '0 0' }],
      { duration: 175, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
    return () => animation.cancel()
  }, [pathname])
  return (
    <div ref={element} data-route-module-shell className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
      {children}
    </div>
  )
}

function NotFound() {
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 bg-[#F8FAFC] dark:bg-slate-950 px-6 text-center">
      <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">Page not found</p>
      <p className="text-sm text-slate-500 max-w-md">
        This route is not available in the desktop shell yet, or your last session pointed at a page
        that was removed.
      </p>
      <Link
        to={defaultDesktopPath()}
        className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500"
      >
        Back to sign in
      </Link>
    </div>
  )
}

function lazyCache<Props extends object>() {
  const cache = new Map<string, LazyExoticComponent<ComponentType<Props>>>()
  const get = (key: string, load: () => Promise<{ default: ComponentType<Props> }>) => {
    const cached = cache.get(key)
    if (cached) return cached
    const component = lazy(async () => {
      try {
        return await load()
      } catch {
        await new Promise(resolve => window.setTimeout(resolve, 400))
        try {
          return await load()
        } catch (error) {
          if (cache.get(key) === component) cache.delete(key)
          throw error
        }
      }
    })
    cache.set(key, component)
    return component
  }
  return Object.assign(get, { reset: (key: string) => cache.delete(key) })
}

const getLazyLayout = lazyCache<{ children: ReactNode }>()
const getLazyComponent = lazyCache<Record<string, never>>()

function nestLayouts(
  layouts: string[],
  page: ReactNode,
  index: number,
): ReactNode {
  if (index >= layouts.length) return page

  const layoutPath = layouts[index]
  const loader = getLayoutLoader(layoutPath)
  if (!loader) return nestLayouts(layouts, page, index + 1)

  const Layout = getLazyLayout(
    layoutPath,
    loader as () => Promise<{ default: ComponentType<{ children: ReactNode }> }>,
  )
  return (
    <Suspense key={layoutPath} fallback={<LoadingFallback />}>
      <Layout>{nestLayouts(layouts, page, index + 1)}</Layout>
    </Suspense>
  )
}

export function DesktopRedirect() {
  return <Navigate to={defaultDesktopPath()} replace />
}

export function AppRoute() {
  const revision = usePageRevision()
  const [attempt, retry] = useState(0)
  const location = useLocation()
  const pathname = location.pathname

  useEffect(() => { prefetchPageModule(pathname) }, [pathname])
  const pageModule = useMemo(() => resolvePageModule(pathname), [pathname])
  const layoutChain = useMemo(() => resolveLayoutChain(pathname), [pathname])
  const routeParams = useMemo(() => {
    if (!pageModule) return {}
    const resolvedPath = resolveDesktopPathname(pathname)
    return extractRouteParams(pageModule, resolvedPath)
  }, [pageModule, pathname])

  const search = location.search
  const pageProps = useMemo(
    () => ({
      params: Promise.resolve(routeParams),
      searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(search))),
    }),
    [routeParams, search],
  )

  const Page = useMemo(() => {
    if (!pageModule) return null
    const pageLoader = getPageLoader(pageModule)
    if (!pageLoader) return null
    return getLazyComponent(pageModule, pageLoader as () => Promise<{ default: ComponentType<Record<string, never>> }>)
  }, [pageModule, attempt, revision])

  if (!pageModule || !Page) {
    if (pathname !== defaultDesktopPath()) {
      return <Navigate to={defaultDesktopPath()} replace />
    }
    return <NotFound />
  }

  const retryPage = () => {
    resetPageLoad(pageModule)
    getLazyComponent.reset(pageModule)
    retry(n => n + 1)
  }
  const RoutePage = Page as unknown as ComponentType<typeof pageProps>
  const page = (
    <RouteModuleShell>
      <RecoveryBoundary key={pageModule + ':' + revision + ':' + attempt} onRetry={retryPage}>
        <Suspense fallback={<LoadingFallback retry={retryPage} />}>
          <RoutePage {...pageProps} />
        </Suspense>
      </RecoveryBoundary>
    </RouteModuleShell>
  )

  return (
    <RouteParamsContext.Provider value={routeParams}>
      {nestLayouts(layoutChain, page, 0)}
    </RouteParamsContext.Provider>
  )
}
