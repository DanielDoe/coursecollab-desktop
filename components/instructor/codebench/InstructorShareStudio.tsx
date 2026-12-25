"use client"

import { Circle, Loader2, Send, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LightCodeViewer } from "@/components/light-code-viewer"
import { useAppearance } from "@/components/appearance/AppearanceProvider"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { getCodebenchLanguage, CODEBENCH_LANGUAGES, normalizeCodebenchLanguageId } from "@/lib/codebench-languages"
import { cn } from "@/lib/utils"
import "@/components/codebench/live-replay-studio.css"

type Props = {
  code: string
  language: string
  onCodeChange: (value: string) => void
  onLanguageChange: (value: string) => void
  sharing: boolean
  sessionClosed: boolean
  onShare: () => void
  className?: string
}

function fileNameForLanguage(language: string) {
  return getCodebenchLanguage(normalizeCodebenchLanguageId(language)).fileName
}

export function InstructorShareStudio({
  code,
  language,
  onCodeChange,
  onLanguageChange,
  sharing,
  sessionClosed,
  onShare,
  className,
}: Props) {
  const { isDark } = useAppearance()
  const lineCount = code ? code.split("\n").length : 0
  const canShare = !sharing && !sessionClosed && code.trim().length > 0

  return (
    <div className={cn("flex h-full min-h-0 flex-1 flex-col", className)}>
      <div className="mb-3 flex shrink-0 flex-wrap items-start justify-between gap-2">
        <div>
          <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Instructor</p>
          <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
            Your example · joined students can accept or decline
          </p>
        </div>
        <Badge variant="outline" className="text-[10px]">
          {sessionClosed ? "Closed" : "Live"}
        </Badge>
      </div>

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
              <span className="truncate">{fileNameForLanguage(language)}</span>
            </div>
            <div className="live-replay-studio__titlebar-meta">
              <select
                aria-label="Language"
                value={language}
                onChange={(event) => onLanguageChange(event.target.value)}
                className="live-replay-studio__lang-badge h-8 rounded-md border bg-[var(--card)] px-2 text-[11px] text-[var(--cc-text)]"
              >
                {CODEBENCH_LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <div className="live-replay-studio__actions">
                <Button
                  type="button"
                  size="sm"
                  className="h-8 shrink-0 px-2.5 text-[11px]"
                  disabled={!canShare}
                  onClick={onShare}
                >
                  {sharing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1 h-3.5 w-3.5" />}
                  {sharing ? "Sharing…" : "Share with class"}
                </Button>
              </div>
            </div>
          </div>

          <div className="live-replay-studio__editor-host relative min-h-0 flex-1">
            <div className="absolute inset-0">
              {!code ? (
                <p className="pointer-events-none absolute left-14 top-3 z-10 text-xs text-[var(--cc-text-muted)]">
                  Paste or write the code students should run
                </p>
              ) : null}
              <LightCodeViewer
                value={code}
                height="100%"
                language={language}
                theme={isDark ? "dark" : "light"}
                className="live-replay-studio__cm h-full"
                editable={!sessionClosed}
                onChange={onCodeChange}
              />
            </div>
          </div>

          <div className="live-replay-studio__statusbar">
            <div className="live-replay-studio__statusbar-meta">
              <span>{code.trim() ? "Instructor example" : "Ready to share with students who joined"}</span>
              {lineCount > 0 ? (
                <>
                  <span className="live-replay-studio__sep">·</span>
                  <span>
                    {lineCount} {lineCount === 1 ? "line" : "lines"}
                  </span>
                  <span className="live-replay-studio__sep">·</span>
                  <span>{code.length} chars</span>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
