"use client"

import { motion, AnimatePresence } from "framer-motion"
import { AnswerReaction } from "./AnswerReaction"
import { CheckCircle2, XCircle, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { QuestionTextRenderer } from "@/components/question-text-renderer"
import { formatEngineeringQuestionText } from "@/lib/engineering-question-text"
import {
  getPlaygroundCorrectOptionLetter,
  isPlaygroundSelectAll,
  isPlaygroundTrueFalse,
  normalizePlaygroundCorrectAnswer,
  parsePlaygroundCorrectLetters,
} from "@/lib/playground-question-utils"
import { cn } from "@/lib/utils"

export interface PlaygroundQuestionData {
  id: number
  questionText: string
  questionType: string
  options: string[]
  correctAnswer?: unknown
}

interface PlaygroundQuestionCardProps {
  question: PlaygroundQuestionData | null | undefined
  questionIndex: number
  totalQuestions: number
  selectedAnswer: string | null
  selectedAnswers?: string[]
  onSelectAnswer: (letter: string) => void
  onSubmit: () => void
  isRevealing: boolean
  revealedCorrectAnswer: string | null
  earnedPoints: number
  isCorrect: boolean
  streak: number
  revealMs: number
  saving?: boolean
  canAnswer: boolean
  showReadyCountdown: boolean
  readyCountdown: number
  timeLeft: number
  durationSec: number
}

const surfaceClass =
  "rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--cc-text)] shadow-sm sm:rounded-3xl"

export function PlaygroundQuestionCard({
  question,
  questionIndex,
  totalQuestions,
  selectedAnswer,
  selectedAnswers = [],
  onSelectAnswer,
  onSubmit,
  isRevealing,
  revealedCorrectAnswer,
  earnedPoints, isCorrect, streak, revealMs,
  saving = false,
  canAnswer,
  showReadyCountdown,
  readyCountdown,
  timeLeft,
  durationSec,
}: PlaygroundQuestionCardProps) {
  if (!question?.options?.length) {
    return null
  }

  const isTrueFalse = isPlaygroundTrueFalse(question.questionType)
  const isSelectAll = isPlaygroundSelectAll(question.questionType)
  const revealedAnswerText = normalizePlaygroundCorrectAnswer(revealedCorrectAnswer)
  const correctLetters = isSelectAll
    ? parsePlaygroundCorrectLetters(revealedCorrectAnswer ?? question.correctAnswer)
    : []
  const correctLetter =
    isSelectAll
      ? null
      : isRevealing && revealedAnswerText
        ? /^[A-E]$/i.test(revealedAnswerText)
          ? revealedAnswerText.toUpperCase()
          : getPlaygroundCorrectOptionLetter({
              ...question,
              correctAnswer: revealedCorrectAnswer,
            })
        : getPlaygroundCorrectOptionLetter({...question,correctAnswer:question.correctAnswer})

  const timerUrgent = timeLeft <= 5 && canAnswer && !showReadyCountdown
  const progressPct = totalQuestions > 0 ? ((questionIndex + 1) / totalQuestions) * 100 : 0
  const timerPct =
    durationSec > 0 ? Math.max(0, Math.min(100, (timeLeft / durationSec) * 100)) : 0

  return (
    <section className={cn("relative overflow-hidden", surfaceClass)}>
      {/* Toolbar */}
      <div className="bg-[#171b38] text-white px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-base font-semibold text-white">
              Question {questionIndex + 1} of {totalQuestions}
            </p>
            <p className="text-xs text-teal-200">
              {isSelectAll ? "Select all that apply" : isTrueFalse ? "True or false" : "Multiple choice"}
            </p>
          </div>

          {isRevealing ? <span className="text-sm font-medium text-teal-200">Answer saved</span> : showReadyCountdown ? (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-[var(--muted)] px-3 py-1.5 text-sm font-medium text-[var(--cc-text-secondary)]">
              <Clock className="h-4 w-4 shrink-0" />
              Starting…
            </div>
          ) : (
            <div
              className={cn(
                "inline-flex items-center gap-2 rounded-2xl px-3 py-1.5 tabular-nums",
                timerUrgent
                  ? "bg-[var(--cc-sem-danger-soft)] text-[var(--cc-sem-danger-text)]"
                  : "bg-[var(--muted)] text-[var(--cc-text)]",
              )}
            >
              <Clock className="h-4 w-4 shrink-0 opacity-70" />
              <span className="text-sm font-semibold">{timeLeft}s</span>
            </div>
          )}
        </div>

        <div className="mt-3 space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-teal-300 transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {!showReadyCountdown && canAnswer && !isRevealing && (
            <div className="h-0.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-1000 ease-linear",
                  timerUrgent ? "bg-[var(--cc-sem-danger)]" : "bg-[var(--cc-accent)]",
                )}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="px-4 py-6 sm:px-6 sm:py-8 md:px-8 md:py-10">
        <QuestionTextRenderer
          text={question.questionText}
          questionId={question.id}
          className="max-sm:[&_pre]:!whitespace-pre-wrap max-sm:[&_pre_code]:!whitespace-pre-wrap max-sm:[&_pre]:![overflow-wrap:anywhere] max-sm:[&_pre_code]:![overflow-wrap:anywhere] [&_pre]:text-left text-center text-base font-medium leading-relaxed text-balance text-[var(--cc-text)] sm:text-lg md:text-xl"
        />

        {/* Ready overlay */}
        <AnimatePresence>
          {showReadyCountdown && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--cc-background)_88%,transparent)] sm:rounded-3xl"
            >
              <motion.div
                key={readyCountdown}
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-center"
              >
                <div className="mb-1 text-5xl font-bold tabular-nums text-[var(--cc-accent)] sm:text-6xl">
                  {readyCountdown}
                </div>
                <p className="text-sm text-[var(--cc-text-muted)]">Get ready…</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Options */}
        <div
          className={cn(
            "mt-5 grid gap-2.5 sm:mt-7 sm:gap-3",
            isTrueFalse ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 md:grid-cols-2",
          )}
        >
          {question.options.map((option, index) => {
            const optionLetter = String.fromCharCode(65 + index)
            const isSelected = isSelectAll
              ? selectedAnswers.includes(optionLetter)
              : selectedAnswer === optionLetter
            const isCorrectOption = isRevealing && (
              isSelectAll
                ? correctLetters.includes(optionLetter)
                : correctLetter === optionLetter
            )
            const isWrongSelection = isRevealing && isSelected && !isCorrectOption
            const displayOption = formatEngineeringQuestionText(option)

            return (
              <motion.button
                key={`${question.id}-${index}`}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                onClick={() => onSelectAnswer(optionLetter)}
                aria-label={isRevealing ? [optionLetter, displayOption, isSelected && "Your choice", isCorrectOption && "Correct answer"].filter(Boolean).join(", ") : undefined}
                aria-pressed={isSelected} disabled={isRevealing || !canAnswer}
                className={cn(
                  "flex w-full items-start gap-3 rounded-2xl border px-4 py-3.5 text-left transition-colors duration-150 motion-safe:active:scale-[.99]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cc-accent)]/35",
                  isRevealing && "cursor-default",
                  !isRevealing &&
                    canAnswer &&
                    !isSelected &&
                    "border-[var(--border)] bg-[var(--cc-background)] hover:bg-[var(--muted)]",
                  !isRevealing &&
                    isSelected &&
                    "border-[var(--cc-accent)] bg-[var(--cc-accent-soft)] ring-1 ring-[var(--cc-accent)]/25",
                  isCorrectOption &&
                    "!border-emerald-500 !bg-emerald-500/10",
                  isWrongSelection &&
                    "!border-rose-500 !bg-rose-500/10",
                  isRevealing && !isCorrectOption && !isWrongSelection && "opacity-40",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-colors",
                    isCorrectOption && "!bg-emerald-700 !text-white",
                    isWrongSelection && "!bg-rose-700 !text-white",
                    !isRevealing && isSelected && "bg-[var(--cc-accent)] text-white",
                    !isRevealing &&
                      !isSelected &&
                      "bg-[var(--muted)] text-[var(--cc-text-secondary)]",
                    isRevealing && !isCorrectOption && !isWrongSelection && "bg-[var(--muted)] text-[var(--cc-text-muted)]",
                  )}
                >
                  {isCorrectOption ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : isWrongSelection ? (
                    <XCircle className="h-4 w-4" />
                  ) : (
                    optionLetter
                  )}
                </span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere] pt-0.5 text-sm leading-snug text-[var(--cc-text)] sm:text-[0.9375rem]">
                  {displayOption}
                </span>
              </motion.button>
            )
          })}
        </div>

        {isRevealing && (
          <AnswerReaction
            correct={isCorrect}
            unanswered={isSelectAll ? !selectedAnswers.length : !selectedAnswer}
            points={earnedPoints}
            letters={isSelectAll ? correctLetters : correctLetter ? [correctLetter] : []}
            options={question.options}
            streak={streak}
            duration={revealMs}
            index={questionIndex}
          />
        )}

        {!isRevealing && (canAnswer || saving) && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 sm:mt-8"
          >
            <Button
              aria-live="polite"
              onClick={onSubmit}
              disabled={saving || (isSelectAll ? selectedAnswers.length === 0 : !selectedAnswer)}
              size="lg"
              className={cn(
                "h-11 w-full rounded-2xl text-sm font-semibold sm:h-12 sm:text-base",
                selectedAnswer
                  ? "bg-[var(--cc-accent)] text-white shadow-sm hover:bg-[var(--cc-accent-hover)]"
                  : isSelectAll && selectedAnswers.length > 0
                    ? "bg-[var(--cc-accent)] text-white shadow-sm hover:bg-[var(--cc-accent-hover)]"
                  : "bg-[var(--muted)] text-[var(--cc-text-muted)]",
              )}
            >
              {saving ? "Checking answer…" : "Submit answer"}
            </Button>
          </motion.div>
        )}
      </div>
    </section>
  )
}
