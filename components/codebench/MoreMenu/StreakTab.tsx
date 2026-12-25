"use client"
import { readCodebenchStats } from "@/lib/codebench-student-stats"
import { resolveStudentDatabaseId } from "@/lib/auth"

import { useMemo, useState, useEffect } from "react"
import { Flame, Calendar } from "lucide-react"
import { cn } from "@/lib/utils"
import { centralDateISO } from "@/lib/timezone"
import { EMBED_MATERIAL_PANEL } from "@/components/student/dashboard-v2/embed-module-ui"
import { SolidListThumbTile } from "@/components/student/dashboard-v2/SignatureListCard"
import { useCodebenchChrome } from "@/hooks/use-codebench-chrome"
import { codebenchChromeKpi } from "@/lib/codebench-chrome-theme"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { CodebenchStreakSkeleton } from "@/components/codebench/CodebenchSkeletons"

interface StreakTabProps {
  embedInDashboard?: boolean
}

type DayCell = {
  date: Date
  key: string
  active: boolean
  /** 0 idle · 1 light · 2 medium · 3 strong */
  level: 0 | 1 | 2 | 3
  isToday: boolean
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function toLevel(value: boolean | number | undefined): 0 | 1 | 2 | 3 {
  if (value == null || value === false || value === 0) return 0
  if (value === true) return 2
  const n = Number(value)
  if (n >= 3) return 3
  if (n === 2) return 2
  if (n === 1) return 1
  return 0
}

export function StreakTab({ embedInDashboard }: StreakTabProps = {}) {
  const { roles, soft, mid, accent, deep } = useCodebenchChrome()
  const [streakDays, setStreakDays] = useState(0)
  const [calendarData, setCalendarData] = useState<Record<string, boolean | number>>({})
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const [activityStats, setActivityStats] = useState({ totalSubmissions: 0, activeDays: 0 })
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    setLoading(true)
    setFailed(false)
    void (async () => {
      try {
        const id = resolveStudentDatabaseId()
        if (!id) throw new Error("Missing account")
        const response = await readCodebenchStats(`/api/codebench/streak?studentId=${encodeURIComponent(id)}`)
        if (!response.ok) throw new Error("Unavailable")
        const data = await response.json()
        if (!active) return
        setStreakDays(data.streakDays ?? 0)
        setCalendarData(data.calendarData ?? {})
        setActivityStats(data.activityStats ?? { totalSubmissions: 0, activeDays: 0 })
        try {
          localStorage.setItem(`codebench_streak_days:${id}`, String(data.streakDays ?? 0))
        } catch {}
      } catch {
        if (active) setFailed(true)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [attempt])

  const calendarDays: DayCell[] = useMemo(() => {
    const days: DayCell[] = []
    const today = new Date(centralDateISO(new Date()) + "T12:00:00Z")
    const todayKey = today.toISOString().split("T")[0]!

    for (let i = 29; i >= 0; i--) {
      const date = new Date(today)
      date.setUTCDate(date.getUTCDate() - i)
      const key = date.toISOString().split("T")[0]!
      const level = toLevel(calendarData[key])
      days.push({
        date,
        key,
        active: level > 0,
        level,
        isToday: key === todayKey,
      })
    }
    return days
  }, [calendarData])

  const selected =
    calendarDays.find((d) => d.key === selectedKey) ?? calendarDays.find((d) => d.isToday) ?? null

  const heatFill = (level: 0 | 1 | 2 | 3) => {
    if (level === 0) return undefined
    if (level === 1) return soft
    if (level === 2) return mid
    return accent
  }

  const heatInk = (level: 0 | 1 | 2 | 3) => {
    if (level <= 1) return deep
    return roles.cta.icon
  }

  const getStreakBadge = () => {
    if (streakDays >= 30) return "30-Day Legend"
    if (streakDays >= 14) return "14-Day Champion"
    if (streakDays >= 7) return "7-Day Warrior"
    if (streakDays >= 3) return "3-Day Starter"
    return null
  }

  const badge = getStreakBadge()

  if (loading) {
    return <CodebenchStreakSkeleton />
  }

  if (failed)
    return (
      <div role="alert" className="p-5">
        Activity unavailable.{" "}
        <button className="underline" onClick={() => retry((n) => n + 1)}>
          Retry
        </button>
      </div>
    )
  const calendarPanel = (
    <div
      className={cn(
        "p-4 sm:p-5",
        embedInDashboard ? EMBED_MATERIAL_PANEL : "rounded-xl border border-slate-700/50 bg-slate-900/80 p-6",
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <SolidListThumbTile thumb={roles.icon} icon={Calendar} size="compact" />
          <div>
            <h2 className={cn("text-lg font-semibold", PORTAL_TEXT)}>Activity Calendar</h2>
            <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
              Last 30 days in Central Time · Select a day for details
            </p>
          </div>
        </div>
      </div>

      <div className="mb-2 grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className={cn("text-center text-[10px] font-semibold uppercase tracking-wide", PORTAL_TEXT_MUTED)}
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Activity calendar">
        {Array.from({ length: calendarDays[0]?.date.getUTCDay() ?? 0 }, (_, i) => (
          <span key={i} aria-hidden />
        ))}
        {calendarDays.map((day) => {
          const isSelected = selected?.key === day.key
          const fill = heatFill(day.level)
          return (
            <button
              key={day.key}
              type="button"
              role="gridcell"
              aria-pressed={isSelected}
              aria-label={`${day.date.toLocaleDateString(undefined, {
                timeZone: "UTC",
                weekday: "long",
                month: "short",
                day: "numeric",
              })} — ${day.active ? `active level ${day.level}` : "no activity"}`}
              onClick={() => setSelectedKey(day.key)}
              className={cn(
                "relative flex aspect-square items-center justify-center rounded-lg text-xs font-semibold transition-all",
                "hover:scale-[1.06] hover:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cc-accent)] focus-visible:ring-offset-2",
                !day.active &&
                  "border border-[var(--border)] bg-[var(--muted)]/35 hover:bg-[var(--muted)]/55",
                day.isToday && !isSelected && "ring-2 ring-[var(--cc-accent)]/50",
                isSelected &&
                  "ring-2 ring-[var(--cc-accent)] ring-offset-2 ring-offset-[var(--card)] scale-[1.06] z-10 shadow-md",
              )}
              style={
                day.active
                  ? {
                      backgroundColor: fill,
                      color: heatInk(day.level),
                      boxShadow: isSelected ? `0 8px 18px -8px ${accent}99` : undefined,
                    }
                  : undefined
              }
            >
              {day.date.getUTCDate()}
            </button>
          )
        })}
      </div>

      <div className={cn("mt-4 flex items-center justify-between text-xs", PORTAL_TEXT_MUTED)}>
        <span className="font-medium">Less</span>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded border border-[var(--border)] bg-[var(--muted)]/40" />
          <div className="h-3 w-3 rounded" style={{ backgroundColor: soft }} />
          <div className="h-3 w-3 rounded" style={{ backgroundColor: mid }} />
          <div className="h-3 w-3 rounded" style={{ backgroundColor: accent }} />
        </div>
        <span className="font-medium">More</span>
      </div>

      {selected ? (
        <div
          className="mt-4 rounded-xl border border-[var(--border)] p-3 sm:p-4"
          style={{ backgroundColor: `${soft}55` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>
                {selected.date.toLocaleDateString(undefined, {
                  timeZone: "UTC",
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
                {selected.isToday ? " · Today" : ""}
              </p>
              <p className={cn("mt-0.5 text-xs", PORTAL_TEXT_MUTED)}>
                {selected.active
                  ? `Coding activity logged (intensity ${selected.level}/3)`
                  : "No CodeBench activity on this day"}
              </p>
            </div>
            <span
              className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: selected.active ? accent : "var(--muted)",
                color: selected.active ? roles.cta.icon : undefined,
              }}
            >
              {selected.active ? "Active" : "Idle"}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  )

  if (embedInDashboard) {
    return (
      <div className="space-y-5">
        <header className="cb-banner">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-orange-200">
              <Flame size={18} />
              Current streak
            </div>
            <h2>
              {streakDays} {streakDays === 1 ? "day" : "days"} in a row
            </h2>
            <p>{badge || "Build a habit with a little coding each day."}</p>
          </div>
          <div className="grid grid-cols-7 gap-1" aria-label="Last seven days">
            {calendarDays.slice(-7).map((day) => (
              <div className="text-center text-xs text-indigo-100" key={day.key}>
                {day.date.toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" })}
                <div
                  className={cn(
                    "mt-2 size-3 rounded-full sm:size-5",
                    day.active ? "bg-teal-300" : "bg-white/20",
                    day.isToday && "ring-1 ring-white ring-offset-2 ring-offset-[#191b36]",
                  )}
                />
              </div>
            ))}
          </div>
        </header>
        <div className="cb-panel" data-tone="2">
          <div className="cb-head mb-3">
            <h3 className="font-semibold">Last 30 days</h3>
            <span className="cb-caption">
              {activityStats.totalSubmissions} submissions · {activityStats.activeDays} active{" "}
              {activityStats.activeDays === 1 ? "day" : "days"}
            </span>
          </div>
          <div className="cb-progress">
            <span style={{ width: Math.min(100, (activityStats.activeDays / 30) * 100) + "%" }} />
          </div>
        </div>
        {calendarPanel}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-700/50 bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-6 shadow-xl backdrop-blur-sm">
        <div className="mb-4 flex items-center gap-3 text-xl font-semibold">
          <SolidListThumbTile thumb={codebenchChromeKpi(0, roles)} icon={Flame} size="compact" />
          <span className={PORTAL_TEXT}>Current Streak</span>
        </div>
        <div className="py-6 text-center">
          <div className={cn("mb-3 text-6xl font-bold", PORTAL_TEXT)}>{streakDays}</div>
          <div className={cn("mb-4 text-lg", PORTAL_TEXT_MUTED)}>
            {streakDays === 1 ? "day" : "days"} in a row
          </div>
        </div>
      </div>
      {calendarPanel}
    </div>
  )
}
