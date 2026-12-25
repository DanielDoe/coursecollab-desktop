const pageModules = import.meta.glob('../../app/**/page.tsx')
const layoutModules = import.meta.glob('../../app/**/layout.tsx')

function modulePathToRoute(modulePath: string): string {
  return modulePath.replace('../../app', '').replace('/page.tsx', '').replace('/layout.tsx', '')
}

function trimTrailingSlash(pathname: string): string {
  return pathname.replace(/\/$/, '') || '/'
}

type PathRule = {
  test: (path: string) => boolean
  to: (path: string) => string
}

/** Mirrors next.config.mjs redirects + rewrites for the Vite desktop shell. */
const desktopRedirectRules: PathRule[] = [
  { test: (p) => p === '/instructor/login', to: () => '/faculty/login' },
  { test: (p) => p === '/instructor/select-course', to: () => '/faculty/select-course' },
  {
    test: (p) => p === '/instructor/dashboard-v2/course-info/syllabus',
    to: () => '/instructor/dashboard-v2/content/syllabus',
  },
  { test: (p) => p === '/instructor/dashboard-v2', to: () => '/faculty/dashboard' },
  {
    test: (p) => p.startsWith('/instructor/dashboard-v2/'),
    to: (p) => p.replace('/instructor/dashboard-v2', '/faculty/dashboard'),
  },
  { test: (p) => p === '/instructor/dashboard', to: () => '/faculty/dashboard' },
  {
    test: (p) =>
      p === '/instructor/ai-monitoring' ||
      p === '/instructor/ai-insights' ||
      p === '/faculty/dashboard/analytics/ai-monitoring' ||
      p === '/faculty/dashboard/analytics/ai-insights' ||
      p === '/instructor/dashboard-v2/analytics/ai-monitoring' ||
      p === '/instructor/dashboard-v2/analytics/ai-insights',
    to: () => '/faculty/dashboard/analytics/cora-insights',
  },
  { test: (p) => p === '/instructor/grades', to: () => '/faculty/dashboard/assessments/grades' },
  {
    test: (p) => p === '/instructor/issues',
    to: () => '/faculty/dashboard/assessments/quizzes/issues',
  },
  {
    test: (p) => p === '/faculty/dashboard/course-info/syllabus',
    to: () => '/faculty/dashboard/content/syllabus',
  },
]

function applyDesktopRedirects(path: string): string {
  let next = path
  let guard = 0

  while (guard < 8) {
    guard += 1
    const rule = desktopRedirectRules.find((entry) => entry.test(next))
    if (!rule) break
    const resolved = trimTrailingSlash(rule.to(next))
    if (resolved === next) break
    next = resolved
  }

  return next
}

function applyDesktopRewrites(path: string): string {
  if (path === '/faculty/dashboard') return '/instructor/dashboard-v2'
  if (path.startsWith('/faculty/dashboard/')) {
    return path.replace('/faculty/dashboard', '/instructor/dashboard-v2')
  }
  return path
}

export function resolveDesktopPathname(pathname: string): string {
  const normalized = trimTrailingSlash(pathname)
  if (normalized === '/') return normalized
  return applyDesktopRewrites(applyDesktopRedirects(normalized))
}

// Index the static module graph once. Never retain student IDs, searches or URLs.
const patterns = Object.keys(pageModules)
  .filter(key => key.includes('['))
  .map(key => {
    const parts = modulePathToRoute(key).split('/').filter(Boolean)
    return { key, parts, score: parts.filter(p => !p.startsWith('[')).length }
  })
  .sort((a, b) => b.score - a.score)

const layoutIndex = Object.keys(layoutModules)
  .map(key => ({key, prefix: modulePathToRoute(key)}))
  .filter(item => item.prefix)
  .sort((a,b) => a.prefix.length - b.prefix.length)

export function resolvePageModule(pathname: string): string | null {
  const path = resolveDesktopPathname(pathname)
  if (path === '/') return null
  const direct = `../../app${path}/page.tsx`
  if (pageModules[direct]) return direct
  const segments = path.split('/').filter(Boolean)
  return patterns.find(({parts}) => parts.length === segments.length &&
    parts.every((part, i) => part === segments[i] || (part.startsWith('[') && part.endsWith(']'))))?.key ?? null
}

export function resolveLayoutChain(pathname: string): string[] {
  const path = resolveDesktopPathname(pathname)
  return layoutIndex.filter(({prefix}) => path === prefix || path.startsWith(prefix + '/')).map(({key}) => key)
}

export function extractRouteParams(modulePath: string, pathname: string): Record<string, string> {
  const routePath = modulePathToRoute(modulePath)
  const routeSegments = routePath.split('/').filter(Boolean)
  const pathSegments = pathname.replace(/\/$/, '').split('/').filter(Boolean)
  const params: Record<string, string> = {}

  for (let i = 0; i < routeSegments.length; i++) {
    const routeSegment = routeSegments[i]
    if (routeSegment.startsWith('[') && routeSegment.endsWith(']')) {
      const name = routeSegment.slice(1, -1)
      params[name] = pathSegments[i] ?? ''
    }
  }

  return params
}

// Only UI code is retained. Failed imports are evicted for the next intent.
const entryPanels: Record<string, () => Promise<unknown>> = {
  '/student/dashboard-v2/practice': () => import('@/components/student/dashboard-v2/PracticeHubDashboardV2'),
  '/student/dashboard-v2/ai-tutor': () => import('@/components/student/dashboard-v2/AITutorDashboardV2'),
  '/student/dashboard-v2/codebench': () => import('@/components/student/dashboard-v2/CodeBenchHubDashboardV2'),
  '/student/dashboard-v2/playground': () => import('@/components/student/dashboard-v2/PlaygroundLobbyDashboardV2'),
}
const loaded = new Set<string>()
const pending = new Map<string, Promise<unknown>>()
function sharedLoader(key: string, load?: () => Promise<unknown>) {
  if (!load) return undefined
  return () => {
    const active = pending.get(key)
    if (active) return active
    // A stalled loader must not pin the pending entry across recovery attempts.
    let timer: ReturnType<typeof setTimeout>
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Module load timed out')), 30000)
    })
    const request = Promise.race([load(), timeout]).then(module => {
      loaded.add(key)
      return module
    }).finally(() => {
      clearTimeout(timer)
      if (pending.get(key) === request) pending.delete(key)
    })
    pending.set(key, request)
    return request
  }
}

export function resetPageLoad(key: string) {
  pending.delete(key)
  loaded.delete(key)
}

export function getPageLoader(modulePath: string) {
  return sharedLoader(modulePath, pageModules[modulePath])
}

export function getLayoutLoader(modulePath: string) {
  return sharedLoader(modulePath, layoutModules[modulePath])
}

export function defaultDesktopPath(): string {
  return '/auth/welcome'
}

export function prefetchPageModule(href: string): void {
  if (!href.startsWith('/') || href.startsWith('//') || pending.size >= 6) return
  if (typeof navigator !== 'undefined' &&
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
  const path = href.split(/[?#]/)[0]
  const page = resolvePageModule(path)
  if (!page) return
  for (const key of [page, path, ...resolveLayoutChain(path)]) {
    if (pending.size >= 6) break
    if (loaded.has(key) || pending.has(key)) continue
    const loader = key === page ? getPageLoader(key) : key === path ? sharedLoader(key, entryPanels[key]) : getLayoutLoader(key)
    void loader?.().catch(() => undefined)
  }
}
