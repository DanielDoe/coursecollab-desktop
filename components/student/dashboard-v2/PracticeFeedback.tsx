"use client"
import { BadgeCheck, Lightbulb, RefreshCw, Clock3, Split, Zap } from "lucide-react"
import { QuestionTextRenderer } from "@/components/question-text-renderer"
import type { PracticeAnswerReview } from "@/lib/practice-answer-review"
import { formatCentralDateTime } from "@/lib/timezone"
import { cn } from "@/lib/utils"
import type { PracticeCoaching } from "@/lib/practice-coaching"
import { PracticeCoachingPanel } from "./PracticeCoachingPanel"
type Props = {
  coaching?: PracticeCoaching
  correct: boolean
  review?: PracticeAnswerReview
  explanation?: string
  feedback?: string
  xp?: number
  score?: number
  pending?: boolean
  time?: string
  response?: string
  onRecall: () => void
}
export function PracticeFeedback({
  correct,
  coaching,
  review,
  explanation,
  feedback,
  xp,
  score,
  pending,
  time,
  response,
  onRecall,
}: Props) {
  const partial = !pending && !correct && Number(score) > 0 && Number(score) < 100
  const Icon = pending ? Clock3 : correct ? BadgeCheck : Split
  const selected =
    review?.options
      .filter((x) => x.isSelected)
      .map((x) => x.text)
      .join(" · ") || response
  const solution = review?.solution || review?.correctTexts.join(" · ")
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--cc-text)]">
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 px-4 py-3",
          correct
            ? "bg-teal-500/10 text-teal-800 dark:text-teal-200"
            : "bg-amber-500/10 text-amber-900 dark:text-amber-200",
        )}
      >
        <Icon aria-hidden size={24} />
        <strong className="flex-1 text-lg tracking-tight">
          {pending ? "Awaiting review" : correct ? "Correct" : partial ? "Partial credit" : "Not quite"}
        </strong>
        {!pending && xp != null && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--card)] px-3 py-1 text-sm font-bold">
            <Zap size={15} />
            {xp > 0 ? "+" : ""}
            {xp} XP
          </span>
        )}
      </div>
      <div className="space-y-4 p-4 sm:p-5">
        {solution && (
          <div className={cn("grid gap-3", !correct && selected && "sm:grid-cols-2")}>
            {!correct && selected && (
              <div className="min-w-0 rounded-xl bg-[var(--muted)] p-3">
                <p className="mb-1 text-xs font-bold uppercase tracking-wider opacity-75">Your answer</p>
                <QuestionTextRenderer text={selected} />
              </div>
            )}
            <div className="min-w-0 rounded-xl border border-teal-500/30 bg-teal-500/5 p-3">
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                Correct answer
              </p>
              {review?.solution ? (
                <pre className="whitespace-pre-wrap font-mono text-sm">{solution}</pre>
              ) : (
                <QuestionTextRenderer text={solution} />
              )}
            </div>
          </div>
        )}
        {coaching && <PracticeCoachingPanel data={coaching} />}
        {partial && !coaching && (
          <p className="text-sm">
            {Math.round(Number(score))}% of question points. Only fully correct answers count toward accuracy.
          </p>
        )}
        {explanation ? (
          <div className="rounded-xl bg-indigo-500/[.055] p-4">
            <h3 className="mb-2 flex items-center gap-2 font-bold">
              <Lightbulb className="text-indigo-500 dark:text-indigo-300" size={18} />
              Why this works
            </h3>
            <QuestionTextRenderer className="text-base leading-7" text={explanation} />
          </div>
        ) : coaching ? null : feedback ? (
          <QuestionTextRenderer text={feedback} />
        ) : !pending && !correct && !solution ? (
          <p className="text-sm">No explanation is available for this question.</p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          {time && <span className="text-xs opacity-75">Saved {formatCentralDateTime(time)}</span>}
          {(solution || explanation || coaching?.explanation) && (
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-500/10 px-4 text-sm font-semibold text-indigo-800 hover:bg-indigo-500/20 dark:text-indigo-200"
              onClick={onRecall}
            >
              <RefreshCw size={15} />
              Test my recall
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
