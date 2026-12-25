"use client"
import { useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import {
  Users,
  Search,
  RefreshCw,
  Layers,
  ChevronRight,
  ChevronLeft,
  Calculator,
  Clock,
  LifeBuoy,
  LockKeyhole,
  GraduationCap,
} from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { Select, SelectContent, SelectTrigger, SelectValue, SelectItem } from "@/components/ui/select"
import { facultyReadQuery, facultyReadScope } from "@/lib/data/faculty-read"
import {
  gradeKey,
  gradeQuery,
  filterGrades,
  score,
  needsHelp,
  type GradeRow,
} from "@/lib/data/faculty-class-grades"
import { readJson } from "@/lib/data/fetch-json"
import type { GradeCategoryDetailsPayload, GradeCategoryKey } from "@/lib/student-grade-category-details"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { getInstructorData } from "@/lib/auth"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { formatCoursePoints } from "@/lib/student-grade-display"
import { cn } from "@/lib/utils"

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?"
}

const CanvasPanel = dynamic(() => import("@/components/canvas-export-panel").then((m) => m.CanvasExportPanel), {
  loading: () => <Loading />,
})
const categories: Record<GradeCategoryKey, string> = {
  quiz: "Quizzes",
  homework: "Homework",
  midterm: "Midterm",
  final: "Final exam",
  attendance: "Attendance",
  project: "Projects",
  classroom: "Classroom points",
  engagement: "Engagement",
}
type Weights = Record<GradeCategoryKey | "total", number>
const border = "rounded-2xl border border-[var(--border)]"
const muted = "text-xs text-slate-600 dark:text-slate-300"
const size = 10
function Loading() {
  return (
    <div role="status" aria-label="Loading grades" className="space-y-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="size-9 rounded-xl" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="ml-auto h-5 w-20" />
        </div>
      ))}
    </div>
  )
}
const categoryColors:Record<GradeCategoryKey,string>={quiz:"#8061e6",homework:"#0d9488",midterm:"#3884e7",final:"#db5989",attendance:"#d97706",project:"#0891b2",classroom:"#65a30d",engagement:"#ae55d7"}
function Meter({ value,color }: { value: number;color?:string }) {
  return (
    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-[var(--muted)]">
      <span
        className="block h-full rounded-full bg-[var(--cc-accent)]"
        style={{ backgroundColor:color,width: Math.max(0, Math.min(100, value)) + "%" }}
      />
    </span>
  )
}
function Breakdown({ row, weights, session }: { row: GradeRow; weights?: Weights; session: string }) {
  const [category, setCategory] = useState<GradeCategoryKey | null>(null)
  const path =
    "grades/student/category-details?" +
    new URLSearchParams({
      studentId: String(row.student_id),
      session: session === "ALL" ? row.section || session : session,
      category: category || "",
    })
  const items = useQuery({
    ...facultyReadQuery<{ details: GradeCategoryDetailsPayload }>(gradeKey, path, 60000, !!category),
    meta: { persist: false },
  })
  const total = score(row.total_score)
  return (
    <DialogContent className="max-h-[88dvh] overflow-y-auto rounded-2xl border-[var(--border)] bg-[var(--card)] sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="break-words pr-6">{row.full_name}</DialogTitle>
        <DialogDescription>
          {[row.student_number, row.section, row.email].filter(Boolean).join(" · ")}
        </DialogDescription>
      </DialogHeader>
      <div className="flex items-center justify-between rounded-xl bg-[var(--muted)] p-3">
        <div>
          <div className={muted}>Saved grade {row.is_locked ? "· Locked" : ""}</div>
          <strong className="text-xl tabular-nums">
            {total === null ? "No total yet" : formatCoursePoints(total, weights?.total || 0)}
          </strong>
        </div>
        <strong className="text-2xl">{row.letter_grade}</strong>
      </div>
      {row.last_calculated_at && (
        <p className={muted}>Calculated {new Date(row.last_calculated_at).toLocaleString()}</p>
      )}
      {category ? (
        <div className="space-y-3">
          <Button variant="ghost" size="sm" onClick={() => setCategory(null)}>
            <ChevronLeft />
            All categories
          </Button>
          <h3 className="font-semibold">{categories[category]}</h3>
          {items.isPending ? (
            <Loading />
          ) : items.isError ? (
            <Button variant="outline" onClick={() => void items.refetch()}>
              Retry details
            </Button>
          ) : items.data.details.items.length ? (
            items.data.details.items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between gap-3 border-t border-[var(--border)] pt-3 text-sm"
              >
                <div>
                  {item.title}
                  <p className={muted}>{[item.subtitle, item.status, item.date].filter(Boolean).join(" · ")}</p>
                </div>
                <strong className="shrink-0">{item.scoreLabel}</strong>
              </div>
            ))
          ) : (
            <p className={muted}>No individual items available.</p>
          )}
        </div>
      ) : (
        <div>
          <div className={cn(muted, "flex justify-between pb-2")}>
            <span>Category · weight in points</span>
            <span>Score</span>
          </div>
          {(Object.keys(categories) as GradeCategoryKey[]).map((k) => {
            const n = score(k === "engagement" ? row.engagement_credits : row[(k + "_score") as keyof GradeRow])
            return (
              <button
                key={k}
                onClick={() => setCategory(k)}
                className="flex w-full items-center gap-3 border-t border-[var(--border)] py-3 text-left text-sm hover:bg-[var(--muted)]"
              >
                <span className="flex-1">
                  <span aria-hidden className="mr-2 inline-block size-2 rounded-full" style={{backgroundColor:categoryColors[k]}}/>{categories[k]} <span className={muted}>{weights?.[k]}</span>
                </span>
                {n !== null && k !== "engagement" && (
                  <span className="hidden w-24 sm:block">
                    <Meter value={n} color={categoryColors[k]} />
                  </span>
                )}
                <strong className="w-20 text-right tabular-nums">
                  {n === null ? "—" : n.toFixed(1) + (k === "engagement" ? " EC" : "%")}
                </strong>
                <ChevronRight size={15} />
              </button>
            )
          })}
        </div>
      )}
    </DialogContent>
  )
}
export function ClassGradebook() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const instructor = getInstructorData()
  const session = instructor?.selectedSessionCode?.trim() || "ALL"
  return (
    <Workspace
      key={JSON.stringify([courseScopeVersion, ...facultyReadScope(gradeKey), session])}
      id={Number(instructor?.id)}
      session={session}
    />
  )
}
function Workspace({ id, session }: { id: number; session: string }) {
  const [view, setView] = useState("all"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState("name"),
    [page, setPage] = useState(1)
  const [selected, select] = useState<number | null>(null),
    [confirm, setConfirm] = useState(false)
  const client = useQueryClient()
  const query = gradeQuery(id, session)
  const roster = useQuery(query)
  const weights = useQuery({
    ...facultyReadQuery<{ weights: Weights }>(
      gradeKey,
      "grades/weights?session=" + encodeURIComponent(session),
      120000,
    ),
    meta: { persist: false },
  })
  const scale = weights.data?.weights.total || 0
  const rows = useMemo(() => roster.data || [], [roster.data])
  const sections = useMemo(
    () => (session === "ALL" ? Array.from(new Set(rows.map((r) => r.section || "").filter(Boolean))) : [session]),
    [session, rows],
  )
  const pane = useRef<HTMLDivElement>(null)
  const canvasScopeIsSingle = sections.length === 1 && rows.every((r) => r.section === sections[0])
  const scopeLabel =
    session === "ALL" && canvasScopeIsSingle
      ? sections[0]
      : session === "ALL"
        ? [getInstructorData()?.selectedCourseCode, "All sections"].filter(Boolean).join(" · ")
        : session
  const canvasSection = session === "ALL" ? (canvasScopeIsSingle ? sections[0] : "All") : session
  const filtered = useMemo(() => filterGrades(rows, view, search, sort, scale), [rows, view, search, sort, scale])
  const stats = useMemo(() => {
    const totals = rows.map((r) => score(r.total_score)).filter((x): x is number => x !== null)
    return {
      mean: totals.length ? formatCoursePoints(totals.reduce((a, b) => a + b, 0) / totals.length, scale) : "—",
      help: rows.filter((r) => needsHelp(r, scale)).length,
      graded: totals.length,
      missing: rows.length - totals.length,
    }
  }, [rows, scale])
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: [gradeKey] })
  }
  const update = useMutation({
    mutationFn: async () => {
      if (JSON.stringify(query.queryKey) !== JSON.stringify(gradeQuery(id, session).queryKey))
        throw Error("Course changed")
      return readJson<{ calculated: number; errors: number }>(
        await instructorApiFetch("/api/grades/bulk-calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session }),
        }),
      )
    },
    retry: false,
    onSettled: async () => {
      await Promise.all([refresh(), client.invalidateQueries({ queryKey: ["faculty-reports"] })])
    },
  })
  const busy = roster.isFetching || weights.isFetching || update.isPending
  const pages = Math.max(1, Math.ceil(filtered.length / size)),
    current = Math.min(page, pages)
  const active = rows.find((r) => r.student_id === selected)
  const menu = [
    { id: "all", section: "Gradebook", icon: Users, label: "All students", badge: roster.data?.length },
    { id: "help", section: "Review", icon: LifeBuoy, label: "Needs help", badge: roster.data && stats.help },
    { id: "missing", section: "Review", icon: Clock, label: "No total yet", badge: roster.data && stats.missing },
    { id: "canvas", section: "Export", icon: Layers, label: "eCourses Canvas" },
  ]
  if (!query.enabled) return <p>Select a course to view grades.</p>
  return (
    <div
      className={cn(
        border,
        "flex h-[calc(100dvh-14.5rem)] min-h-[22rem] min-w-0 flex-col overflow-hidden bg-[var(--card)] p-3 lg:p-4",
      )}
    >
      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        className="lg:gap-4"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            mobileHorizontal
            title="Class Grades"
            moduleId="class-grades"
            activeId={view}
            items={menu}
            onSelect={(v) => {
              setView(v)
              setSearch("")
              setPage(1)
            }}
          />
        }
      >
        <div
          ref={pane}
          key={view}
          className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain pr-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">
                {view === "all" ? "Class grades" : menu.find((m) => m.id === view)?.label}
              </h2>
              <p className={muted}>
                {scopeLabel}
                {view === "help" ? " · D or F, or below 70% without a letter grade" : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => void refresh()}>
                <RefreshCw className={cn("size-4", busy && "animate-spin")} />
                Refresh
              </Button>
              {view !== "canvas" && (
                <Button
                  size="sm"
                  disabled={busy || !rows.length || !scale || roster.isError || weights.isError}
                  onClick={() => setConfirm(true)}
                >
                  <Calculator className="size-4" />
                  {update.isPending ? "Updating…" : "Recalculate"}
                </Button>
              )}
            </div>
          </div>
          {roster.isError && (
            <p role="alert">
              Couldn’t load grades. {rows.length ? "Showing the last saved view." : ""} Try Refresh.
            </p>
          )}
          {weights.isError && <p role="alert">Weights unavailable. Showing saved points only.</p>}
          {update.isError && <p role="alert">Couldn’t confirm the update. Refresh before trying again.</p>}
          {update.isSuccess && (
            <p role="status">
              Updated {update.data.calculated} grades.{" "}
              {update.data.errors > 0 && String(update.data.errors) + " locked or unsuccessful."}
            </p>
          )}
          {roster.isPending ? (
            <Loading />
          ) : !roster.data ? null : view === "canvas" ? (
            <CanvasPanel
              gradebook
              quizzes={[]}
              sections={sections}
              syncSectionFilter={canvasSection}
              refreshKey={roster.dataUpdatedAt}
              isRefreshing={busy}
            />
          ) : (
            <>
              <div className={cn(border, "grid grid-cols-2 items-center gap-3 p-4 sm:grid-cols-3")}>
                <div>
                  <div className={muted}>Class average</div>
                  <strong className="text-lg tabular-nums">{stats.mean}</strong>
                </div>
                <div>
                  <div className={muted}>Graded</div>
                  <strong className="text-lg">
                    {stats.graded} <span className={muted}>of {rows.length}</span>
                  </strong>
                  <Meter value={(100 * stats.graded) / (rows.length || 1)} />
                </div>
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1 sm:justify-end">
                  <GraduationCap className="size-5 text-[var(--cc-accent)]" />
                  <div>
                    <div className={muted}>Needs help</div>
                    <strong className="text-lg">{stats.help}</strong>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="relative min-w-0 flex-[1_1_12rem]">
                  <Search className="absolute left-3 top-3 size-4" />
                  <Input
                    aria-label="Search students"
                    className="h-10 rounded-xl pl-9"
                    placeholder="Name, ID, email or section"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(1)
                    }}
                  />
                </label>
                <Select
                  value={sort}
                  onValueChange={(v) => {
                    setSort(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Sort grades" className="h-10 w-40 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Name A–Z</SelectItem>
                    <SelectItem value="low">Lowest first</SelectItem>
                    <SelectItem value="high">Highest first</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className={cn(border, "divide-y divide-[var(--border)] overflow-hidden")}>
                {filtered.slice((current - 1) * size, current * size).map((r) => {
                  const n = score(r.total_score)
                  return (
                    <button
                      key={r.student_id}
                      onClick={() => select(r.student_id)}
                      className="flex w-full items-center gap-2 px-3 py-3 text-left hover:bg-[var(--muted)] sm:gap-3"
                    >
                      <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--muted)] text-xs font-semibold sm:flex">
                        {initials(r.full_name || "")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{r.full_name}</span>
                        <span className={cn(muted, "block truncate")}>
                          {[r.student_number, r.section].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {r.is_locked && <LockKeyhole aria-label="Locked" size={14} />}
                      <span className="text-right text-sm font-semibold tabular-nums">
                        {n === null ? "—" : formatCoursePoints(n, scale)}
                        {n !== null && scale > 0 && (
                          <span className="mt-1 block">
                            <Meter value={(100 * n) / scale} />
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "w-9 rounded-lg py-1 text-center text-xs font-semibold",
                          needsHelp(r, scale)
                            ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            : "bg-[var(--muted)]",
                        )}
                      >
                        {r.letter_grade || "—"}
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  )
                })}
                {!filtered.length && (
                  <div className="py-10 text-center text-sm">
                    No students match this view.
                    {search && (
                      <Button
                        variant="link"
                        onClick={() => {
                          setSearch("")
                          setPage(1)
                        }}
                      >
                        Clear search
                      </Button>
                    )}
                  </div>
                )}
              </div>
              {pages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-1 pb-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={current === 1}
                    onClick={() => {
                      setPage(current - 1)
                      pane.current?.scrollTo(0, 0)
                    }}
                  >
                    Previous
                  </Button>
                  <span className={muted}>
                    {filtered.length} students · Page {current} of {pages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={current === pages}
                    onClick={() => {
                      setPage(current + 1)
                      pane.current?.scrollTo(0, 0)
                    }}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </FacultyModuleSplitLayout>
      <Dialog
        open={!!active}
        onOpenChange={(open) => {
          if (!open) select(null)
        }}
      >
        {active && <Breakdown row={active} session={session} weights={weights.data?.weights} />}
      </Dialog>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recalculate class grades?</DialogTitle>
            <DialogDescription>
              This updates saved grades for{" "}
              {session === "ALL" ? "the full course roster (" + rows.length + " students)" : session} using current
              weights. Search and review filters do not limit the update. Locked grades are skipped.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setConfirm(false)
                update.mutate()
              }}
            >
              Update grades
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
