"use client"

import { FacultyChartPanel } from "./FacultyChartPanel"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"
interface DayData {
  date: string
  label: string
  count: number
}

export function SubmissionsOverTimeChart({ data }: { data: DayData[] }) {
  const CustomTooltip = ({
    active,
    payload,
  }: {
    active?: boolean
    payload?: { value: number; payload: DayData }[]
  }) => {
    if (!active || !payload?.length) return null
    const p = payload[0].payload
    return (
      <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-4 py-3 shadow-xl">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{p.label}</p>
        <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{p.count} submissions</p>
      </div>
    )
  }

  return (
    <FacultyChartPanel title="Submissions over time" description="Completed attempts"
      columns={["Period", "Submissions"]} rows={data.map(d => [d.label, d.count])}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="subBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0.4} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(148 163 184 / 0.2)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--cc-text-secondary)", fontSize: 11, fontWeight: 500 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis width={40}
            tick={{ fill: "var(--cc-text-secondary)", fontSize: 11, fontWeight: 500 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgb(148 163 184 / 0.08)" }} />
          <Bar isAnimationActive={false} dataKey="count" name="Submissions" fill="url(#subBarGrad)" radius={[6, 6, 0, 0]} maxBarSize={48} />
        </BarChart>
      </ResponsiveContainer>
    </FacultyChartPanel>
  )
}
