"use client"

import { CoraStudyHeader } from "./CoraStudyHeader"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { ArrowUpRight, ChevronDown, RefreshCw, Target } from "lucide-react"
import { studentApiFetch } from "@/lib/auth"
import type { CoraStudentContextPayload } from "@/lib/cora/fetch-student-context"
import type { CoraPlatformTab } from "@/lib/cora/platform-nav"
type Topic = { topic: string; mastery: number; questionsAsked?: number }
type Props = {
  studentId: string
  studentDatabaseId?: number | null
  studentContext?: CoraStudentContextPayload | null
  onNavigate?: (tab: CoraPlatformTab) => void
  onDraft?: (text: string) => void
}
const pct = (value: number) => Math.max(0, Math.min(100, Math.round(value)))
export function CoraInsightsPanel({ studentId, studentContext: ctx, onNavigate, onDraft }: Props) {
  const [view, setView] = useState("All")
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["cora", "progress", studentId, ctx?.account?.courseCode, ctx?.grades?.[0]?.session],
    enabled: !!studentId && !!ctx,
    staleTime: 60000,
    gcTime: 180000,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const res = await studentApiFetch(
        "/api/ai-tutor/progress-detailed?view=overview&studentId=" + encodeURIComponent(studentId),
        { signal },
      )
      if (!res.ok) throw new Error("Progress unavailable")
      const raw = await res.json()
      if (!Array.isArray(raw.conceptMastery)) throw new Error("No progress data")
      return {
        topics: raw.conceptMastery as Topic[],
        activity: raw.activity as { label: string; total: number }[],
      }
    },
  })
  const stats = ctx?.summary
  const topics = (data?.topics.length ? data.topics : (ctx?.topicMastery ?? []))
    .filter((t) => t.topic && Number.isFinite(t.mastery))
    .slice()
    .sort((a, b) => a.mastery - b.mastery)
  const activity = data?.activity ?? []
  const max = Math.max(1, ...activity.map((d) => d.total))
  const focus = topics[0]?.topic ?? ctx?.strugglingTopics?.[0]
  const shown = topics.filter((t) => view === "All" || (view === "Review" ? t.mastery < 70 : t.mastery >= 70))
  const grades = ctx?.grades?.[0]
  const scores = [
    ["Practice", "Practice"],
    ["Quiz", "Quiz"],
    ["Homework", "Homework"],
    ["MidSemester", "Midterm"],
    ["FinalExam", "Final"],
  ].map(([key, label]) => ({
    label,
    count: stats?.["total" + key + "Attempts"] ?? 0,
    score: stats?.["avg" + key + "Score"],
  }))
  const metrics = [
    ["Lectures complete", stats?.lecturesCompleted],
    ["Practice attempts", stats?.totalPracticeAttempts],
    ["Quiz attempts", stats?.totalQuizAttempts],
    ["Code submissions", stats?.totalCodebenchSubmissions],
  ]
  return (
    <div className="space-y-4">
      <CoraStudyHeader
        section="insights"
        title="Your learning progress"
        description={[
          ctx?.account?.courseCode,
          focus ? "Suggested review · " + focus : "Choose what to practice next.",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <button
            type="button"
            className="flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white"
            onClick={() => onNavigate?.("study-plan")}
          >
            Study plan <ArrowUpRight size={16} />
          </button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(([name, value]) => (
          <div key={name} className="rounded-2xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">{name}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value ?? "—"}</p>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl border bg-card p-5">
            <h3 className="font-semibold">Tutor activity</h3>
            <p className="text-xs text-muted-foreground">Recorded questions · Last 7 days · Central time</p>
            {activity.length ? (
              <div className="mt-4 grid grid-cols-7 gap-2">
                {activity.map((day) => (
                  <div key={day.label} className="flex flex-col items-center gap-1 text-xs">
                    <span>{day.total}</span>
                    <div className="flex h-20 w-full max-w-9 items-end overflow-hidden rounded-lg bg-indigo-500/10">
                      <div
                        className="w-full rounded-lg bg-indigo-500"
                        style={{ height: (100 * day.total) / max + "%" }}
                      />
                    </div>
                    {day.label}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm">{isError ? "Activity unavailable" : "Loading activity…"}</p>
            )}
          </section>
          <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold">
                <Target size={18} />
                Topic mastery
              </h3>
              <button
                type="button"
                aria-label="Refresh topic mastery"
                disabled={isFetching}
                className="rounded-xl p-3 hover:bg-muted"
                onClick={() => void refetch()}
              >
                <RefreshCw size={16} />
              </button>
            </div>
            <div className="my-3 flex flex-wrap gap-1">
              {["All", "Review", "Strong"].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={
                    "rounded-xl px-3 py-2 text-sm " + (view === v ? "bg-indigo-600 text-white" : "bg-muted")
                  }
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="mb-3 text-xs text-muted-foreground">
              Review topics below 70%. Select a topic to practice.
            </p>
            {isError && (
              <p role="alert" className="mb-2 text-sm">
                Couldn’t refresh topic data.{" "}
                <button className="underline" onClick={() => void refetch()}>
                  Retry
                </button>
              </p>
            )}
            {isPending && !topics.length ? (
              <div
                role="status"
                aria-label="Loading mastery"
                className="h-20 rounded-xl bg-muted motion-safe:animate-pulse"
              />
            ) : !shown.length ? (
              <p className="py-4 text-sm">No topics in this group yet.</p>
            ) : null}
            <div className="max-h-[55dvh] divide-y overflow-auto">
              {shown.map((t, index) => (
                <details key={t.topic + index} className="py-3">
                  <summary className="cursor-pointer list-none">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <span className="mr-auto break-words">{t.topic}</span>
                      {pct(t.mastery)}%<ChevronDown size={14} />
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={
                          "h-full rounded-full " + (t.mastery < 70 ? "bg-indigo-500" : "bg-teal-500")
                        }
                        style={{ width: pct(t.mastery) + "%" }}
                      />
                    </div>
                  </summary>
                  <div className="mt-3 flex flex-wrap gap-3 text-sm font-medium text-indigo-700 dark:text-indigo-300">
                    {["Explain", "Quiz me", "Show an example"].map((a) => (
                      <button
                        key={a}
                        type="button"
                        className="py-2 underline"
                        onClick={() =>
                          onDraft?.(a + " on the topic of " + t.topic + ". Start with one short step.")
                        }
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </details>
              ))}
            </div>
            {!shown.length && focus && (
              <button
                className="mt-2 text-sm font-medium underline"
                onClick={() => onDraft?.("Please help me review " + focus + ".")}
              >
                Review {focus}
              </button>
            )}
          </section>
        </div>
        <div className="space-y-4">
          <section className="rounded-2xl border bg-card p-5">
            <h3 className="font-semibold">Assessment averages</h3>
            {scores.map(({ label, count, score }) => (
              <div key={label} className="mt-4">
                <div className="flex justify-between text-sm">
                  <span>{label}</span>
                  <strong>{count && score != null ? pct(score) + "%" : "—"}</strong>
                </div>
                <div className="mt-2 h-2 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-teal-500"
                    style={{ width: (count && score != null ? pct(score) : 0) + "%" }}
                  />
                </div>
              </div>
            ))}
            <Link className="mt-5 block text-sm font-semibold underline" href="/student/dashboard-v2/grades">
              Grades {grades?.letterGrade ? "· " + grades.letterGrade : ""} ↗
            </Link>
          </section>
          <section className="rounded-2xl border bg-card p-5">
            <h3 className="font-semibold">Next assessments</h3>
            {ctx?.upcomingAssessments?.length ? (
              ctx.upcomingAssessments.slice(0, 4).map((a) => (
                <p className="mt-3 text-sm" key={a.id}>
                  {a.title}
                </p>
              ))
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No upcoming assessments reported.</p>
            )}
            <button
              className="mt-3 text-sm font-semibold underline"
              onClick={() =>
                onDraft?.("Help me prioritize a 20-minute review" + (focus ? " of " + focus : "") + ".")
              }
            >
              Ask Cora what to review
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
