"use client"

import { useState, type ReactNode } from "react"
import { ChartNoAxesCombined, Table2 } from "lucide-react"
import { CardWrapper } from "./CardWrapper"

type Props = {
  title: string
  columns: [string, string, string]
  rows: [string, number, number][]
  children: ReactNode
}

export function DashboardChartView({ title, columns, rows, children }: Props) {
  const [table, setTable] = useState(false)
  const Icon = table ? ChartNoAxesCombined : Table2
  const action = table ? "Chart" : "Table"
  return (
    <CardWrapper hover={false} className="h-full sm:rounded-2xl shadow-sm">
      <div className="dashboard-v2-chart-card p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold tracking-tight text-[var(--cc-text)]">{title}</h3>
          <button
            type="button"
            aria-label={`Show ${title} as a ${action.toLowerCase()}`}
            onClick={() => setTable(value => !value)}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--cc-text-secondary)] hover:bg-[var(--cc-accent-soft)] focus-visible:ring-2 focus-visible:ring-[var(--cc-accent)]"
          >
            <Icon aria-hidden className="size-4" />{action}
          </button>
        </div>
        {table ? (
          <div role="region" aria-label={title} tabIndex={0} className="h-[268px] overflow-auto rounded-xl border border-[var(--border)]">
            <table className="w-full text-right text-xs tabular-nums text-[var(--cc-text)] sm:text-sm">
              <caption className="sr-only">{title} in percentages</caption>
              <thead className="sticky top-0 bg-[var(--card)]">
                <tr>{columns.map(column => <th key={column} scope="col" className="p-2 font-semibold first:text-left">{column}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map(([name, first, second]) => (
                  <tr key={name} className="border-t border-[var(--border)] even:bg-[var(--muted)]/40">
                    <th scope="row" className="p-2 text-left font-medium">{name}</th>
                    <td className="p-2">{first}%</td><td className="p-2">{second}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : children}
      </div>
    </CardWrapper>
  )
}
