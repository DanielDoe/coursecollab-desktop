"use client"

import { useState, type ReactNode } from "react"
import { ChartColumn, Table2 } from "lucide-react"

type Props = {
  title: string
  columns: string[]
  rows: (string | number)[][]
  children: ReactNode
  description?: string
}

export function FacultyChartPanel({ title, columns, rows, children, description }: Props) {
  const [table, setTable] = useState(false)
  return (
    <section className="flex h-full min-w-0 flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-[var(--cc-text)] sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold tracking-tight">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-[var(--cc-text-secondary)]">{description}</p>}
        </div>
        {rows.length > 0 && (
          <button type="button" aria-label={`Show ${title} as ${table ? "chart" : "table"}`}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] px-2.5 text-xs font-medium hover:bg-[var(--cc-accent-soft)] focus-visible:outline-2"
            onClick={() => setTable(!table)}>
            {table ? <ChartColumn size={16} /> : <Table2 size={16} />}
            {table ? "Chart" : "Table"}
          </button>
        )}
      </div>
      <div className="h-60 min-w-0">
        {!rows.length ? (
          <p className="grid h-full place-items-center rounded-xl border border-dashed border-[var(--border)] text-sm text-[var(--cc-text-secondary)]">No data for this period</p>
        ) : table ? (
          <div className="h-full overflow-auto" tabIndex={0} role="region" aria-label={title}>
            <table aria-label={title} className="w-full text-right text-sm tabular-nums">
              <thead className="sticky top-0 bg-[var(--card)] text-xs text-[var(--cc-text-secondary)]">
                <tr>{columns.map(label => <th key={label} scope="col" className="p-2 first:text-left">{label}</th>)}</tr>
              </thead>
              <tbody>{rows.map((row, index) => (
                <tr key={index} className="border-t border-[var(--border)]">
                  {row.map((cell, i) => <td key={columns[i]} className="p-2 first:text-left">{cell}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : children}
      </div>
    </section>
  )
}
