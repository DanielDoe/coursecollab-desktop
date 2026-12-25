"use client"
import { useQuery } from "@tanstack/react-query"
import { benchQuery } from "@/lib/data/faculty-codebench"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { ChevronRight, RefreshCw, Search } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { LecturePagination } from "../lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type {
  CodebenchRecentActivityItem,
  CodebenchStudentActivityPayload,
} from "@/lib/codebench-instructor-student-activity"
import { studioToolLabel } from "@/lib/codebench-studio-analytics"

import { cn } from "@/lib/utils"
import { InstructorLiveClassroomDebugLog } from "@/components/instructor/codebench/InstructorLiveClassroomDebugLog"

const STUDENTS_PER_PAGE = 12
const CLASSROOM_POINTS_HREF = "/faculty/dashboard/assessments/classroom-points"

function formatWhen(value: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

function toneClass(tone: CodebenchRecentActivityItem["tone"]) {
  switch (tone) {
    case "error":
      return "border-red-500/30 bg-red-500/8 text-red-700 dark:text-red-300"
    case "ok":
      return "border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300"
    case "tool":
      return "border-[color-mix(in_srgb,var(--cc-accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--cc-accent)_10%,var(--card))] text-[var(--cc-accent)]"
    case "submit":
      return "border-blue-500/30 bg-blue-500/8 text-blue-700 dark:text-blue-300"
    default:
      return "border-[var(--border)] bg-[var(--muted)]/40 text-[var(--cc-text-muted)]"
  }
}

export function InstructorCodebenchStudentActivityPanel() {
  const [tab, show] = useState("Roster")
  const [selected, select] = useState<number | null>(null)
  const [sort, order] = useState("recent")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<string>("all")
  const [windowDays, setWindowDays] = useState("30")
  const [studentsPage, setStudentsPage] = useState(1)

  const query = useQuery(
    benchQuery<CodebenchStudentActivityPayload>(
      "instructor/codebench/student-activity?days=" + encodeURIComponent(windowDays),
      15000,
    ),
  )
  const payload = query.data,
    loading = query.isFetching,
    loadError = query.error?.message,
    load = () => query.refetch()

  const rows = useMemo(() => {
    const students = payload?.students ?? []
    const q = search.trim().toLowerCase()
    return students
      .filter((row) => {
        if (filter === "active" && !row.engaged) return false
        if (filter === "not_started" && row.engaged) return false
        if (filter === "errors" && !(row.compileErrors > row.compileSuccesses && row.runs >= 2)) return false
        if (!q) return true
        return [row.fullName, row.studentId, row.email, row.section, row.sessionCode]
          .filter(Boolean)
          .some((part) => String(part).toLowerCase().includes(q))
      })
      .sort((a, b) =>
        sort === "name"
          ? a.fullName.localeCompare(b.fullName)
          : sort === "errors"
            ? b.compileErrors - a.compileErrors
            : sort === "runs"
              ? b.runs - a.runs
              : (Date.parse(b.lastActivityAt ?? "") || 0) - (Date.parse(a.lastActivityAt ?? "") || 0),
      )
  }, [filter, payload?.students, search, sort])

  const totalStudentsPages = Math.max(1, Math.ceil(rows.length / STUDENTS_PER_PAGE))
  const paginatedRows = useMemo(() => {
    const start = (studentsPage - 1) * STUDENTS_PER_PAGE
    return rows.slice(start, start + STUDENTS_PER_PAGE)
  }, [rows, studentsPage])

  useEffect(() => {
    setStudentsPage(1)
  }, [search, filter, windowDays, sort])

  useEffect(() => {
    if (studentsPage > totalStudentsPages) setStudentsPage(totalStudentsPages)
  }, [studentsPage, totalStudentsPages])

  const student = payload?.students.find((r) => r.studentDbId === selected)
  const events = payload?.recent ?? []
  const [eventPage, setEventPage] = useState(1)
  const feedPage = Math.min(eventPage, Math.ceil(events.length / 10) || 1)
  useEffect(() => setEventPage(1), [windowDays])
  const recent = (list: CodebenchRecentActivityItem[]) =>
    !list.length ? (
      <p className="py-5 text-sm text-[var(--cc-text-muted)]">No matching events in the recent feed.</p>
    ) : (
      <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] px-4">
        {list.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-2 py-3 text-sm [overflow-wrap:anywhere]">
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-medium">{item.studentName}</p>
              <p className="text-xs text-[var(--cc-text-muted)]">{formatWhen(item.createdAt)}</p>
            </div>
            <span className={cn("rounded-lg border px-2 py-1 text-xs", toneClass(item.tone))}>{item.title}</span>
            {item.detail && <p className="w-full text-xs text-[var(--cc-text-muted)]">{item.detail}</p>}
          </li>
        ))}
      </ul>
    )
  return (
    <section data-lecture-pane="" className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">Student activity</h2>
        {tab !== "Live log" && (
          <>
            <Select value={windowDays} onValueChange={setWindowDays}>
              <SelectTrigger aria-label="Activity period" className="h-9 w-auto gap-3 shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["7", "30", "90"].map((n) => (
                  <SelectItem key={n} value={n}>
                    Last {n} days
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" disabled={loading} onClick={() => void load()}>
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </Button>
          </>
        )}
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-[var(--border)] bg-slate-50 dark:bg-[#191a20] p-1">
          {["Roster", "Recent", "Live log"].map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => show(t)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-2 text-xs font-medium",
                tab === t
                  ? "bg-[var(--sidebar-accent)] text-[var(--cc-accent)] dark:bg-[#39315d] dark:text-[#eeeaff]"
                  : "text-[var(--cc-text-muted)]",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <Link href={CLASSROOM_POINTS_HREF} className="text-xs font-medium text-[var(--cc-accent)] hover:underline">
          Review submissions ↗
        </Link>
      </div>
      {tab === "Live log" ? (
        <InstructorLiveClassroomDebugLog />
      ) : (
        <>
          {loadError && (
            <p role="alert" className="text-sm text-destructive">
              {loadError}
            </p>
          )}
          {query.isPending ? (
            <ModuleListSkeleton rows={5} />
          ) : (
            payload && (
              <>
                <dl className="grid grid-cols-2 gap-2 @[540px]/codebench-panel:grid-cols-4">
                  {[
                    ["Active", payload.summary.activeStudents + " / " + payload.summary.totalStudents],
                    ["Not started", payload.summary.notStartedStudents],
                    ["Runs", payload.summary.totalRuns],
                    ["Submissions", payload.summary.totalSubmissions],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-[var(--border)] p-3">
                      <dt className="text-xs text-[var(--cc-text-muted)]">{k}</dt>
                      <dd className="mt-1 text-xl font-semibold tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
                {tab === "Recent" ? (
                  <>
                    {recent(events.slice(10 * (feedPage - 1), 10 * feedPage))}
                    <LecturePagination
                      count={events.length}
                      size={10}
                      label="Event"
                      page={feedPage}
                      change={setEventPage}
                    />
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative min-w-0 flex-1 basis-44">
                        <Search className="absolute left-3 top-3" size={15} />
                        <Input
                          aria-label="Search students"
                          type="search"
                          placeholder="Search students"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          className="h-10 pl-9 shadow-none"
                        />
                      </div>
                      <Select value={filter} onValueChange={setFilter}>
                        <SelectTrigger className="h-10 w-auto gap-3 shadow-none" aria-label="Participation">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All students</SelectItem>
                          <SelectItem value="active">Active in CodeBench</SelectItem>
                          <SelectItem value="not_started">Not started</SelectItem>
                          <SelectItem value="errors">Frequent errors</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={sort} onValueChange={order}>
                        <SelectTrigger className="h-10 w-auto gap-3 shadow-none" aria-label="Sort students">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="recent">Last active</SelectItem>
                          <SelectItem value="name">Name A–Z</SelectItem>
                          <SelectItem value="runs">Most runs</SelectItem>
                          <SelectItem value="errors">Most errors</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {filter === "errors" && (
                      <p className="text-xs text-[var(--cc-text-muted)]">
                        At least two runs and more compilation errors than successful builds.
                      </p>
                    )}
                    <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)]">
                      {!rows.length && <p className="p-6 text-center text-sm">No matching students.</p>}
                      <div
                        aria-hidden
                        className="hidden grid-cols-[minmax(0,1fr)_4rem_5rem_6rem_8rem_1rem] gap-2 bg-slate-50 dark:bg-[#191a20] px-4 py-3 text-right text-xs font-medium text-[var(--cc-text-muted)] @[660px]/codebench-panel:grid"
                      >
                        <span className="text-left">Student</span>
                        <span>Runs</span>
                        <span>Errors</span>
                        <span>Submitted</span>
                        <span>Last active</span>
                      </div>
                      {paginatedRows.map((r) => (
                        <button
                          key={r.studentDbId}
                          onClick={() => select(r.studentDbId)}
                          className="grid w-full grid-cols-[1fr_1fr_1fr_1rem] items-center gap-2 px-4 py-3 text-left text-sm tabular-nums transition-colors hover:bg-[var(--sidebar-accent)] focus-visible:outline-offset-[-2px] @[660px]/codebench-panel:grid-cols-[minmax(0,1fr)_4rem_5rem_6rem_8rem_1rem] @[660px]/codebench-panel:text-right"
                        >
                          <span className="col-span-3 min-w-0 text-left [overflow-wrap:anywhere] @[660px]/codebench-panel:col-span-1">
                            <span className="font-medium">{r.fullName}</span>
                            <span className="mt-0.5 block text-xs text-[var(--cc-text-muted)]">
                              {[r.studentId, r.sessionCode || r.section].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          {[
                            [r.runs, "Runs"],
                            [r.compileErrors, "Errors"],
                            [r.submissions, "Submitted"],
                          ].map(([v, k]) => (
                            <span
                              key={k}
                              className={cn(
                                "row-start-2 @[660px]/codebench-panel:row-auto",
                                k === "Errors" && v ? "text-amber-700 dark:text-amber-300" : "",
                              )}
                            >
                              <span className="block text-xs text-[var(--cc-text-muted)] @[660px]/codebench-panel:sr-only">
                                {k}
                              </span>
                              {v}
                            </span>
                          ))}
                          <span className="col-span-3 text-xs text-[var(--cc-text-muted)] @[660px]/codebench-panel:col-span-1">
                            {r.engaged ? formatWhen(r.lastActivityAt) : "Not started"}
                          </span>
                          <ChevronRight
                            className="col-start-4 row-start-1 text-[var(--cc-text-muted)] @[660px]/codebench-panel:col-start-6"
                            size={16}
                          />
                        </button>
                      ))}
                    </div>
                    <LecturePagination
                      label="Student"
                      page={studentsPage}
                      change={setStudentsPage}
                      count={rows.length}
                      size={STUDENTS_PER_PAGE}
                    />
                  </>
                )}
              </>
            )
          )}
        </>
      )}
      <Sheet
        open={!!student}
        onOpenChange={(v) => {
          if (!v) select(null)
        }}
      >
        <SheetContent className="overflow-y-auto p-5 sm:max-w-lg [&>button]:size-8 [&>button]:grid [&>button]:place-items-center">
          {student && (
            <>
              <SheetHeader className="px-0">
                <SheetTitle>{student.fullName}</SheetTitle>
                <SheetDescription>
                  {student.sessionCode || student.section} · Last {windowDays} days
                </SheetDescription>
              </SheetHeader>
              <dl className="grid grid-cols-2 gap-2">
                {[
                  ["Runs", student.runs],
                  ["Submissions", student.submissions],
                  ["Successful builds", student.compileSuccesses],
                  ["Compile errors", student.compileErrors],
                  ["Saves", student.saves],
                  ["Cora tools used", student.coraToolUses],
                  ["Last submission", formatWhen(student.lastSubmissionAt)],
                  ["Last Cora tool", student.lastCoraTool ? studioToolLabel(student.lastCoraTool) : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-[var(--border)] p-3">
                    <dt className="text-xs text-[var(--cc-text-muted)]">{k}</dt>
                    <dd className="mt-1 text-sm font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              {student.detail && <p className="mt-4 text-sm">{student.detail}</p>}
              <h3 className="mb-2 mt-5 font-semibold">Recent events</h3>
              {recent(events.filter((e) => e.studentDbId === student.studentDbId))}
            </>
          )}
        </SheetContent>
      </Sheet>
    </section>
  )
}
