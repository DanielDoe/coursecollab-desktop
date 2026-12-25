"use client"

import { useMemo, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { getStudentData, studentApiFetch } from "@/lib/auth"
import { getPracticePath } from "@/lib/student-dashboard-paths"
import { StudentHeader } from "@/components/student-header"
import { formatCentralDateTime } from "@/lib/timezone"
import { PracticeHero, PracticeLoading } from "@/components/student/dashboard-v2/PracticeHero"
import { normalizePracticeScorePercent } from "@/lib/practice-score-display"
interface PracticeAttempt {
  id: number
  topics: string[]
  difficulty: string
  total_questions: number
  pending_count: number
  correct_answers: number
  score_percentage: number
  time_spent_seconds: number
  completed_at: string
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hours}h ${mins}m`
  }
  return `${minutes}m ${seconds}s`
}

export default function PracticeHistoryPage({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter()
  const practiceHref = embedded ? getPracticePath() : "/student/practice"
  const [mistakes, setMistakes] = useState(false)
  const [error, setError] = useState(false)
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const studentData = getStudentData()
    if (!studentData || !studentData.databaseId) {
      router.push("/student/login")
      return
    }

    fetchHistory(Number.parseInt(studentData.databaseId))
  }, [router])

  const fetchHistory = async (studentDbId: number) => {
    try {
      const response = await studentApiFetch(`/api/practice/history?studentId=${studentDbId}`, {
        signal: AbortSignal.timeout(15000),
      })
      const data = await response.json()
      if (!response.ok) throw Error()
      setAttempts(data.attempts || [])
    } catch (error) {
      setError(true)
      console.error("[v0] Failed to fetch history:", error)
    } finally {
      setLoading(false)
    }
  }

  const stats = useMemo(() => {
    if (attempts.length === 0) {
      return { total: 0, avgScore: 0, bestScore: 0, questions: 0 }
    }
    let counted = 0
    let sum = 0
    let best = 0
    let questions = 0
    for (const a of attempts) {
      const pct = normalizePracticeScorePercent(a.score_percentage)
      questions += a.total_questions || 0
      if (a.pending_count >= a.total_questions) continue
      counted++
      sum += pct
      best = Math.max(best, pct)
    }
    return {
      total: attempts.length,
      avgScore: Math.round(sum / Math.max(1, counted)),
      bestScore: Math.round(best),
      questions,
    }
  }, [attempts])

  if (loading) return <PracticeLoading />
  if (error)
    return (
      <button className="rounded-xl border p-4" onClick={() => location.reload()}>
        Couldn’t load history. Retry
      </button>
    )
  return (
    <>
      {!embedded && <StudentHeader />}
      <section className="mx-auto max-w-6xl space-y-4 text-[var(--cc-text)]">
        <PracticeHero
          title="Practice history"
          detail={
            stats.total +
            (stats.total === 1 ? " completed session · " : " completed sessions · ") +
            stats.questions +
            (stats.questions === 1 ? " question · " : " questions · ") +
            (attempts.length && attempts.every((a) => a.pending_count >= a.total_questions)
              ? "Review pending"
              : stats.bestScore + "% personal best")
          }
          value={
            attempts.length && attempts.every((a) => a.pending_count >= a.total_questions)
              ? "—"
              : stats.avgScore + "%"
          }
          label="Average"
          percent={stats.avgScore}
        />
        {attempts.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Recent sessions</h2>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input
                className="size-4 accent-indigo-600"
                type="checkbox"
                checked={mistakes}
                onChange={(e) => setMistakes(e.target.checked)}
              />
              With mistakes only
            </label>
          </div>
        )}
        {attempts
          .filter((a) => !mistakes || a.correct_answers < a.total_questions - (a.pending_count || 0))
          .map((attempt) => {
            const pct = Math.round(normalizePracticeScorePercent(attempt.score_percentage))
            const name = Array.isArray(attempt.topics)
              ? attempt.topics.join(", ")
              : String(attempt.topics || "Mixed practice")
            return (
              <Link
                key={attempt.id}
                prefetch={false}
                href={"/student/practice/results/" + attempt.id}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm hover:border-indigo-400 sm:gap-5"
              >
                <span
                  className={cn(
                    "grid size-14 shrink-0 place-items-center rounded-2xl font-bold tabular-nums",
                    pct >= 80
                      ? "bg-teal-500/10 text-teal-700 dark:text-teal-300"
                      : "bg-amber-500/10 text-amber-800 dark:text-amber-300",
                  )}
                >
                  {attempt.pending_count >= attempt.total_questions ? "…" : pct + "%"}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold [overflow-wrap:anywhere]">{name}</h3>
                  <p className="my-1 text-xs opacity-75">{formatCentralDateTime(attempt.completed_at)}</p>
                  <p className="text-xs capitalize">
                    {attempt.difficulty?.replaceAll("_", " ")} ·{" "}
                    {attempt.pending_count >= attempt.total_questions
                      ? "Awaiting review"
                      : attempt.correct_answers +
                        "/" +
                        (attempt.total_questions - (attempt.pending_count || 0)) +
                        " correct"}
                    {attempt.pending_count > 0 ? " · " + attempt.pending_count + " pending" : ""} ·{" "}
                    {formatDuration(attempt.time_spent_seconds)}
                  </p>
                </div>
                <span className="hidden text-sm font-semibold sm:inline">Review</span>
                <ChevronRight size={18} />
              </Link>
            )
          })}
        {mistakes &&
          !attempts.some((a) => a.correct_answers < a.total_questions - (a.pending_count || 0)) && (
            <p className="p-5 text-center">No sessions with mistakes.</p>
          )}
        {!attempts.length && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 text-center">
            <h2 className="font-semibold">Your first session starts here</h2>
            <p className="my-3 text-sm">Finish a round to see your answers and explanations here.</p>
            <Link
              href={practiceHref}
              className="inline-flex h-11 items-center rounded-xl bg-indigo-600 px-4 text-sm text-white"
            >
              Browse topics
            </Link>
          </div>
        )}
      </section>
    </>
  )
}
