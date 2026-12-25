"use client"

import { FacultyChartPanel } from "./FacultyChartPanel"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"
interface WeekData {
  week: string
  avgScore: number | null
  attempts: number
}

export function ScoreTrendChart({ data }: { data: WeekData[] }) {
  const CustomTooltip = ({
    active,
    payload,
  }: {
    active?: boolean
    payload?: { value: number; payload: WeekData }[]
  }) => {
    if (!active || !payload?.length) return null
    const p = payload[0].payload
    return (
      <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-4 py-3 shadow-xl">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{p.week}</p>
        <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{p.avgScore}% avg</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{p.attempts} attempts</p>
      </div>
    )
  }

  return (
    <FacultyChartPanel title="Class average score" description="Last six weeks · graded attempts"
      columns={["Week of", "Average", "Attempts"]}
      rows={data.some(d => d.attempts > 0) ? data.map(d => [d.week, d.avgScore == null ? "—" : d.avgScore + "%", d.attempts]) : []}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="scoreArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="scoreStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(148 163 184 / 0.2)" vertical={false} />
          <XAxis
            dataKey="week"
            tick={{ fill: "var(--cc-text-secondary)", fontSize: 11, fontWeight: 500 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis width={40}
            domain={[0, 100]}
            tick={{ fill: "var(--cc-text-secondary)", fontSize: 11, fontWeight: 500 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ stroke: "rgb(148 163 184 / 0.3)", strokeWidth: 1 }} />
          <Area isAnimationActive={false}
            type="monotone"
            dataKey="avgScore"
            name="Avg Score"
            stroke="url(#scoreStroke)"
            strokeWidth={2.5}
            fill="url(#scoreArea)"
            dot={{ r: 4, fill: "#10b981", strokeWidth: 2, stroke: "white" }}
            activeDot={{ r: 6, fill: "#10b981", strokeWidth: 2, stroke: "white" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </FacultyChartPanel>
  )
}
