"use client"
import { ChevronLeft, ChevronRight } from "lucide-react"
type Props = {
  count?: number
  size: number
  page: number
  change: (n: number) => void
  hasNext?: boolean
  label: string
}
export function PracticePagination({ count, size, page, change, hasNext, label }: Props) {
  const pages = count == null ? undefined : Math.max(1, Math.ceil(count / size))
  if (pages === 1 || (!pages && !hasNext && page === 1)) return null
  const current = pages ? Math.min(page, pages) : page
  const first = Math.max(1, Math.min(current - 1, (pages ?? 3) - 2))
  const style =
    "inline-flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-muted disabled:opacity-35 disabled:cursor-default"
  return (
    <nav
      aria-label={label + " pages"}
      className="@container flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs tabular-nums"
    >
      <span role="status" className="text-slate-600 dark:text-slate-300">
        {count != null && (
          <span className="hidden @[390px]:inline">
            {(current - 1) * size + 1}–{Math.min(count, current * size)} of {count} ·{" "}
          </span>
        )}
        Page {current}
        {pages ? " of " + pages : ""}
      </span>
      <div
        className="flex items-center gap-1"
        onClick={(e) => {
          if ((e.target as Element).closest("button:not(:disabled)")) {
            const pane = e.currentTarget.closest("[data-practice-pane],[role=dialog]")
            if (pane) pane.scrollTop = 0
            else e.currentTarget.closest("section")?.scrollIntoView?.({ block: "start" })
          }
        }}
      >
        <button
          type="button"
          className={style}
          disabled={current === 1}
          aria-label="Previous page"
          onClick={() => change(current - 1)}
        >
          <ChevronLeft size={17} />
        </button>
        {pages && (
          <div className="hidden @[350px]:flex gap-1">
            {Array.from({ length: Math.min(3, pages) }, (_, i) => first + i).map((n) => (
              <button
                type="button"
                key={n}
                aria-label={"Go to page " + n}
                aria-current={current === n ? "page" : undefined}
                onClick={() => change(n)}
                className={
                  style +
                  " aria-[current=page]:bg-[var(--cc-accent-soft)] aria-[current=page]:text-[var(--cc-accent-dark)] dark:aria-[current=page]:text-violet-200 font-semibold"
                }
              >
                {n}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className={style}
          disabled={pages ? current >= pages : !hasNext}
          aria-label="Next page"
          onClick={() => change(current + 1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </nav>
  )
}
