"use client"
import { useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { evaluationRows, evaluationReport, evaluationCanvas } from "@/lib/data/faculty-evaluations"
import { ECOURSES_ORIGIN } from "@/lib/canvas/ecourses-public"
import { RefreshCw, Search, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectTrigger, SelectItem, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { CourseEvaluationDetailModal } from "./course-evaluation-detail-modal"
import { CourseEvaluationListRow } from "./course-evaluation-list-row"
import { CourseEvaluationReviewTicket } from "./course-evaluation-review-ticket"
import { CourseEvaluationExportAllButton } from "./course-evaluation-export-actions"
import { useCourseEvaluationReview } from "./use-course-evaluation-review"
import { gradeMismatch, normalizeEvaluationRow, type EvaluationRow } from "./course-evaluation-shared"
import { facultyReadScope } from "@/lib/data/faculty-read"
const border = "rounded-2xl border border-[var(--border)]"
const muted = "text-xs text-[var(--cc-text-secondary)]"
function CanvasCourses() {
  const courses = useQuery(evaluationCanvas())
  const [choice, setChoice] = useState("")
  const manual = courses.data?.courses.find((c) => String(c.id) === choice)
  const linked = courses.data?.courses.filter((c) => c.linked) ?? []
  return (
    <section className={border + " p-4 space-y-2 text-sm"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Canvas completion receipts</h3>
        {courses.isLoading ? (
          <span>Checking link…</span>
        ) : courses.isError ? (
          <Button size="sm" variant="outline" onClick={() => void courses.refetch()}>
            Retry connection
          </Button>
        ) : linked.length ? (
          linked.map((c) => (
            <a
              key={c.id}
              className="inline-flex min-w-0 items-center gap-1 break-all text-[var(--cc-accent-dark)] underline"
              href={ECOURSES_ORIGIN + "/courses/" + c.id}
              target="_blank"
              rel="noopener noreferrer"
            >
              {c.label}
              <ExternalLink className="size-4 shrink-0" />
            </a>
          ))
        ) : (
          <span className={muted}>No linked teaching course for this selection</span>
        )}
      </div>
      {!courses.isError && !linked.length && !!courses.data?.courses.length && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={manual ? choice : ""} onValueChange={setChoice}>
              <SelectTrigger
                aria-label="Canvas teaching course"
                className="min-w-0 w-full @[540px]:w-96 !h-9 [&_span]:truncate"
              >
                <SelectValue placeholder="Choose a Canvas teaching course" />
              </SelectTrigger>
              <SelectContent className="max-w-[min(32rem,90vw)]">
                {courses.data.courses.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {manual && (
              <a
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline text-[var(--cc-accent-dark)]"
                href={ECOURSES_ORIGIN + "/courses/" + manual.id}
              >
                Open in Canvas <ExternalLink className="size-4" />
              </a>
            )}
          </div>
          <p className={muted}>This shortcut leaves the course link and roster unchanged.</p>
        </>
      )}
      {courses.isError && <p role="alert">{courses.error.message}</p>}
      <p className={muted}>
        Open a report to check the screenshot or PDF the student uploaded. Approval applies engagement credit in
        CourseCollab. Canvas survey answers stay in Canvas.
      </p>
    </section>
  )
}
export function CourseEvaluationEvaluationsPanel({
  mode = "evaluations",
  onOpenEvaluations,
}: {
  mode?: "evaluations" | "pending-approval" | "canvas"
  onOpenEvaluations?: () => void
}) {
  const queue = mode === "pending-approval",
    canvas = mode === "canvas"
  const client = useQueryClient()
  const scope = facultyReadScope("faculty-evaluations")
  const list = useQuery(evaluationRows())
  const [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [size, setSize] = useState(10)
  const [selected, setSelected] = useState(0),
    [note, setNote] = useState("")
  const detail = useQuery(evaluationReport(selected))
  const [decision, confirm] = useState<{
    rows: EvaluationRow[]
    action: "approve" | "reject"
    note?: string
  } | null>(null)
  const close = () => {
    setSelected(0)
    setNote("")
  }
  const { acting, bulkActing, reviewOne, approveAll } = useCourseEvaluationReview(close)
  const busy = acting || bulkActing
  const term = search.trim().toLowerCase()
  const rows = useMemo(
    () =>
      (list.data?.evaluations ?? []).filter((row) => {
        if (queue && row.status !== "pending") return false
        if (
          term &&
          ![row.student_code, row.full_name, row.section].some((v) =>
            String(v ?? "")
              .toLowerCase()
              .includes(term),
          )
        )
          return false
        if (filter === "missing") return !row.proof_count
        if (filter === "proof") return !!row.proof_count
        if (filter === "gap") return gradeMismatch(row.self_assessed_letter_grade, row.actual_letter_grade)
        return filter === "all" || row.status === filter
      }),
    [list.data, queue, filter, term],
  )
  const pending = rows.filter((r) => r.status === "pending")
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    current = Math.min(page, pages),
    start = (current - 1) * size
  const open = (row: EvaluationRow) => {
    setSelected(row.id)
    setNote("")
  }
  const options =
    queue || canvas
      ? [
          ["all", queue ? "All pending" : "All receipts"],
          ["proof", "Has proof"],
          ["missing", "Missing proof"],
          ["gap", "Grade mismatch"],
        ]
      : [
          ["all", "All statuses"],
          ["pending", "Pending"],
          ["approved", "Approved"],
          ["rejected", "Returned"],
        ]
  const report = detail.data?.evaluation
  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">
          {queue ? "Pending approval" : canvas ? "eCourses" : "Evaluations"}
        </h2>
        <label className="relative min-w-0 flex-auto basis-48 @[680px]:max-w-sm">
          <Search aria-hidden className="absolute left-3 top-2.5 size-4" />
          <Input
            type="search"
            aria-label="Search responses"
            placeholder="Name, ID or section"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="!h-9 pl-9 shadow-none"
          />
        </label>
        <Select
          value={filter}
          onValueChange={(v) => {
            setFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger aria-label="Filter responses" className="!h-9 w-[155px] shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="outline"
          className="h-9 shadow-none"
          disabled={busy || list.isFetching}
          onClick={() => void client.invalidateQueries({ queryKey: scope })}
        >
          <RefreshCw className={list.isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </header>
      {canvas && <CanvasCourses />}
      {list.isError && (
        <p role="alert" className={border + " p-3"}>
          {list.error.message}{" "}
          <button className="underline" onClick={() => void list.refetch()}>
            Retry
          </button>
        </p>
      )}
      {list.isLoading ? (
        <Skeleton className="h-60 rounded-xl" />
      ) : (
        list.data && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <p aria-live="polite" className={muted + " mr-auto"}>
                {rows.length} {rows.length === 1 ? "response" : "responses"} · {pending.length} pending
                {canvas ? " · " + rows.filter((r) => r.proof_count).length + " with proof" : ""}
              </p>
              {queue && onOpenEvaluations && (
                <Button variant="outline" size="sm" onClick={onOpenEvaluations}>
                  All evaluations
                </Button>
              )}
              {!canvas && pending.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || list.isError}
                  onClick={() => confirm({ rows: pending, action: "approve" })}
                >
                  Approve all ({pending.length})
                </Button>
              )}
              {!queue && rows.length > 0 && (
                <CourseEvaluationExportAllButton items={rows} className="h-9 border border-[var(--border)]" />
              )}
            </div>
            <div className={border + " divide-y divide-[var(--border)] overflow-hidden"}>
              {!rows.length ? (
                <div className="py-14 text-center text-sm">
                  <p>
                    {term || filter !== "all"
                      ? "No matching responses"
                      : queue
                        ? "All caught up"
                        : "No submissions yet"}
                  </p>
                  {(filter !== "all" || search) && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setFilter("all")
                        setSearch("")
                        setPage(1)
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
              ) : (
                rows
                  .slice(start, start + size)
                  .map((row, i) =>
                    queue ? (
                      <CourseEvaluationReviewTicket
                        key={row.id}
                        row={row}
                        index={start + i}
                        onApprove={() => !busy && confirm({ rows: [row], action: "approve" })}
                        onReturn={() => !busy && confirm({ rows: [row], action: "reject" })}
                        onOpen={() => open(row)}
                      />
                    ) : (
                      <CourseEvaluationListRow
                        key={row.id}
                        row={row}
                        index={start + i}
                        onSelect={() => open(row)}
                        quickApproving={busy}
                        onQuickApprove={canvas ? undefined : () => confirm({ rows: [row], action: "approve" })}
                      />
                    ),
                  )
              )}
            </div>
            {rows.length > 5 && (
              <footer className="flex flex-wrap items-center justify-end gap-2 text-xs">
                <span className="mr-auto">
                  Page {current} of {pages} · {start + 1}–{Math.min(rows.length, start + size)} of {rows.length}
                </span>
                <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={current >= pages}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </Button>
                <Select
                  value={String(size)}
                  onValueChange={(v) => {
                    setSize(Number(v))
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Rows per page" className="w-28 !h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[5, 10, 20, 50].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n} / page
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </footer>
            )}
          </>
        )
      )}
      {selected > 0 && detail.isError ? (
        <div role="alert">
          Report unavailable. <Button onClick={() => void detail.refetch()}>Retry</Button>
          <Button variant="ghost" onClick={close}>
            Dismiss
          </Button>
        </div>
      ) : (
        selected > 0 && (
          <CourseEvaluationDetailModal
            open
            onOpenChange={(v) => {
              if (!v && !busy) close()
            }}
            selected={report ? normalizeEvaluationRow(report) : null}
            proofs={report?.proofs ?? []}
            loadingDetail={detail.isLoading}
            note={note}
            onNoteChange={setNote}
            acting={busy}
            showActions
            onApprove={() => report && confirm({ rows: [report], action: "approve", note })}
            onReject={() => report && confirm({ rows: [report], action: "reject", note })}
          />
        )
      )}
      {decision && (
        <AlertDialog
          open={!!decision}
          onOpenChange={(v) => {
            if (!v) confirm(null)
          }}
        >
          <AlertDialogContent
            overlayClassName="!z-[80]"
            className="!z-[81] !animate-none max-w-[min(92vw,30rem)] rounded-2xl"
          >
            <AlertDialogHeader>
              <AlertDialogTitle>
                {decision?.action === "approve" ? "Approve" : "Return"}{" "}
                {decision?.rows.length === 1
                  ? decision.rows[0].full_name + "’s evaluation"
                  : decision?.rows.length + " evaluations"}
                ?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {decision?.action === "approve"
                  ? "Approval applies engagement credit and recalculates grades for the selected submissions."
                  : "The student can revise their submission and submit again."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={busy}
                onClick={() => {
                  if (!decision) return
                  const { rows, action, note } = decision
                  if (rows.length === 1) void reviewOne(rows[0].id, action, note)
                  else void approveAll(rows.map((r) => r.id))
                }}
              >
                Confirm
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
