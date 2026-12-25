"use client"

import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { attendanceAnalytics } from "@/lib/data/faculty-attendance"
import { RefreshCw, QrCode } from "lucide-react"
import { Calendar, TrendingUp, Users, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { portalListStripe } from "@/lib/portal-module-themes"
import { cn } from "@/lib/utils"

import {
  FacultyAttendancePanel,
  FacultyAttendanceLoading,
  FacultyAttendanceInsightList,
  FacultyAttendanceInsightRow,
} from "@/components/attendance/faculty-attendance-ui"

type OverviewTab = "overview" | "configure" | "qr-code" | "analytics" | "management"

interface InstructorAttendanceOverviewProps {
  instructorId: string
  embedInDashboard?: boolean
  onNavigate?: (tab: OverviewTab) => void
}

function statusColor(key: string) {
  return (
    ({ present: "#0d9488", late: "#d97706", excused: "#818cf8", absent: "#e05268" } as Record<string, string>)[
      key
    ] ?? "#64748b"
  )
}
const chrome = facultyEmbedChrome("attendance")

function pct(value: unknown): string {
  const n = Number(value)
  return Number.isFinite(n) ? `${n.toFixed(1)}%` : "0%"
}

function num(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export function InstructorAttendanceOverview({ onNavigate }: InstructorAttendanceOverviewProps) {
  const query = useQuery(attendanceAnalytics())
  const analytics = query.data?.analytics,
    loading = query.isLoading
  const followUps = useMemo(() => {
    const seen = new Set<number>()
    const rows: {
      id: number
      name: string
      meta: string
      badge: string
      badgeTone: "bad" | "warn" | "info"
    }[] = []

    const push = (row: (typeof rows)[number]) => {
      if (seen.has(row.id)) return
      seen.add(row.id)
      rows.push(row)
    }

    for (const student of analytics?.chronicAbsentees ?? []) {
      push({
        id: student.id,
        name: student.full_name,
        meta: `${student.student_id} · ${pct(student.attendance_percentage)} credit`,
        badge: `${student.absent_count} absent`,
        badgeTone: "bad",
      })
    }
    for (const student of analytics?.flaggedStudents ?? []) {
      push({
        id: student.id,
        name: student.full_name,
        meta: student.student_id,
        badge: pct(student.attendance_percentage),
        badgeTone: "warn",
      })
    }
    for (const student of analytics?.excusedStudents ?? []) {
      push({
        id: student.id,
        name: student.full_name,
        meta: `${student.student_id} · ${pct(student.attendance_percentage)} overall`,
        badge: `${student.excused_count} excused`,
        badgeTone: "info",
      })
    }
    return rows.slice(0, 8)
  }, [analytics])

  if (loading) return <FacultyAttendanceLoading />

  if (!analytics)
    return (
      <p role="alert">
        {query.error?.message || "Select a course."} <Button onClick={() => void query.refetch()}>Retry</Button>
      </p>
    )
  const overall = analytics.overall
  const enrolled = analytics.studentSummaries.length
  const scored = analytics.studentSummaries.filter((s) => s.total_classes > 0)
  const avgRate = scored.reduce((sum, s) => sum + num(s.attendance_percentage), 0) / Math.max(1, scored.length)
  const statuses = analytics.statusBreakdown
  const total = statuses.reduce((n, r) => n + Number(r.count), 0)
  const stats = [
    { label: "Meetings", value: String(num(overall.total_sessions)), icon: Calendar },
    { label: "Avg credit", value: scored.length ? pct(avgRate) : "—", icon: TrendingUp },
    { label: "Roster", value: String(enrolled), icon: Users },
  ]

  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">Attendance overview</h2>
        <Button
          size="sm"
          variant="outline"
          className="h-9 shadow-none"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw className={query.isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
        {onNavigate && (
          <>
            <Button size="sm" variant="outline" className="h-9 shadow-none" onClick={() => onNavigate("qr-code")}>
              <QrCode />
              QR codes
            </Button>
            <Button size="sm" className={cn(chrome.solid, "h-9")} onClick={() => onNavigate("management")}>
              <UserPlus />
              Mark roll
            </Button>
          </>
        )}
      </header>
      {query.isError && <p role="alert">Refresh failed. Showing previous data.</p>}
      <div className="grid grid-cols-3 gap-2">
        {stats.map(({ label, value, icon: Icon }, i) => {
          const stripe = portalListStripe(i, chrome.theme.family)
          return (
            <div key={label} className="min-w-0 rounded-2xl border border-[var(--border)] p-2 @[460px]:p-4">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Icon className={cn("hidden size-4 @[460px]:block", stripe.iconText)} />
                {label}
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums @[460px]:text-2xl">{value}</div>
            </div>
          )
        })}
      </div>
      <FacultyAttendancePanel
        title="Recorded attendance"
        action={
          onNavigate && (
            <Button variant="ghost" size="sm" onClick={() => onNavigate("analytics")}>
              Analytics
            </Button>
          )
        }
      >
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-[var(--sidebar-accent)]/40">
          {statuses.map((r) => (
            <span
              key={r.status}
              style={{ width: (100 * Number(r.count)) / total + "%", background: statusColor(r.status) }}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {["present", "late", "excused", "absent"].map((status) => (
            <div key={status} className="inline-flex items-center gap-2 capitalize">
              <span className="size-2 rounded-full" style={{ background: statusColor(status) }} />
              {status}
              <strong>{statuses.find((r) => r.status === status)?.count ?? 0}</strong>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-[var(--cc-text-secondary)]">
          {scored.length} of {enrolled} students have marks. Average credit includes only marked meetings.
        </p>
      </FacultyAttendancePanel>
      <FacultyAttendancePanel title="Needs follow-up">
        <FacultyAttendanceInsightList emptyMessage="No students need follow-up right now.">
          {followUps.map((row, index) => (
            <FacultyAttendanceInsightRow
              key={row.id}
              index={index}
              name={row.name}
              meta={row.meta}
              badge={row.badge}
              badgeTone={row.badgeTone}
            />
          ))}
        </FacultyAttendanceInsightList>
      </FacultyAttendancePanel>
    </div>
  )
}
