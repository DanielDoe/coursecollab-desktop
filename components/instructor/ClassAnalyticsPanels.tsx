"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useMemo, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { formatCentralDate } from "@/lib/timezone"
import {
  hasEngagementDistributionData,
  type ClassAnalyticsSort,
  type ClassAnalyticsStudentRow,
} from "@/lib/class-analytics-utils"
import type {
  ClassAnalyticsAttendanceTrendPoint,
  ClassAnalyticsEngagementBand,
  ClassAnalyticsOverviewStats,
} from "@/lib/class-analytics-types"
import {
  ChevronDown,
  BarChart3,
  CheckCircle2,
  Dumbbell,
  GraduationCap,
  LineChart,
  Star,
  Users,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart as RechartsLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

const ENGAGEMENT_COLORS = ["#10b981", "#6366f1", "#f59e0b", "#94a3b8"]
const SORT_OPTIONS: Array<{ id: ClassAnalyticsSort; label: string }> = [
  { id: "name", label: "Name A–Z" },
  { id: "engagement", label: "Engagement" },
  { id: "assessments", label: "Assessments" },
  { id: "practice", label: "Practice" },
  { id: "attendance", label: "Attendance" },
  { id: "points", label: "Points" },
  { id: "lectures", label: "Lectures" },
  { id: "flashcards", label: "Flashcards" },
  { id: "playground", label: "Playground" },
]

function scoreTone(score: number): string {
  if (score >= 80) return "text-emerald-600 dark:text-emerald-400"
  if (score >= 60) return "text-amber-700 dark:text-amber-400"
  return "text-rose-600 dark:text-rose-400"
}

type PanelChrome = {
  cardBase: string
  cardHeaderBase: string
  cardIconBase: string
  cardIcon: string
}

export function ClassAnalyticsOverviewPanels({
  overview,
  engagementDistribution,
  weeklyTrend,
  rosterCount,
  chrome,
}: {
  overview: ClassAnalyticsOverviewStats
  engagementDistribution: ClassAnalyticsEngagementBand[]
  weeklyTrend: ClassAnalyticsAttendanceTrendPoint[]
  rosterCount: number
  chrome: PanelChrome
}) {
  const trendData = useMemo(
    () =>
      weeklyTrend.map((point) => ({
        week: point.week ? formatCentralDate(point.week, "MMM d") : "—",
        rate: Number(point.attendance_rate) || 0,
      })),
    [weeklyTrend],
  )

  const hasTrend = trendData.length > 0

  return (
    <div className="space-y-6">
      <Card className={chrome.cardBase}>
        <CardHeader className="pb-4">
          <CardTitle className={chrome.cardHeaderBase}>
            <div className={chrome.cardIconBase}>
              <BarChart3 className={chrome.cardIcon} />
            </div>
            Class signals
          </CardTitle>
          <CardDescription className="text-slate-600 dark:text-slate-400">
            Cross-module engagement across assessments, practice, attendance, and classroom points
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr))]">
            <SignalTile
              icon={GraduationCap}
              label="Avg assessment"
              value={overview.avgAssessment != null ? `${overview.avgAssessment}%` : "—"}
              detail={overview.submissionCount > 0 ? `${overview.submissionCount} submissions` : undefined}
            />
            <SignalTile
              icon={Dumbbell}
              label="Active in practice"
              value={String(overview.activePracticers)}
              detail={rosterCount > 0 ? `of ${rosterCount} roster` : undefined}
            />
            <SignalTile
              icon={CheckCircle2}
              label="Avg attendance"
              value={overview.avgAttendance != null ? `${overview.avgAttendance}%` : "—"}
            />
            <SignalTile
              icon={Star}
              label="Classroom points"
              value={String(Math.round(overview.totalClassPoints))}
            />
            <SignalTile
              icon={GraduationCap}
              label="Lecture viewers"
              value={String(overview.activeLectureViewers)}
              detail={rosterCount > 0 ? `of ${rosterCount} roster` : undefined}
            />
            <SignalTile
              icon={Dumbbell}
              label="Flashcard studiers"
              value={String(overview.activeFlashcardStudiers)}
              detail={rosterCount > 0 ? `of ${rosterCount} roster` : undefined}
            />
            <SignalTile
              icon={BarChart3}
              label="Playground players"
              value={String(overview.activePlaygroundPlayers)}
              detail={rosterCount > 0 ? `of ${rosterCount} roster` : undefined}
            />
          </div>
        </CardContent>
      </Card>

      {hasEngagementDistributionData(engagementDistribution) ? (
        <Card className={chrome.cardBase}>
          <CardHeader className="pb-4">
            <CardTitle className={chrome.cardHeaderBase}>
              <div className={chrome.cardIconBase}>
                <Users className={chrome.cardIcon} />
              </div>
              Engagement distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={engagementDistribution} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "currentColor" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={110}
                    tick={{ fontSize: 12, fill: "currentColor" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      color: "var(--cc-text)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                    }}
                  />
                  <Bar name="Students" maxBarSize={24} dataKey="count" radius={[0, 6, 6, 0]}>
                    {engagementDistribution.map((_, index) => (
                      <Cell key={index} fill={ENGAGEMENT_COLORS[index % ENGAGEMENT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {hasTrend ? (
        <Card className={chrome.cardBase}>
          <CardHeader className="pb-4">
            <CardTitle className={chrome.cardHeaderBase}>
              <div className={chrome.cardIconBase}>
                <LineChart className={chrome.cardIcon} />
              </div>
              Attendance trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsLineChart data={trendData}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="week"
                    tick={{ fontSize: 11, fill: "currentColor" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "currentColor" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      color: "var(--cc-text)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                    }}
                  />
                  <Line type="monotone" dataKey="rate" stroke="#0d9488" strokeWidth={2.5} name="Attendance %" />
                </RechartsLineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

export function ClassAnalyticsRosterPanel({
  rows,
  searchQuery,
  chrome,
  emptyMessage,
}: {
  rows: ClassAnalyticsStudentRow[]
  searchQuery: string
  chrome: PanelChrome
  emptyMessage?: string
}) {
  const [sort, setSort] = useState<ClassAnalyticsSort>("engagement")

  const [page, setPage] = useState(1)
  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const filtered = q
      ? rows.filter((row) => {
          const hay = [
            row.student.full_name,
            row.student.student_id,
            row.student.email,
            row.student.section,
            row.student.session_code,
            ...row.signals,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
          return hay.includes(q)
        })
      : rows
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "assessments":
          return (b.assessmentAvg ?? -1) - (a.assessmentAvg ?? -1) || b.assessmentCount - a.assessmentCount
        case "practice":
          return (b.practiceScore ?? -1) - (a.practiceScore ?? -1) || b.practiceAttempts - a.practiceAttempts
        case "points":
          return b.classroomPoints - a.classroomPoints
        case "attendance":
          return (b.attendanceRate ?? -1) - (a.attendanceRate ?? -1)
        case "lectures":
          return b.lecturesCompleted - a.lecturesCompleted || b.lecturesOpened - a.lecturesOpened
        case "flashcards":
          return (
            b.flashcardsDecksStudied - a.flashcardsDecksStudied ||
            b.flashcardsStudyEvents - a.flashcardsStudyEvents
          )
        case "playground":
          return (
            b.playgroundTotalScore - a.playgroundTotalScore ||
            b.playgroundSessionsPlayed - a.playgroundSessionsPlayed
          )
        case "name":
          return a.student.full_name.localeCompare(b.student.full_name)
        default:
          return b.engagementScore - a.engagementScore || a.student.full_name.localeCompare(b.student.full_name)
      }
    })
  }, [rows, searchQuery, sort])

  const pages = Math.max(1, Math.ceil(visibleRows.length / 10))
  const current = Math.min(page, pages)
  if (rows.length === 0) {
    return (
      <Card className={chrome.cardBase}>
        <CardContent className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {emptyMessage ??
            "Assessment submissions, practice, attendance, and classroom points will appear here as students engage."}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>
          {visibleRows.length} students ·{" "}
          {
            visibleRows.filter((row) =>
              row.signals.some((signal) => signal === "Attendance risk" || signal === "Low assessment avg"),
            ).length
          }{" "}
          flagged for follow-up · All dates
        </span>
        <Select
          value={sort}
          onValueChange={(v) => {
            setSort(v as ClassAnalyticsSort)
            setPage(1)
          }}
        >
          <SelectTrigger aria-label="Sort students" className="h-9 w-44 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o) => (
              <SelectItem value={o.id} key={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {visibleRows.length === 0 ? (
        <Card className={chrome.cardBase}>
          <CardContent className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No students match your search.
          </CardContent>
        </Card>
      ) : (
        visibleRows.slice((current - 1) * 10, current * 10).map((row) => {
          const metrics = [
            ["Assessments", row.assessmentAvg == null ? "—" : row.assessmentAvg + "%"],
            ["Attendance", row.attendanceRate == null ? "—" : row.attendanceRate + "%"],
            ["Practice", row.practiceScore == null ? "—" : row.practiceScore + "%"],
            ["Engagement", row.engagementScore],
          ]
          return (
            <div key={row.student.id || row.student.student_id} className={cn(chrome.cardBase, "p-3")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 break-words text-sm font-semibold">
                  {row.student.full_name}
                  <span className="ml-2 text-xs font-normal text-[#475569] dark:text-[#cbd5e1]">
                    {row.student.section || row.student.session_code}
                  </span>
                </div>
                <Button asChild size="sm" variant="outline" className="h-8">
                  <Link prefetch={false} href={`${FACULTY_DASHBOARD_BASE}/management/students/${row.student.id}`}>
                    Profile
                  </Link>
                </Button>
              </div>
              <dl className="my-3 grid grid-cols-2 gap-2 @min-[32rem]:grid-cols-4">
                {metrics.map(([k, v]) => (
                  <div key={k} className="border-l-2 border-[var(--border)] pl-2">
                    <dt className="text-xs text-[#475569] dark:text-[#cbd5e1]">{k}</dt>
                    <dd
                      className={cn(
                        "text-sm font-semibold tabular-nums",
                        k === "Engagement" && scoreTone(row.engagementScore),
                      )}
                    >
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
              <details className="group">
                <summary className="flex flex-wrap cursor-pointer list-none items-center gap-2 text-xs">
                  <ChevronDown className="size-4 group-open:rotate-180" />
                  Activity details
                  {row.signals.map((signal) => (
                    <span
                      key={signal}
                      className="rounded-md bg-[color-mix(in_srgb,var(--cc-accent)_10%,transparent)] px-2 py-1"
                    >
                      {signal}
                    </span>
                  ))}
                </summary>
                <dl className="mt-3 grid gap-x-5 gap-y-2 rounded-xl bg-black/[.03] p-3 text-xs dark:bg-white/5 @min-[32rem]:grid-cols-2">
                  {[
                    ["Assessments", row.assessmentCount],
                    ["Practice attempts", row.practiceAttempts],
                    ["Classroom points", Math.round(row.classroomPoints)],
                    ["Lectures completed / opened", row.lecturesCompleted + " / " + row.lecturesOpened],
                    ["Flashcard decks", row.flashcardsDecksStudied],
                    ["Playground sessions", row.playgroundSessionsPlayed],
                    ["Playground accuracy", row.playgroundAccuracy == null ? "—" : row.playgroundAccuracy + "%"],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-2">
                      <dt>{label}</dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </div>
          )
        })
      )}

      {pages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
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
          Page {current} of {pages}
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
    </div>
  )
}

function SignalTile({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof BarChart3
  label: string
  value: string
  detail?: string
}) {
  return (
    <div className="rounded-xl border border-slate-200/60 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] p-4">
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2">{value}</p>
      {detail ? <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{detail}</p> : null}
    </div>
  )
}
