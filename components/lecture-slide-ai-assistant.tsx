"use client"


import { studentApiFetch } from "@/lib/auth"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  Bot,
  Camera,
  Copy,
  FileText,
  Loader2,
  ScanText,
  Sparkles,
  User,
  X,
} from "lucide-react"
import { CoraBotMark } from "@/components/cora/CoraBotMark"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import dynamic from "next/dynamic"
import {
  actionNeedsSlideCapture,
  captureFullSlideForAi,
  captureSlideRegion,
} from "@/lib/capture-slide-region"
import { CORA_NAME } from "@/lib/cora/constants"
import { cn } from "@/lib/utils"
import type { LectureAiAction } from "@/lib/lecture-ai-assistant-prompt"

const LectureAiMarkdown = dynamic(() => import("@/components/lecture-ai-markdown").then(m => m.LectureAiMarkdown),
  { loading: () => <span role="status">Formatting answer…</span> })

type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  screenshotPreview?: string | null
  noteId?: number
}

type LectureSlideAiAssistantProps = {
  lectureId: number
  lectureTitle?: string
  studentRosterId: string | null
  captureTargetRef: React.RefObject<HTMLElement | null>
  slideNumber: number
  onSlideNumberChange: (n: number) => void
  /** Read the viewer's current page when opening the assistant (PDF iframe / legacy slides). */
  getPageCount?: () => number
  resolveActiveSlideNumber?: () => number
  /** Scroll the lecture viewer to a page when the student edits PDF page in the assistant. */
  onRequestViewerPage?: (page: number) => void
}

type SavedTurn = { id: number; threadId: string | null; question: string; aiResponse: string; screenshotUrl?: string; slideNumber: number }

function createThreadId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `thread-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

export function LectureSlideAiAssistant({
  lectureId,
  lectureTitle,
  studentRosterId,
  captureTargetRef,
  slideNumber,
  onSlideNumberChange,
  getPageCount,
  resolveActiveSlideNumber,
  onRequestViewerPage,
}: LectureSlideAiAssistantProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [statusLine, setStatusLine] = useState<string | null>(null)
  const [question, setQuestion] = useState("")
  const [pendingScreenshot, setPendingScreenshot] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [remaining, setRemaining] = useState<number | null>(null)
  const [threadId, setThreadId] = useState(createThreadId)
  const [turns, setTurns] = useState<SavedTurn[]>([])
  const [historyError, setHistoryError] = useState(false)
  const [unsaved, setUnsaved] = useState(false)
  const historyLoaded = useRef(false)
  const historyRequest = useRef(false)
  const lastSlide = useRef<number | null>(null)
  const conversations = new Map<string, string>()
  for (const turn of turns) {
    const key = turn.threadId || "legacy"
    conversations.set(key, `P${turn.slideNumber} · ${turn.question.slice(0, 42)}`)
  }
  const selectThread = useCallback((id: string, rows: SavedTurn[]) => {
    const saved = rows.filter(row => (row.threadId || "legacy") === id)
    setThreadId(id)
    lastSlide.current = saved[0]?.slideNumber ?? null
    setQuestion("")
    setPendingScreenshot(null)
    setUnsaved(false)
    setMessages(saved.reverse().flatMap<ChatMessage>(row => [
      { id: "u-" + row.id, role: "user", content: row.question, screenshotPreview: row.screenshotUrl },
      { id: "a-" + row.id, role: "assistant", content: row.aiResponse, noteId: row.id },
    ]))
  }, [])
  const chatEndRef = useRef<HTMLDivElement>(null)
  const isEditingPageRef = useRef(false)
  const manualPageRef = useRef<number | null>(null)
  const [pageDraft, setPageDraft] = useState(String(slideNumber))

  useEffect(() => {
    if (!isEditingPageRef.current) {
      setPageDraft(String(slideNumber))
    }
  }, [slideNumber])

  const syncSlideNumberFromViewer = useCallback(() => {
    if (isEditingPageRef.current) return slideNumber
    const page = resolveActiveSlideNumber?.()
    if (page != null && page >= 1) {
      manualPageRef.current = null
      onSlideNumberChange(page)
      return page
    }
    return slideNumber
  }, [resolveActiveSlideNumber, onSlideNumberChange, slideNumber])

  const getEffectiveSlideNumber = useCallback(() => {
    if (manualPageRef.current != null && manualPageRef.current >= 1) {
      return manualPageRef.current
    }
    return slideNumber
  }, [slideNumber])

  const commitPageDraft = useCallback(() => {
    const next = Math.min(getPageCount?.() || slideNumber, Math.max(1, Number.parseInt(pageDraft, 10) || 1))
    isEditingPageRef.current = false
    manualPageRef.current = next
    setPageDraft(String(next))
    onSlideNumberChange(next)
    onRequestViewerPage?.(next)
  }, [pageDraft, onSlideNumberChange, onRequestViewerPage, getPageCount, slideNumber])

  const openAssistant = useCallback(() => {
    syncSlideNumberFromViewer()
    setOpen(true)
  }, [syncSlideNumberFromViewer])

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) syncSlideNumberFromViewer()
      setOpen(next)
    },
    [syncSlideNumberFromViewer],
  )

  const scrollToBottom = useCallback(() => {
    const log = chatEndRef.current?.closest('[role="log"]')
    if (log) log.scrollTop = 0
  }, [])

  const loadThreadHistory = useCallback(async () => {
    if (!studentRosterId || historyRequest.current || historyLoaded.current) return
    historyRequest.current = true
    setLoadingHistory(true)
    setHistoryError(false)
    try {
      const q = new URLSearchParams({ studentId: studentRosterId, lectureId: String(lectureId) })
      const res = await studentApiFetch(`/api/student/lecture-notes?${q}`, { cache: "reload" })
      if (!res.ok) throw new Error("Could not load history")
      const rows: SavedTurn[] = (await res.json()).notes
      setTurns(rows)
      if (rows.length) selectThread(rows[0].threadId || "legacy", rows)
      historyLoaded.current = true
    } catch {
      setHistoryError(true)
    } finally {
      historyRequest.current = false
      setLoadingHistory(false)
    }
  }, [studentRosterId, lectureId, selectThread])

  useEffect(() => {
    if (open) {
      void loadThreadHistory()
      scrollToBottom()
    }
  }, [open, loadThreadHistory, scrollToBottom])

  useEffect(() => {
    if (open) scrollToBottom()
  }, [messages, open, scrollToBottom])

  /** Dev-only: ?aiPreview=1 loads sample messages to verify mobile chat layout */
  useEffect(() => {
    if (!open || messages.length > 0) return
    if (process.env.NODE_ENV !== "development") return
    if (typeof window === "undefined") return
    if (new URLSearchParams(window.location.search).get("aiPreview") !== "1") return
    setMessages([
      {
        id: "preview-u",
        role: "user",
        content: "Explain this slide",
      },
      {
        id: "preview-a",
        role: "assistant",
        content:
          "## Key idea\n\nOhm's law relates **voltage**, **current**, and **resistance**:\n\n- $V = I \\times R$\n- Use SI units: volts, amps, ohms\n\n> Review the circuit diagram on the slide for the worked example.\n\n```text\nV = I * R\nI = V / R\nR = V / I\n```",
      },
    ])
  }, [open, messages.length])

  const resolveSlideScreenshot = async (
    action: LectureAiAction,
    existing: string | null,
    pageNumber: number,
  ): Promise<{ screenshot: string | null; slideText: string | null }> => {
    if (existing?.startsWith("data:image/")) {
      return { screenshot: existing, slideText: null }
    }
    if (lastSlide.current === pageNumber && !actionNeedsSlideCapture(action, messages.length) && action !== "screenshot_region") {
      return { screenshot: null, slideText: null }
    }

    setStatusLine("Capturing current slide…")
    const el = captureTargetRef.current
    const captured = await captureFullSlideForAi(el, {
      lectureId,
      studentRosterId: studentRosterId!,
      slideNumber: pageNumber,
    })
    setStatusLine(null)

    if (!captured.dataUrl && (action === "explain_slide" || action === "summarize_slide")) {
      return { screenshot: null, slideText: captured.slideText }
    }

    return { screenshot: captured.dataUrl, slideText: captured.slideText }
  }

  const ask = async (action: LectureAiAction, customQuestion?: string) => {
    if (!studentRosterId) {
      toast({ title: "Sign in required", variant: "destructive" })
      return
    }

    if (loading || loadingHistory) return
    const q = (customQuestion ?? question).trim()
    if (action === "custom" && !q) {
      toast({ title: "Enter a question first", variant: "destructive" })
      return
    }

    const selectedText =
      action === "explain_selection" ? (q || window.getSelection()?.toString().trim() || "") : ""
    if (action === "explain_selection" && !selectedText) {
      toast({ title: "Paste a passage in the question box, then choose Selection." })
      return
    }

    const userLabel =
      q ||
      (action === "explain_slide"
        ? "Explain this slide"
        : action === "summarize_slide"
          ? "Summarize this slide"
          : action === "explain_selection"
            ? selectedText
              ? `Explain: "${selectedText.slice(0, 80)}${selectedText.length > 80 ? "…" : ""}"`
              : "Explain selected text"
            : action === "screenshot_region"
              ? "Explain captured region"
              : "Question")

    setLoading(true)

    const activeSlideNumber = getEffectiveSlideNumber()
    if (activeSlideNumber !== slideNumber) {
      onSlideNumberChange(activeSlideNumber)
    }

    const { screenshot, slideText } = await resolveSlideScreenshot(
      action,
      pendingScreenshot,
      activeSlideNumber,
    ).catch(() => ({ screenshot: null, slideText: null }))

    if (
      (action === "explain_slide" || action === "summarize_slide") &&
      !screenshot &&
      !pendingScreenshot &&
      !slideText?.trim()
    ) {
      toast({
        title: "Screenshot unavailable",
        description:
          "Could not capture this slide. Check your PDF page number, or describe what you see in a custom question.",
        variant: "destructive",
      })
      setLoading(false)
      setStatusLine(null)
      return
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: "user",
        content: userLabel,
        screenshotPreview: screenshot ?? pendingScreenshot,
      },
    ])
    setQuestion("")
    setStatusLine("Thinking…")

    const history = messages
      .filter((m, i) => !m.content.startsWith("⚠️") && !messages[i + 1]?.content.startsWith("⚠️"))
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }))

    try {
      const res = await studentApiFetch(`/api/student/lectures/${lectureId}/ai-assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentRosterId,
          action,
          question: q,
          slideNumber: activeSlideNumber,
          slideText: slideText || undefined,
          selectedText: selectedText || undefined,
          screenshotBase64: screenshot || pendingScreenshot || undefined,
          lectureTitle,
          threadId,
          history,
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok || data.isConfigured === false || !data.response?.trim()) {
        throw new Error(data.error || data.response || "Cora could not answer. Try again.")
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.response || "No response",
          noteId: data.noteId ?? undefined,
        },
      ])
      lastSlide.current = activeSlideNumber
      historyLoaded.current = true
      if (data.noteId) {
        setTurns(prev => [{ id: data.noteId, threadId, question: userLabel, aiResponse: data.response,
          slideNumber: activeSlideNumber, screenshotUrl: data.screenshotUrl }, ...prev])
      } else setUnsaved(true)
      if (typeof data.remainingToday === "number") setRemaining(data.remainingToday)
      setPendingScreenshot(null)
    } catch (err: unknown) {
      setQuestion(q)
      const msg = err instanceof Error ? err.message : "Something went wrong"
      toast({ title: CORA_NAME, description: msg, variant: "destructive" })
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: "assistant", content: `⚠️ ${msg}` },
      ])
    } finally {
      setLoading(false)
      setStatusLine(null)
    }
  }

  const startRegionCapture = () => {
    const el = captureTargetRef.current
    if (!el) {
      toast({ title: "Viewer not ready", variant: "destructive" })
      return
    }
    setOpen(false)
    setCapturing(true)
  }

  const handleRegionCaptureComplete = async (region: {
    x: number
    y: number
    width: number
    height: number
  }) => {
    setCapturing(false)
    const el = captureTargetRef.current
    if (!el) {
      setOpen(true)
      return
    }
    const result = await captureSlideRegion(el, region, {
      lectureId,
      studentRosterId: studentRosterId!,
      slideNumber: getEffectiveSlideNumber(),
    })
    if (result.ok) {
      setPendingScreenshot(result.dataUrl)
      toast({ title: "Region captured", description: "Tap Explain capture or ask a follow-up." })
    } else {
      toast({
        title: "Screenshot unavailable",
        description:
          "Screenshot unavailable. Please use Explain Current Slide or describe the diagram.",
        variant: "destructive",
      })
    }
    setOpen(true)
  }

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast({ title: "Copied to clipboard" })
    } catch {
      toast({ title: "Copy failed", variant: "destructive" })
    }
  }

  const startNewThread = () => {
    selectThread(createThreadId(), [])
    historyLoaded.current = true
    toast({ title: "New conversation started" })
  }

  if (!studentRosterId) return null

  return (
    <>
      {capturing && captureTargetRef.current ? (
        <RegionCaptureOverlay
          target={captureTargetRef.current}
          onCancel={() => {
            setCapturing(false)
            setOpen(true)
          }}
          onComplete={handleRegionCaptureComplete}
        />
      ) : null}

      <Button
        type="button"
        size="lg"
        onClick={openAssistant}
        className={cn(
          "fixed bottom-4 right-4 z-[86] h-11 gap-2 rounded-full px-4 sm:bottom-5 sm:right-5 sm:h-12",
          "bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/30",
          "border-2 border-white/90 dark:border-white/20",
          "transition-transform hover:scale-105",
          (open || capturing) && "pointer-events-none scale-0 opacity-0",
        )}
        aria-label={`Open ${CORA_NAME}`}
        aria-hidden={open || capturing}
        tabIndex={open || capturing ? -1 : 0}
      >
        <Sparkles className="size-4" /> Ask Cora
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          onOpenAutoFocus={event => event.preventDefault()}
          showCloseButton={false}
          className={cn(
            "lecture-ai-dialog z-[60] grid w-full max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden border-0 bg-white p-0 shadow-2xl dark:bg-[#141417]",
            "max-sm:top-0 max-sm:left-0 max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-none max-sm:rounded-none",
            "sm:h-[min(94dvh,780px)] sm:w-[calc(100vw-1rem)] sm:max-w-2xl sm:rounded-3xl",
          )}
        >
          <div className="relative shrink-0 min-w-0">
            <button type="button" aria-label="Close" onClick={() => setOpen(false)}
              className="absolute right-2 top-2 grid size-10 place-items-center rounded-full text-slate-700 hover:bg-black/5 dark:text-zinc-100 dark:hover:bg-white/10">
              <X className="size-5" />
            </button>
            <div className="border-b border-[var(--border)] bg-[var(--card)] px-4 py-3 pr-12 sm:px-6 sm:py-4 sm:pr-14">
              <DialogHeader className="space-y-1 text-left">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                  <CoraBotMark size="xs" />{CORA_NAME}
                  <span className="rounded-full bg-[var(--cc-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--cc-accent)] dark:text-violet-300">Study tutor · Slide {slideNumber}</span>
                </DialogTitle>
                <DialogDescription className="truncate text-xs text-slate-600 dark:text-zinc-300">
                  {lectureTitle || "Lecture"}{remaining != null && ` · ${remaining} questions left today`}
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="grid grid-cols-4 gap-1.5 border-b border-slate-200/80 bg-slate-50/80 px-2 py-2 dark:border-white/[0.08] dark:bg-white/[0.02] sm:grid-cols-4 sm:gap-2 sm:px-4 sm:py-3">
              <QuickAction icon={FileText} label="Explain slide" shortLabel="Explain" disabled={loading || loadingHistory} onClick={() => ask("explain_slide")} />
              <QuickAction icon={Bot} label="Summarize" shortLabel="Summary" disabled={loading || loadingHistory} onClick={() => ask("summarize_slide")} />
              <QuickAction icon={ScanText} label="Selection" shortLabel="Select" disabled={loading || loadingHistory} onClick={() => ask("explain_selection")} />
              <QuickAction icon={Camera} label="Capture" shortLabel="Capture" disabled={loading || loadingHistory} onClick={startRegionCapture} />
              {pendingScreenshot ? (
                <QuickAction
                  icon={Sparkles}
                  label="Explain capture"
                  shortLabel="Explain"
                  disabled={loading || loadingHistory}
                  onClick={() => ask("screenshot_region")}
                  active
                  className="col-span-4"
                />
              ) : null}
            </div>

            {pendingScreenshot ? (
              <div className="relative mx-3 mb-2 mt-2 shrink-0 overflow-hidden rounded-xl border border-primary/25 shadow-sm dark:border-primary/35 sm:mx-4 sm:mb-3 sm:mt-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendingScreenshot}
                  alt="Captured region"
                  className="max-h-32 w-full bg-slate-100 object-contain dark:bg-slate-900"
                />
                <button
                  type="button"
                  className="absolute right-2 top-2 rounded-full bg-black/55 p-1.5 text-white hover:bg-black/70"
                  onClick={() => setPendingScreenshot(null)}
                  aria-label="Remove screenshot"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          <div role="log" aria-label="Cora conversation" className={cn("min-h-0 min-w-0 overflow-y-auto overscroll-contain bg-white dark:bg-[#141417]", messages.length > 0 && "flex flex-col-reverse")}>
            <div className="shrink-0 space-y-3 px-3 py-3 sm:space-y-4 sm:px-4 sm:py-4">
              {historyError && <button className="underline" onClick={loadThreadHistory}>History unavailable. Retry</button>}
              {unsaved && <p role="alert">This chat has unsaved replies. Copy them before leaving.</p>}
              {loadingHistory && messages.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-600 dark:text-zinc-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading conversation…
                </div>
              ) : messages.length === 0 ? (
                <div className="mx-auto max-w-md px-1 py-4 sm:py-7">
                  <h3 className="text-xl font-semibold tracking-tight text-foreground">What would you like to understand?</h3>
                  <p className="mb-4 mt-1 text-sm text-slate-600 dark:text-zinc-300">Choose a starting point or ask in your own words.</p>
                  {["Walk me through this slide step by step", "Show me a real-world example", "Quiz me with one question at a time"].map(prompt =>
                    <button key={prompt} onClick={() => setQuestion(prompt)}
                      className="mb-2 flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-3 text-left text-sm text-foreground hover:border-[var(--cc-accent)]">
                      <Sparkles className="size-4 shrink-0 text-[var(--cc-accent)]" />{prompt}
                    </button>)}
                </div>
              ) : (
                messages.map((m) => (
                  <ChatBubble key={m.id} message={m} onCopy={copyText} />
                ))
              )}
              {(loading || statusLine) && (
                <div role="status" className="flex items-center gap-2 text-sm text-slate-600 dark:text-zinc-300">
                  <Loader2 className="size-4 animate-spin" />{statusLine === "Thinking…" ? "Preparing your explanation…" : statusLine || "Reading the slide…"}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>

          <div className="shrink-0 border-t border-slate-200/80 bg-white px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-white/[0.08] dark:bg-[#141417] sm:px-4 sm:py-3">
            <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <label htmlFor="ai-slide-page" className="shrink-0 text-[11px] font-medium text-slate-600 dark:text-zinc-300 sm:text-xs">
                  <span className="sm:hidden">Page</span>
                  <span className="hidden sm:inline">PDF page</span>
                </label>
                <Input
                  id="ai-slide-page"
                  type="number"
                  min={1}
                  className="h-9 w-14 rounded-lg sm:w-16"
                  value={pageDraft}
                  onFocus={() => {
                    isEditingPageRef.current = true
                  }}
                  onChange={(e) => {
                    isEditingPageRef.current = true
                    setPageDraft(e.target.value)
                  }}
                  onBlur={() => {
                    commitPageDraft()
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      commitPageDraft()
                    }
                  }}
                />
              </div>
              {conversations.size > 0 && <select aria-label="Chat history" value={threadId}
                disabled={loading || loadingHistory}
                onChange={e => selectThread(e.target.value, turns)}
                className="h-9 min-w-0 flex-1 rounded-lg border bg-[var(--card)] px-2 text-xs text-foreground">
                {!conversations.has(threadId) && <option value={threadId}>New chat</option>}
                {Array.from(conversations, ([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 shrink-0 px-2 text-[11px] text-slate-600 dark:text-zinc-300 sm:text-xs"
                disabled={loading || loadingHistory}
                onClick={startNewThread}
              >
                <span className="sm:hidden">New chat</span>
                <span className="hidden sm:inline">New conversation</span>
              </Button>
            </div>
            <div className="flex items-end gap-1 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1.5 focus-within:border-[var(--cc-accent)]">
              <Textarea
                aria-label="Ask Cora"
                placeholder={messages.length ? "Ask a follow-up…" : "Ask about this slide or paste a passage…"}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={2}
                className="min-h-11 min-w-0 flex-1 resize-none border-0 placeholder:text-slate-500 dark:placeholder:text-zinc-400 bg-transparent px-2 text-base shadow-none focus-visible:ring-0 sm:text-sm"
                disabled={loading || loadingHistory}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    if (!loading) void ask("custom")
                  }
                }}
              />
              <Button
                type="button"
                className="h-11 shrink-0 rounded-xl bg-primary px-4 hover:bg-primary/90"
                disabled={loading || loadingHistory || !question.trim()}
                onClick={() => ask("custom")}
              >
                Send
              </Button>
            </div>
            <p className="mt-1.5 text-center text-[11px] text-slate-600 dark:text-zinc-400">Chats save to AI Notes. Instructors see slide and topic counts.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function ChatBubble({
  message,
  onCopy,
}: {
  message: ChatMessage
  onCopy: (text: string) => void
}) {
  const isUser = message.role === "user"
  const isError = message.content.startsWith("⚠️")

  return (
    <div className={cn("flex w-full min-w-0 gap-2 sm:gap-2.5", isUser ? "flex-row-reverse" : "flex-row")}>
      {isUser ? (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground sm:mt-0 sm:h-8 sm:w-8">
          <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      ) : (
        <CoraBotMark size="xs" className="mt-0.5 shrink-0 sm:mt-0" />
      )}
      <div
        className={cn(
          "min-w-0 max-w-[calc(100%-2rem)] flex-1 rounded-2xl px-3 py-2 shadow-sm [overflow-wrap:anywhere] [word-break:break-word] sm:max-w-[85%] sm:px-3.5 sm:py-2.5",
          isUser
            ? "rounded-tr-md bg-primary text-primary-foreground"
            : isError
              ? "rounded-tl-md border border-red-200/80 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200"
              : "rounded-tl-md border border-slate-200/80 bg-white dark:border-white/10 dark:bg-white/[0.04]",
        )}
      >
        {message.screenshotPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={message.screenshotPreview}
            alt="Slide context"
            className="mb-2 max-h-24 w-full rounded-lg border border-white/20 object-contain bg-black/5"
          />
        ) : null}
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
        ) : isError ? (
          <p className="text-sm">{message.content}</p>
        ) : (
          <LectureAiMarkdown content={message.content} />
        )}
        {!isUser && !isError ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 h-7 gap-1 px-2 text-xs text-slate-600 dark:text-zinc-300 hover:text-primary"
            onClick={() => onCopy(message.content)}
          >
            <Copy className="h-3 w-3" />
            Copy
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function QuickAction({
  icon: Icon,
  label,
  shortLabel,
  onClick,
  disabled,
  active,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  shortLabel?: string
  onClick: () => void
  disabled?: boolean
  active?: boolean
  className?: string
}) {
  const mobileLabel = shortLabel ?? label
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex w-full min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-[10px] font-medium leading-tight transition-all sm:min-h-0 sm:w-auto sm:shrink-0 sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-3 sm:py-2 sm:text-xs",
        active
          ? "border-primary/50 bg-primary/10 text-primary shadow-sm dark:border-primary/40 dark:bg-primary/15 dark:text-primary"
          : "border-slate-200/80 bg-white text-slate-700 hover:border-primary/30 hover:bg-primary/5 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-primary/40",
        disabled && "opacity-50",
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0 text-primary dark:text-violet-300 sm:h-3.5 sm:w-3.5" />
      <span className="max-w-full truncate sm:hidden">{mobileLabel}</span>
      <span className="hidden max-w-full truncate sm:inline">{label}</span>
    </button>
  )
}

function RegionCaptureOverlay({
  target,
  onCancel,
  onComplete,
}: {
  target: HTMLElement
  onCancel: () => void
  onComplete: (region: { x: number; y: number; width: number; height: number }) => void
}) {
  const [dragging, setDragging] = useState(false)
  const [start, setStart] = useState<{ x: number; y: number } | null>(null)
  const [rect, setRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null)

  const getBounds = useCallback(() => target.getBoundingClientRect(), [target])

  const onPointerDown = (e: React.PointerEvent) => {
    const b = getBounds()
    const x = e.clientX - b.left
    const y = e.clientY - b.top
    setStart({ x, y })
    setRect({ x, y, width: 0, height: 0 })
    setDragging(true)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || !start) return
    const b = getBounds()
    const cx = e.clientX - b.left
    const cy = e.clientY - b.top
    setRect({
      x: Math.min(start.x, cx),
      y: Math.min(start.y, cy),
      width: Math.abs(cx - start.x),
      height: Math.abs(cy - start.y),
    })
  }

  const onPointerUp = () => {
    setDragging(false)
    if (rect && rect.width > 12 && rect.height > 12) {
      onComplete(rect)
    }
  }

  const b = getBounds()

  return (
    <div className="fixed inset-0 z-[100]">
      <div
        className="pointer-events-none absolute border-2 border-dashed border-primary/70"
        style={{ left: b.left, top: b.top, width: b.width, height: b.height }}
      />
      <div
        className="absolute cursor-crosshair bg-black/45"
        style={{ left: b.left, top: b.top, width: b.width, height: b.height }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        {rect && rect.width > 0 ? (
          <div
            className="pointer-events-none absolute border-2 border-primary bg-primary/15"
            style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
          />
        ) : null}
      </div>
      <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 flex w-[min(calc(100%-1.5rem),20rem)] -translate-x-1/2 flex-col gap-2 sm:w-auto sm:max-w-none sm:flex-row">
        <Button variant="secondary" className="w-full sm:w-auto" onClick={onCancel}>
          Cancel
        </Button>
        {rect && rect.width > 12 ? (
          <Button className="w-full bg-primary hover:bg-primary/90 shadow-purple sm:w-auto" onClick={() => onComplete(rect)}>
            Use selection
          </Button>
        ) : (
          <span className="rounded-lg bg-black/75 px-3 py-2 text-center text-xs text-white sm:text-sm">
            Drag to select a region on the slide
          </span>
        )}
      </div>
    </div>
  )
}
