"use client"

import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import { useState, useMemo, useEffect } from "react"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyReadQuery, facultyReadScope } from "@/lib/data/faculty-read"
import { summarize, type Snapshot } from "@/lib/analytics/class-snapshot"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { useClassAnalytics } from "@/hooks/use-class-analytics"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { FacultyModuleSideMenu } from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { getFacultyModuleTheme } from "@/lib/faculty-module-themes"
import { cn } from "@/lib/utils"
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  Target,
  MessageCircle,
  Zap,
  ArrowUpRight,
  BarChart3,
  TrendingUp,
  Users,
  BookOpen,
  Download,
  Search,
  RefreshCw,
  LineChart,
  Brain,
  Layers,
} from "lucide-react"
const CanvasSync = dynamic(() => import("@/components/canvas-assessment-sync").then((m) => m.CanvasSync), {
  loading: Loading,
})
const Canvas = dynamic(() => import("@/components/canvas-export-panel").then((m) => m.CanvasExportPanel), {
  loading: Loading,
})
const Performance = dynamic(
  () =>
    import("@/components/instructor/analytics-performance-view").then((m) => m.InstructorAnalyticsPerformanceView),
  { loading: Loading },
)
const Roster = dynamic(
  () => import("@/components/instructor/ClassAnalyticsPanels").then((m) => m.ClassAnalyticsRosterPanel),
  { loading: Loading },
)
const Signals = dynamic(
  () => import("@/components/instructor/ClassAnalyticsPanels").then((m) => m.ClassAnalyticsOverviewPanels),
  { loading: Loading },
)
const periods = { "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days", "1y": "Last year" }
const types: Record<string, string> = {
  all: "All types",
  quiz: "Quizzes",
  homework: "Homework",
  mid_semester: "Mid-semester",
  final: "Finals",
  practice: "Practice",
}
const tabs = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "performance", label: "Performance", icon: TrendingUp },
  { id: "students", label: "Class roster", icon: Users },
  { id: "assessments", label: "Assessments", icon: BookOpen },
  { id: "trends", label: "Trends", icon: LineChart },
  { id: "ai-tutor", label: "AI Tutor", icon: Brain },
  { id: "canvas", label: "eCourses Canvas", icon: Layers },
]
const moduleKey = "faculty-class-analytics"
const muted = "text-xs text-[#475569] dark:text-[#cbd5e1]"
const panel = "rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-none min-w-0"
export function AnalyticsCanvasWorkspace() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return (
    <CanvasSync key={courseScopeVersion}>
      <AnalyticsGradebookExport />
    </CanvasSync>
  )
}

function AnalyticsGradebookExport() {
  const sections = useQuery({
    ...facultyReadQuery<Pick<Snapshot, "sections">>(
      moduleKey,
      "instructor/advanced-analytics?panel=sections",
      90000,
    ),
    meta: { persist: false },
  })
  if (sections.isError)
    return (
      <div role="alert">
        Couldn’t load sections.{" "}
        <Button variant="outline" size="sm" onClick={() => void sections.refetch()}>
          Retry
        </Button>
      </div>
    )
  if (!sections.data) return <Loading />
  const list = sections.data.sections
  return (
    <Canvas
      compact
      gradebook
      quizzes={[]}
      sections={list}
      syncSectionFilter={list.length === 1 ? list[0] : "All"}
      isRefreshing={sections.isFetching}
      refreshKey={sections.dataUpdatedAt}
      onRefresh={() => void sections.refetch()}
    />
  )
}
function Loading() {
  return (
    <div role="status" aria-label="Loading analytics" className="space-y-3">
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-24 rounded-2xl" />
    </div>
  )
}
function Picker({
  name,
  value,
  options,
  change,
}: {
  name: string
  value: string
  options: Record<string, string>
  change: (s: string) => void
}) {
  return (
    <Select value={value} onValueChange={change}>
      <SelectTrigger aria-label={name} className="h-9 w-auto min-w-32 grow gap-2 rounded-xl sm:grow-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(options).map(([id, label]) => (
          <SelectItem key={id} value={id}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
function percent(n: number) {
  return Number(n).toFixed(1) + "%"
}

type Summary = ReturnType<typeof summarize>
const inset = "rounded-xl bg-[color-mix(in_srgb,var(--cc-accent)_6%,transparent)] p-3"
const tiles = "grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]"
function Metric({
  label,
  value,
  note,
  icon: Icon,
  tone = "var(--cc-accent)",
}: {
  label: string
  value: string | number
  note: string
  icon: typeof Users
  tone?: string
}) {
  return (
    <div className={cn(panel, "p-3.5")}>
      <div className="flex items-center gap-2">
        <span
          className="rounded-lg p-1.5"
          style={{ backgroundColor: "color-mix(in srgb," + tone + " 12%, transparent)", color: tone }}
        >
          <Icon className="size-4" />
        </span>
        <span className={cn(muted, "font-medium")}>{label}</span>
      </div>
      <p className="my-1.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className={muted}>{note}</p>
    </div>
  )
}
function Track({ value, tone = "var(--cc-accent)", marker }: { value: number; tone?: string; marker?: number }) {
  return (
    <span className="relative block h-2 rounded-full bg-black/[.07] dark:bg-white/10">
      <span
        className="block h-full rounded-full"
        style={{ width: Math.max(0, Math.min(100, value)) + "%", backgroundColor: tone }}
      />
      {marker != null && (
        <span
          className="absolute -top-1 h-4 w-0.5 bg-current"
          style={{ left: Math.min(100, Math.max(0, marker)) + "%" }}
        />
      )}
    </span>
  )
}
function Ring({ value, label }: { value: number; label: string }) {
  return (
    <div className="relative grid size-32 shrink-0 place-items-center">
      <svg
        className="absolute inset-0 size-full -rotate-90"
        aria-hidden="true"
        viewBox="0 0 100 100"
        fill="none"
        strokeWidth="9"
      >
        <circle cx="50" cy="50" r="43" stroke="currentColor" opacity=".08" />
        <circle
          cx="50"
          cy="50"
          r="43"
          stroke="var(--cc-accent)"
          pathLength="100"
          strokeDasharray={Math.min(100, value) + " 100"}
          strokeLinecap={value ? "round" : "butt"}
        />
      </svg>
      <div className="text-center">
        <strong className="block text-xl">{Math.round(value)}%</strong>
        <span className={muted}>{label}</span>
      </div>
    </div>
  )
}
function ActivityChart({ days }: { days: Summary["dailyTrends"] }) {
  const [date, setDate] = useState("")
  const peak = days.reduce((a, b) => (a.attempts >= b.attempts ? a : b))
  const selected = days.find((x) => x.date === date) ?? peak
  const format = (day: string) =>
    new Date(day.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    })
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Daily attempts</h3>
        <span className={muted}>
          Peak · {peak.attempts} on {format(peak.date)}
        </span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="flex items-end gap-1" style={{ minWidth: days.length * 48 }}>
          {days.map((x) => (
            <button
              type="button"
              key={x.date}
              aria-label={x.date + ", " + x.attempts + " attempts"}
              aria-pressed={selected === x}
              onClick={() => setDate(x.date)}
              className="group flex flex-1 flex-col items-center gap-1 rounded-lg py-1 hover:bg-[var(--muted)] focus-visible:outline-offset-[-2px]"
            >
              <span className="flex h-32 w-full flex-col items-center justify-end gap-1 text-xs tabular-nums">
                {x.attempts}
                <span
                  className="w-3/5 max-w-12 rounded-t-md bg-[var(--cc-accent)] transition-opacity group-hover:opacity-100"
                  style={{
                    height: Math.max(3, (100 * x.attempts) / peak.attempts),
                    opacity: selected === x ? 1 : 0.45,
                  }}
                />
              </span>
              <span className={muted}>{format(x.date)}</span>
            </button>
          ))}
        </div>
      </div>
      <div
        aria-live="polite"
        className={cn(inset, "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums")}
      >
        <strong>{format(selected.date)}</strong>
        <span>{selected.unique_students} students</span>
        <span>
          {selected.completed}/{selected.attempts} completed
        </span>
        <span>{selected.scored ? percent(selected.avg_score) + " average" : "No scores"}</span>
      </div>
    </div>
  )
}
function download(rows: (string | number)[][], tab: string) {
  const csv = rows
    .map((line) =>
      line
        .map(
          (value) =>
            '"' +
            String(value)
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n")
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
  a.download = "class-" + tab + "-" + new Date().toISOString().slice(0, 10) + ".csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
interface AdvancedAnalyticsData {
  topicPerformance: Array<{
    topic: string
    attempts: number
    unique_students: number
    avg_score: number
    total_assessments: number
  }>
  questionTypePerformance: Array<{
    question_type: string
    attempts: number
    unique_students: number
    avg_score: number
    total_assessments: number
  }>
  difficultyAnalysis: Array<{
    difficulty: string
    attempts: number
    unique_students: number
    avg_score: number
    total_assessments: number
  }>
  aiTutorStats: {
    total_conversations: number
    unique_students: number
    avg_rating: number
  }
  practiceStats: {
    total_attempts: number
    unique_students: number
    avg_score: number
    passed_attempts: number
  }
}

export function InstructorAdvancedAnalytics({
  embedInHub,
  activeTab: controlledTab,
  onActiveTabChange,
  hideSideMenu,
}: {
  embedInDashboard?: boolean
  embedInHub?: boolean
  activeTab?: string
  onActiveTabChange?: (tab: string) => void
  hideSideMenu?: boolean
} = {}) {
  const fp = embedInHub
    ? facultyEmbedChrome("advanced-analytics").p
    : getFacultyModuleTheme("advanced-analytics").page

  const [period, setPeriod] = useState("30d")
  const [kind, setKind] = useState("all")
  const [internalTab, setInternalTab] = useState("overview")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [table, setTable] = useState(false)
  const activeTab = tabs.find((t) => t.id === (controlledTab ?? internalTab))?.id ?? "overview"
  const { courseScopeVersion } = useInstructorDashboardV2()
  const client = useQueryClient()
  const roster = activeTab === "students",
    canvas = activeTab === "canvas",
    tutor = activeTab === "ai-tutor",
    performance = activeTab === "performance"
  const assessment = !roster && !canvas && !tutor
  const engagement = useClassAnalytics(courseScopeVersion, roster)
  const snapshot = useQuery({
    ...facultyReadQuery<Snapshot>(
      moduleKey,
      "instructor/advanced-analytics?panel=snapshot&period=" + period,
      90000,
      assessment,
    ),
    meta: { persist: false },
  })
  const extra = useQuery({
    ...facultyReadQuery<AdvancedAnalyticsData>(
      moduleKey,
      "instructor/advanced-analytics?panel=" +
        (tutor ? "tutor" : "questions") +
        "&period=" +
        period +
        "&assessmentType=" +
        (tutor ? "all" : kind),
      90000,
      tutor || performance,
    ),
    meta: { persist: false },
  })
  const data = useMemo(
    () => summarize(snapshot.data ?? { students: 0, sections: [], attempts: [] }, kind),
    [snapshot.data, kind],
  )
  const { overview: o } = data
  const details = data.assessments.filter((x) => x.first.title.toLowerCase().includes(search.trim().toLowerCase()))
  const pages = Math.max(1, Math.ceil(details.length / 10)),
    current = Math.min(page, pages)
  const loading = roster ? engagement.loading : tutor ? extra.isPending : snapshot.isPending
  const busy = snapshot.isFetching || extra.isFetching || engagement.fetching
  const failed = roster ? engagement.error : tutor ? extra.isError : snapshot.isError
  const refresh = () => void client.invalidateQueries({ queryKey: facultyReadScope(moduleKey) })
  useEffect(() => {
    setPage(1)
    setSearch("")
    document.querySelector("[data-class-analytics]")?.scrollTo(0, 0)
  }, [activeTab, courseScopeVersion])
  const completion = o.attempts ? percent((100 * o.completed) / o.attempts) : "—"
  const avg = o.scored ? percent(o.avg_score) : "—"
  const ai = extra.data?.aiTutorStats,
    practice = extra.data?.practiceStats
  const exportView = () => {
    if (roster)
      return download(
        [
          [
            "Student",
            "ID",
            "Section",
            "Engagement",
            "Assessment average",
            "Attendance",
            "Practice attempts",
            "Classroom points",
          ],
          ...engagement
            .filterAndSort(search, "name")
            .map((r) => [
              r.student.full_name,
              r.student.student_id,
              r.student.section ?? "",
              r.engagementScore,
              r.assessmentAvg ?? "",
              r.attendanceRate ?? "",
              r.practiceAttempts,
              r.classroomPoints,
            ]),
        ],
        activeTab,
      )
    if (tutor && ai && practice)
      return download(
        [
          ["Period", "Conversations", "Students", "Rating", "Practice attempts", "Practice average"],
          [
            period,
            ai.total_conversations,
            ai.unique_students,
            ai.avg_rating,
            practice.total_attempts,
            practice.avg_score,
          ],
        ],
        activeTab,
      )
    if (performance && extra.data)
      return download(
        [
          ["Period", "Type", "Average", "Median", "Pass rate", "Scored submissions"],
          [period, types[kind], avg, percent(o.median_score), percent(o.pass_rate), o.scored],
          ["Group", "Category", "Responses", "Students", "Average"],
          ...extra.data.topicPerformance.map((r) => [
            "Topic",
            r.topic,
            r.attempts,
            r.unique_students,
            percent(r.avg_score),
          ]),
          ...extra.data.questionTypePerformance.map((r) => [
            "Question type",
            r.question_type,
            r.attempts,
            r.unique_students,
            percent(r.avg_score),
          ]),
          ...extra.data.difficultyAnalysis.map((r) => [
            "Difficulty",
            r.difficulty,
            r.attempts,
            r.unique_students,
            percent(r.avg_score),
          ]),
        ],
        activeTab,
      )
    const series = activeTab === "trends" ? data.dailyTrends : details
    download(
      [
        ["Period", "Type", "Roster", "Total assessments", "Total attempts", "Completed", "Average", "Completion"],
        [period, types[kind], o.total_students, o.total_assessments, o.attempts, o.completed, avg, completion],
        [activeTab === "trends" ? "Date (Central)" : "Assessment", "Attempts", "Students", "Completed", "Average"],
        ...series.map((x) => [
          activeTab === "trends" ? x.label : x.first.title,
          x.attempts,
          x.unique_students,
          x.completed,
          x.scored ? percent(x.avg_score) : "",
        ]),
      ],
      activeTab,
    )
  }
  const chrome = {
    cardBase: panel,
    cardHeaderBase: "flex items-center gap-2 text-base font-semibold",
    cardIconBase: cn("rounded-xl p-2", fp.iconBg),
    cardIcon: cn("size-4", fp.iconText),
  }
  const empty = (
    <p className={cn(panel, "p-8 text-center text-sm")}>
      No attempts in this period. Try a longer date range or another assessment type.
    </p>
  )
  const go = onActiveTabChange ?? setInternalTab
  const ranked = data.assessments.filter((x) => x.scored).sort((a, b) => a.avg_score - b.avg_score)
  const below = data.scoreDistribution.slice(0, 3).reduce((a, b) => a + b.count, 0)
  const metrics = "grid grid-cols-2 gap-2 @min-[43rem]:grid-cols-4"
  const section = snapshot.data?.sections.length === 1 ? snapshot.data.sections[0] : "All"
  if (!buildInstructorApiHeaders()["x-course-id"]) return <p>Select a course to load analytics.</p>
  const body = canvas ? (
    <AnalyticsCanvasWorkspace />
  ) : (
    <div className="@container min-w-0 space-y-3 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{tabs.find((t) => t.id === activeTab)?.label}</h2>
        {roster && (
          <label className="relative order-last w-full min-w-0 @min-[34rem]:order-none @min-[34rem]:mx-1 @min-[34rem]:w-auto @min-[34rem]:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              type="search"
              aria-label="Search by name, ID or section"
              placeholder="Search by name, ID or section"
              className="h-9 rounded-xl pl-9 text-sm shadow-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        )}
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={refresh}>
            <RefreshCw className={cn("size-4", busy && "animate-spin")} />
            Refresh
          </Button>
          <Button
            size="sm"
            disabled={
              loading ||
              !!failed ||
              busy ||
              (performance && extra.isError) ||
              (roster && engagement.failures.length > 0)
            }
            onClick={exportView}
          >
            <Download className="size-4" />
            Export CSV
          </Button>
        </div>
      </div>
      {!roster && (
        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "assessments" && (
            <Input
              className="h-9 min-w-0 flex-[1_1_11rem] rounded-xl"
              placeholder="Search assessments"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          )}
          <Picker
            name="Time period"
            options={periods}
            value={period}
            change={(v) => {
              setPeriod(v)
              setPage(1)
            }}
          />
          {assessment && (
            <Picker
              name="Assessment type"
              options={types}
              value={kind}
              change={(v) => {
                setKind(v)
                setPage(1)
              }}
            />
          )}
          {assessment && snapshot.data && (
            <span className={cn(muted, "ml-auto")}>
              {section === "All" ? "All sections" : section} · {o.total_students} students
            </span>
          )}
        </div>
      )}
      {failed && <p role="alert">Couldn’t update this view. Use Refresh to retry.</p>}
      {loading ? (
        <Loading />
      ) : roster ? (
        <>
          {engagement.failures.length > 0 && (
            <p role="alert">
              Incomplete activity data. Unavailable modules: {engagement.failures.join(", ")}. Engagement scores
              may be understated.
            </p>
          )}
          {!engagement.error && (
            <>
              <Roster key={search} rows={engagement.rows} searchQuery={search} chrome={chrome} />
              <Signals
                overview={engagement.overview}
                engagementDistribution={engagement.engagementDistribution}
                weeklyTrend={engagement.weeklyTrend}
                rosterCount={engagement.rows.length}
                chrome={chrome}
              />
            </>
          )}
        </>
      ) : tutor ? (
        ai &&
        practice && (
          <>
            <div className={tiles}>
              <section className={cn(panel, "space-y-5 p-5")}>
                <h3 className="flex items-center gap-2 font-semibold">
                  <MessageCircle className="size-5 text-[var(--cc-accent)]" />
                  Tutor conversations
                </h3>
                <div>
                  <p className="text-4xl font-semibold tracking-tight">{ai.total_conversations}</p>
                  <p className={cn(muted, "mt-2")}>Conversations across {ai.unique_students} students</p>
                </div>
                <div className={inset}>
                  <p className={muted}>Conversations per active student</p>
                  <strong className="text-xl">
                    {Number(ai.unique_students) ? (ai.total_conversations / ai.unique_students).toFixed(1) : "—"}
                  </strong>
                </div>
                <div className="flex justify-between text-sm">
                  Average rating
                  <strong>{Number(ai.avg_rating) ? Number(ai.avg_rating).toFixed(1) : "Unrated"}</strong>
                </div>
              </section>
              <section className={cn(panel, "space-y-5 p-5")}>
                <h3 className="flex items-center gap-2 font-semibold">
                  <Zap className="size-5 text-[var(--cc-accent)]" />
                  Practice Hub
                </h3>
                {Number(practice.total_attempts) ? (
                  <>
                    <div className="flex flex-wrap items-center justify-evenly gap-4">
                      <Ring value={(100 * practice.passed_attempts) / practice.total_attempts} label="Passed" />
                      <div className="space-y-2 text-sm">
                        <p>
                          <strong>{practice.unique_students}</strong> students
                        </p>
                        <p>
                          <strong>{practice.total_attempts}</strong> attempts
                        </p>
                        <p>
                          <strong>{percent(practice.avg_score)}</strong> average
                        </p>
                      </div>
                    </div>
                    <div className={cn(inset, "flex flex-wrap justify-between gap-2 text-sm")}>
                      <strong>{practice.passed_attempts} at 70% or above</strong>
                      <span>{practice.total_attempts - practice.passed_attempts} other attempts</span>
                    </div>
                  </>
                ) : (
                  <p className={muted}>No completed practice in this period.</p>
                )}
              </section>
            </div>
          </>
        )
      ) : !snapshot.data ? null : !o.attempts ? (
        empty
      ) : activeTab === "overview" ? (
        <>
          <div className={metrics}>
            <Metric
              icon={Users}
              label="Active students"
              value={o.unique_students}
              note={"of " + o.total_students + " enrolled"}
            />
            <Metric
              icon={Activity}
              tone="#0d9488"
              label="Attempts"
              value={o.attempts}
              note={o.total_assessments + " assessments"}
            />
            <Metric
              icon={Target}
              tone="#4285df"
              label="Average score"
              value={avg}
              note={o.scored ? percent(o.median_score) + " median" : "No scores"}
            />
            <Metric
              icon={CheckCircle2}
              tone="#0d9488"
              label="Completion"
              value={completion}
              note={o.completed + " completed"}
            />
          </div>
          <div className={tiles}>
            <section className={cn(panel, "space-y-4 p-4")}>
              <h3 className="text-sm font-semibold">Score breakdown</h3>
              {o.scored ? (
                <div className="flex flex-wrap items-center justify-evenly gap-3">
                  <Ring value={o.pass_rate} label="At least 70%" />
                  <div className="space-y-3 text-sm">
                    <p>
                      <strong>{o.scored - below}</strong> at least 70%
                    </p>
                    <p>
                      <strong>{below}</strong> below 70%
                    </p>
                    <p className={muted}>{o.scored} scored attempts</p>
                  </div>
                </div>
              ) : (
                <p>No scores yet</p>
              )}
              <Button variant="outline" size="sm" className="w-full" onClick={() => go("performance")}>
                Review performance <ArrowUpRight className="size-4" />
              </Button>
            </section>
            <section className={cn(panel, "space-y-4 p-4")}>
              <h3 className="text-sm font-semibold">Average by type</h3>
              {data.assessmentTypePerformance.map((x) => (
                <div key={x.label} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                    <span>
                      {types[x.label] || x.label}{" "}
                      <span className={muted}>
                        · {x.completed}/{x.attempts} complete
                      </span>
                    </span>
                    <strong>{x.scored ? percent(x.avg_score) : "—"}</strong>
                  </div>
                  <Track value={x.avg_score} marker={70} tone={x.avg_score >= 70 ? "#0d9488" : "#d97706"} />
                </div>
              ))}
              <p className={muted}>Vertical marks show 70%. Scores include retakes.</p>
            </section>
          </div>
          <div className={tiles}>
            <section className={cn(panel, "p-4")}>
              <ActivityChart days={data.dailyTrends} />
            </section>
            <section className={cn(panel, "p-4")}>
              <h3 className="mb-2 text-sm font-semibold">Lowest assessment averages</h3>
              {ranked.slice(0, 4).map((x) => (
                <div
                  key={x.label}
                  className="flex items-center justify-between gap-2 border-b border-[var(--border)] py-3 text-sm"
                >
                  <span className="min-w-0 break-words">
                    {x.first.title}
                    <small className={cn(muted, "block")}>{x.scored} scored attempts</small>
                  </span>
                  <strong>{percent(x.avg_score)}</strong>
                </div>
              ))}
              {!ranked.length && <p className={muted}>No scored assessments</p>}
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => go("assessments")}>
                Compare assessments <ArrowUpRight className="size-4" />
              </Button>
            </section>
          </div>
          <section className={cn(panel, "flex flex-wrap items-center gap-4 p-4 text-sm")}>
            <h3 className="font-semibold">Section averages</h3>
            {data.sessionPerformance.map((x) => (
              <span key={x.label}>
                {x.label} · {x.unique_students} active · <strong>{x.scored ? percent(x.avg_score) : "—"}</strong>
              </span>
            ))}
          </section>
        </>
      ) : performance ? (
        extra.isError ? (
          <p role="alert">Question analysis unavailable. Use Refresh to retry.</p>
        ) : !extra.data ? (
          <Loading />
        ) : !o.scored ? (
          <p>No scored submissions yet.</p>
        ) : (
          <Performance data={{ ...extra.data, ...data }} emptyMessage={empty} />
        )
      ) : activeTab === "assessments" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>{details.length} assessments</span>
            <span className={muted}>Vertical marks show the filtered average · {avg}</span>
          </div>
          {!details.length ? (
            <p className={cn(panel, "p-6 text-center text-sm")}>No assessments match your search.</p>
          ) : (
            <div className={cn(panel, "divide-y divide-[var(--border)]")}>
              {details.slice((current - 1) * 10, current * 10).map((x) => (
                <details key={x.label} className="group p-4">
                  <summary className="flex cursor-pointer list-none items-center gap-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-semibold">{x.first.title}</span>
                      <span className={muted}>
                        {types[x.first.type] || x.first.type} · {x.unique_students} students · {x.completed}/
                        {x.attempts} complete
                      </span>
                    </span>
                    <span className="hidden w-1/4 @min-[30rem]:block">
                      {!!x.scored && <Track value={x.avg_score} marker={o.avg_score} />}
                    </span>
                    <strong className="w-14 text-right tabular-nums">
                      {x.scored ? percent(x.avg_score) : "—"}
                    </strong>
                    <ChevronDown className="size-4 group-open:rotate-180" />
                  </summary>
                  <dl className={cn(inset, "mt-3 grid grid-cols-2 gap-3 @min-[32rem]:grid-cols-4")}>
                    {[
                      ["Scored", x.scored],
                      ["Median", x.scored ? percent(x.median_score) : "—"],
                      ["At least 70%", x.scored ? percent(x.pass_rate) : "—"],
                      ["Range", x.scored ? percent(x.min_score) + " – " + percent(x.max_score) : "—"],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className={muted}>{k}</dt>
                        <dd className="mt-1 text-sm font-semibold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              ))}
            </div>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                disabled={current === 1}
                onClick={() => {
                  setPage(current - 1)
                  document.querySelector("[data-class-analytics]")?.scrollTo(0, 0)
                }}
              >
                Previous
              </Button>
              {current} of {pages}
              <Button
                variant="outline"
                size="sm"
                disabled={current === pages}
                onClick={() => {
                  setPage(current + 1)
                  document.querySelector("[data-class-analytics]")?.scrollTo(0, 0)
                }}
              >
                Next
              </Button>
            </div>
          )}
        </>
      ) : (
        <section className={cn(panel, "space-y-4 p-4")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Active days · Central time</h3>
            <Button size="sm" variant="outline" onClick={() => setTable(!table)}>
              {table ? "Show chart" : "Show table"}
            </Button>
          </div>
          {!table ? (
            <ActivityChart days={data.dailyTrends} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs tabular-nums">
                <thead>
                  <tr className={muted}>
                    <th className="text-left">Date</th>
                    <th>Attempts</th>
                    <th>Students</th>
                    <th>Completed</th>
                    <th>Avg. score</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.dailyTrends].reverse().map((x) => (
                    <tr className="border-t border-[var(--border)]" key={x.date}>
                      <td className="py-3 text-left">{x.date}</td>
                      <td className="px-1">
                        <span className="flex items-center justify-end gap-2">{x.attempts}</span>
                      </td>
                      <td>{x.unique_students}</td>
                      <td>{x.completed}</td>
                      <td>{x.scored ? percent(x.avg_score) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
  if (hideSideMenu) return body
  return (
    <FacultyModuleSplitLayout
      scrollMode="page"
      menu={
        <FacultyModuleSideMenu
          moduleId="advanced-analytics"
          title="Class Analytics"
          activeId={activeTab}
          items={tabs}
          onSelect={onActiveTabChange ?? setInternalTab}
        />
      }
    >
      {body}
    </FacultyModuleSplitLayout>
  )
}
