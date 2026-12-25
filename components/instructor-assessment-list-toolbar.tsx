"use client"

import { motion } from "framer-motion"
import { useId, useState, type ReactNode } from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import type { QuizReleaseTarget } from "@/lib/quiz-release-targets"
import { FacultyIntegratedToolbar } from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"

export type AssessmentListSort = "newest" | "oldest" | "title-asc" | "title-desc"
export type AssessmentListStatusFilter = "all" | "active" | "inactive"
export type AssessmentListViewMode = "list" | "grid"

export type AssessmentListItem = {
  id: number
  title: string
  description: string
  is_active: boolean
  created_at: string
  session_access?: Record<string, boolean | undefined>
}

export function filterAndSortAssessments<T extends AssessmentListItem>(
  items: T[],
  {
    search,
    statusFilter,
    sessionFilter,
    sort,
  }: {
    search: string
    statusFilter: AssessmentListStatusFilter
    sessionFilter: string
    sort: AssessmentListSort
  },
): T[] {
  let list = items
  const q = search.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (item) => item.title.toLowerCase().includes(q) || (item.description || "").toLowerCase().includes(q),
    )
  }
  if (statusFilter === "active") list = list.filter((item) => item.is_active)
  if (statusFilter === "inactive") list = list.filter((item) => !item.is_active)
  if (sessionFilter !== "all") {
    list = list.filter((item) => item.session_access?.[sessionFilter] === true)
  }

  const sorted = [...list]
  const titleCompare = (a: T, b: T) =>
    a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" })

  sorted.sort((a, b) => {
    switch (sort) {
      case "oldest":
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      case "title-desc":
        return titleCompare(b, a)
      case "title-asc":
        return titleCompare(a, b)
      case "newest":
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      default:
        return titleCompare(a, b)
    }
  })
  return sorted
}

type InstructorAssessmentListToolbarProps = {
  moduleId?: string
  search: string
  onSearchChange: (value: string) => void
  statusFilter: AssessmentListStatusFilter
  onStatusFilterChange: (value: AssessmentListStatusFilter) => void
  sessionFilter: string
  onSessionFilterChange: (value: string) => void
  sort: AssessmentListSort
  onSortChange: (value: AssessmentListSort) => void
  viewMode: AssessmentListViewMode
  onViewModeChange: (value: AssessmentListViewMode) => void
  releaseTargets: QuizReleaseTarget[]
  activeCount: number
  totalCount: number
  filteredCount: number
  trailing?: ReactNode
}

export function InstructorAssessmentListToolbar({
  moduleId = "quizzes",
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  sessionFilter,
  onSessionFilterChange,
  sort,
  onSortChange,
  viewMode,
  onViewModeChange,
  releaseTargets,
  activeCount,
  totalCount,
  filteredCount,
  trailing,
}: InstructorAssessmentListToolbarProps) {
  const indicator = useId()
  const [reset, setReset] = useState(0)
  const filtering = !!search.trim() || statusFilter !== "all" || sessionFilter !== "all"
  const subject =
    moduleId === "homeworks"
      ? "homework"
      : moduleId === "mid-semester"
        ? "midterms"
        : moduleId === "final-exams"
          ? "finals"
          : "quizzes"

  return (
    <FacultyIntegratedToolbar
      wrapControls
      className="@container/quizbar @max-[32rem]/quizbar:[&>div:first-child]:grid @max-[32rem]/quizbar:[&>div:first-child]:grid-cols-[1fr_auto] @max-[32rem]/quizbar:[&>div:first-child>div:first-child]:col-span-2 @max-[32rem]/quizbar:[&>div:first-child>div:first-child]:w-full @max-[32rem]/quizbar:[&>div:first-child>div:nth-child(2)]:col-span-2 @max-[32rem]/quizbar:[&>div:first-child>div:nth-child(2)>button]:flex-1 @max-[32rem]/quizbar:[&>div:first-child>div:nth-child(2)>button]:px-2 @max-[32rem]/quizbar:[&>div:first-child>div:nth-child(2)>button]:text-xs @max-[32rem]/quizbar:[&>div:first-child>div:nth-child(3)]:justify-self-start [&>div:first-child]:gap-2 [&>div:first-child>div:first-child]:basis-44 [&>div:first-child>div:first-child]:min-w-28 [&>div:first-child>div:nth-child(2)]:gap-2 @[48rem]/quizbar:[&>div:first-child>div:nth-child(2)]:order-none"
      moduleId={moduleId}
      search={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={"Search " + subject}
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
      searchResetToken={reset}
      meta={
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="group"
            aria-label="Availability"
            className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--muted)] p-1"
          >
            {(
              [
                ["all", "All", totalCount],
                ["active", "Active", activeCount],
                ["inactive", "Inactive", totalCount - activeCount],
              ] as const
            ).map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === statusFilter}
                className="relative isolate flex items-center gap-1 rounded-full px-2 py-2 text-xs font-medium text-[var(--cc-text-secondary)] transition-colors hover:text-[var(--cc-text)] focus-visible:outline-2 aria-pressed:!text-white sm:px-3"
                onClick={() => onStatusFilterChange(value)}
              >
                {value === statusFilter && (
                  <motion.span
                    aria-hidden
                    layoutId={indicator}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--cc-accent)]"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                {label}
                <span className="tabular-nums">{count}</span>
              </button>
            ))}
          </div>
          <p className={cn("flex items-center gap-3 text-xs tabular-nums", PORTAL_TEXT_MUTED)} aria-live="polite">
            {filtering ? (
              <>
                {filteredCount} of {totalCount} shown
                <button
                  className="font-medium text-[var(--cc-accent)] hover:underline"
                  type="button"
                  onClick={() => {
                    setReset((n) => n + 1)
                    onSearchChange("")
                    onStatusFilterChange("all")
                    onSessionFilterChange("all")
                  }}
                >
                  Clear filters
                </button>
              </>
            ) : null}
          </p>
        </div>
      }
      trailing={trailing}
      filters={
        <>
          <Select value={sessionFilter} onValueChange={onSessionFilterChange}>
            <SelectTrigger aria-label="Section" className="h-9 w-[9.5rem] rounded-lg text-sm">
              <SelectValue placeholder="Section" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sections</SelectItem>
              {releaseTargets.map((target) => (
                <SelectItem key={target.sessionId} value={target.sessionCode}>
                  {target.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={onSortChange}>
            <SelectTrigger aria-label="Sort assessments" className="h-9 w-32 rounded-lg text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="oldest">Oldest</SelectItem>
              <SelectItem value="title-asc">Title A–Z</SelectItem>
              <SelectItem value="title-desc">Title Z–A</SelectItem>
            </SelectContent>
          </Select>
        </>
      }
    />
  )
}
