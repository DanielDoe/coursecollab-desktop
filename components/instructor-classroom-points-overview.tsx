"use client"
import { useId, useMemo, useState } from "react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { BookOpen, Clock, Users, TrendingUp } from "lucide-react"
import { centralDay, pointActivity } from "@/lib/classroom-points/activity"
import { CP_PANEL, PORTAL_TEXT_MUTED } from "@/lib/classroom-points/classroom-points-surface-classes"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"

const fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
function Switch({
  name,
  options,
  value,
  change,
}: {
  name: string
  options: string[]
  value: string
  change: (v: string) => void
}) {
  const id = useId()
  return (
    <div
      role="group"
      aria-label={name}
      className="inline-flex rounded-full bg-[var(--muted)] p-1 border border-[var(--border)]"
    >
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => change(o)}
          className="relative isolate rounded-full py-1.5 px-3 text-xs font-medium text-[var(--cc-text-secondary)] aria-pressed:!text-white focus-visible:outline-2"
        >
          {value === o && (
            <motion.span
              aria-hidden
              layoutId={id}
              transition={{ type: "spring", stiffness: 420, damping: 33 }}
              className="absolute inset-0 -z-10 rounded-full bg-[var(--cc-accent)]"
            />
          )}
          {o}
        </button>
      ))}
    </div>
  )
}
function Bars({
  title,
  hint,
  rows,
  empty,
  teal = false,
}: {
  title: string
  hint: string
  rows: { name: string; value: number }[]
  empty: string
  teal?: boolean
}) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)))
  return (
    <section className={cn(CP_PANEL, "min-w-0")}>
      <h3 className="font-semibold text-sm">{title}</h3>
      <p className={cn(PORTAL_TEXT_MUTED, "mt-1 text-xs")}>{hint}</p>
      {rows.length ? (
        <ul className="mt-5 space-y-3.5">
          {rows.map(({ name, value }, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-3 text-xs">
              <span className="break-words capitalize">{name}</span>
              <div aria-hidden className="rounded-full h-2 bg-slate-100 dark:bg-white/10 overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full",
                    teal ? "bg-teal-600 dark:bg-teal-400" : "bg-indigo-500 dark:bg-indigo-400",
                  )}
                  style={{ width: (Math.abs(value) / max) * 100 + "%" }}
                />
              </div>
              <strong className="min-w-6 text-right tabular-nums">{fmt.format(value)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className={cn(PORTAL_TEXT_MUTED, "mt-4 text-sm")}>{empty}</p>
      )}
    </section>
  )
}
export function ClassroomPointsOverviewCharts({
  students,
  activity,
  pointsForFullGrade,
  activeAssignmentCount,
  assignmentCount,
}: {
  students: Parameters<typeof pointActivity>[0]
  activity: Parameters<typeof pointActivity>[1]
  pointsForFullGrade: number
  activeAssignmentCount: number
  assignmentCount: number
}) {
  const [range, setRange] = useState("All"),
    [metric, setMetric] = useState("Points")
  const today = centralDay(new Date())
  const data = useMemo(
    () => pointActivity(students, activity, pointsForFullGrade, parseInt(range) || 0, today),
    [students, activity, pointsForFullGrade, range, today],
  )
  const key = metric === "Points" ? "points" : "awards"
  const sum = data.series.reduce((n, d) => n + d[key], 0)
  const id = useId().replace(/:/g, "")
  const dates = new Intl.DateTimeFormat(undefined, {
    month: "short",
    ...(data.monthly ? { year: "2-digit" } : { day: "numeric" }),
    timeZone: "UTC",
  })
  const label = (date: string) => dates.format(new Date(date))
  const color = key === "points" ? "#8274ef" : "#0dafa1"
  const cards = [
    { label: "Students", value: students.length, detail: "On the roster", icon: Users },
    {
      label: "Participation",
      value: students.length ? Math.round((data.engaged / students.length) * 100) + "%" : "—",
      detail: data.engaged + " earned points",
      icon: TrendingUp,
    },
    {
      label: "Assignments",
      value: activeAssignmentCount,
      detail: "Open now · " + assignmentCount + " total",
      icon: BookOpen,
    },
    { label: "Awaiting review", value: data.waiting, detail: "Code and solutions", icon: Clock },
  ]
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 @[44rem]/points:grid-cols-4 gap-2 sm:gap-3">
        {cards.map(({ label, value, detail, icon: Icon }) => (
          <div key={label} className={cn(CP_PANEL, "min-w-0")}>
            <div className="flex items-center gap-2 text-xs font-medium">
              <Icon className="size-4 shrink-0 text-[var(--cc-accent)]" />
              {label}
            </div>
            <p className="my-1 text-2xl font-semibold tabular-nums">{value}</p>
            <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{detail}</p>
          </div>
        ))}
      </div>
      <section className={CP_PANEL}>
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Award activity</h3>
            <p className={cn(PORTAL_TEXT_MUTED, "text-xs mt-1")}>
              {data.monthly ? "Monthly" : "Daily"} · Central Time
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Switch name="Metric" options={["Points", "Awards"]} value={metric} change={setMetric} />
            <Switch name="Period" options={["7d", "14d", "30d", "All"]} value={range} change={setRange} />
          </div>
        </div>
        {data.series.some((d) => d.awards) ? (
          <>
            <p aria-live="polite" className="mt-3 mb-2 text-sm">
              <strong className="text-xl tabular-nums">{fmt.format(sum)}</strong> {metric.toLowerCase()} ·{" "}
              {label(data.series[0].date)} – {label(data.series[data.series.length - 1].date)}
            </p>
            <div className="h-52 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.series} margin={{ left: 0, right: 16, top: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity={0.32} />
                      <stop offset="100%" stopColor={color} stopOpacity={0.015} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={8}
                    tickFormatter={label}
                    minTickGap={28}
                    tick={{ fontSize: 11, fill: "var(--cc-text-muted)" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={46}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--cc-text-muted)" }}
                  />
                  <Tooltip
                    labelFormatter={(v) => label(String(v))}
                    formatter={(v) => fmt.format(Number(v))}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "var(--card)",
                      color: "var(--cc-text)",
                      fontSize: 12,
                    }}
                  />
                  <Area
                    name={metric}
                    dataKey={key}
                    stroke={color}
                    strokeWidth={2.5}
                    type="linear"
                    dot={data.series.length < 16 ? { r: 3, fill: color } : false}
                    activeDot={{ r: 5 }}
                    fill={"url(#" + id + ")"}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <p className={cn("py-8 text-center text-sm", PORTAL_TEXT_MUTED)}>No approved awards in this period.</p>
        )}
      </section>
      <div className="grid gap-4 @[40rem]/points:grid-cols-2">
        <Bars
          title="Participation"
          hint="Students by number of approved awards"
          rows={students.length ? data.bands : []}
          empty="No students in this section."
          teal
        />
        <Bars
          title="Grade distribution"
          hint={pointsForFullGrade + " raw points earn 10/10 · Median " + fmt.format(data.median) + " raw points"}
          rows={students.length ? data.grades : []}
          empty="No students in this section."
        />
        <Bars
          title="Points by category"
          hint="Approved points across the section"
          rows={data.categories}
          empty="No awards yet."
        />
        <Bars
          title="Top earners"
          hint="Highest approved point totals"
          rows={data.top}
          empty="No points earned yet."
          teal
        />
        {data.queue.length > 0 && (
          <Bars
            title="Review queue"
            hint="Pending submissions by assignment"
            rows={data.queue}
            empty="Queue clear"
          />
        )}
      </div>
    </div>
  )
}
