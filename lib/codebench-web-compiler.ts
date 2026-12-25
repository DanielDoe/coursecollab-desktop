import { toast } from "@/lib/app-toast"
import { isDesktopElectronShell } from "@/lib/desktop-notifications"
import {
  detectClientPlatform,
  getDesktopDownload,
} from "@/lib/desktop-downloads"

/** Terminal / dock hint — run only; other CodeBench features work on web. */
export const CODEBENCH_WEB_COMPILER_MESSAGE =
  "Run is desktop-only (no cloud compiler). Editing, Cora, classroom submit, and live sessions work in the browser."

/** Editor banner above the toolbar on web. */
export const CODEBENCH_WEB_COMPILER_BANNER =
  "Compile & run needs the desktop app. You can still edit, use Cora, submit to classroom, and join live sessions here."

export const CODEBENCH_WEB_RUN_BLOCKED_TITLE = "Can't run in the browser"

export const CODEBENCH_WEB_RUN_BLOCKED_DESCRIPTION =
  "The website can't compile or run C++. Use the desktop app on your computer instead."

/** Toast + optional download when a student taps Run on the web app. */
export function notifyCodebenchWebRunBlocked(): void {
  if (typeof window === "undefined") return
  const url = getCodebenchDesktopDownloadUrl()
  toast.info(CODEBENCH_WEB_RUN_BLOCKED_TITLE, {
    description: CODEBENCH_WEB_RUN_BLOCKED_DESCRIPTION,
    duration: 8000,
    action: {
      label: "Download desktop app",
      onClick: () => {
        window.open(url, "_blank", "noopener,noreferrer")
      },
    },
  })
}

export function isCodebenchLocalExecutionAvailable(): boolean {
  if (typeof window === "undefined") return false
  if (isDesktopElectronShell()) return true
  // Vite desktop-shell bridge in local electron/vite dev.
  if (window.location.port !== "5173") return false
  try {
    return (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true
  } catch {
    return false
  }
}

export function getCodebenchDesktopDownloadUrl(): string {
  if (typeof window === "undefined") return "/#downloads"
  try {
    const platform = detectClientPlatform()
    const id = platform.recommendedDownloadId
    if (id) {
      const hit = getDesktopDownload(id)
      if (hit?.url) return hit.url
    }
  } catch {
    /* fall through */
  }
  return "/#downloads"
}
