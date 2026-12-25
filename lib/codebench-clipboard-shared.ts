export const CLIPBOARD_MAX_CODE_CHARS = 80_000

/** How often each app pulls the course clipboard so a save on one shows on the others. */
export const CLIPBOARD_SYNC_MS = 8000

export type CodebenchClipboardItem = {
  id: number
  title: string
  language: string
  code: string
  updatedAt: string
}
