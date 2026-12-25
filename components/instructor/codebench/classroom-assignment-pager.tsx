"use client"

import { Button } from "@/components/ui/button"
import { PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

export const CLASSROOM_ASSIGNMENT_PAGE_SIZE = 6

export function classroomAssignmentPageCount(total: number, pageSize = CLASSROOM_ASSIGNMENT_PAGE_SIZE) {
  return Math.max(1, Math.ceil(Math.max(0, total) / pageSize))
}

export function sliceClassroomAssignmentPage<T>(
  rows: T[],
  page: number,
  pageSize = CLASSROOM_ASSIGNMENT_PAGE_SIZE,
): T[] {
  const safePage = Math.min(Math.max(1, page), classroomAssignmentPageCount(rows.length, pageSize))
  const start = (safePage - 1) * pageSize
  return rows.slice(start, start + pageSize)
}

export function ClassroomAssignmentPager({
  page,
  total,
  pageSize = CLASSROOM_ASSIGNMENT_PAGE_SIZE,
  onPageChange,
}: {
  page: number
  total: number
  pageSize?: number
  onPageChange: (page: number) => void
}) {
  if (total <= pageSize) return null
  const pages = classroomAssignmentPageCount(total, pageSize)
  const safePage = Math.min(Math.max(1, page), pages)
  const start = (safePage - 1) * pageSize + 1
  const end = Math.min(safePage * pageSize, total)

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
      <p className={cn("text-center text-xs sm:text-left", PORTAL_TEXT_MUTED)}>
        Showing {start}–{end} of {total}
      </p>
      <div className="flex justify-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8"
          disabled={safePage >= pages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
