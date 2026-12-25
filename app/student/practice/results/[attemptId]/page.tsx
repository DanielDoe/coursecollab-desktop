"use client"
import { useQueryClient } from "@tanstack/react-query"
import { readClientScope } from "@/lib/data/scope"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowLeft, Printer, Trophy } from "lucide-react"
import { studentApiFetch } from "@/lib/auth"
import { formatCentralDateTime } from "@/lib/timezone"
import { PracticeHero, PracticeLoading } from "@/components/student/dashboard-v2/PracticeHero"
import { QuestionStemWithMedia } from "@/components/question-media-display"
import { QuestionTextRenderer } from "@/components/question-text-renderer"
import { type PracticeAnswerReview } from "@/lib/practice-answer-review"
import { cn } from "@/lib/utils"
import { readCoaching, restoredCoaching } from "@/lib/practice-coaching-cache"
import type { PracticeCoaching } from "@/lib/practice-coaching"
import { PracticeCoachingPanel } from "@/components/student/dashboard-v2/PracticeCoachingPanel"
type Answer = {
  question_type: string
  coaching?: PracticeCoaching
  question_id: number
  question_text: string
  topic: string
  question_media?: unknown
  is_correct: boolean
  answerReview?: PracticeAnswerReview
  selected_answer: unknown
  correct_answer: unknown
  explanation?: string
  xpEarned: number
  difficulty: string
  answeredAt: string
}
type Summary = {
  result: {
    completed_at: string
    correct_answers: number
    total_questions: number
    time_spent_seconds: number
  }
  answers: Answer[]
}
const root = "/student/dashboard-v2/practice"
function readable(v: unknown): string {
  if (Array.isArray(v)) return v.map(readable).join(", ")
  if (v && typeof v === "object") {
    if ("code" in v) return String(v.code)
    return "Submitted work"
  }
  return String(v ?? "")
}
export default function PracticeReview() {
  const { attemptId } = useParams<{ attemptId: string }>()
  const [data, setData] = useState<Summary | null>(null)
  const cache = useQueryClient()
  const [failed, setFailed] = useState(false)
  const [missed, setMissed] = useState(false)
  useEffect(() => {
    let current = true
    setData(null)
    setFailed(false)
    void cache
      .fetchQuery({
        queryKey: ["practice-replay", readClientScope(), attemptId],
        staleTime: 30000,
        gcTime: 60000,
        retry: false,
        queryFn: async () => {
          const r = await studentApiFetch("/api/student/practice/results/" + attemptId + "?review=1", {
            signal: AbortSignal.timeout(18000),
          })
          if (!r.ok) throw Error()
          return r.json()
        },
      })
      .then((json) => {
        if (current) {
          const cached = readCoaching(attemptId)
          setData({
            ...json,
            answers: json.answers.map((row: Answer) => ({
              ...row,
              coaching: restoredCoaching(cached[row.question_id], row.question_type, row.selected_answer),
            })),
          })
        }
      })
      .catch(() => {
        if (current) setFailed(true)
      })
    return () => {
      current = false
    }
  }, [attemptId, cache])
  const result = data?.result,
    answers = data?.answers ?? []
  const pending = answers.filter((a) => a.coaching?.pending).length
  const graded = (result?.total_questions ?? 0) - pending
  const score = result ? Math.round((result.correct_answers * 100) / Math.max(1, graded)) : 0
  const seconds = Number(result?.time_spent_seconds || 0)
  const breakdown = new Map<string, { correct: number; total: number }>()
  for (const answer of answers) {
    if (answer.coaching?.pending) continue
    const label = (answer.topic || "General") + " · " + (answer.difficulty || "Mixed").replaceAll("_", " ")
    const row = breakdown.get(label) ?? { correct: 0, total: 0 }
    row.total++
    if (answer.is_correct) row.correct++
    breakdown.set(label, row)
  }
  const wrong = answers.filter((a) => !a.is_correct && !a.coaching?.pending).length
  return (
    <main className="mx-auto min-h-screen max-w-4xl space-y-4 bg-[var(--background)] p-3 text-[var(--cc-text)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold print:hidden">
        <Link href={root + "/history"} className="inline-flex min-h-11 items-center gap-2">
          <ArrowLeft size={17} />
          Practice history
        </Link>
        <Link
          href={root + "/quiz?review=" + attemptId}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-white"
        >
          Replay questions
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3"
        >
          <Printer size={16} />
          Print / PDF
        </button>
      </div>
      {failed ? (
        <button className="rounded-xl border p-4" onClick={() => location.reload()}>
          Couldn’t load results. Retry
        </button>
      ) : !result ? (
        <PracticeLoading />
      ) : (
        <>
          <PracticeHero
            title={!pending && score === 100 ? "Perfect round!" : "Session results"}
            detail={
              (result.completed_at ? formatCentralDateTime(result.completed_at) : "In progress") +
              " · " +
              Math.floor(seconds / 60) +
              "m " +
              (seconds % 60) +
              "s"
            }
            value={graded ? score + "%" : "—"}
            label={pending ? "Graded only" : "Accuracy"}
            percent={score}
          />
          {!!pending && (
            <p className="rounded-xl border p-3 text-sm">
              Awaiting instructor review for {pending} {pending === 1 ? "answer" : "answers"}. This breakdown
              includes graded answers only.
            </p>
          )}
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Correct", graded ? result.correct_answers + "/" + graded : "—"],
              ["To review", wrong],
              ["Session XP", answers.reduce((n, a) => n + a.xpEarned, 0)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-center"
              >
                <strong className="block text-xl">{value}</strong>
                <span className="text-xs">{label}</span>
              </div>
            ))}
          </div>
          {breakdown.size > 0 && (
            <details className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 text-sm">
              <summary className="cursor-pointer py-4 font-semibold">
                Accuracy by topic and difficulty
              </summary>
              {Array.from(breakdown, ([label, row]) => (
                <div key={label} className="pb-4">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="capitalize">{label}</span>
                    <strong className="shrink-0">
                      {row.correct}/{row.total} correct
                    </strong>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--muted)]">
                    <div
                      className="h-full rounded-full bg-teal-500"
                      style={{ width: (100 * row.correct) / row.total + "%" }}
                    />
                  </div>
                </div>
              ))}
            </details>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Answer review</h2>
            {wrong > 0 && (
              <button
                className="min-h-10 rounded-xl border px-3 text-sm print:hidden"
                aria-pressed={missed}
                onClick={() => setMissed(!missed)}
              >
                {missed ? "Show all" : "Mistakes only"}
              </button>
            )}
          </div>
          {answers.map((answer, index) =>
            missed && (answer.is_correct || answer.coaching?.pending) ? null : (
              <article
                key={answer.question_id}
                className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm [overflow-wrap:anywhere] sm:p-6"
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold">
                  <span>
                    {index + 1} · {answer.topic} · {answer.difficulty?.replaceAll("_", " ")}
                  </span>
                  <span
                    className={
                      answer.is_correct
                        ? "text-teal-700 dark:text-teal-300"
                        : "text-amber-800 dark:text-amber-300"
                    }
                  >
                    {answer.coaching?.pending
                      ? "Awaiting review"
                      : (answer.is_correct ? "Correct" : "Incorrect") + " · " + answer.xpEarned + " XP"}
                  </span>
                </div>
                <QuestionStemWithMedia question={answer}>
                  <QuestionTextRenderer className="text-base font-semibold" text={answer.question_text} />
                </QuestionStemWithMedia>
                {answer.answerReview?.options.length ? (
                  answer.answerReview.options.map((option) => (
                    <div
                      key={option.letter}
                      className={cn(
                        "flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm",
                        option.isCorrect
                          ? "border-teal-500/60 bg-teal-500/10"
                          : option.isSelected
                            ? "border-rose-400/60 bg-rose-400/10"
                            : "border-[var(--border)]",
                      )}
                    >
                      <strong>{option.letter}</strong>
                      <div className="min-w-0 flex-[1_1_12rem]">
                        <QuestionTextRenderer text={option.text} />
                      </div>
                      <strong className="text-xs">
                        {[option.isSelected ? "Your choice" : "", option.isCorrect ? "Correct" : ""]
                          .filter(Boolean)
                          .join(" · ")}
                      </strong>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl bg-[var(--muted)] p-3 text-sm">
                    <strong>Your response</strong>
                    <p className="whitespace-pre-wrap">{readable(answer.selected_answer)}</p>
                    {answer.correct_answer != null && (
                      <>
                        <strong>Reference answer</strong>
                        <QuestionTextRenderer
                          text={answer.answerReview?.solution || readable(answer.correct_answer)}
                        />
                      </>
                    )}
                  </div>
                )}
                {answer.coaching && <PracticeCoachingPanel data={answer.coaching} />}
                {answer.explanation && (
                  <div className="space-y-2 rounded-xl bg-indigo-500/10 p-4 text-sm">
                    <strong>Explanation</strong>
                    <QuestionTextRenderer text={answer.explanation} />
                  </div>
                )}
                {answer.answeredAt && (
                  <p className="text-xs opacity-75">Answered {formatCentralDateTime(answer.answeredAt)}</p>
                )}
              </article>
            ),
          )}
          <div className="flex flex-wrap justify-between gap-2 print:hidden">
            <Link
              href={root}
              className="inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white"
            >
              Practice again
            </Link>
            <Link
              href={root + "/leaderboard"}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold"
            >
              <Trophy size={16} />
              Leaderboard
            </Link>
          </div>
        </>
      )}
    </main>
  )
}
