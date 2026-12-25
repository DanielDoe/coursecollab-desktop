"use client"

import { useQueryClient } from "@tanstack/react-query"
import { letterDetailQuery } from "./use-letter-inbox"
import { normalizeDirectoryText as normalize } from "@/lib/directory-search"
import { centralDateISO } from "@/lib/timezone"
import { useSearchParams, useRouter } from "next/navigation"
import { letterLinksQuery } from "./use-letter-inbox"
import { useQuery } from "@tanstack/react-query"
import { useState, useMemo } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Check, Eye, ExternalLink, CalendarDays, Inbox, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react"
import { getInstructorData } from "@/lib/auth"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { useLetterInbox, groupLetters, type Row } from "./use-letter-inbox"
import { purposeLabel } from "@/lib/recommendation-letters-shared"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"

import {
  FacultyIntegratedToolbar,
  facultyToolbarFilterButtonClass,
} from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Textarea } from "@/components/ui/textarea"
import { InstructorRequestReviewModal } from "@/components/instructor/recommendations/instructor-request-review-modal"

export type InstructorRecommendationsListBucket = "all" | "pending" | "active" | "done"

type SortKey = "recent" | "deadline_asc" | "name_asc"

function EmptyPanel({ title, description }: { title: string; description: string }) {
  return (
    <div className="col-span-full rounded-2xl border border-dashed border-slate-200/90 dark:border-white/[0.12] bg-slate-50/70 dark:bg-white/[0.03] px-6 py-12 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-200/60 dark:bg-white/10 text-slate-500 dark:text-slate-400 mb-3">
        <Inbox className="h-5 w-5" aria-hidden />
      </div>
      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm mx-auto leading-relaxed">
        {description}
      </p>
    </div>
  )
}

function filterRows(rows: Row[], query: string): Row[] {
  const q = normalize(query)
  if (!q) return rows
  return rows.filter((r) => {
    const purpose = purposeLabel(r.purpose).toLowerCase()
    const hay = [
      r.student_name,
      r.student_external_id,
      r.course_code.toLowerCase(),
      r.status.replace(/_/g, " ").toLowerCase(),
      purpose,
      r.deadline?.toLowerCase() ?? "",
      (r.student_request_description ?? "").toLowerCase(),
    ].join(" ")
    const indexed = normalize(hay)
    return q.split(" ").every((part) => indexed.includes(part))
  })
}

function formatRequestDeadline(iso: string | null): string {
  if (!iso) return ""
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z")
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Chicago",
  })
}

function statusBadgeStyles(status: string): string {
  switch (status) {
    case "requested":
      return "bg-amber-500/15 text-amber-900 dark:text-amber-100 border-amber-500/25"
    case "rejected":
      return "bg-red-500/12 text-red-800 dark:text-red-200 border-red-500/25"
    case "finalized":
    case "downloaded":
      return "bg-emerald-500/12 text-emerald-900 dark:text-emerald-100 border-emerald-500/25"
    default:
      return "bg-slate-500/10 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/[0.1]"
  }
}

function sortRows(rows: Row[], sort: SortKey): Row[] {
  const copy = [...rows]
  if (sort === "name_asc") {
    copy.sort((a, b) => a.student_name.localeCompare(b.student_name, undefined, { sensitivity: "base" }))
    return copy
  }
  if (sort === "deadline_asc") {
    copy.sort((a, b) => {
      if (!a.deadline && !b.deadline) return 0
      if (!a.deadline) return 1
      if (!b.deadline) return -1
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
    })
    return copy
  }
  // recent — created_at desc
  copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  return copy
}

export function InstructorRecommendationsList({ bucket }: { bucket: InstructorRecommendationsListBucket }) {
  const router = useRouter(),
    params = useSearchParams(),
    canvas = bucket === "all" ? params.get("canvas") : null
  const links = useQuery({ ...letterLinksQuery(), enabled: !!canvas && !!letterLinksQuery().enabled })
  const inbox = useLetterInbox()
  const client = useQueryClient()
  const grouped = useMemo(() => groupLetters(inbox.data ?? []), [inbox.data])
  const [approve, setApprove] = useState<Row | null>(null)
  const [course, setCourse] = useState("*")
  const [due, setDue] = useState("all")
  const today = centralDateISO(new Date())
  const [resetKey, setResetKey] = useState(0)
  const reset = () => {
    setResetKey((n) => n + 1)
    setSearch("")
    setPage(1)
    setCourse("*")
    setDue("all")
    if (canvas) router.replace("/faculty/dashboard/recommendations/all")
  }
  const refreshDecision = (id: number) => {
    for (const preview of [false, true])
      void client.invalidateQueries({ queryKey: letterDetailQuery(id, preview).queryKey })
    return inbox.refetch()
  }
  const [page, setPage] = useState(1)
  const refresh = () => {
    setErr(null)
    if (canvas) void links.refetch()
    return inbox.refetch()
  }
  const [err, setErr] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<SortKey>("recent")
  const [viewMode, setViewMode] = useState<"grid" | "list">("list")
  const [modalId, setModalId] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [actionBusy, setActionBusy] = useState<number | null>(null)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejectSubmitting, setRejectSubmitting] = useState(false)

  const openModal = (id: number) => {
    setModalId(id)
    setModalOpen(true)
  }

  const quickApprove = async (id: number) => {
    const inst = getInstructorData()
    if (!inst?.id) return
    setActionBusy(id)
    setErr(null)
    try {
      const res = await instructorApiFetch(`/api/instructor/recommendations/${id}`, {
        method: "PATCH",
        headers: buildInstructorAuthorizedApiHeaders({
          "Content-Type": "application/json",
          "x-instructor-id": String(inst.id),
        }),
        body: JSON.stringify({ action: "approve" }),
      })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error || "Failed")
      setApprove(null)
      await refreshDecision(id)
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed")
    } finally {
      setActionBusy(null)
    }
  }

  const openReject = (id: number) => {
    setRejectTargetId(id)
    setRejectReason("")
    setRejectOpen(true)
  }

  const submitReject = async () => {
    if (rejectTargetId == null) return
    const inst = getInstructorData()
    if (!inst?.id) return
    setRejectSubmitting(true)
    setErr(null)
    try {
      const res = await instructorApiFetch(`/api/instructor/recommendations/${rejectTargetId}`, {
        method: "PATCH",
        headers: buildInstructorAuthorizedApiHeaders({
          "Content-Type": "application/json",
          "x-instructor-id": String(inst.id),
        }),
        body: JSON.stringify({ action: "reject", reason: rejectReason }),
      })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error || "Failed")
      setRejectOpen(false)
      setRejectTargetId(null)
      await refreshDecision(rejectTargetId)
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed")
    } finally {
      setRejectSubmitting(false)
    }
  }

  /** Grid cells are narrow — allow shrink + truncate labels (Button defaults include shrink-0 + whitespace-nowrap). */
  const actionBtnClass =
    "flex min-h-10 w-full min-w-0 max-w-full shrink items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-medium leading-tight shadow-none whitespace-normal sm:gap-1.5 sm:px-2 sm:text-xs [&_svg]:size-3.5 [&_svg]:shrink-0"

  const actionLabel = (text: string) => <span className="min-w-0 flex-1 truncate text-center">{text}</span>

  function renderRequest({ r, layout }: { r: Row; layout: "grid" | "list" }) {
    const isPending = r.status === "requested"
    const busy = actionBusy !== null

    const statusChip = (
      <span
        className={cn(
          "inline-flex shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-medium capitalize",
          statusBadgeStyles(r.status),
        )}
      >
        {r.status === "student_selected" ? "Ready for review" : r.status.replace(/_/g, " ")}
      </span>
    )

    const actionBar = (
      <div
        role="group"
        aria-label="Request actions"
        className={cn("grid w-full min-w-0 gap-1.5 sm:gap-2", "grid-cols-2")}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={actionBtnClass}
          onClick={() => openModal(r.id)}
          onFocus={() => void client.prefetchQuery(letterDetailQuery(r.id, true))}
          onPointerEnter={() => void client.prefetchQuery(letterDetailQuery(r.id, true))}
          aria-label={`View details for ${r.student_name}`}
        >
          <Eye />
          {actionLabel("View")}
        </Button>
        {isPending ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              actionBtnClass,
              "border-emerald-500/70 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white dark:border-emerald-500/50 dark:bg-emerald-600 dark:hover:bg-emerald-500",
              busy && "justify-center",
            )}
            disabled={busy}
            onClick={() => {
              setErr(null)
              setApprove(r)
            }}
            aria-label={`Quick approve ${r.student_name}`}
          >
            {busy ? <Loader2 className="animate-spin" /> : <Check />}
            {!busy ? actionLabel("Approve") : null}
          </Button>
        ) : null}
        {isPending ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              actionBtnClass,
              "border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/50",
            )}
            disabled={busy}
            onClick={() => openReject(r.id)}
            aria-label={`Reject request from ${r.student_name}`}
          >
            <X />
            {actionLabel("Reject")}
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          className={cn(actionBtnClass, "border-slate-200 dark:border-slate-600")}
          asChild
        >
          <Link
            prefetch={false}
            href={`/faculty/dashboard/recommendations/${r.id}`}
            className="min-w-0 max-w-full justify-center no-underline"
            aria-label={"Open workspace for " + r.student_name}
          >
            <ExternalLink />
            {actionLabel("Workspace")}
          </Link>
        </Button>
      </div>
    )

    const date = r.deadline?.slice(0, 10)
    const late = date && date < today && !grouped.done.includes(r)
    return (
      <article
        key={r.id}
        className={cn(
          "flex min-w-0 gap-3 p-4 flex-col",
          layout === "list"
            ? "border-b border-[var(--border)] last:border-0 @[630px]:flex-row @[630px]:items-center"
            : "rounded-2xl border border-[var(--border)]",
        )}
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary text-sm font-semibold"
              aria-hidden
            >
              {r.student_name
                .split(" ")
                .map((w) => w[0])
                .slice(0, 2)
                .join("")}
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold text-sm break-words">{r.student_name}</h3>
              <p className="text-xs text-[var(--cc-text-secondary)] break-words">
                {[r.student_external_id, r.course_code].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{purposeLabel(r.purpose)}</span>
            {statusChip}
          </div>
          {r.student_request_description?.trim() && (
            <p className="line-clamp-2 break-words text-xs leading-5 text-[var(--cc-text-secondary)]">
              {r.student_request_description}
            </p>
          )}
          <div
            className={cn(
              "flex flex-wrap items-center gap-1 text-xs",
              late ? "text-amber-800 dark:text-amber-300" : "text-[var(--cc-text-secondary)]",
            )}
          >
            <CalendarDays className="size-3.5" />
            {date ? (late ? "Overdue · " : "Due ") + formatRequestDeadline(date) : "No deadline"}
            {r.latest_download_at && <span> · Downloaded</span>}
          </div>
        </div>
        <div className={cn("min-w-0", layout === "list" && "@[630px]:w-64")}>{actionBar}</div>
      </article>
    )
  }
  function renderBucket({ b }: { b: InstructorRecommendationsListBucket }) {
    const raw = grouped[b]
    const filtered = bucketRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    const emptyTitle =
      raw.length > 0
        ? "No matching requests"
        : b === "all"
          ? "No letter requests"
          : b === "pending"
            ? "No pending requests"
            : b === "active"
              ? "No active requests"
              : "No completed requests yet"
    const emptyDesc =
      raw.length > 0
        ? "Try a different search or clear the filter."
        : b === "all"
          ? "When students request letters from you, they will appear here."
          : b === "pending"
            ? "When students submit a letter request, it will show up here for approval."
            : b === "active"
              ? "Approved and in-progress letters will appear here."
              : "Finalized, downloaded, or rejected requests will be listed here."

    return (
      <div
        className={cn(
          "grid items-stretch",
          viewMode === "grid" && "grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-3",
          viewMode === "list" && "grid-cols-1 rounded-2xl border border-[var(--border)]",
        )}
      >
        {filtered.length === 0 ? (
          <EmptyPanel title={emptyTitle} description={emptyDesc} />
        ) : (
          filtered.map((r) => renderRequest({ r, layout: viewMode }))
        )}
      </div>
    )
  }

  const bucketLabel: Record<InstructorRecommendationsListBucket, string> = {
    all: "All letters",
    pending: "Pending",
    active: "Active",
    done: "Completed",
  }

  const choices = Array.from(new Set(grouped[bucket].map((r) => r.course_code).filter(Boolean))).sort()
  const bucketRows = useMemo(
    () =>
      sortRows(
        filterRows(grouped[bucket], search).filter((r) => {
          if (
            canvas &&
            !links.data?.links.some(
              (l) => String(l.canvas_course_id) === canvas && Number(l.request_id) === Number(r.id),
            )
          )
            return false
          if (course !== "*" && course !== r.course_code) return false
          const date = r.deadline?.slice(0, 10)
          if (due === "all") return true
          if (due === "none") return !date
          if (!date || grouped.done.includes(r)) return false
          const days = (Date.parse(date) - Date.parse(today)) / 86400000
          return due === "late" ? days < 0 : days >= 0 && days <= 7
        }),
        sort,
      ),
    [grouped, bucket, course, due, search, today, sort, canvas, links.data],
  )

  const pageSize = 9
  const pageCount = Math.max(1, Math.ceil(bucketRows.length / pageSize))
  const currentPage = Math.min(page, pageCount)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.12 }}
      className="w-full min-w-0"
    >
      <AlertDialog
        open={!!approve}
        onOpenChange={(o) => {
          if (!o && !actionBusy) setApprove(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve {approve?.student_name}’s request?</AlertDialogTitle>
            <AlertDialogDescription>
              Approval lets the student continue drafting and triggers a student notification.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {err && <p role="alert">{err}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionBusy !== null}>Cancel</AlertDialogCancel>
            <Button disabled={actionBusy !== null} onClick={() => approve && void quickApprove(approve.id)}>
              Approve request
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <InstructorRequestReviewModal
        requestId={modalId}
        open={modalOpen}
        onOpenChange={(o) => {
          setModalOpen(o)
          if (!o) setModalId(null)
        }}
        onListRefresh={() => void refresh()}
      />

      <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <AlertDialogContent className="rounded-2xl border-slate-200/90 dark:border-white/[0.1]">
          <AlertDialogHeader>
            <AlertDialogTitle>Reject this request?</AlertDialogTitle>
            <AlertDialogDescription>
              The student will see your reason below. You can leave it brief if you already discussed this with
              them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            className="rounded-xl min-h-[88px] text-sm"
            placeholder="Reason (optional but recommended)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl" disabled={rejectSubmitting}>
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              className="rounded-xl"
              disabled={rejectSubmitting}
              onClick={() => void submitReject()}
            >
              {rejectSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Reject request"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">{bucketLabel[bucket]}</h1>
            <p className="text-xs text-[var(--cc-text-muted)]">Recommendations across your courses</p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={inbox.isFetching}
            className="min-h-10 rounded-xl border border-[var(--border)] px-4 text-sm font-medium hover:bg-[var(--muted)]"
          >
            {inbox.isFetching ? "Updating…" : "Refresh"}
          </button>
        </header>
        {inbox.isError && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-300">
            Requests unavailable. Use Refresh to try again.
          </p>
        )}
        {err && (
          <p className="text-sm text-red-600 dark:text-red-400 rounded-lg border border-red-200/80 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 px-3 py-2">
            {err}
          </p>
        )}

        <FacultyIntegratedToolbar
          wrapControls
          className="@container/practice [&_.order-last]:basis-full [&_.order-last]:grow [&_.order-last]:order-last! @[850px]/practice:[&_.order-last]:basis-[32rem] @[850px]/practice:[&_.order-last]:order-none! [&_button[role=combobox]]:flex-[1_1_9.5rem]!"
          moduleId="recommendations"
          searchResetToken={resetKey}
          search={search}
          onSearchChange={(value) => {
            setPage(1)
            setSearch(value)
          }}
          onSearchClear={() => {
            setPage(1)
            setSearch("")
          }}
          searchPlaceholder="Student, ID, purpose or course"
          filters={
            <>
              {choices.length > 1 && (
                <Select
                  value={course}
                  onValueChange={(v) => {
                    setCourse(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Filter by course" className={facultyToolbarFilterButtonClass()}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="*">All courses</SelectItem>
                    {choices.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Select
                value={due}
                onValueChange={(v) => {
                  setDue(v)
                  setPage(1)
                }}
              >
                <SelectTrigger aria-label="Deadline" className={facultyToolbarFilterButtonClass()}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All deadlines</SelectItem>
                  {bucket !== "done" && <SelectItem value="week">Due within 7 days</SelectItem>}
                  {bucket !== "done" && <SelectItem value="late">Overdue</SelectItem>}
                  <SelectItem value="none">No deadline</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={sort}
                onValueChange={(v) => {
                  setPage(1)
                  setSort(v as SortKey)
                }}
              >
                <SelectTrigger
                  aria-label="Sort letters"
                  className={cn(facultyToolbarFilterButtonClass(), "h-9 min-w-[9rem] shadow-none")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Newest first</SelectItem>
                  <SelectItem value="deadline_asc">Deadline (soonest)</SelectItem>
                  <SelectItem value="name_asc">Student A–Z</SelectItem>
                </SelectContent>
              </Select>
            </>
          }
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          meta={
            <span className={cn("text-xs", PORTAL_TEXT_MUTED)}>
              {bucketLabel[bucket]} · {bucketRows.length} request{bucketRows.length === 1 ? "" : "s"}
            </span>
          }
        />

        {canvas && (
          <p className="text-sm">Filtered by eCourses section {links.isError ? " · Links unavailable" : ""}</p>
        )}
        {(canvas || search || course !== "*" || due !== "all") && (
          <Button size="sm" variant="link" onClick={reset}>
            Clear filters
          </Button>
        )}
        {inbox.isPending || (canvas && links.isLoading) ? (
          <div role="status" className="space-y-3">
            <span className="sr-only">Loading letters</span>
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-[var(--muted)] motion-safe:animate-pulse" />
            ))}
          </div>
        ) : (
          inbox.data && renderBucket({ b: bucket })
        )}
        {pageCount > 1 && (
          <nav aria-label="Request pages" className="flex items-center justify-between gap-2 text-sm">
            <button
              type="button"
              className="flex min-h-10 items-center rounded-xl border border-[var(--border)] px-2 disabled:opacity-40"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft className="size-4" />
              Previous
            </button>
            <span aria-live="polite">
              {currentPage} of {pageCount}
            </span>
            <button
              type="button"
              className="flex min-h-10 items-center rounded-xl border border-[var(--border)] px-2 disabled:opacity-40"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
              <ChevronRight className="size-4" />
            </button>
          </nav>
        )}
      </div>
    </motion.div>
  )
}
