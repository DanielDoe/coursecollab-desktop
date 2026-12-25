import { dialog, type BrowserWindow } from 'electron'

const actions = new WeakMap<BrowserWindow, () => Promise<void>>()
export function requestWindowReload(win: BrowserWindow) { void actions.get(win)?.() }

const historyActions = new WeakMap<BrowserWindow, (offset: -1 | 1) => void>()
export function navigateWindowHistory(win: BrowserWindow, offset: -1 | 1) {
  historyActions.get(win)?.(offset)
}

type Reason = 'crash' | 'failed' | 'frozen' | 'manual'

/** A renderer can no longer display its own retry controls after process loss. */
export function installWindowRecovery(
  win: BrowserWindow, initial: string, locked: () => boolean, quitting: () => boolean,
) {
  const contents = win.webContents
  const origin = new URL(initial)
  let last = initial
  let prompting = false
  let frozen = false
  let pending: Reason | undefined
  let forced = false
  let navigation = 0
  let ready = false
  let lastRestore = -Infinity

  function remember(url: string) {
    if (!URL.canParse(url)) return
    const next = new URL(url)
    if (next.protocol === origin.protocol && next.host === origin.host &&
        !next.username && !next.password) last = url
  }

  const closed = () => quitting() || win.isDestroyed() || contents.isDestroyed()
  function load(url: string) {
    if (closed()) return
    const id = ++navigation
    void contents.loadURL(url).catch(error => {
      // Some early failures reject before Chromium emits did-fail-load.
      if (id !== navigation || error?.code === 'ERR_ABORTED' || error?.errno === -3) return
      void request('failed')
    })
  }

  async function request(reason: Reason) {
    if (closed() || (locked() && (reason === 'manual' || reason === 'frozen'))) return
    if (prompting) {
      if (reason === 'crash' || reason === 'failed') pending = reason
      return
    }
    prompting = true
    try {
      const voluntary = reason === 'manual' || reason === 'frozen'
      const buttons = voluntary
        ? [reason === 'manual' ? 'Cancel' : 'Keep waiting', 'Reload window']
        : locked() ? ['Try again'] : ['Try again', 'Go to start']
      const result = await dialog.showMessageBox(win, {
        type: voluntary ? 'question' : 'warning',
        title: 'CourseCollab',
        message: {
          manual: 'Reload this window?',
          frozen: 'This window is taking longer than usual.',
          crash: 'The CourseCollab window stopped working.',
          failed: 'CourseCollab couldn’t open this page.',
        }[reason],
        detail: voluntary ? 'Reloading may discard unsaved changes.' :
          'Try the same page again without restarting the app. Unsaved changes may have been lost.',
        buttons, defaultId: 0, cancelId: 0, noLink: true,
      })
      if (closed() || pending) return
      if (voluntary) {
        if (locked() || result.response !== 1 || (reason === 'frozen' && !frozen)) return
        if (frozen) {
          forced = true
          contents.forcefullyCrashRenderer()
        } else load(last)
      } else {
        load(result.response === 1 && !locked() ? new URL('/auth/welcome', origin).href : last)
      }
    } finally {
      prompting = false
      const next = pending
      pending = undefined
      if (next) void request(next)
    }
  }

  contents.on('did-start-navigation', (_, _url, inPage, main) => {
    if (main && !inPage) ready = false
  })
  contents.on('did-finish-load', () => { ready = true })
  contents.on('did-navigate', (_, url) => { navigation++; remember(url) })
  contents.on('did-navigate-in-page', (_, url, main) => { if (main) remember(url) })
  contents.on('did-fail-load', (_, code, _message, _url, main) => {
    if (!main) return
    navigation++
    if (code !== -3) void request('failed')
  })
  contents.on('render-process-gone', (_, details) => {
    navigation++
    frozen = false
    // Never loop on a broken route or silently replay an assessment or auth flow.
    const canResume = ready && !closed() && !prompting && !locked() &&
      details.reason === 'crashed' && Date.now() - lastRestore >= 60_000 &&
      /^\/(student\/dashboard-v2|faculty\/dashboard|instructor\/dashboard-v2|admin\/dashboard-v2)(\/|$)/.test(new URL(last).pathname)
    ready = false
    if (forced) {
      forced = false
      load(last)
    } else if (canResume) {
      lastRestore = Date.now()
      load(last)
    } else if (details.reason !== 'clean-exit') void request('crash')
  })
  win.on('unresponsive', () => { frozen = true; void request('frozen') })
  win.on('responsive', () => { frozen = false })
  const reload = () => request('manual')
  actions.set(win, reload)
  historyActions.set(win, offset => {
    if (closed() || locked() || prompting || frozen || contents.isCrashed()) return
    const history = contents.navigationHistory
    if (!history.canGoToOffset(offset)) return
    const target = history.getEntryAtIndex(history.getActiveIndex() + offset)
    if (!target?.url || !URL.canParse(target.url)) return
    const url = new URL(target.url)
    if (url.protocol !== origin.protocol || url.host !== origin.host || url.username || url.password) return
    history.goToOffset(offset)
  })
  return { start: () => load(initial), reload }
}
