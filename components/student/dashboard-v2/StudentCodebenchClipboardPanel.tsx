"use client"

import { useCallback, useEffect, useState } from "react"
import { Check, Circle, ClipboardPaste, Copy, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LightCodeViewer } from "@/components/light-code-viewer"
import { useAppearance } from "@/components/appearance/AppearanceProvider"
import { getCodebenchLanguage, normalizeCodebenchLanguageId } from "@/lib/codebench-languages"
import { CLIPBOARD_SYNC_MS, type CodebenchClipboardItem } from "@/lib/codebench-clipboard-shared"
import { studentApiFetch } from "@/lib/auth"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"
import "@/components/codebench/live-replay-studio.css"

type Props = {
  studentId: string | null
}

export function StudentCodebenchClipboardPanel({ studentId }: Props) {
  const { isDark } = useAppearance()
  const [active, setActive] = useState<CodebenchClipboardItem | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [copyError, setCopyError] = useState(false)
  useEffect(() => {
    if (!studentId) return
    let cancelled = false,
      pending = false
    const abort = new AbortController()
    setActive(null)
    setLoading(true)
    const pull = async () => {
      if (cancelled || pending || document.hidden) return
      pending = true
      try {
        const res = await studentApiFetch(
          `/api/codebench/clipboard?studentId=${encodeURIComponent(studentId)}`,
          { cache: "no-store", signal: AbortSignal.any([abort.signal, AbortSignal.timeout(12000)]) },
        )
        if (!res.ok) throw Error()
        const data = await res.json()
        if (!cancelled) {
          setActive((prev) =>
            JSON.stringify(prev) === JSON.stringify(data.items?.[0] ?? null)
              ? prev
              : (data.items?.[0] ?? null),
          )
          setError(null)
        }
      } catch {
        if (!cancelled) setError("Clipboard offline. Retrying…")
      } finally {
        pending = false
        if (!cancelled) setLoading(false)
      }
    }
    void pull()
    const timer = window.setInterval(pull, CLIPBOARD_SYNC_MS)
    document.addEventListener("visibilitychange", pull)
    return () => {
      cancelled = true
      abort.abort()
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", pull)
    }
  }, [studentId])

  const fileName = active
    ? getCodebenchLanguage(normalizeCodebenchLanguageId(active.language)).fileName
    : "clipboard"
  const lineCount = active?.code ? active.code.split("\n").length : 0

  const copy = async () => {
    if (!active?.code) return
    try {
      await navigator.clipboard.writeText(active.code)
      setCopyError(false)
    } catch {
      setCopyError(true)
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:p-4">
      <header className="cb-head shrink-0">
        <div className="flex items-center gap-3">
          <span className="cb-glyph" data-tone="2">
            <ClipboardPaste size={21} />
          </span>
          <div>
            <h2>Class clipboard</h2>
            <p>Copy the latest code shared by your instructor.</p>
          </div>
        </div>
        <span role="status" className="cb-overline">
          {error || (loading ? "Connecting…" : active ? "Live · Read only" : "Waiting for code")}
        </span>
      </header>
      {copyError && <p role="alert">Copy unavailable. Select the code and use your keyboard to copy it.</p>}
      <div className="live-replay-studio flex min-h-0 flex-1 flex-col">
        <div className="live-replay-studio__shell flex h-full min-h-0 flex-1 flex-col">
          <div className="live-replay-studio__titlebar">
            <div className="live-replay-studio__traffic" aria-hidden>
              <Circle className="live-replay-studio__dot live-replay-studio__dot--close" />
              <Circle className="live-replay-studio__dot live-replay-studio__dot--minimize" />
              <Circle className="live-replay-studio__dot live-replay-studio__dot--maximize" />
            </div>
            <div className="live-replay-studio__tab">
              <Sparkles className="h-3.5 w-3.5 text-[var(--cc-accent)]" />
              <span className="truncate">{active?.title?.trim() || fileName}</span>
            </div>
            <div className="live-replay-studio__titlebar-meta">
              <Button
                type="button"
                size="sm"
                className="h-9 px-3 text-xs"
                disabled={!active?.code}
                onClick={() => void copy()}
              >
                {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy code"}
              </Button>
            </div>
          </div>

          {loading ? (
            <div aria-label="Loading clipboard" className="m-5 h-32 rounded-xl bg-muted animate-pulse" />
          ) : active ? (
            <div className="live-replay-studio__editor-host relative min-h-0 flex-1">
              <div className="absolute inset-0">
                <LightCodeViewer
                  value={active.code}
                  height="100%"
                  language={active.language}
                  theme={isDark ? "dark" : "light"}
                  className="live-replay-studio__cm h-full"
                />
              </div>
            </div>
          ) : (
            <div className="live-replay-studio__empty min-h-0 flex-1">
              <p className="live-replay-studio__empty-title">Ready for class</p>
              <p className="live-replay-studio__empty-copy">Shared snippets appear here automatically.</p>
            </div>
          )}

          <div className="live-replay-studio__statusbar">
            <div className="live-replay-studio__statusbar-meta">
              <span>{active ? fileName : "Waiting"}</span>
              {active ? (
                <>
                  <span className="live-replay-studio__sep">·</span>
                  <span>
                    {lineCount} {lineCount === 1 ? "line" : "lines"}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
