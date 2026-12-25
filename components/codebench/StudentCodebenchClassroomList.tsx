"use client"
import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"

import { useEffect, useMemo, useState } from "react"
import { Presentation, CheckCircle2, Code2, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  ClassroomAssignmentPager,
  CLASSROOM_ASSIGNMENT_PAGE_SIZE,
  classroomAssignmentPageCount,
  sliceClassroomAssignmentPage,
} from "@/components/instructor/codebench/classroom-assignment-pager"
import { CLASSROOM_SUBMISSION_KIND_CODE } from "@/lib/classroom-solution-submission"
import { CODEBENCH_PANEL } from "@/lib/codebench/codebench-surface-classes"
import { studentApiFetch } from "@/lib/auth"
import { cn } from "@/lib/utils"

type ClassroomRow = {
  id: string | number
  title?: string
  attempted?: boolean
  expires_at?: string | null
  submission_kind?: string
}

function isCodeClassroomAssignment(row: ClassroomRow) {
  return (
    String(row.submission_kind ?? CLASSROOM_SUBMISSION_KIND_CODE).toLowerCase() ===
    CLASSROOM_SUBMISSION_KIND_CODE
  )
}

export function StudentCodebenchClassroomList({
  studentId,
  onOpen,
}: {
  studentId: string | null
  onOpen: (assignmentId: string) => void
}) {
  const [rows, setRows] = useState<ClassroomRow[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const [query, setQuery] = useState("")
  const [listPage, setListPage] = useState(1)

  useEffect(() => {
    let cancelled = false
    if (!studentId) {
      setRows([])
      setLoading(false)
      return
    }
    const session = typeof window !== "undefined" ? sessionStorage.getItem("studentSection") : null
    setFailed(false)
    setLoading(true)
    void (async () => {
      try {
        const res = await studentApiFetch(
          appendStudentCatalogScopeToUrl(
            `/api/classroom-points/submissions?session=${session || ""}&studentId=${studentId}`,
          ),
        )
        if (!res.ok) throw new Error("Classroom unavailable")
        const data = await res.json()
        const submissions = Array.isArray(data.submissions) ? (data.submissions as ClassroomRow[]) : []
        const available = submissions.filter(
          (row) =>
            isCodeClassroomAssignment(row) && (!row.expires_at || new Date(row.expires_at) > new Date()),
        )
        if (!cancelled) setRows(available)
      } catch {
        if (!cancelled) setFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [studentId, attempt])

  const [filter, setFilter] = useState("All")
  const matches = useMemo(
    () =>
      rows
        .filter((row) => filter === "All" || Boolean(row.attempted) === (filter === "Submitted"))
        .filter((row) => row.title?.toLowerCase().includes(query.trim().toLowerCase()) || !query.trim()),
    [rows, query, filter],
  )
  const listPageCount = classroomAssignmentPageCount(matches.length)
  const safeListPage = Math.min(listPage, listPageCount)
  const paged = useMemo(() => sliceClassroomAssignmentPage(matches, safeListPage), [matches, safeListPage])

  useEffect(() => {
    setListPage(1)
  }, [rows.length])

  return (
    <div className="space-y-4">
      <div className="cb-head">
        <div className="flex items-center gap-3">
          <span data-tone="3" className="cb-glyph">
            <Presentation size={22} />
          </span>
          <div>
            <h2>Classroom problems</h2>
            <p>Open a problem in your editor or review a submitted solution.</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div aria-label="Loading questions" className="space-y-2">
          {[1, 2, 3].map((key) => (
            <div key={key} className="h-16 animate-pulse rounded-xl bg-[var(--muted)]" />
          ))}
        </div>
      ) : failed ? (
        <div role="alert">
          Questions unavailable. <Button onClick={() => retry((n) => n + 1)}>Retry</Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="py-4 text-sm text-[var(--cc-text-muted)]">No open classroom coding questions yet.</p>
      ) : (
        <>
          <div className="cb-head">
            <div className="cb-toolbar">
              {["All", "To do", "Submitted"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => {
                    setFilter(f)
                    setListPage(1)
                  }}
                >
                  {f} ·{" "}
                  {rows.filter((row) => f === "All" || Boolean(row.attempted) === (f === "Submitted")).length}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="Search classroom questions"
              placeholder="Search questions"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setListPage(1)
              }}
              className="h-10 w-full sm:w-64 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 text-sm text-[var(--cc-text)]"
            />
          </div>
          {!matches.length && <p role="status">No matching questions.</p>}
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
            <ul className="divide-y divide-[var(--border)]">
              {paged.map((row) => (
                <li key={String(row.id)}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40"
                    onClick={() => onOpen(String(row.id))}
                  >
                    <span className="cb-glyph" data-tone={row.attempted ? 2 : 1}>
                      {row.attempted ? <CheckCircle2 size={18} /> : <Code2 size={18} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-semibold text-[var(--cc-text)]">
                        {row.title || "Classroom question"}
                      </span>
                      <span className="text-xs text-[var(--cc-text-muted)]">
                        {row.attempted ? "Review submission" : "Open in editor"}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-[var(--cc-text-muted)]" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <ClassroomAssignmentPager
            page={safeListPage}
            total={matches.length}
            pageSize={CLASSROOM_ASSIGNMENT_PAGE_SIZE}
            onPageChange={setListPage}
          />
        </>
      )}
    </div>
  )
}
