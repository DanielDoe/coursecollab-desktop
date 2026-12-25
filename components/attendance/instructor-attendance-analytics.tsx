"use client"

import { useState, useMemo } from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, ComposedChart } from "recharts"
import { formatCentralDate } from "@/lib/timezone"
import { useQuery } from "@tanstack/react-query"
import { attendanceAnalytics, useAttendanceSections } from "@/lib/data/faculty-attendance"
import { Button } from "@/components/ui/button"
import { RefreshCw } from "lucide-react"
import { attendanceStatusLabel } from "@/lib/attendance-status"
import { cn } from "@/lib/utils"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import {
  ATTENDANCE_INPUT,
  ATTENDANCE_TABLE_HEAD,
  ATTENDANCE_TABLE_ROW,
} from "@/lib/attendance/attendance-surface-classes"
import { FacultyAttendancePanel, FacultyAttendanceLoading } from "@/components/attendance/faculty-attendance-ui"

const CHART_TOOLTIP = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--card)",
  color: "var(--cc-text)",
  fontSize: 12,
}

function pct(value: unknown): string {
  const n = Number(value)
  return Number.isFinite(n) ? `${n.toFixed(1)}%` : "0%"
}

function num(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

type SortKey = "name" | "credit" | "absent" | "late"

export function InstructorAttendanceAnalytics() {
  const [sectionFilter, setSectionFilter] = useState("all")
  const { availableSessions, loadingSessions, sectionsError } = useAttendanceSections()
  const query = useQuery(attendanceAnalytics(sectionFilter))
  const analytics = query.data?.analytics,
    loading = query.isLoading
  const [page, setPage] = useState(1)
  const [sortKey, setSortKey] = useState<SortKey>("credit")
  const [sortAsc, setSortAsc] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  const summaries = useMemo(() => analytics?.studentSummaries ?? [], [analytics])
  const marked = summaries.filter((r) => r.total_classes > 0)
  const avgCredit = marked.reduce((s, r) => s + num(r.attendance_percentage), 0) / Math.max(marked.length, 1)
  const weeklyData = useMemo(
    () =>
      (analytics?.weeklyTrend ?? []).map((week: NonNullable<typeof analytics>["weeklyTrend"][number]) => ({
        week: week.week ? formatCentralDate(week.week, "MMM d") : "—",
        rate: num(week.attendance_rate),
        checkIns: num(week.check_ins),
        sessions: num(week.sessions),
      })),
    [analytics?.weeklyTrend],
  )

  const statusData = useMemo(
    () =>
      (analytics?.statusBreakdown ?? []).map((row: NonNullable<typeof analytics>["statusBreakdown"][number]) => ({
        name: attendanceStatusLabel(String(row.status)),
        value: num(row.count),
        status: String(row.status),
      })),
    [analytics?.statusBreakdown],
  )

  const statusTotals = useMemo(() => {
    const t = { present: 0, late: 0, excused: 0, absent: 0 }
    for (const row of statusData) {
      const key = row.status as keyof typeof t
      if (key in t) t[key] = row.value
    }
    return t
  }, [statusData])

  const sortedStudents = useMemo(() => {
    const rows = [...summaries]
    rows.sort((a, b) => {
      let cmp = 0
      switch (sortKey) {
        case "name":
          cmp = String(a.full_name).localeCompare(String(b.full_name))
          break
        case "credit":
          cmp = num(a.attendance_percentage) - num(b.attendance_percentage)
          break
        case "absent":
          cmp = num(a.absent_count) - num(b.absent_count)
          break
        case "late":
          cmp = num(a.late_count) - num(b.late_count)
          break
      }
      return sortAsc ? cmp : -cmp
    })
    return rows
  }, [summaries, sortKey, sortAsc])

  const visibleStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return sortedStudents
    return sortedStudents.filter((student) => {
      const name = String(student.full_name ?? "").toLowerCase()
      const id = String(student.student_id ?? "").toLowerCase()
      return name.includes(q) || id.includes(q)
    })
  }, [sortedStudents, searchQuery])

  const toggleSort = (key: SortKey) => {
    setPage(1)
    if (sortKey === key) setSortAsc((v) => !v)
    else {
      setSortKey(key)
      setSortAsc(key === "name")
    }
  }

  const pages = Math.max(1, Math.ceil(visibleStudents.length / 12)),
    current = Math.min(page, pages)
  if (loading) return <FacultyAttendanceLoading />

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">Analytics</h2>
        <div className="relative min-w-[10rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
          <Input
            value={searchQuery}
            type="search"
            aria-label="Search students"
            onChange={(e) => {
              setPage(1)
              setSearchQuery(e.target.value)
            }}
            placeholder="Search students…"
            className={cn("h-9 pl-9", ATTENDANCE_INPUT)}
          />
        </div>
        <Select
          value={sectionFilter}
          onValueChange={(v) => {
            setSectionFilter(v)
            setPage(1)
          }}
          disabled={loadingSessions}
        >
          <SelectTrigger aria-label="Section" className={cn("!h-9 w-[9.5rem] shrink-0", ATTENDANCE_INPUT)}>
            <SelectValue placeholder={loadingSessions ? "Loading…" : "Section"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sections</SelectItem>
            {availableSessions.map((session) => (
              <SelectItem key={session.code} value={session.code}>
                {session.code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="outline"
          className="h-9"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw />
          Refresh
        </Button>
      </div>
      {(query.error || sectionsError) && <p role="alert">{query.error?.message || sectionsError?.message}</p>}
      <div className="flex flex-wrap gap-3 text-xs font-medium tabular-nums">
        <span>Average credit {marked.length ? pct(avgCredit) : "—"}</span>
        {Object.entries(statusTotals).map(([key, n]) => (
          <span key={key} className="capitalize">
            {key} {n}
          </span>
        ))}
      </div>

      {weeklyData.length > 0 ? (
        <FacultyAttendancePanel title="Weekly credit · last 12 marked weeks">
          <ResponsiveContainer width="100%" height={180}>
            <ComposedChart data={[...weeklyData].reverse()}>
              <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--border)" opacity={0.5} />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--cc-text-muted)" }} />
              <YAxis
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                yAxisId="rate"
                tick={{ fontSize: 11, fill: "var(--cc-text-muted)" }}
                unit="%"
                width={36}
              />
              <Tooltip contentStyle={CHART_TOOLTIP} />
              <Area
                isAnimationActive={false}
                dot={{ r: 3, fill: "var(--cc-accent)" }}
                yAxisId="rate"
                type="monotone"
                dataKey="rate"
                stroke="var(--cc-accent)"
                strokeWidth={2}
                fill="var(--cc-accent-soft)"
                fillOpacity={0.4}
                name="Credit"
                unit="%"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </FacultyAttendancePanel>
      ) : null}

      <FacultyAttendancePanel
        title="Student breakdown"
        action={<span className={cn("text-xs", PORTAL_TEXT_MUTED)}>{visibleStudents.length} students</span>}
      >
        {visibleStudents.length > 0 ? (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm">
              <thead>
                <tr className={cn(ATTENDANCE_TABLE_HEAD, "text-left")}>
                  <th
                    className={cn(
                      "px-3 py-2 font-medium cursor-pointer hover:text-[var(--cc-text)]",
                      PORTAL_TEXT_MUTED,
                    )}
                  >
                    <button type="button" onClick={() => toggleSort("name")}>
                      Student {sortKey === "name" ? (sortAsc ? "↑" : "↓") : ""}
                    </button>
                  </th>
                  <th className={cn("px-2 py-2 font-medium text-center", PORTAL_TEXT_MUTED)}>Present</th>
                  <th className={cn("px-2 py-2 font-medium text-center", PORTAL_TEXT_MUTED)}>Late</th>
                  <th className={cn("px-2 py-2 font-medium text-center", PORTAL_TEXT_MUTED)}>Excused</th>
                  <th
                    className={cn(
                      "px-2 py-2 font-medium text-center cursor-pointer hover:text-[var(--cc-text)]",
                      PORTAL_TEXT_MUTED,
                    )}
                  >
                    <button type="button" onClick={() => toggleSort("absent")}>
                      Absent {sortKey === "absent" ? (sortAsc ? "↑" : "↓") : ""}
                    </button>
                  </th>
                  <th
                    className={cn(
                      "px-3 py-2 font-medium text-right cursor-pointer hover:text-[var(--cc-text)]",
                      PORTAL_TEXT_MUTED,
                    )}
                  >
                    <button type="button" onClick={() => toggleSort("credit")}>
                      Credit {sortKey === "credit" ? (sortAsc ? "↑" : "↓") : ""}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.slice((current - 1) * 12, current * 12).map((student) => {
                  const credit = num(student.attendance_percentage)
                  const tone =
                    credit >= 90
                      ? "text-[var(--cc-sem-success)]"
                      : credit >= 70
                        ? PORTAL_TEXT
                        : credit > 0
                          ? "text-[var(--cc-sem-warning)]"
                          : "text-[var(--cc-sem-danger)]"
                  return (
                    <tr key={student.id} className={ATTENDANCE_TABLE_ROW}>
                      <td className="px-3 py-2.5">
                        <p className={cn("truncate font-medium max-w-[200px] sm:max-w-none", PORTAL_TEXT)}>
                          {student.full_name}
                        </p>
                        <p className={cn("font-mono text-xs", PORTAL_TEXT_MUTED)}>{student.student_id}</p>
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums text-emerald-600 dark:text-emerald-400">
                        {num(student.present_count)}
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums text-amber-600 dark:text-amber-400">
                        {num(student.late_count)}
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums text-indigo-600 dark:text-indigo-400">
                        {num(student.excused_count)}
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums text-red-600 dark:text-red-400">
                        {num(student.absent_count)}
                      </td>
                      <td className={cn("py-2.5 pl-3 text-right font-semibold tabular-nums", tone)}>
                        {student.total_classes ? pct(student.attendance_percentage) : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={cn("py-8 text-center text-sm", PORTAL_TEXT_MUTED)}>
            {searchQuery ? "No matching students." : "No marked attendance in this section."}
          </p>
        )}
      </FacultyAttendancePanel>
      {pages > 1 && (
        <footer className="flex items-center justify-between gap-2 text-xs">
          <Button variant="outline" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          Page {current} of {pages}
          <Button size="sm" variant="outline" disabled={current === pages} onClick={() => setPage(current + 1)}>
            Next
          </Button>
        </footer>
      )}
    </div>
  )
}
