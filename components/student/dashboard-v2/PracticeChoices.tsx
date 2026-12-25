import { Check, Minus } from "lucide-react"
import { QuestionTextRenderer } from "@/components/question-text-renderer"
import type { PracticeAnswerReview } from "@/lib/practice-answer-review"
import { cn } from "@/lib/utils"
export function PracticeChoices({
  choices,
  selected,
  review,
  disabled,
  multi,
  onPick,
}: {
  choices: string[]
  selected: string[]
  review?: PracticeAnswerReview
  disabled: boolean
  multi: boolean
  onPick: (letter: string) => void
}) {
  return (
    <div
      role="group"
      aria-label={multi ? "Choose all that apply" : "Choose one answer"}
      className="space-y-2.5"
    >
      {choices.map((text, index) => {
        if (!text) return null
        const letter = String.fromCharCode(65 + index)
        const row = review?.options.find((o) => o.letter === letter)
        const active = row?.isSelected ?? selected.includes(letter)
        const correct = row?.isCorrect
        return (
          <button
            type="button"
            key={letter}
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onPick(letter)}
            className={cn(
              "flex min-h-14 w-full flex-wrap items-center gap-3 rounded-2xl border p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 motion-safe:transition-colors sm:p-4",
              correct
                ? "border-teal-500/60 bg-teal-500/10"
                : row && active
                  ? "border-amber-500/60 bg-amber-500/10"
                  : active
                    ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500"
                    : "border-[var(--border)] enabled:hover:border-indigo-400 enabled:hover:bg-indigo-500/5",
            )}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center text-sm font-bold",
                multi ? "rounded-lg" : "rounded-full",
                correct
                  ? "bg-teal-700 text-white"
                  : active
                    ? row
                      ? "bg-amber-600 text-white"
                      : "bg-[var(--cc-accent)] text-white"
                    : "bg-[var(--muted)]",
              )}
            >
              {letter}
            </span>
            <span className="min-w-0 flex-[1_1_8rem] text-base leading-6">
              <QuestionTextRenderer text={text.replace(new RegExp("^" + letter + "[.)]\\s+"), "")} />
            </span>
            {row && (active || correct) ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold">
                {correct ? <Check size={16} /> : <Minus size={16} />}
                {active ? (correct ? "Your choice · Correct" : "Your choice") : "Correct"}
              </span>
            ) : active ? (
              <Check size={18} />
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
