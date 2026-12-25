import { invalidateClientCache } from '@/lib/student-client-cache'
import { Component, createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CloudOff, LifeBuoy, LoaderCircle, RefreshCw, RotateCcw, WifiOff } from 'lucide-react'
import { useAppConfirm } from '@/components/providers/app-confirm-provider'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { reportClientError } from '@/lib/system-log-client'
import { toast } from '@/lib/app-toast'

async function locked() {
  try {
    return (await window.courseCollabDesktop?.isAssessmentLockdownActive?.())?.active ?? false
  } catch {
    return true
  }
}

const Revision = createContext(0)
export const usePageRevision = () => useContext(Revision)
const Actions = createContext<{ busy: boolean; offline: boolean; refresh(): void; reopen(): void } | null>(null)

export function RecoveryProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const { confirm } = useAppConfirm()
  const { key, pathname } = useLocation()
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(!navigator.onLine)
  const running = useRef(false)
  const current = useRef(key)
  useEffect(() => { current.current = key }, [key])

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])

  async function reopen() {
    if (await locked() || key !== current.current) return
    if (await confirm({
      title: 'Reopen this page?',
      description: 'Save your work first. This resets the page and may discard unsaved changes.',
      cancelLabel: 'Keep working', confirmLabel: 'Reopen page',
    }) && key === current.current && !(await locked())) {
      if (pathname.startsWith('/student/')) invalidateClientCache()
      setRevision(n => n + 1)
    }
  }

  async function refresh() {
    if (running.current) return
    running.current = true
    let timer: number | undefined
    try {
      if (await locked() || key !== current.current) return
      if (!navigator.onLine) {
        toast.error('You’re offline. Reconnect to refresh.')
        return
      }
      if (!client.getQueryCache().findAll({type: 'active'}).some(q => !q.isDisabled())) {
        await reopen()
        return
      }
      if (pathname.startsWith('/student/')) invalidateClientCache()
      setBusy(true)
      await Promise.race([
        client.refetchQueries({ type: 'active' }, { cancelRefetch: false, throwOnError: true }),
        new Promise<never>((_, reject) => { timer = window.setTimeout(reject, 15000) }),
      ])
      if (current.current === key) toast.success('Active data refreshed')
    } catch {
      if (current.current === key) toast.error('Refresh incomplete. Try again or reopen this page.')
    } finally {
      window.clearTimeout(timer)
      running.current = false
      setBusy(false)
    }
  }

  useEffect(() => {
    const handle = () => { void refresh() }
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey) return
      if (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'r')) {
        event.preventDefault()
        if (!event.repeat) handle()
      }
    }
    window.addEventListener('keydown', shortcut)
    window.addEventListener('cc:refresh-page', handle)
    return () => {
      window.removeEventListener('keydown', shortcut)
      window.removeEventListener('cc:refresh-page', handle)
    }
  })
  return <Actions.Provider value={{busy, offline, refresh, reopen}}>
    <Revision.Provider value={revision}>{children}</Revision.Provider>
  </Actions.Provider>
}

export function PageTools() {
  const actions = useContext(Actions)
  const [open, setOpen] = useState(false)
  if (!actions) return null
  const {busy, offline, refresh, reopen} = actions
  const Icon = busy ? LoaderCircle : offline ? WifiOff : RefreshCw
  const row = 'flex items-center gap-3 w-full p-3 text-left rounded-xl hover:bg-black/5 dark:hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60'
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button type="button" className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary" aria-label="Refresh and recovery" title="Refresh and recovery">
        <Icon className={busy ? 'size-4 motion-safe:animate-spin' : 'size-4'} />
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" sideOffset={8} className="w-72 max-w-[90vw] rounded-2xl border-slate-200 bg-white p-1.5 text-slate-950 shadow-xl dark:border-white/15 dark:bg-[#18191e] dark:text-slate-50">
      <div className="flex items-center justify-between px-3 py-2 text-xs font-semibold">Page controls
        <span role="status" className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className={'size-2 rounded-full '+(offline?'bg-amber-500':'bg-emerald-500')} />{offline?'Offline':'Online'}
        </span>
      </div>
      <button type="button" className={row} disabled={busy || offline} onClick={() => { setOpen(false); refresh() }}>
        <Icon className="size-5 shrink-0 text-primary dark:text-violet-300" />
        <span className="text-sm font-medium">{busy?'Refreshing…':'Refresh data'}<span className="block text-xs font-normal text-slate-600 dark:text-slate-300">{offline?'Reconnect to refresh':'Keep this page open'}</span></span>
      </button>
      <button type="button" className={row} onClick={() => { setOpen(false); reopen() }}>
        <RotateCcw className="size-5 shrink-0 text-primary dark:text-violet-300" />
        <span className="text-sm font-medium">Reopen page<span className="block text-xs font-normal text-slate-600 dark:text-slate-300">Reset this view after saving</span></span>
      </button>
    </PopoverContent>
  </Popover>
}

export function RecoveryPanel({ retry, slow = false }: { retry?: () => void; slow?: boolean }) {
  const [restricted, setRestricted] = useState(true)
  useEffect(() => { void locked().then(setRestricted) }, [])
  const offline = !navigator.onLine
  const Icon = offline ? CloudOff : LifeBuoy
  const home = location.pathname.startsWith('/student/') ? '/student/dashboard-v2'
    : location.pathname.startsWith('/admin/') ? '/admin/dashboard-v2'
    : /^\/(faculty|instructor)\//.test(location.pathname) ? '/faculty/dashboard' : '/auth/welcome'
  const leave = async (url?: string) => {
    if (await locked()) return
    if (!window.confirm('Leave this view? Unsaved changes may be lost.')) return
    if (url) location.replace(url)
    else location.reload()
  }
  return <section className="grid min-h-64 flex-1 place-items-center overflow-auto p-4">
    <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-slate-950 shadow-sm dark:border-white/15 dark:bg-[#18191e] dark:text-slate-50">
      <span className="mb-4 grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary dark:text-violet-300"><Icon className="size-5" /></span>
      <h2 role="alert" className="text-xl font-semibold tracking-tight">{offline?'Connection lost':slow?'Still loading':'This view stopped working'}</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{offline?'Reconnect and try again.':restricted?'Use retry to resume this view.':slow?'You can keep waiting or reload this window.':'Try again here. If the problem continues, reload the window or return home.'}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm font-medium">
        {retry && <button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-primary-foreground dark:bg-violet-400 dark:text-slate-950"><RefreshCw className="size-4" />Try again</button>}
        {!restricted && <><button type="button" onClick={() => leave()} className="rounded-xl border border-slate-200 dark:border-white/20 px-3 py-2 hover:bg-black/5 dark:hover:bg-white/10">Reload window</button>
        <button type="button" onClick={() => leave(home)} className="inline-flex items-center gap-1 px-2 py-2 text-primary dark:text-violet-300">Home <ArrowRight className="size-4" /></button></>}
      </div>
    </div>
  </section>
}

export class RecoveryBoundary extends Component<{children: ReactNode; onRetry?: () => void}, {failed: boolean}> {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  componentDidCatch(error: Error) {
    reportClientError({ severity:'error', category:'frontend', title:'Desktop view failed',
      errorMessage: error?.message || 'Render error', stackTrace: error?.stack,
      moduleName: 'Desktop', route: location.pathname })
  }
  render() {
    if (!this.state.failed) return this.props.children
    return <RecoveryPanel retry={() => {
      this.props.onRetry?.()
      this.setState({failed:false})
    }} />
  }
}
