"use client"

import { useMemo, useState, useRef } from "react"
import { StudentStudyDrawer } from "@/components/instructor/flashcards/student-study-drawer"
import { ChevronRight, Loader2, RefreshCw, Users } from "lucide-react"
import { FlashcardInsights } from "@/components/instructor/flashcards/flashcard-insights"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FacultyIntegratedToolbar } from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import type {
  InstructorModuleActivityKind,
  ModuleStudentActivityPayload,
  ModuleStudentActivityRow,
} from "@/lib/instructor-module-student-activity"
import { PORTAL_CARD, PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { cn } from "@/lib/utils"
import { useInstructorScopeKey } from "@/hooks/use-instructor-scope-key"
import { useQuery } from "@tanstack/react-query"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"

const MODULE_COPY: Record<
  InstructorModuleActivityKind,
  { title: string; description: string; pointsLabel: string | null }
> = {
  syllabus: {
    title: "Syllabus student activity",
    description: "Who opened the published syllabus, when, and whether engagement credits were awarded.",
    pointsLabel: "Points awarded",
  },
  flashcards: {
    title: "Flashcard student activity",
    description:
      "All-time activity in this section. Participation starts with a recorded study event. Opening a deck alone doesn’t count.",
    pointsLabel: "Points earned",
  },
  notes: {
    title: "Course notes student activity",
    description: "Which published notes students opened and their most recent read time.",
    pointsLabel: null,
  },
  lectures: {
    title: "Lecture student activity",
    description: "Lectures opened, completion progress, and last access time per student.",
    pointsLabel: null,
  },
}

function formatWhen(value: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

type Props = {
  module: InstructorModuleActivityKind
  moduleId: string
}

export function InstructorModuleStudentActivityView({ module, moduleId }: Props) {
  const scopeKey = useInstructorScopeKey()
  const [selected, setSelected] = useState<number | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const chrome = facultyEmbedChrome(moduleId)
  const copy = MODULE_COPY[module]
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<"all" | "engaged" | "not_started">("all")

  const {
    data: payload,
    isFetching: loading,
    isError,
    refetch: load,
  } = useQuery({
    queryKey: ["faculty-module-activity", ...facultyOfferingsQuery().queryKey.slice(1), scopeKey, module],
    staleTime: 30000,
    gcTime: 120000,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async () => {
      const res = await instructorApiFetch(
        "/api/instructor/module-student-activity?module=" + encodeURIComponent(module),
        { cache: "no-store" },
      )
      const data = (await res.json()) as ModuleStudentActivityPayload & { error?: string }
      if (!res.ok) throw Error(data.error || "Could not load student activity")
      return data
    },
  })
  const filterOptions = [
    { value: "all", label: "All students" },
    { value: "engaged", label: "Engaged" },
    { value: "not_started", label: "Not started" },
  ] as const

  const rows = useMemo(() => {
    const students = payload?.students ?? []
    const q = search.trim().toLowerCase()
    return students.filter((row) => {
      if (filter === "engaged" && !row.engaged) return false
      if (filter === "not_started" && row.engaged) return false
      if (!q) return true
      return [row.fullName, row.studentId, row.email, row.section, row.sessionCode]
        .filter(Boolean)
        .some((part) => String(part).toLowerCase().includes(q))
    })
  }, [payload?.students, search, filter])

  const [page, setPage] = useState(1)
  const paginated = module === "lectures" || module === "flashcards" || module === "notes"
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)))
  const visible = paginated ? rows.slice((current - 1) * 10, current * 10) : rows
  if (!payload)
    return isError ? (
      <div role="alert">
        Could not load activity. <Button onClick={() => void load()}>Retry</Button>
      </div>
    ) : (
      <ModuleListSkeleton rows={4} />
    )
  const showPoints = copy.pointsLabel != null
  const student = module === "flashcards" ? visible.find((r) => r.studentDbId === selected) : undefined

  return (
    <div className={paginated ? "@container/activity space-y-4" : "space-y-4"}>
      <div className="space-y-1">
        <h2 className={cn("text-lg font-semibold tracking-tight", paginated && "text-[22px]", PORTAL_TEXT)}>
          {copy.title}
        </h2>
        <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>{copy.description}</p>
      </div>

      {payload?.meta?.syllabusPublished === false ? (
        <div className={cn(PORTAL_CARD, "p-4 text-sm", PORTAL_TEXT_MUTED)}>
          Publish the syllabus first — student views appear here after it is live.
        </div>
      ) : null}

      <div
        className={
          paginated
            ? "grid grid-cols-2 gap-2 @[610px]/activity:grid-cols-4"
            : "grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        }
      >
        {[
          { label: "Students", value: payload?.summary.totalStudents ?? 0 },
          { label: "Engaged", value: payload?.summary.engagedStudents ?? 0 },
          { label: "Not started", value: payload?.summary.notStartedStudents ?? 0 },
          ...(showPoints
            ? [{ label: copy.pointsLabel ?? "Points", value: payload?.summary.totalPointsAwarded ?? 0 }]
            : []),
        ].map((stat) => (
          <div key={stat.label} className={cn(PORTAL_CARD, paginated ? "p-3 rounded-xl shadow-none" : "p-4")}>
            <p className={cn("text-xs font-medium uppercase tracking-wide", PORTAL_TEXT_MUTED)}>{stat.label}</p>
            <p className={cn("mt-1 text-2xl font-semibold tabular-nums", PORTAL_TEXT)}>{stat.value}</p>
          </div>
        ))}
      </div>

      {payload.insights && (
        <FlashcardInsights
          data={payload.insights}
          total={payload.summary.totalStudents}
          engaged={payload.summary.engagedStudents}
        />
      )}
      <FacultyIntegratedToolbar
        wrapControls
        moduleId={moduleId}
        search={search}
        onSearchChange={(value) => {
          setPage(1)
          setSearch(value)
        }}
        onSearchClear={() => {
          setPage(1)
          setSearch("")
        }}
        searchPlaceholder="Search students…"
        filters={
          <Select
            value={filter}
            onValueChange={(value) => {
              setPage(1)
              setFilter(value as typeof filter)
            }}
          >
            <SelectTrigger aria-label="Activity status" className="h-9 w-[150px] rounded-lg">
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              {filterOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        trailing={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 rounded-lg"
            disabled={loading}
            onClick={() => void load()}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Refresh
          </Button>
        }
        meta={
          <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{rows.length} shown · scoped to your selected section</p>
        }
      />

      <div className={cn(PORTAL_CARD, "overflow-hidden")}>
        {loading && !payload ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <Loader2 className={cn("h-7 w-7 animate-spin", chrome.p.iconText)} />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center gap-2 p-8 text-center">
            <Users className="h-10 w-10 text-muted-foreground/40" />
            <p className={cn("font-medium", PORTAL_TEXT)}>No matching students</p>
            <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
              Activity will appear once students interact with this module.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] !bg-[var(--muted)] text-left [&_th]:!bg-transparent">
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Section</th>
                  <th className="px-4 py-3 font-medium">Activity</th>
                  <th className="px-4 py-3 font-medium">Last activity</th>
                  {showPoints ? <th className="px-4 py-3 font-medium">{copy.pointsLabel}</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {visible.map((row) => (
                  <ActivityRow
                    key={row.studentDbId}
                    row={row}
                    showPoints={showPoints}
                    inspect={
                      module === "flashcards"
                        ? (button) => {
                            trigger.current = button
                            setSelected(row.studentDbId)
                          }
                        : undefined
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {student && (
        <StudentStudyDrawer
          key={student.studentDbId}
          student={student}
          close={() => {
            setSelected(null)
            trigger.current?.focus({ preventScroll: true })
          }}
        />
      )}
      {paginated && !loading && (
        <LecturePagination label="Student" size={10} page={current} count={rows.length} change={setPage} />
      )}
    </div>
  )
}

function ActivityRow({
  row,
  showPoints,
  inspect,
}: {
  row: ModuleStudentActivityRow
  showPoints: boolean
  inspect?: (button: HTMLButtonElement | null) => void
}) {
  const button = useRef<HTMLButtonElement>(null)
  return (
    <tr
      className={
        inspect ? "cursor-pointer hover:bg-violet-500/5 focus-within:bg-violet-500/5" : "hover:bg-muted/30"
      }
      onClick={
        inspect
          ? () => {
              if (!window.getSelection()?.toString()) inspect(button.current)
            }
          : undefined
      }
    >
      <td className="px-4 py-3 align-top">
        {inspect ? (
          <button
            ref={button}
            aria-haspopup="dialog"
            aria-label={"View study details for " + row.fullName}
            onClick={(e) => {
              e.stopPropagation()
              inspect(button.current)
            }}
            className="inline-flex items-center gap-1 rounded text-left font-semibold text-violet-700 hover:underline focus-visible:outline-violet-500 dark:text-violet-300"
          >
            {row.fullName}
            <ChevronRight size={15} className="shrink-0" />
          </button>
        ) : (
          <div className="font-medium text-[var(--foreground)]">{row.fullName}</div>
        )}
        <div className={cn("text-xs", PORTAL_TEXT_MUTED)}>{row.studentId}</div>
        {row.email ? <div className={cn("text-xs", PORTAL_TEXT_MUTED)}>{row.email}</div> : null}
      </td>
      <td className={cn("px-4 py-3 align-top", PORTAL_TEXT_MUTED)}>{row.sessionCode || row.section || "—"}</td>
      <td className="px-4 py-3 align-top">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex rounded-full px-2 py-1 text-xs font-medium",
              row.engaged
                ? "bg-violet-500/10 !text-violet-700 dark:!text-violet-200"
                : "bg-slate-500/10 !text-slate-600 dark:!text-slate-300",
            )}
          >
            {row.activityLabel}
          </span>
        </div>
        {row.detail ? <p className={cn("mt-1 text-xs", PORTAL_TEXT_MUTED)}>{row.detail}</p> : null}
      </td>
      <td className={cn("px-4 py-3 align-top whitespace-nowrap", PORTAL_TEXT_MUTED)}>
        {formatWhen(row.lastActivityAt)}
      </td>
      {showPoints ? (
        <td className={cn("px-4 py-3 align-top tabular-nums", PORTAL_TEXT)}>
          {row.pointsAwarded > 0 ? row.pointsAwarded : "—"}
        </td>
      ) : null}
    </tr>
  )
}
