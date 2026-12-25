"use client"

import { useEffect, useState } from "react"
import { ClipboardList, Copy, Code2, Radio, X } from "lucide-react"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { toast } from "@/lib/app-toast"
import { syntaxCardsForClassroomPrompt } from "@/lib/classroom-syntax-reference"
import { ClassroomQuestionContent } from "@/components/codebench/ClassroomQuestionContent"
import { ClassroomSolutionPanel } from "@/components/codebench/ClassroomSolutionPanel"
import { QuestionMediaDisplay } from "@/components/question-media-display"
import { studentApiFetch } from "@/lib/auth"
import { readClassroomCodeSolution } from "@/lib/classroom-points-student-question-config"
import { parseClassroomSolutionQuestionConfig } from "@/lib/classroom-solution-submission"
import { cn } from "@/lib/utils"

export type StudentClassroomQuestionView = {
  assignmentId?: number
  title: string
  questionText: string
  description?: string | null
  session?: string | null
  isLive?: boolean
  questionConfig?: unknown
}

type Props = {
  open: boolean
  onClose: () => void
  assignment: StudentClassroomQuestionView | null
  /**
   * Sit beside the editor. A full-screen overlay covers Monaco and blocks
   * typing during live classroom, so the IDE docks this panel.
   */
  compact?: boolean
  docked?: boolean
}

export function StudentClassroomQuestionDrawer({ open, onClose, assignment, compact = false, docked = false }: Props) {
  useEffect(() => {
    if (!open || compact) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      const target = event.target
      if (target instanceof HTMLElement && target.closest(".monaco-editor")) return
      onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose, compact])

  const [syntax, setSyntax] = useState(false)
  useEffect(() => setSyntax(false), [assignment?.assignmentId, open])

  const [questionConfigRaw, setQuestionConfigRaw] = useState<unknown>(assignment?.questionConfig ?? null)

  useEffect(() => {
    setQuestionConfigRaw(assignment?.questionConfig ?? null)
  }, [assignment?.assignmentId, assignment?.questionConfig])

  useEffect(() => {
    if (!open || !assignment?.assignmentId) return
    let cancelled = false
    const controller = new AbortController()
    let pending = false
    const load = async () => {
      if (pending || document.hidden) return
      pending = true
      try {
        const res = await studentApiFetch(`/api/classroom-points/submissions/${assignment.assignmentId}`, {
          signal: controller.signal,
        })
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { submission?: { question_config?: unknown } }
        if (!cancelled) setQuestionConfigRaw(data.submission?.question_config ?? null)
      } catch {
        /* keep the last prompt */
      } finally {
        pending = false
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 8000)
    return () => {
      cancelled = true
      controller.abort()
      window.clearInterval(timer)
    }
  }, [assignment?.assignmentId, open])

  const questionConfig = questionConfigRaw ? parseClassroomSolutionQuestionConfig(questionConfigRaw) : null
  const solution = readClassroomCodeSolution(questionConfigRaw)

  if (!open || !assignment) return null

  const hasSyntax = syntaxCardsForClassroomPrompt(assignment.title, assignment.questionText).length > 0
  const showSyntax = syntax && hasSyntax
  const prompt = assignment.questionText
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt)
      toast.success("Question copied")
    } catch {
      toast.error("Couldn’t copy the question", "Select the text and copy it manually.")
    }
  }
  const panel = (
    <aside
      aria-label="Classroom question"
      className={cn(
        "flex min-h-0 flex-col bg-[var(--card)] text-[var(--cc-text,var(--foreground))]",
        compact ? "h-full w-full overflow-hidden pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]" : docked
          ? "h-full w-[min(24rem,39%)] shrink-0 overflow-hidden border-l border-[var(--border)]"
          : "fixed right-0 top-16 z-[40] h-[calc(100vh-4rem)] w-[min(100%,22rem)] shadow-2xl sm:w-[min(100%,28rem)]",
      )}
    >
      <header className="shrink-0 border-b px-4 pb-3 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs font-medium">
            {assignment.isLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-1 text-emerald-800 dark:text-emerald-300">
                <Radio size={14} />
                Live
              </span>
            ) : (
              <span>Assignment</span>
            )}
            <span className="truncate text-muted-foreground">{assignment.session}</span>
          </div>
          <div className="flex shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={!prompt.trim()}
              onClick={copyPrompt}
              aria-label="Copy question"
              title="Copy question"
              className="size-9 rounded-xl"
            >
              <Copy size={16} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9 rounded-xl"
              aria-label="Close question"
              onClick={onClose}
            >
              <X size={18} />
            </Button>
          </div>
        </div>
        <h2 className="mt-1 max-h-[12dvh] overflow-auto text-lg font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]">
          {assignment.title}
        </h2>
        {hasSyntax && (
          <div className="mt-3 flex rounded-xl bg-[var(--muted)] p-1" role="group" aria-label="Question view">
            {[false, true].map((isSyntax) => {
              const Icon = isSyntax ? Code2 : ClipboardList
              return (
                <button
                  key={String(isSyntax)}
                  type="button"
                  aria-pressed={isSyntax === showSyntax}
                  onClick={() => setSyntax(isSyntax)}
                  className="flex min-h-9 flex-1 items-center justify-center gap-2 rounded-lg text-xs font-semibold text-[var(--cc-text-secondary)] aria-pressed:bg-[var(--card)] aria-pressed:text-[var(--cc-text)] aria-pressed:shadow-sm"
                >
                  <Icon size={15} />
                  {isSyntax ? "Syntax" : "Problem"}
                </button>
              )
            })}
          </div>
        )}
      </header>

      <div
        key={String(showSyntax)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 [overflow-wrap:anywhere]"
      >
        {showSyntax ? (
          <ClassroomQuestionContent title={assignment.title} questionText={prompt} syntaxOnly />
        ) : (
          <div className="space-y-4">
            {questionConfig?.question_media ? (
              <QuestionMediaDisplay question={questionConfig} size="medium" />
            ) : null}

            <ClassroomQuestionContent title={assignment.title} questionText={assignment.questionText} />

            <ClassroomSolutionPanel
              mode="student"
              available={solution.available}
              unlocked={solution.unlocked}
              code={solution.code}
            />

            {assignment.description && assignment.description.trim() !== assignment.questionText.trim() ? (
              <div className="rounded-lg border border-dashed border-[var(--border)] p-3">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--cc-text-secondary,var(--cc-text-muted))]">
                  More details
                </p>
                <p className="whitespace-pre-wrap text-sm text-[var(--cc-text-secondary,var(--cc-text))]">
                  {assignment.description}
                </p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </aside>
  )
  if (!compact) return panel
  return (
    <Sheet open onOpenChange={(value) => { if (!value) onClose() }}>
      <SheetContent aria-describedby={undefined} showCloseButton={false} className="z-[90] h-dvh w-full gap-0 p-0 sm:max-w-md">
        <SheetTitle className="sr-only">{assignment.title}</SheetTitle>
        {panel}
      </SheetContent>
    </Sheet>
  )
}
