"use client"

import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

export function useDirectoryPage<T>(items: T[], size: number, filter: string) {
  const [cursor, setCursor] = useState({ filter, page: 1 })
  const pages = Math.max(1, Math.ceil(items.length / size))
  const page = cursor.filter === filter ? Math.min(cursor.page, pages) : 1
  if (cursor.filter !== filter || cursor.page !== page) setCursor({ filter, page })
  const start = (page - 1) * size
  return {
    rows: items.slice(start, start + size),
    count: items.length,
    start,
    size,
    page,
    pages,
    change: (next: number) => setCursor({ filter, page: Math.max(1, Math.min(next, pages)) }),
  }
}

export function DirectoryPager({
  label,
  data,
}: {
  label: string
  data: ReturnType<typeof useDirectoryPage>
}) {
  const { start, size, count, page, pages, change } = data
  if (!count) return null
  const control =
    "grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-indigo-500"
  return (
    <nav
      aria-label={label + " pages"}
      className="flex flex-wrap items-center justify-between gap-1 text-xs tabular-nums text-[var(--cc-text)]"
    >
      <span className="font-medium">
        {start + 1}–{Math.min(start + size, count)} of {count}
      </span>
      <div className="flex items-center gap-2">
        {pages > 1 && (
          <button
            type="button"
            aria-label={"Previous " + label + " page"}
            disabled={page === 1}
            className={control}
            onClick={() => change(page - 1)}
          >
            <ChevronLeft size={16} />
          </button>
        )}
        <span aria-live="polite" aria-atomic="true">
          Page {page} of {pages}
        </span>
        {pages > 1 && (
          <button
            type="button"
            aria-label={"Next " + label + " page"}
            disabled={page === pages}
            className={control}
            onClick={() => change(page + 1)}
          >
            <ChevronRight size={16} />
          </button>
        )}
      </div>
    </nav>
  )
}
