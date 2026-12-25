import { navigateWindowHistory, requestWindowReload } from './window-recovery'
import { BrowserWindow, Menu, app, shell } from 'electron'
import { revealLocalProjectsRoot } from './codebench/projectFiles'
import { focusDesktopWindow, navigateDesktopPath } from './desktop-window'
import {
  getUpdateStatus,
  onDesktopUpdateStatusChange,
  requestDownloadUpdate,
  requestInstallDownloadedUpdate,
  requestManualUpdateCheck,
} from './updater'

const WEB_APP_URL = 'https://course-collab.com'

function go(path: string) {
  navigateDesktopPath(path)
}

function updateMenuLabel(): string {
  const update = getUpdateStatus()
  if (update.state === 'ready' && update.holdInstall) {
    return `Install ${update.version ?? 'Update'} after the exam`
  }
  if (update.state === 'ready') return `Restart to Install ${update.version ?? 'Update'}`
  if (update.state === 'available') return `Download Update ${update.version ?? ''}`.trim()
  if (update.state === 'downloading') {
    return update.percent != null ? `Downloading Update… ${update.percent}%` : 'Downloading Update…'
  }
  return 'Check for Updates…'
}

function runUpdateAction(): void {
  focusDesktopWindow()
  const update = getUpdateStatus()
  if (update.state === 'ready') {
    requestInstallDownloadedUpdate()
    return
  }
  if (update.state === 'available') {
    void requestDownloadUpdate()
    return
  }
  void requestManualUpdateCheck()
}

function courseCollabMenu(): Electron.MenuItemConstructorOptions {
  return {
    label: app.name,
    submenu: [
      { role: 'about' },
      {
        label: updateMenuLabel(),
        click: () => runUpdateAction(),
      },
      { type: 'separator' },
      {
        label: 'Settings…',
        accelerator: 'CommandOrControl+,',
        click: () => go('desktop:settings'),
      },
      {
        label: 'Membership',
        click: () => go('desktop:membership'),
      },
      { type: 'separator' },
      { role: 'hide' },
      { role: 'hideOthers' },
      { role: 'unhide' },
      { type: 'separator' },
      { role: 'quit' },
    ],
  }
}

function fileMenu(isMac: boolean): Electron.MenuItemConstructorOptions {
  return {
    label: 'File',
    submenu: [
      {
        label: 'Reveal CodeBench Projects',
        click: () => {
          void revealLocalProjectsRoot()
        },
      },
      { type: 'separator' },
      ...(isMac
        ? [{ role: 'close' as const }]
        : [
            {
              label: 'Settings…',
              accelerator: 'CommandOrControl+,',
              click: () => go('desktop:settings'),
            },
            {
              label: updateMenuLabel(),
              click: () => runUpdateAction(),
            },
            { type: 'separator' as const },
            { role: 'quit' as const },
          ]),
    ],
  }
}

function goMenu(): Electron.MenuItemConstructorOptions {
  return {
    label: 'Go',
    submenu: [
      {
        label: 'Home',
        accelerator: 'CommandOrControl+1',
        click: () => go('desktop:home'),
      },
      {
        label: 'Cora',
        accelerator: 'CommandOrControl+2',
        click: () => go('desktop:cora'),
      },
      {
        label: 'CodeBench',
        accelerator: 'CommandOrControl+3',
        click: () => go('desktop:codebench'),
      },
      {
        label: 'Lectures',
        accelerator: 'CommandOrControl+4',
        click: () => go('desktop:lectures'),
      },
      {
        label: 'Notes',
        click: () => go('desktop:notes'),
      },
      {
        label: 'Calendar',
        click: () => go('desktop:calendar'),
      },
      {
        label: 'Quizzes',
        click: () => go('desktop:quizzes'),
      },
      {
        label: 'Messages',
        click: () => go('desktop:messages'),
      },
      { type: 'separator' },
      {
        label: 'Switch Portal',
        accelerator: 'CommandOrControl+Shift+P',
        click: () => go('desktop:welcome'),
      },
      {
        label: 'Sign In…',
        click: () => go('desktop:signin'),
      },
    ],
  }
}

type EditorEditAction = 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll'

async function runEditorEdit(action: EditorEditAction): Promise<void> {
  const win = BrowserWindow.getFocusedWindow()
  if (!win) return
  const handled = await win.webContents.executeJavaScript(
    `typeof window.__ccMonacoEdit === 'function' && window.__ccMonacoEdit(${JSON.stringify(action)})`,
    true,
  )
  if (handled) return
  const page = win.webContents
  if (action === 'selectAll') page.selectAll()
  else if (action === 'undo') page.undo()
  else if (action === 'redo') page.redo()
  else if (action === 'cut') page.cut()
  else if (action === 'copy') page.copy()
  else page.paste()
}

function editItem(
  label: string,
  accelerator: string,
  action: EditorEditAction,
  extra?: Partial<Electron.MenuItemConstructorOptions>,
): Electron.MenuItemConstructorOptions {
  return {
    label,
    accelerator,
    // Show the shortcut in the menu but do not steal the key from Monaco.
    registerAccelerator: false,
    click: () => void runEditorEdit(action),
    ...extra,
  }
}

function editMenu(isMac: boolean): Electron.MenuItemConstructorOptions {
  return {
    label: 'Edit',
    submenu: [
      editItem('Undo', 'CmdOrCtrl+Z', 'undo'),
      editItem('Redo', 'Shift+CmdOrCtrl+Z', 'redo'),
      ...(!isMac
        ? ([editItem('Redo', 'CmdOrCtrl+Y', 'redo', { visible: false })] as Electron.MenuItemConstructorOptions[])
        : []),
      { type: 'separator' },
      editItem('Cut', 'CmdOrCtrl+X', 'cut'),
      editItem('Copy', 'CmdOrCtrl+C', 'copy'),
      editItem('Paste', 'CmdOrCtrl+V', 'paste'),
      ...(isMac
        ? ([
            { role: 'pasteAndMatchStyle' as const },
            { role: 'delete' as const },
            editItem('Select All', 'CmdOrCtrl+A', 'selectAll'),
          ] as Electron.MenuItemConstructorOptions[])
        : ([
            { role: 'delete' as const },
            { type: 'separator' as const },
            editItem('Select All', 'CmdOrCtrl+A', 'selectAll'),
          ] as Electron.MenuItemConstructorOptions[])),
    ],
  }
}

function navigateHistory(offset: -1 | 1) {
  const win = BrowserWindow.getFocusedWindow()
  if (win) navigateWindowHistory(win, offset)
}

function viewMenu(): Electron.MenuItemConstructorOptions {
  const submenu: Electron.MenuItemConstructorOptions[] = [
    { label: 'Back', accelerator: process.platform === 'darwin' ? 'Cmd+[' : 'Alt+Left', click: () => navigateHistory(-1) },
    { label: 'Forward', accelerator: process.platform === 'darwin' ? 'Cmd+]' : 'Alt+Right', click: () => navigateHistory(1) },
    { type: 'separator' },
    { label: 'Refresh Data', accelerator: 'CmdOrCtrl+R', click: () => {
      const win = BrowserWindow.getFocusedWindow()
      if (win && !win.webContents.isCrashed()) win.webContents.send('desktop:refresh-page')
      else if (win) requestWindowReload(win)
    } },
    { label: 'Reload Window…', accelerator: 'CmdOrCtrl+Shift+R', click: () => {
      const win = BrowserWindow.getFocusedWindow()
      if (win) requestWindowReload(win)
    } },
    { type: 'separator' },
    { role: 'resetZoom' },
    { role: 'zoomIn' },
    { role: 'zoomOut' },
    { type: 'separator' },
    { role: 'togglefullscreen' },
  ]
  if (!app.isPackaged) {
    submenu.push({ type: 'separator' }, { role: 'toggleDevTools' })
  }
  return { label: 'View', submenu }
}

function helpMenu(): Electron.MenuItemConstructorOptions {
  return {
    role: 'help',
    submenu: [
      {
        label: 'Help Center',
        click: () => go('desktop:help'),
      },
      {
        label: 'Report a Bug',
        click: () => go('desktop:bug'),
      },
      { type: 'separator' },
      {
        label: 'CourseCollab on the Web',
        click: () => {
          void shell.openExternal(WEB_APP_URL)
        },
      },
    ],
  }
}

export function buildApplicationMenu(): Electron.Menu {
  const isMac = process.platform === 'darwin'
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac ? [courseCollabMenu()] : []),
    fileMenu(isMac),
    editMenu(isMac),
    goMenu(),
    viewMenu(),
    { role: 'windowMenu' },
    helpMenu(),
  ]
  return Menu.buildFromTemplate(template)
}

export function refreshApplicationMenu(): void {
  Menu.setApplicationMenu(buildApplicationMenu())
}

export function installApplicationMenu(_options?: { getMainWindow?: () => BrowserWindow | null }): void {
  refreshApplicationMenu()
  onDesktopUpdateStatusChange(() => refreshApplicationMenu())

  if (process.platform === 'darwin') {
    app.setAboutPanelOptions({
      applicationName: 'CourseCollab',
      applicationVersion: app.getVersion(),
      copyright: 'Copyright © 2026 CourseCollab',
    })
  }
}
