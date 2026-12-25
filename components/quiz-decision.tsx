"use client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { AlertCircle, Clock, CheckCircle2 } from "lucide-react"
import { getContinueLaterDialogBody, getContinueLaterDialogTitle } from "@/lib/quiz-resume-utils"

export type QuizDecisionMode = "exit" | "later" | "submit" | null
export function QuizDecision({mode, answered, total, queued, deadline, submitting, onCancel, onConfirm}: {
  mode: QuizDecisionMode
  answered: number
  total: number
  queued: number
  deadline?: Parameters<typeof getContinueLaterDialogTitle>[0]
  submitting: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const showContinueLaterWarningDialog = mode === "later"
  const showExitDialog = mode === "exit"
  const unansweredCount = total - answered
  const continueLaterDialogCopy = getContinueLaterDialogBody(deadline)
  return (
    <Dialog open={mode !== null} onOpenChange={open => { if (!open) onCancel() }}>
          <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-auto rounded-2xl border-[var(--border)] bg-[var(--card)] p-5 text-[var(--foreground)] sm:max-w-md sm:p-6">
            <DialogHeader className="text-left">
              <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-[var(--muted)] text-[var(--cc-accent)]">
                {showContinueLaterWarningDialog ? <Clock /> : showExitDialog ? <AlertCircle /> : <CheckCircle2 />}
              </div>
              <DialogTitle>{showContinueLaterWarningDialog ? getContinueLaterDialogTitle(deadline) : showExitDialog ? "Submit and exit?" : "Submit quiz?"}</DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">
                {showContinueLaterWarningDialog ? <>{continueLaterDialogCopy.lead} <strong>{continueLaterDialogCopy.emphasis}</strong> {continueLaterDialogCopy.footer}</> :
                  "Submitting ends this attempt. You won’t be able to change your answers afterward."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 rounded-xl bg-[var(--muted)] p-4 text-sm">
              <div className="flex justify-between gap-2 font-medium"><span>Answered</span><span>{answered} of {total}</span></div>
              <progress className="block h-2 w-full accent-[var(--cc-accent)]" value={answered} max={total} aria-label="Questions answered" />
              {unansweredCount > 0 && <p className="text-sm font-medium text-amber-800 dark:text-amber-300">{unansweredCount} unanswered</p>}
              {queued > 0 && <p role="status">Some answers are waiting to sync. Check your connection before leaving.</p>}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="outline" className="h-11 rounded-xl" onClick={onCancel}>{showContinueLaterWarningDialog ? "Stay on quiz" : "Keep reviewing"}</Button>
              <Button variant={showExitDialog ? "destructive" : "default"} disabled={submitting} className="h-11 rounded-xl" onClick={onConfirm}>{showExitDialog ? "Exit and submit" : showContinueLaterWarningDialog ? "Save and leave" : "Submit quiz"}</Button>
            </div>
          </DialogContent>
        </Dialog>

  )
}
