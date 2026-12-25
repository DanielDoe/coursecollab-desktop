"use client"

import { useMemo } from "react"
import {
  ArrowRight,
  Award,
  ChartNoAxesColumn,
  ChevronRight,
  CircleHelp,
  Code2,
  GraduationCap,
  History,
  PenLine,
  Sparkles,
  Trophy,
} from "lucide-react"
import { classroomPointIsProvisional } from "@/lib/classroom-points-ai-feedback.shared"
import { resolveClassroomDisplayPoints } from "@/lib/classroom-point-booster"
import {
  classroomPointHistoryTitle,
  type ClassroomPointHistoryRow,
} from "@/components/classroom-point-history-detail"
import type { ClassroomPointsBrowseId } from "./ClassroomPointsBrowseNav"

type AwardRow = ClassroomPointHistoryRow & { points: number; awarded_at: string; status?: string | null }
type Props = {
  totalPoints: number
  maxPoints: number
  awardCount: number
  myRank: number | null
  gradePoints: string
  points: AwardRow[]
  gap: number | null
  openCodeCount: number
  openSolutionsCount: number
  pendingReviewCount: number
  assignmentsReady: boolean
  onNavigate: (id: ClassroomPointsBrowseId) => void
  onAward: (id: number) => void
}

const names: Record<string, string> = {
  code_submission: "Code",
  solution_submission: "Solutions",
  presentation: "Presentations",
  participation: "Participation",
  quiz_bonus: "Quiz bonus",
  extra_credit: "Extra credit",
  other: "Other",
}
const date = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" })
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 })
const card = "min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm"
const muted = "text-[var(--cc-text-secondary)]"
const palette = ["#7065ed", "#18afa2", "#ee9851", "#4999df", "#d86e99", "#8691a9", "#b18a46"]

function Summit() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 190"
      className="pointer-events-none absolute right-0 top-1 h-[92px] w-[38%] sm:bottom-0 sm:top-auto sm:h-full sm:w-[39%]"
      preserveAspectRatio="xMaxYMax meet"
    >
      <circle cx="236" cy="117" r="89" fill="#252650" />
      <circle cx="236" cy="117" r="69" fill="#32336b" />
      <circle cx="236" cy="117" r="51" fill="#444589" />
      <path d="M40 190 144 100 222 190M216 190 324 84 401 190" fill="#414488" />
      <path d="m115 125 29-25 25 29-23-12-6 8-3-8zM301 107l23-23 22 30-24-12-5 9-4-9z" fill="#929be9" />
      <path d="M236 74V19" stroke="#fef6df" strokeWidth="3" strokeLinecap="round" />
      <path d="M237 20q12-6 25 0t26-1l-7 11 7 12q-12 6-26 1t-25 0Z" fill="#ffc85b" />
      <path d="m94 190 142-123 124 123" fill="#8986fc" />
      <path d="m236 67-31 78 27-12-20 57h148Z" fill="#5655c3" />
      <path d="m236 67-50 43 29-8 6 11 16-19 33 10Z" fill="#e1e7ff" />
      <path d="M0 190q90-40 180-19t180-23v42" fill="#323465" />
      <path
        d="M126 190c-6-22 76-16 63-35s42-17 41-39"
        fill="none"
        stroke="#8ff4d7"
        strokeDasharray="4 6"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g fill="#ffe8a8">
        {[
          [108, 64],
          [180, 36],
          [325, 51],
          [67, 136],
        ].map(([x, y]) => (
          <path key={x} transform={`translate(${x} ${y})`} d="M0-6 1-1 5 0 1 1 0 6-1 1-5 0-1-1Z" />
        ))}
      </g>
    </svg>
  )
}

export function ClassroomPointsOverviewPanel({
  totalPoints,
  maxPoints,
  awardCount,
  myRank,
  gradePoints,
  points,
  gap,
  openCodeCount,
  openSolutionsCount,
  pendingReviewCount,
  assignmentsReady,
  onNavigate,
  onAward,
}: Props) {
  const remaining = Math.max(0, maxPoints - totalPoints)
  const percent = maxPoints > 0 ? Math.max(0, Math.min((totalPoints / maxPoints) * 100, 100)) : 0
  const open = openCodeCount + openSolutionsCount
  const { mix, provisional, recent, week } = useMemo(() => {
    const counts = new Map<string, number>()
    const since = Date.now() - 7 * 86400000
    let week = 0
    let provisional = 0
    for (const point of points) {
      const name = names[point.category] ?? "Other"
      counts.set(name, (counts.get(name) ?? 0) + 1)
      if (classroomPointIsProvisional(point)) provisional++
      if (Date.parse(point.awarded_at) >= since) week++
    }
    const recent = [...points].sort((a, b) => Date.parse(b.awarded_at) - Date.parse(a.awarded_at)).slice(0, 4)
    return { mix: [...counts].sort((a, b) => b[1] - a[1]), recent, week, provisional }
  }, [points])

  return (
    <div className="space-y-4 text-[var(--cc-text)]">
      <section className={card + " overflow-hidden"}>
        <div className="relative isolate overflow-hidden bg-[#191b39] p-5 text-white sm:px-7 sm:py-6">
          <Summit />
          <div className="relative sm:w-[60%]">
            <h1 className="flex items-center gap-2 text-sm font-medium text-indigo-100">
              <Trophy className="size-4 text-amber-300" />
              Classroom points
            </h1>
            <div className="mt-2 flex max-sm:w-[66%] flex-wrap items-baseline gap-x-2 tabular-nums">
              <strong className="text-3xl tracking-tight sm:text-5xl">{number.format(totalPoints)}</strong>
              <span className="text-sm sm:text-base text-indigo-100">of {number.format(maxPoints)} pts</span>
            </div>
            <div
              role="progressbar"
              aria-label="Progress toward full classroom credit"
              aria-valuenow={percent}
              className="mt-5 h-2 rounded-full bg-white/15"
            >
              <div
                className="h-full rounded-full bg-[#6ce8cf] motion-safe:transition-[width]"
                style={{ width: percent + "%" }}
              />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-indigo-100 sm:text-sm">
              <span className="font-semibold text-teal-200">{number.format(percent)}%</span>
              <span>
                {remaining ? number.format(remaining) + " pts to full credit" : "Full credit reached"}
              </span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-[var(--border)] py-4">
          {[
            {
              label: "Grade credit",
              value: gradePoints + " / 10",
              icon: GraduationCap,
              color: "text-teal-600 dark:text-teal-300",
            },
            {
              label: "Awards",
              value: String(awardCount),
              icon: Award,
              color: "text-indigo-600 dark:text-indigo-300",
              action: "history" as const,
            },
            {
              label: "Class rank",
              value: myRank ? "#" + myRank : "—",
              icon: Trophy,
              color: "text-amber-600 dark:text-amber-300",
              action: "leaderboard" as const,
            },
          ].map(({ label, value, icon: Icon, color, action }) => {
            const body = (
              <>
                <Icon className={"size-5 shrink-0 " + color} />
                <span>
                  <span className={"block text-[11px] sm:text-xs " + muted}>{label}</span>
                  <strong className="block text-sm tabular-nums sm:text-xl">{value}</strong>
                </span>
              </>
            )
            const style =
              "flex min-w-0 flex-col items-center justify-center gap-1 text-center sm:flex-row sm:gap-3 sm:text-left"
            return action ? (
              <button
                key={label}
                type="button"
                onClick={() => onNavigate(action)}
                className={style + " group hover:text-[var(--cc-accent)]"}
              >
                {body}
                <ChevronRight className="hidden size-4 opacity-50 transition-transform motion-safe:group-hover:translate-x-1 sm:block" />
              </button>
            ) : (
              <div key={label} className={style}>
                {body}
              </div>
            )
          })}
        </div>
      </section>

      <div className="grid min-w-0 gap-4 md:grid-cols-[1.3fr_1fr]">
        <section className={card + " order-2 px-4 pb-2 sm:px-5 md:order-1"}>
          <div className="flex items-center justify-between gap-2 py-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <History className="size-4" />
              Recent awards
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("history")}
              className="flex min-h-11 items-center gap-1 text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300"
            >
              View all <ArrowRight className="size-4" />
            </button>
          </div>
          {provisional > 0 && (
            <p className="mb-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs leading-5 text-amber-900 dark:text-amber-200">
              {provisional} provisional {provisional === 1 ? "score" : "scores"} may change after instructor
              review.
            </p>
          )}
          {!recent.length && (
            <p className={"py-6 text-sm " + muted}>
              Your first award will appear here. Participate in class or submit an assignment to earn points.
            </p>
          )}
          <div className="divide-y divide-[var(--border)]">
            {recent.map((point) => {
              const code = point.category === "code_submission"
              const solution = point.category === "solution_submission"
              const Icon = code ? Code2 : solution ? PenLine : Award
              const value =
                code || solution
                  ? resolveClassroomDisplayPoints(
                      Number(point.points),
                      Math.max(1, Number(point.point_booster) || 1),
                    )
                  : Number(point.points)
              return (
                <button
                  key={point.id}
                  type="button"
                  onClick={() => onAward(point.id)}
                  className="group flex w-full items-center gap-3 py-3.5 text-left"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold group-hover:underline">
                      {classroomPointHistoryTitle(point)}
                    </span>
                    <span className={"text-xs " + muted}>
                      {Number.isFinite(Date.parse(point.awarded_at)) &&
                        date.format(new Date(point.awarded_at))}
                      {classroomPointIsProvisional(point) && " · Provisional"}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-teal-700 dark:text-teal-300">
                    {value > 0 ? "+" : ""}
                    {number.format(value)} pts
                  </span>
                  <ChevronRight className="size-4 shrink-0 opacity-50" />
                </button>
              )
            })}
          </div>
        </section>

        <div className="contents md:order-2 md:flex md:min-w-0 md:flex-col md:gap-4">
          <section className={card + " order-1 p-5"}>
            <h2 className="flex items-center gap-2 font-semibold">
              <Sparkles className="size-4 text-indigo-500" />
              Cora suggests
            </h2>
            {!assignmentsReady ? (
              <p className={"mt-2 text-sm " + muted}>Check your award history for recent feedback.</p>
            ) : (
              <>
                <p className={"mt-2 text-sm leading-6 " + muted}>
                  {open
                    ? `You have ${open} open ${open === 1 ? "assignment" : "assignments"}. Start with the earliest deadline.`
                    : "No open assignments. You can still earn points through class participation and presentations."}
                </p>
                {pendingReviewCount > 0 && (
                  <p className={"mt-1 text-xs " + muted}>{pendingReviewCount} awaiting review</p>
                )}
                {open > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {openCodeCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigate("code")}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--cc-accent)] px-4 text-sm font-medium text-white hover:bg-[var(--cc-accent-hover)]"
                      >
                        <Code2 className="size-4" />
                        View code ({openCodeCount})
                      </button>
                    )}
                    {openSolutionsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigate("solutions")}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-medium hover:bg-[var(--muted)]"
                      >
                        <PenLine className="size-4" />
                        Solutions ({openSolutionsCount})
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
          <section className={card + " order-3 flex-1 p-5"}>
            <h2 className="flex items-center gap-2 font-semibold">
              <ChartNoAxesColumn className="size-4 text-teal-600" />
              Award breakdown
            </h2>
            <p className={"mt-2 text-xs " + muted}>
              {week} earned in the last 7 days
              {gap != null && gap > 0 && " · " + number.format(gap) + " pts to tie the next rank"}
            </p>
            {mix.length > 0 && (
              <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full">
                {mix.map(([label, count], i) => (
                  <div key={label} style={{ flex: count, backgroundColor: palette[i] }} />
                ))}
              </div>
            )}
            {mix.map(([label, count], i) => (
              <div key={label} className="mt-3 flex items-center gap-2 text-sm">
                <span className="size-2 rounded-full" style={{ backgroundColor: palette[i] }} />
                {label}
                <strong className="ml-auto tabular-nums">{count}</strong>
              </div>
            ))}
            <details className="mt-3 border-t border-[var(--border)] pt-1 text-sm">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-medium text-indigo-700 dark:text-indigo-300">
                <CircleHelp className="size-4" />
                How points work
              </summary>
              <p className={"leading-6 " + muted}>
                Every {number.format(maxPoints / 10)} classroom points adds one grade point, up to 10. Check
                assignment details for available point boosters.
              </p>
            </details>
          </section>
        </div>
      </div>
    </div>
  )
}
