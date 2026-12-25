"use client"

import { FacultyChartPanel } from "./FacultyChartPanel"
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts"

type BreakdownItem = {
  name: string
  value: number
  type: string
}

const COLORS = ["var(--cc-success)", "var(--cc-accent)", "var(--cc-accent-dark)", "var(--cc-warning)"]

export function AssessmentBreakdownChart({ data }: { data: BreakdownItem[] }) {
  const CustomTooltip = ({
    active,
    payload,
  }: {
    active?: boolean
    payload?: { name: string; value: number; payload: BreakdownItem }[]
  }) => {
    if (!active || !payload?.length) return null
    const p = payload[0].payload
    const total = data.reduce((s, d) => s + d.value, 0)
    const pct = total > 0 ? Math.round((p.value / total) * 100) : 0
    return (
      <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-4 py-3 shadow-xl">
        <p className="text-sm font-medium text-slate-900 dark:text-white">{p.name}</p>
        <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{p.value} submissions ({pct}%)</p>
      </div>
    )
  }

  return (
    <FacultyChartPanel title="Submissions by type" description="Completed attempts"
      columns={["Assessment", "Submissions"]} rows={data.map(d => [d.name, d.value])}>
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie isAnimationActive={false}
                data={data}
                cx="50%"
                cy="50%"
                innerRadius="54%"
                outerRadius="86%"
                paddingAngle={2}
                dataKey="value"
              >
                {data.map((_, i) => (
                  <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} stroke="none" />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-2 text-xs">
          {data.map((item, i) => (
            <li key={item.type} className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
              {item.name} <strong>{item.value}</strong>
            </li>
          ))}
        </ul>
      </div>
    </FacultyChartPanel>
  )
}
