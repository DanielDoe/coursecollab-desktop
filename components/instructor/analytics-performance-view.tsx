"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
type PerformanceData = {
  overview: {
    total_attempts: number
    average_score: number
    completed_attempts: number
  }
  assessmentTypePerformance: Array<{
    type: string
    attempts: number
    unique_students: number
    avg_score: number
    scored: number
    min_score: number
    max_score: number
  }>
  sessionPerformance: Array<{
    session_code: string
    session_name: string
    scored: number
    attempts: number
    unique_students: number
    avg_score: number
  }>
  topicPerformance: Array<{
    topic: string
    attempts: number
    unique_students: number
    avg_score: number
  }>
  questionTypePerformance: Array<{
    question_type: string
    attempts: number
    unique_students: number
    avg_score: number
  }>
  difficultyAnalysis: Array<{
    difficulty: string
    attempts: number
    unique_students: number
    avg_score: number
  }>
  performanceSummary?: {
    unique_learners: number
    pass_rate: number
    min_score: number
    max_score: number
    median_score: number
  }
  scoreDistribution?: Array<{
    range: string
    count: number
    sort_order?: number
  }>
}

function num(value: unknown): number {
  const n = typeof value === "string" ? parseFloat(value) : Number(value)
  return Number.isFinite(n) ? n : 0
}

function formatQuestionTypeLabel(raw: string): string {
  const key = (raw || "").toLowerCase()
  const labels: Record<string, string> = {
    mcq: "Multiple choice",
    multiple_choice: "Multiple choice",
    true_false: "True / false",
    select_all: "Select all",
    fill_blank: "Fill in the blank",
    code_write: "Code write",
    code_problem: "Code problem",
    code_debug: "Debug code",
    code_write_plot: "Code + plot",
    code_explain: "Code explain",
    circuit_submission: "Circuit upload",
    multi_part: "Multi-part",
    short_answer: "Short answer",
  }
  return labels[key] ?? raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

const card = "min-w-0 rounded-2xl border border-[var(--border)] p-4"
const note = "text-xs text-[#475569] dark:text-[#cbd5e1]"
const pct = (x: number) => num(x).toFixed(1) + "%"
export function InstructorAnalyticsPerformanceView({
  data,
  emptyMessage,
}: {
  data: PerformanceData
  emptyMessage: React.ReactNode
}) {
  const [view, setView] = useState("Topics")
  const groups = [
    { label: "Topics", rows: data.topicPerformance.map((x) => ({ ...x, label: x.topic || "General" })) },
    {
      label: "Question types",
      rows: data.questionTypePerformance.map((x) => ({
        ...x,
        label: formatQuestionTypeLabel(x.question_type || "Other"),
      })),
    },
    {
      label: "Difficulty",
      rows: data.difficultyAnalysis.map((x) => ({ ...x, label: x.difficulty || "Unspecified" })),
    },
    {
      label: "Assessment types",
      rows: data.assessmentTypePerformance
        .filter((x) => x.scored)
        .map((x) => ({ ...x, label: formatQuestionTypeLabel(x.type) })),
    },
    {
      label: "Sections",
      rows: data.sessionPerformance.filter((x) => x.scored).map((x) => ({ ...x, label: x.session_code })),
    },
  ]
  const rows = groups
    .find((x) => x.label === view)!
    .rows.slice()
    .sort((a, b) => num(a.avg_score) - num(b.avg_score))
  const unit = view === "Sections" || view === "Assessment types" ? "attempts" : "answers"
  const focus = rows.find(
    (row) =>
      num(row.unique_students) >= 2 &&
      num(row.avg_score) < 70 &&
      row.label !== "General" &&
      row.label !== "unknown",
  )
  const dist = data.scoreDistribution ?? []
  const total = dist.reduce((sum, x) => sum + x.count, 0)
  const max = Math.max(1, ...dist.map((x) => x.count))
  const summary = data.performanceSummary
  if (!total || !summary) return <>{emptyMessage}</>
  return (
    <div className="space-y-4">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Score distribution</h3>
          <span className={note}>
            {total} scored attempts · {pct(summary.pass_rate)} at 70% or above
          </span>
        </div>
        <div className="mt-4 grid gap-5 @min-[38rem]:grid-cols-[1fr_11rem]">
          <div className="grid grid-cols-6 gap-1 text-center text-xs tabular-nums">
            {dist.map((x, i) => (
              <div key={x.range} className="flex flex-col items-center justify-end gap-2">
                <strong>{x.count}</strong>
                <div
                  className="w-2/3 max-w-16 rounded-t-md"
                  style={{
                    background: i < 3 ? "#d97706" : "#0d9488",
                    height: x.count ? Math.max(3, (x.count / max) * 128) : 0,
                  }}
                />
                <span className={note}>{x.range}</span>
              </div>
            ))}
          </div>
          <dl className="flex flex-wrap justify-between gap-3 rounded-xl bg-[color-mix(in_srgb,var(--cc-accent)_6%,transparent)] p-3">
            {[
              ["Average", pct(data.overview.average_score)],
              ["Median", pct(summary.median_score)],
              ["Range", pct(summary.min_score) + " – " + pct(summary.max_score)],
              ["Submitted", summary.unique_learners + " students"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className={note}>{label}</dt>
                <dd className="font-semibold text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className={card}>
        <div className="mb-4 flex flex-wrap justify-between gap-2">
          <h3 className="font-semibold">Review by score</h3>
          <span className={note}>Lowest averages first</span>
        </div>
        <div className="mb-4 flex flex-wrap gap-1">
          {groups.map((g) => (
            <button
              key={g.label}
              type="button"
              aria-pressed={view === g.label}
              onClick={() => setView(g.label)}
              className="rounded-full border border-[var(--border)] px-3 py-2 text-xs font-medium transition-colors hover:bg-[var(--muted)] aria-pressed:border-[var(--cc-accent)] aria-pressed:bg-[color-mix(in_srgb,var(--cc-accent)_14%,transparent)]"
            >
              {g.label}
            </button>
          ))}
        </div>
        {focus && (
          <div className="mb-3 rounded-xl bg-amber-500/10 p-3 text-sm break-words">
            <strong>Review first · {focus.label}</strong>
            <p className={note + " mt-1"}>
              {pct(focus.avg_score)} average across {focus.attempts} {unit} from {focus.unique_students} students.
            </p>
          </div>
        )}
        {!rows.length ? (
          <p className={note}>No {view.toLowerCase()} recorded for this selection.</p>
        ) : (
          rows.map((x, i) => (
            <details key={view + x.label + i} className="group border-t border-[var(--border)] py-3">
              <summary className="flex cursor-pointer list-none items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 break-words font-medium">{x.label}</span>
                <span className="h-2 w-1/3 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: Math.min(100, Math.max(0, num(x.avg_score))) + "%",
                      background: num(x.avg_score) < 70 ? "#d97706" : "#0d9488",
                    }}
                  />
                </span>
                <strong className="w-14 text-right">{pct(x.avg_score)}</strong>
                <ChevronDown className="size-4 group-open:rotate-180" />
              </summary>
              <p className={note + " mt-2"}>
                {x.unique_students} students · {x.attempts} {unit} ·{" "}
                {num(x.avg_score) === 70
                  ? "At 70%"
                  : Math.abs(num(x.avg_score) - 70).toFixed(1) +
                    " percentage points " +
                    (num(x.avg_score) > 70 ? "above" : "below") +
                    " 70%"}
              </p>
            </details>
          ))
        )}
      </section>
    </div>
  )
}
