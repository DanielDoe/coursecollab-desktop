"use client"

import styles from "./grades.module.css"
import Link from "next/link"
import { useEffect, useState, type CSSProperties } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ChartColumn,
  Layers,
  SlidersHorizontal,
  Sparkles,
  RefreshCw,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  RotateCcw,
  BookOpen,
  Code,
  ScrollText,
  Brain,
  MessageSquare,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { getStudentData, studentApiFetch } from "@/lib/auth"
import { dbTimeToCDT } from "@/lib/timezone"
import { GradesAwaitingReviewBanner } from "@/components/student/dashboard-v2/GradesAwaitingReviewBanner"
import {
  buildStudentGradeCategories,
  resolveStudentGradeDisplay,
  coursePointScale,
  formatStudentCategoryScore,
  projectCoursePoints,
  type StudentGradeApiProvisional,
} from "@/lib/student-grade-display"
import type {
  GradeCategoryDetailsPayload,
  GradeCategoryKey,
} from "@/lib/student-grade-category-details"

const tabs = [
  ["Overview", ChartColumn],
  ["Breakdown", Layers],
  ["Simulator", SlidersHorizontal],
  ["Engagement", Sparkles],
] as const
type Tab = (typeof tabs)[number][0]
type Snapshot = {
  grade: Record<string, unknown> & {
    total_score?: number
    letter_grade?: string
  }
  weights: Record<string, number>
  provisional?: StudentGradeApiProvisional
}
const panel =
  "rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--cc-text)] shadow-sm"
const secondary = "text-sm text-slate-600 dark:text-slate-300"
const action =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-3 text-sm font-semibold hover:bg-[var(--muted)] disabled:opacity-60"
const fmt = (n: number) => Number(n.toFixed(2)).toString()
const colors = [
  "#7565ea",
  "#169e97",
  "#5687df",
  "#d98632",
  "#b568ce",
  "#139979",
  "#cc6273",
  "#5176bc",
]
const activities = [
  [
    "practice_hub_credits",
    "Practice Hub",
    "Practice course questions",
    "practice",
    Brain,
  ],
  [
    "playground_credits",
    "Playground",
    "Explore interactive activities",
    "playground",
    Code,
  ],
  [
    "lecture_reading_credits",
    "Lecture reading",
    "Review your slides",
    "lectures",
    BookOpen,
  ],
  [
    "syllabus_credits",
    "Syllabus",
    "Review course expectations",
    "syllabus",
    ScrollText,
  ],
  [
    "course_evaluation_credits",
    "Course evaluation",
    "Credit follows approval",
    "",
    MessageSquare,
  ],
] as const

function useRecord<T>(
  scope: string,
  path: string,
  field: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["gradebook", scope, path, field],
    enabled: !!scope && enabled,
    staleTime: 30000,
    refetchOnWindowFocus: false,
    retry: 1,
    queryFn: async ({ signal }): Promise<T> => {
      const res = await studentApiFetch(
        path + (path.includes("?") ? "&" : "?") + scope,
        {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
        },
      )
      if (!res.ok) throw new Error("Could not load record")
      const data = await res.json()
      if (
        !data?.[field] ||
        (field === "details" && !Array.isArray(data.details.items))
      )
        throw new Error("Incomplete record")
      return field === "grade" ? data : data[field]
    },
  })
}
function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading grade information"
      className="space-y-4 motion-safe:animate-pulse"
    >
      <div className="h-48 rounded-2xl bg-[var(--muted)]" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-14 rounded-xl bg-[var(--muted)]" />
      ))}
    </div>
  )
}
function Retry({ retry }: { retry: () => void }) {
  return (
    <div
      role="alert"
      className={
        panel + " flex flex-wrap items-center justify-between gap-3 p-5"
      }
    >
      Couldn’t load this information.
      <button className={action} onClick={retry}>
        Try again
      </button>
    </div>
  )
}

function Meter({ percent, color }: { percent: number; color: string }) {
  return (
    <span
      aria-hidden
      className="block h-2 overflow-hidden rounded-full bg-[var(--muted)]"
    >
      <span
        className="block h-full rounded-full motion-safe:transition-[width]"
        style={{
          backgroundColor: color,
          width: Math.min(100, Math.max(0, percent)) + "%",
        }}
      />
    </span>
  )
}
function Summary({
  value,
  max,
  title,
  label,
  description,
  children,
}: {
  value: number | null
  max: number
  title: string
  label: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <section className="flex flex-wrap items-center gap-5 rounded-2xl bg-[#171b38] p-5 text-white sm:gap-8 sm:p-7">
      <div className="relative grid size-28 place-content-center text-center sm:size-36">
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 -rotate-90"
          aria-hidden
        >
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="#353c5a"
            strokeWidth="8"
          />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="#53dfc8"
            strokeWidth="8"
            pathLength="100"
            strokeLinecap={value != null && value > 0 ? "round" : "butt"}
            strokeDasharray={
              (max > 0 && value != null
                ? Math.max(0, Math.min(100, (value * 100) / max))
                : 0) + " 100"
            }
          />
        </svg>
        <strong className="text-2xl tabular-nums tracking-tight sm:text-3xl">
          {value == null ? "—" : fmt(value)}
        </strong>
        <span className="text-xs text-slate-300">
          {max > 0 ? "of " + fmt(max) : "points"}
        </span>
      </div>
      <div className="min-w-[9rem] flex-1 space-y-1">
        <span className="text-sm font-medium text-teal-200">{label}</span>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {title}
        </h2>
        <p className="max-w-lg text-sm leading-relaxed text-slate-300">
          {description}
        </p>
      </div>
      {children}
    </section>
  )
}

export default function GradesPage() {
  const [scope, setScope] = useState("")
  const [tab, setTab] = useState<Tab>("Overview")
  const [selected, select] = useState<GradeCategoryKey | null>(null)
  const [edits, setEdits] = useState<Partial<Record<GradeCategoryKey, number>>>(
    {},
  )
  const client = useQueryClient()
  useEffect(() => {
    const student = getStudentData()
    const id =
      student?.databaseId || sessionStorage.getItem("studentDatabaseId")
    setScope(
      id
        ? new URLSearchParams({
            studentId: String(id),
            session:
              student?.section ||
              sessionStorage.getItem("studentSection") ||
              "ALL",
          }).toString()
        : "missing",
    )
  }, [])
  const valid = scope !== "missing"
  // Warm the independent activity read alongside the overview and retain it across tab changes.
  const credits = useRecord<Record<string, number>>(
    scope,
    "/api/engagement-credits",
    "credits",
    valid,
  )
  const grades = useRecord<Snapshot>(
    scope,
    "/api/grades/student",
    "grade",
    valid,
  )
  const details = useRecord<GradeCategoryDetailsPayload>(
    scope,
    "/api/grades/student/category-details?category=" + selected,
    "details",
    valid && !!selected,
  )
  if (!valid) return <Retry retry={() => window.location.reload()} />
  const index = tabs.findIndex(([name]) => name === tab)
  const active = tab === "Engagement" ? credits : grades
  const data = grades.data
  const rows = buildStudentGradeCategories(data ?? {})
  const display = resolveStudentGradeDisplay(data ?? {})
  const recordedCredits =
    data?.provisional?.scores?.engagement ?? data?.grade.engagement_credits
  const creditTotal = credits.data?.total_credits ?? recordedCredits
  const scale = coursePointScale(data?.weights)
  const total = display.totalScore
  const projected = projectCoursePoints(total, rows, edits)
  const delta = projected - total
  const refresh = () =>
    void client.invalidateQueries({ queryKey: ["gradebook", scope] })
  const score = (row: (typeof rows)[number]) =>
    formatStudentCategoryScore(
      row.score,
      row.name,
      display.categoryStatus,
      row.underReview,
    )
  return (
    <div className="w-full min-w-0 shrink-0 space-y-4 pb-6 text-[var(--cc-text)]">
      <h1 className="sr-only">Grades</h1>
      <div className={panel + " flex items-center pr-1"}>
      <div
        role="group"
        aria-label="Grade views"
        className={"min-w-0 flex-1 " + styles.views}
        style={
          {
            "--desktop": index * 100 + "%",
            "--column": (index % 2) * 100 + "%",
            "--row": Math.floor(index / 2) * 100 + "%",
          } as CSSProperties
        }
      >
        {tabs.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              const query = name === "Engagement" ? credits : grades
              if (query.isStale && !query.isFetching) void query.refetch()
              setTab(name)
            }}
            className={
              "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold " +
              (tab === name ? "text-white" : "hover:text-[var(--cc-accent)]")
            }
          >
            <Icon className="hidden size-4 min-[420px]:block" />
            {name}
          </button>
        ))}
      </div>
      <button aria-label="Refresh grades" title="Refresh grades" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-[var(--muted)] disabled:opacity-60" disabled={active.isFetching} onClick={refresh}>
        <RefreshCw className={active.isFetching ? "size-4 motion-safe:animate-spin" : "size-4"} />
      </button>
      </div>
      {active.isError && <Retry retry={refresh} />}
      {tab === "Engagement" ? (
        <>
          <Summary
            title="Engagement credits"
            label={
              credits.data
                ? "Activity rewards"
                : recordedCredits != null
                  ? "Gradebook total"
                  : "Engagement"
            }
            value={creditTotal == null ? null : Number(creditTotal)}
            max={100}
            description="Your total includes approved credits and any transfers. Activity caps can make it different from the sum below."
          />
          <div
            className={panel + " divide-y divide-[var(--border)] px-4 sm:px-6"}
          >
            {activities.map(([key, label, hint, route, Icon], i) => {
              const content = (
                <>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--muted)]">
                    <Icon className="size-5" style={{ color: colors[i] }} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{label}</h3>
                    <p className={secondary}>{hint}</p>
                  </div>
                  <strong className="tabular-nums">
                    {credits.data ? (
                      fmt(Number(credits.data[key] ?? 0)) + " cr"
                    ) : credits.isPending ? (
                      <span
                        className="block h-4 w-12 rounded bg-[var(--muted)] motion-safe:animate-pulse"
                        aria-label="Updating credits"
                      />
                    ) : (
                      "—"
                    )}
                  </strong>
                  {route ? (
                    <ArrowUpRight className="size-4" />
                  ) : (
                    <span className="size-4" />
                  )}
                </>
              )
              const style = "flex items-center gap-3 py-4"
              return route ? (
                <Link
                  key={key}
                  className={style + " hover:text-indigo-500"}
                  prefetch={false}
                  href={"/student/dashboard-v2/" + route}
                >
                  {content}
                </Link>
              ) : (
                <div key={key} className={style}>
                  {content}
                </div>
              )
            })}
          </div>
        </>
      ) : active.isPending ? (
        <Loading />
      ) : (
        data && (
          <>
            {tab === "Overview" && (
              <>
                <Summary
                  title="Course points"
                  label={display.letterLabel}
                  value={total}
                  max={scale}
                  description={
                    display.pendingCategories.length
                      ? "Awaiting scores for " +
                        display.pendingCategories.join(", ") +
                        "."
                      : "Current total across all grade categories."
                  }
                >
                  <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-100 px-4 text-sm font-semibold text-slate-950 hover:bg-white"
                    onClick={() => setTab("Simulator")}
                  >
                    Try a scenario <ArrowRight className="size-4" />
                  </button>
                </Summary>
                <section className={panel + " p-4 sm:p-6"}>
                  <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold">
                      Points by category
                    </h2>
                    <button
                      className={action}
                      onClick={() => setTab("Breakdown")}
                    >
                      See breakdown <ArrowRight className="size-4" />
                    </button>
                  </header>
                  {rows.map((row, i) => (
                    <button
                      key={row.key}
                      onClick={() => select(row.key)}
                      className="grid min-h-14 w-full grid-cols-[1fr_auto] items-center gap-2 rounded-xl px-2 py-2 text-left text-sm hover:bg-[var(--muted)] sm:grid-cols-[8rem_1fr_9rem_auto] sm:gap-4"
                    >
                      <span className="font-medium">{row.name}</span>
                      <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                        <Meter
                          percent={
                            row.weight
                              ? (100 * row.contribution) / row.weight
                              : 0
                          }
                          color={colors[i]}
                        />
                      </span>
                      <span className="text-right tabular-nums">
                        {row.pending
                          ? score(row)
                          : fmt(row.contribution) +
                            " / " +
                            fmt(row.weight) +
                            " pts"}
                      </span>
                      <ChevronRight className="hidden size-4 sm:block" />
                    </button>
                  ))}
                </section>
                <GradesAwaitingReviewBanner />
              </>
            )}
            {tab === "Breakdown" && (
              <>
                <p className={secondary}>
                  Select a category to see individual scores and review status.
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  {rows.map((row, i) => (
                    <button
                      key={row.key}
                      className={
                        panel +
                        " space-y-4 p-5 text-left hover:border-indigo-400"
                      }
                      onClick={() => select(row.key)}
                    >
                      <span className="flex items-center gap-2 font-semibold">
                        <span
                          className="size-3 rounded-full"
                          style={{ backgroundColor: colors[i] }}
                        />
                        {row.name}
                        <ChevronRight className="ml-auto size-4" />
                      </span>
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <strong className="text-xl tabular-nums">
                          {score(row)}
                        </strong>
                        <span className={secondary}>
                          {row.pending
                            ? fmt(row.weight) + " pts available"
                            : fmt(row.contribution) +
                              " of " +
                              fmt(row.weight) +
                              " pts"}
                        </span>
                      </span>
                      <Meter percent={row.score} color={colors[i]} />
                    </button>
                  ))}
                </div>
              </>
            )}
            {tab === "Simulator" && (
              <>
                <Summary
                  title="Projected points"
                  value={projected}
                  max={scale}
                  label={
                    (delta > 0 ? "+" : "") + fmt(delta) + " pts vs. current"
                  }
                  description="Adjust category scores to explore a scenario. Your recorded grades stay unchanged."
                >
                  <button
                    className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-60"
                    disabled={!Object.keys(edits).length}
                    onClick={() => setEdits({})}
                  >
                    <RotateCcw className="size-4" />
                    Reset
                  </button>
                </Summary>
                <div
                  className={
                    panel + " divide-y divide-[var(--border)] px-4 sm:px-6"
                  }
                >
                  {rows.map((row, i) => {
                    const value = edits[row.key] ?? row.score
                    const update = (n: number) =>
                      setEdits((prev) => ({
                        ...prev,
                        [row.key]: Math.min(100, Math.max(0, n)),
                      }))
                    return (
                      <div
                        style={
                          {
                            "--tone": colors[i],
                            "--fill": Math.min(100, Math.max(0, value)) + "%",
                          } as CSSProperties
                        }
                        className="grid items-center gap-x-5 gap-y-1 py-3 md:grid-cols-[12rem_minmax(0,1fr)]"
                        key={row.key}
                      >
                        <div>
                          <h3 className="flex items-center gap-2 font-semibold">
                            <span
                              aria-hidden
                              className="size-2.5 rounded-full bg-[var(--tone)]"
                            />
                            {row.name}
                          </h3>
                          <p className={secondary}>
                            {score(row)} · {fmt(row.weight)} pts allocated
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            aria-label={row.name + " slider"}
                            type="range"
                            min="0"
                            max="100"
                            step="0.1"
                            className={styles.range}
                            aria-valuetext={
                              fmt(value) +
                              (row.key === "engagement"
                                ? " credits"
                                : " percent")
                            }
                            value={value}
                            onChange={(e) => update(e.target.valueAsNumber)}
                          />
                          <label className={styles.value}>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              aria-label={row.name + " projected score"}
                              value={fmt(value)}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                update(e.target.valueAsNumber || 0)
                              }
                            />
                            <span className="text-sm">
                              {row.key === "engagement" ? "cr" : "%"}
                            </span>
                          </label>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </>
        )
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) select(null)
        }}
      >
        <DialogContent className="max-h-[85dvh] max-w-[min(94vw,40rem)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {rows.find((row) => row.key === selected)?.name} details
            </DialogTitle>
            <DialogDescription>
              {details.data?.summary || "Individual scores and status"}
              {rows.find((row) => row.key === selected)?.pending &&
                " · This category is still pending in the course total."}
              {selected &&
                ["quiz", "homework", "midterm", "final"].includes(selected) &&
                " · Best released attempts are shown. Course grading rules determine which scores count."}
            </DialogDescription>
          </DialogHeader>
          {details.isPending ? (
            <Loading />
          ) : details.isError ? (
            <Retry retry={() => void details.refetch()} />
          ) : !details.data.items.length ? (
            <p>No entries yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {details.data.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div className="min-w-0 flex-1 basis-40 break-words">
                    <strong className="text-sm">{item.title}</strong>
                    <p className={secondary}>
                      {item.date && selected !== "classroom"
                        ? dbTimeToCDT(item.date, "MMM d, yyyy · h:mm a z")
                        : item.subtitle ||
                          (item.date && dbTimeToCDT(item.date, "MMM d, yyyy"))}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <strong>{item.scoreLabel}</strong>
                    <p className={secondary}>
                      {item.status?.replaceAll("_", " ")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
