"use client"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  PROJECT_LIST_PAGE_SIZES,
  type ProjectListPageSize,
  projectListPaginationItems,
} from "@/lib/pagination-ui"

type ProjectListPaginationBarProps = {
  totalItems: number
  page: number
  pageSize: ProjectListPageSize
  onPageChange: (page: number) => void
  onPageSizeChange: (size: ProjectListPageSize) => void
}

export function ProjectListPaginationBar({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: ProjectListPaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const pageClamped = Math.min(Math.max(1, page), totalPages)
  const start = totalItems === 0 ? 0 : (pageClamped - 1) * pageSize + 1
  const end = Math.min(pageClamped * pageSize, totalItems)
  const pageItems = projectListPaginationItems(pageClamped, totalPages)

  if (totalItems === 0) return null

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
      <p className="text-xs tabular-nums text-[var(--cc-text-muted)]">
        {start}–{end} of {totalItems}
      </p>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-full"
          disabled={pageClamped <= 1}
          onClick={() => onPageChange(pageClamped - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {totalPages > 1
          ? pageItems.map((item, idx) =>
              item === "ellipsis" ? (
                <span key={`ellipsis-${idx}`} className="px-1 text-sm text-[var(--cc-text-muted)]" aria-hidden>
                  …
                </span>
              ) : (
                <Button
                  key={item}
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn(
                    "h-8 min-w-8 rounded-full px-2",
                    item === pageClamped && "border-[var(--cc-accent)] bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] dark:text-[var(--cc-accent)]",
                  )}
                  onClick={() => onPageChange(item)}
                  aria-label={`Page ${item}`}
                  aria-current={item === pageClamped ? "page" : undefined}
                >
                  {item}
                </Button>
              ),
            )
          : (
            <span className="px-2 text-xs tabular-nums text-[var(--cc-text-muted)]">
              {pageClamped} / {totalPages}
            </span>
          )}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-full"
          disabled={pageClamped >= totalPages}
          onClick={() => onPageChange(pageClamped + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v) as ProjectListPageSize)}>
          <SelectTrigger className="ml-1 h-8 w-[4.5rem] rounded-full text-xs shadow-none" aria-label="Rows per page">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROJECT_LIST_PAGE_SIZES.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
