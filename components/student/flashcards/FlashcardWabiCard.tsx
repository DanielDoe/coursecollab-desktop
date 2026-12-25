"use client"

import { useId, type ReactNode } from "react"
import { CardOrbit } from "./deck-art"
import { RotateCw, Lightbulb } from "lucide-react"
import { cn } from "@/lib/utils"
import type { FlashcardDifficulty } from "@/lib/flashcards-types"
import { FlashcardDifficultyBadge } from "@/components/student/flashcards/flashcard-difficulty-badge"
import { QuestionTextRenderer } from "@/components/question-text-renderer"

const FLASHCARD_MATH_CLASS =
  "text-center font-semibold leading-snug [&_.question-text-content]:text-inherit [&_.question-text-content]:text-center [&_.katex-display]:my-2 [&_.katex-display]:text-[1.05rem] [&_.katex-display]:overflow-x-auto"

type Props = {
  frontText: string
  backText: string
  flipped: boolean
  onFlip: () => void
  difficulty?: FlashcardDifficulty | string | null
  badge?: ReactNode
  className?: string
  disabled?: boolean
}

export function FlashcardWabiCard({
  frontText,
  backText,
  flipped,
  onFlip,
  difficulty,
  badge,
  className,
  disabled,
}: Props) {
  const id = useId()
  return (
    <div className={cn("relative mx-auto w-full max-w-2xl pb-3 [perspective:1200px]", className)}>
      <div
        aria-hidden
        className="absolute inset-x-6 bottom-0 h-10 rounded-b-3xl border border-transparent motion-safe:transition-colors"
        style={{ backgroundColor: flipped ? "#33857e" : "#9984ec" }}
      />
      <div
        aria-hidden
        className="absolute inset-x-3 bottom-1.5 h-10 rounded-b-3xl border border-transparent motion-safe:transition-colors"
        style={{ backgroundColor: flipped ? "#81d8c6" : "#bcb4ff" }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={onFlip}
        aria-label={flipped ? "Show question" : "Show answer"}
        aria-describedby={id}
        className="relative block h-[clamp(16rem,39dvh,25rem)] w-full rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 [transform-style:preserve-3d] motion-safe:transition-transform motion-safe:duration-[500ms] motion-safe:ease-[cubic-bezier(.2,.7,.2,1)]"
        style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
      >
        {[false, true].map((back) => (
          <div
            key={String(back)}
            aria-hidden={back !== flipped}
            className={cn(
              "absolute inset-0 isolate flex flex-col overflow-hidden rounded-3xl border p-4 text-white shadow-[0_14px_26px_-14px_rgba(35,29,89,.65)] [backface-visibility:hidden] sm:p-6",
              back ? "border-[#418c89] bg-[#103f42]" : "border-[#524b98] bg-[#252252]",
              back !== flipped && "pointer-events-none",
            )}
            style={{ transform: back ? "rotateY(180deg)" : "rotateY(0deg)" }}
          >
            <CardOrbit back={back} />
            <div className="relative flex items-center justify-between gap-2 text-xs font-semibold">
              <span className="inline-flex min-h-8 items-center gap-2 rounded-full bg-black/20 px-3 text-[#f4f2ff]">
                {back ? (
                  <>
                    <Lightbulb size={15} className="text-[#80edd3]" />
                    Answer
                  </>
                ) : (
                  (badge ?? "Question")
                )}
              </span>
              {difficulty && <FlashcardDifficultyBadge difficulty={difficulty} compact />}
            </div>
            <div
              id={back === flipped ? id : undefined}
              aria-live={back === flipped ? "polite" : "off"}
              className="relative my-3 flex min-h-0 flex-1 flex-col overflow-auto overscroll-contain [overflow-wrap:anywhere]"
            >
              <div className="my-auto px-3 sm:px-8 [&_.question-text-content]:!text-white [&_p]:!text-white [&_strong]:!text-white">
                <QuestionTextRenderer
                  text={back ? backText : frontText}
                  className={cn(
                    FLASHCARD_MATH_CLASS,
                    (back ? backText : frontText).length > 110
                      ? "text-base sm:text-xl"
                      : "text-xl sm:text-[1.65rem]",
                  )}
                />
              </div>
            </div>
            <span className="relative mx-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium">
              <RotateCw size={15} />
              {back ? "Show question" : "Reveal answer"}
            </span>
          </div>
        ))}
      </button>
    </div>
  )
}
