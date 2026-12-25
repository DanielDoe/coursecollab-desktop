import { Clock3, CheckCircle2, CircleDashed, XCircle } from "lucide-react"
import { formatTimerMmSs } from "@/lib/assessment-timer"

export function QuizFocus({
  index,
  count,
  label,
  seconds,
  percent,
  urgent,
  waiting,
}: {
  index: number
  count: number
  label: string
  seconds: number
  percent: number
  urgent: boolean
  waiting: boolean
}) {
  const warning = urgent && !waiting
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-[#191b38] px-4 py-3 text-white sm:gap-5">
      <div className="min-w-0 grow">
        <div className="mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold">
          <span>
            Question {index + 1} <span className="font-normal text-indigo-200">of {count}</span>
          </span>
          <span className="hidden text-xs font-medium text-indigo-200 sm:inline">
            {waiting ? "Getting ready" : label}
          </span>
        </div>
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-white/15">
          <div
            className={warning ? "h-full rounded-full bg-orange-300" : "h-full rounded-full bg-teal-300"}
            style={{ width: (waiting ? 100 : Math.min(100, Math.max(0, percent))) + "%" }}
          />
        </div>
      </div>
      <div
        role="timer"
        aria-label={label}
        className={
          warning
            ? "flex items-center gap-2 font-mono text-xl font-semibold text-orange-200"
            : "flex items-center gap-2 font-mono text-xl font-semibold"
        }
      >
        <Clock3 size={17} aria-hidden />
        {waiting ? "–:––" : formatTimerMmSs(Math.max(0, seconds))}
      </div>
    </div>
  )
}

export function QuizOutcome({
  correct,
  earned,
  max,
  feedback,
}: {
  correct: boolean
  earned: number
  max: number
  feedback?: string
}) {
  const partial = !correct && earned > 0
  const Icon = correct ? CheckCircle2 : partial ? CircleDashed : XCircle
  return (
    <div
      role="status"
      className="mb-4 space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm text-[var(--cc-text)]"
    >
      <div className="flex flex-wrap items-center gap-2 font-semibold">
        <Icon
          size={19}
          className={
            correct
              ? "text-emerald-600 dark:text-emerald-400"
              : partial
                ? "text-amber-600 dark:text-amber-300"
                : "text-rose-600 dark:text-rose-400"
          }
        />
        {correct ? "Correct" : partial ? "Partial credit" : "Incorrect"}
        <span className="ml-auto rounded-lg bg-[var(--muted)] text-[var(--cc-text)] px-2 py-1 text-xs tabular-nums">
          {earned} / {max} pts
        </span>
      </div>
      {typeof feedback === "string" && feedback.trim() && (
        <p className="whitespace-pre-wrap break-words leading-relaxed">{feedback}</p>
      )}
      <p className="text-xs text-slate-600 dark:!text-slate-300">Answer locked</p>
    </div>
  )
}
