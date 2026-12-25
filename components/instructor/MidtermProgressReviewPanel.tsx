"use client"

import { useState, useEffect, useRef } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyReadScope, facultyReadQuery } from "@/lib/data/faculty-read"
import { AssessmentPillTabs } from "@/components/assessment-pill-tabs"
import { formatCentralDateTime } from "@/lib/timezone"
import {
  CheckCircle2,
  Eye,
  Loader2,
  Mail,
  Megaphone,
  Bell,
  Sparkles,
  Target,
  Users,
  RefreshCw,
  Search,
  Send,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { cn } from "@/lib/utils"
import type { ProgressReviewSections } from "@/lib/midterm-progress-review/types"
import {
  REVIEW_PERIOD_OPTIONS,
  periodBadgeLabel,
  type ProgressReviewPeriod,
} from "@/lib/midterm-progress-review/review-period"

type ReviewRow = {
  id: number
  studentId: number
  fullName: string
  email: string
  section: string | null
  reviewPeriod: string
  asOfDate: string | null
  modelUsed: string | null
  emailSentAt: string | null
  createdAt: string
}

type BatchResult = {
  total: number
  generated: number
  dispatched: number
  emailsSent: number
  skipped: number
  errors: Array<{ studentId: number; error: string }>
  dryRun: boolean
  deliverSaved?: boolean
}

type StudentHit = {
  id: number
  fullName: string
  email: string
  section: string | null
}

type DeliveryPreview = {
  emailSubject: string
  emailHtml: string
  announcementTitle: string
  announcementContent: string
  notificationPreview: string
}

type PreviewContext = {
  mode: "draft" | "sent"
  studentName: string
  emailSentAt?: string | null
  createdAt?: string | null
}

type IndexData = {
  reviews: ReviewRow[]
  studentCount: number
  savedReviewCount: number
  missingReviewCount: number
}
type PreviewData = {
  success: boolean
  error?: string
  review: { sections: ProgressReviewSections; delivery?: DeliveryPreview }
  delivery?: DeliveryPreview
}
type Job = "save" | "missing" | "send" | "deliver"
const panel = "min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
const muted = "text-sm text-[#475569] dark:text-[#cbd5e1]"
const path = "instructor/progress-reviews"
function ReviewPreview({ sections }: { sections: ProgressReviewSections }) {
  return (
    <div className="space-y-4 text-sm max-h-[55vh] overflow-y-auto pr-1">
      <p className="text-[#475569] dark:text-[#cbd5e1] leading-relaxed">{sections.overallSummary}</p>
      <div>
        <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-2 flex items-center gap-1.5">
          <Sparkles className="size-4" /> Strengths
        </p>
        <ul className="space-y-1.5 pl-1">
          {(sections.strengths ?? []).map((s, i) => (
            <li key={i} className="flex gap-2 text-[#475569] dark:text-[#cbd5e1]">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500 mt-0.5" />
              {s}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="font-semibold text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-1.5">
          <Target className="size-4" /> Areas to improve
        </p>
        <ul className="space-y-1.5 pl-1">
          {(sections.areasToImprove ?? []).map((s, i) => (
            <li key={i} className="text-[#475569] dark:text-[#cbd5e1]">
              • {s}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 p-4 space-y-2 bg-slate-50/80 dark:bg-slate-900/40">
        <p>
          <strong>Assessments:</strong> {sections.assessmentFeedback}
        </p>
        <p>
          <strong>Practice:</strong> {sections.practiceFeedback}
        </p>
        <p>
          <strong>Attendance:</strong> {sections.attendanceFeedback}
        </p>
        <p>
          <strong>Classroom:</strong> {sections.classroomFeedback}
        </p>
      </div>
      {(sections.actionPlan ?? []).length > 0 && (
        <div>
          <p className="font-semibold text-slate-800 dark:text-slate-200 mb-2">Action plan</p>
          <ul className="space-y-1.5 pl-1">
            {(sections.actionPlan ?? []).map((s, i) => (
              <li key={i} className="text-[#475569] dark:text-[#cbd5e1]">
                • {s}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="italic text-indigo-700 dark:text-indigo-300 border-l-4 border-indigo-400 pl-3">
        {sections.encouragement}
      </p>
    </div>
  )
}

function EmailPreview({ subject, html }: { subject: string; html: string }) {
  return (
    <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 bg-slate-50/80 dark:bg-slate-900/40 px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Subject</p>
        <p className="text-sm font-medium text-slate-900 dark:text-white">{subject}</p>
      </div>
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 overflow-hidden bg-white">
        <iframe title="Email preview" srcDoc={html} className="w-full min-h-[420px] border-0" sandbox="" />
      </div>
    </div>
  )
}

function AnnouncementPreview({ title, content }: { title: string; content: string }) {
  return (
    <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 bg-slate-50/80 dark:bg-slate-900/40 px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Title</p>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
      </div>
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 bg-white/80 dark:bg-slate-950/40 px-4 py-4">
        <pre className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300 font-sans leading-relaxed">
          {content}
        </pre>
      </div>
    </div>
  )
}

export function ProgressReviewPanel(props: {
  fullPage?: boolean
  embedInHub?: boolean
  view?: string
  onView?: (id: string) => void
}) {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return <ReviewWorkspace key={courseScopeVersion} {...props} />
}
function ReviewWorkspace({ view, onView }: { view?: string; onView?: (id: string) => void }) {
  const { toast } = useToast()
  const client = useQueryClient()
  const scope = facultyReadScope("progress-reviews")
  const [local, setLocal] = useState("prepare")
  const active = view ?? local
  const go = onView ?? setLocal
  const [period, setPeriod] = useState<ProgressReviewPeriod>("midterm")
  const [date, setDate] = useState("")
  const [search, setSearch] = useState("")
  const [term, setTerm] = useState("")
  const [filter, setFilter] = useState("all")
  const [page, setPage] = useState(0)
  const [pending, setPending] = useState<Job | null>(null)
  const [running, setRunning] = useState<Job | null>(null)
  const [result, setResult] = useState<BatchResult | null>(null)
  const [channels, setChannels] = useState({ sendEmail: true, createAnnouncement: true, createNotification: true })
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewContext, setPreviewContext] = useState<PreviewContext | null>(null)
  const [previewSections, setPreviewSections] = useState<ProgressReviewSections | null>(null)
  const [previewDelivery, setPreviewDelivery] = useState<DeliveryPreview | null>(null)
  const [previewTab, setPreviewTab] = useState("review")
  const request = useRef(0)
  useEffect(
    () => () => {
      request.current++
    },
    [],
  )
  const custom = period === "custom"
  const history = custom && !date
  const label = periodBadgeLabel(period, custom ? date : null)
  const key = path + "?reviewPeriod=" + period + (custom && date ? "&asOfDate=" + encodeURIComponent(date) : "")
  const index = useQuery({
    ...facultyReadQuery<IndexData>("progress-reviews", key, 60000, active !== "canvas"),
    meta: { persist: false },
  })
  const { reviews = [], studentCount = 0, savedReviewCount = 0, missingReviewCount = 0 } = index.data ?? {}
  const emailed = reviews.filter((r) => r.emailSentAt).length
  const [prepare, saved, delivery] = [
    active !== "saved" && active !== "delivery",
    active === "saved",
    active === "delivery",
  ]
  const q = active !== "canvas" && prepare ? search.trim() : ""
  useEffect(() => {
    const timer = setTimeout(() => setTerm(q), 250)
    return () => clearTimeout(timer)
  }, [q])
  useEffect(() => {
    setSearch("")
    setPage(0)
    setFilter("all")
  }, [active, period, date])
  useEffect(() => {
    setResult(null)
  }, [period, date])
  const matches = useQuery({
    ...facultyReadQuery<{ students: StudentHit[] }>(
      "progress-reviews",
      "instructor/reports/student?q=" + encodeURIComponent(term),
      30000,
      q.length >= 2 && q === term,
    ),
    meta: { persist: false },
  })
  const rows = reviews.filter(
    (r) =>
      (filter === "all" || !!r.emailSentAt === (filter === "sent")) &&
      [r.fullName, r.section, r.email].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  )
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 12) - 1))
  const channelList = [
    { id: "sendEmail", label: "Email", icon: Mail },
    { id: "createAnnouncement", label: "Dashboard announcement", icon: Megaphone },
    { id: "createNotification", label: "Notification", icon: Bell },
  ] as const
  const enabled = channelList.filter((c) => channels[c.id]).map((c) => c.label)
  const locked = !!running || !studentCount || history || index.isError || index.isFetching
  const actions = {
    save: "Generate and save",
    missing: "Fill missing",
    send: "Generate and send",
    deliver: "Deliver saved",
  }
  const headers = () => buildInstructorAuthorizedApiHeaders({ "Content-Type": "application/json" })
  const periodParams = { reviewPeriod: period, asOfDate: custom ? date : undefined }
  async function run(job: Job) {
    const dryRun = job === "save" || job === "missing"
    if (locked || (!dryRun && !enabled.length)) return
    setPending(null)
    setRunning(job)
    setResult(null)
    try {
      const res = await instructorApiFetch("/api/" + path, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          ...periodParams,
          expectedCount: studentCount,
          dryRun,
          onlyMissing: job === "missing",
          deliverSaved: job === "deliver",
          ...(!dryRun ? channels : { sendEmail: false, createAnnouncement: false, createNotification: false }),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw Error(data.error || "Review request failed")
      setResult(data.result)
      toast({
        title: data.result.errors.length ? "Completed with issues" : "Review batch complete",
        description: actions[job] + " · " + label,
      })
    } catch (e) {
      toast({
        title: "Check the saved reviews before retrying",
        description: e instanceof Error ? e.message : "Request failed",
        variant: "destructive",
      })
    } finally {
      await client.invalidateQueries({ queryKey: scope })
      setRunning(null)
    }
  }
  async function preview(person: StudentHit | ReviewRow) {
    const stored = "studentId" in person
    const id = ++request.current
    setPreviewContext({
      mode: stored ? "sent" : "draft",
      studentName: person.fullName,
      createdAt: stored ? person.createdAt : null,
      emailSentAt: stored ? person.emailSentAt : null,
    })
    setPreviewLoading(true)
    setPreviewTab("review")
    setPreviewSections(null)
    setPreviewDelivery(null)
    setPreviewOpen(true)
    try {
      const data: PreviewData = stored
        ? await client.fetchQuery({
            ...facultyReadQuery<PreviewData>("progress-reviews", path + "?reviewId=" + person.id, 90000),
            meta: { persist: false },
          })
        : await instructorApiFetch("/api/" + path, {
            method: "POST",
            headers: headers(),
            body: JSON.stringify({ ...periodParams, dryRun: true, previewOnly: true, studentIds: [person.id] }),
          }).then((r) => r.json())
      if (request.current !== id) return
      if (!data.success || !data.review?.sections) throw Error(data.error || "Review unavailable")
      setPreviewSections(data.review.sections)
      setPreviewDelivery(data.review.delivery ?? data.delivery ?? null)
    } catch (e) {
      if (request.current === id) {
        setPreviewOpen(false)
        toast({
          title: "Could not open review",
          description: e instanceof Error ? e.message : "Try again",
          variant: "destructive",
        })
      }
    } finally {
      if (request.current === id) setPreviewLoading(false)
    }
  }
  if (active === "canvas") return null
  const jobButton = (job: Job, secondary = false) => (
    <Button
      variant={secondary ? "outline" : "default"}
      disabled={
        locked ||
        (job === "missing" && !missingReviewCount) ||
        (job === "deliver" && !savedReviewCount) ||
        ((job === "send" || job === "deliver") && !enabled.length)
      }
      onClick={() => setPending(job)}
    >
      {running === job ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
      {actions[job]}
    </Button>
  )
  return (
    <div className="@container space-y-4 pb-4 min-w-0 text-[var(--foreground)]">
      {!onView && (
        <Tabs value={active} onValueChange={go}>
          <AssessmentPillTabs
            label="Review workspace"
            active={active}
            options={[
              { value: "prepare", label: "Prepare" },
              { value: "saved", label: "Saved reviews" },
              { value: "delivery", label: "Delivery" },
            ]}
          />
        </Tabs>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold mr-auto">
          {prepare ? "Prepare reviews" : saved ? "Saved reviews" : "Delivery"}
        </h2>
        <Tabs
          value={period}
          onValueChange={(p) => {
            if (!running) setPeriod(p as ProgressReviewPeriod)
          }}
          className="min-w-0 max-w-full"
        >
          <AssessmentPillTabs
            label="Review period"
            active={period}
            options={REVIEW_PERIOD_OPTIONS.map((o) => ({ value: o.id, label: o.shortLabel }))}
          />
        </Tabs>
        <Button
          size="sm"
          variant="outline"
          disabled={index.isFetching || !!running}
          onClick={() => index.refetch()}
        >
          <RefreshCw className={cn("size-4 mr-2", index.isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>
      {custom && (
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="as-of-date">Through</Label>
          <Input
            id="as-of-date"
            className="w-44"
            type="date"
            disabled={!!running}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {date ? (
            <Button variant="ghost" onClick={() => setDate("")} disabled={!!running}>
              Clear date
            </Button>
          ) : (
            <p className={muted}>
              Choose a date to generate or deliver. Saved reviews show all custom dates and targeted practice.
            </p>
          )}
        </div>
      )}
      {index.isError ? (
        <p role="alert" className={panel}>
          Could not load reviews. Try Refresh.
        </p>
      ) : index.isLoading ? (
        <div role="status" aria-label="Loading review totals" className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl animate-pulse bg-[var(--muted)]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 @min-[35rem]:grid-cols-4 gap-2">
          {[
            { title: "Enrolled", n: studentCount, icon: Users, color: "text-indigo-600 dark:text-indigo-300" },
            { title: "Saved", n: savedReviewCount, icon: FileText, color: "text-teal-700 dark:text-teal-300" },
            {
              title: "Missing",
              n: history ? "—" : missingReviewCount,
              icon: Target,
              color: "text-amber-700 dark:text-amber-300",
            },
            { title: "Emailed", n: emailed, icon: Mail, color: "text-sky-700 dark:text-sky-300" },
          ].map((m) => (
            <div key={m.title} className="border border-[var(--border)] rounded-2xl p-3">
              <div className="flex gap-2 items-center text-xs font-medium">
                <m.icon className={cn("size-4", m.color)} />
                {m.title}
              </div>
              <div className="text-2xl font-semibold tabular-nums mt-2">{m.n}</div>
            </div>
          ))}
        </div>
      )}
      {running && (
        <p role="status" className={muted}>
          {actions[running]} in progress. Keep this page open.
        </p>
      )}
      {result && (
        <div className={panel} role="status">
          <b>Last batch</b>
          <p className={muted}>
            {result.total} students · {result.dispatched} processed · {result.emailsSent} emails · {result.skipped}{" "}
            skipped
          </p>
          {result.errors.length > 0 && (
            <details>
              <summary>{result.errors.length} issues</summary>
              {result.errors.map((e, i) => (
                <p key={i}>
                  Student {e.studentId} · {e.error}
                </p>
              ))}
            </details>
          )}
        </div>
      )}
      {(prepare || saved) && (
        <div className="relative">
          <Search className="absolute left-3 top-3 size-4 text-[var(--cc-text-secondary)]" />
          <Input
            type="search"
            className="pl-9 h-10 rounded-xl placeholder:text-[#52637a] dark:placeholder:text-[#b9c5d5]"
            aria-label="Search students"
            placeholder={prepare ? "Search by name, ID or email" : "Search by name, email or section"}
            value={search}
            onChange={(e) => {
              setPage(0)
              setSearch(e.target.value)
            }}
          />
        </div>
      )}
      {prepare && (
        <>
          {q.length >= 2 &&
            (term !== q || matches.isFetching ? (
              <p role="status">Searching…</p>
            ) : matches.isError ? (
              <p role="alert">
                Search failed. <button onClick={() => matches.refetch()}>Retry</button>
              </p>
            ) : matches.data?.students.length ? (
              <div className="divide-y divide-[var(--border)] max-h-60 overflow-y-auto">
                {matches.data.students.map((s) => (
                  <div key={s.id} className="flex gap-2 items-center py-2">
                    <div className="min-w-0 mr-auto">
                      <p className="font-medium text-sm">{s.fullName}</p>
                      <p className={cn(muted, "truncate")}>
                        {s.section} · {s.email}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={history || previewLoading || !!running}
                      onClick={() => preview(s)}
                    >
                      <Eye className="size-4 mr-2" />
                      Preview
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p>No students found.</p>
            ))}
          <section className={cn(panel, "space-y-3")}>
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-[var(--cc-accent)]" />
              <h3 className="font-semibold">{label} reviews</h3>
            </div>
            <p className={muted}>{REVIEW_PERIOD_OPTIONS.find((o) => o.id === period)?.description}</p>
            {!history && studentCount > 0 && (
              <div>
                <div className="flex justify-between text-xs mb-2">
                  <span>Review coverage</span>
                  <span>
                    {savedReviewCount} of {studentCount}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--muted)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--cc-accent)] rounded-full"
                    style={{ width: (100 * savedReviewCount) / studentCount + "%" }}
                  />
                </div>
              </div>
            )}
            <p className={muted}>Students can see saved reviews on their dashboard. Saving sends no messages.</p>
            <div className="flex flex-wrap gap-2">
              {jobButton("save")}
              {jobButton("missing", true)}
              <Button variant="ghost" onClick={() => go("saved")}>
                View saved reviews
              </Button>
            </div>
          </section>
        </>
      )}
      {saved && (
        <>
          <Tabs
            value={filter}
            onValueChange={(v) => {
              setPage(0)
              setFilter(v)
            }}
          >
            <AssessmentPillTabs
              label="Email status"
              active={filter}
              options={[
                { value: "all", label: "All", count: reviews.length },
                { value: "sent", label: "Emailed", count: emailed },
                { value: "pending", label: "No email", count: reviews.length - emailed },
              ]}
            />
          </Tabs>
          {!index.isLoading && !index.isError && (
            <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
              {!rows.length && (
                <p className={cn(muted, "p-6 text-center")}>
                  {reviews.length ? "No matching reviews." : "No reviews saved for this period."}
                </p>
              )}
              {rows.slice(current * 12, current * 12 + 12).map((r) => (
                <button
                  type="button"
                  key={r.id}
                  className="flex flex-wrap gap-3 items-center w-full p-3 text-left hover:bg-[var(--cc-accent-soft)]"
                  onClick={() => preview(r)}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{r.fullName}</div>
                    <div className="text-xs text-[var(--cc-text-secondary)]">
                      {r.section} ·{" "}
                      {r.reviewPeriod === "targeted_practice"
                        ? "Targeted practice"
                        : periodBadgeLabel(period, r.asOfDate)}{" "}
                      · {formatCentralDateTime(r.createdAt)}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "text-xs rounded-full px-2 py-1",
                      r.emailSentAt
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "bg-[var(--muted)] text-[var(--foreground)]",
                    )}
                  >
                    {r.emailSentAt ? "Emailed" : "No email"}
                  </span>
                  <Eye className="size-4" />
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 items-center text-sm">
            {rows.length > 12 && (
              <>
                <Button variant="outline" disabled={!current} onClick={() => setPage(current - 1)}>
                  Previous
                </Button>
                {current + 1} / {Math.ceil(rows.length / 12)}
                <Button
                  variant="outline"
                  disabled={(current + 1) * 12 >= rows.length}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </Button>
              </>
            )}
            <Button className="ml-auto" onClick={() => go("delivery")}>
              Delivery options
            </Button>
          </div>
        </>
      )}
      {delivery && (
        <section className={cn(panel, "space-y-3")}>
          <h3 className="font-semibold flex gap-2 items-center">
            <Send className="size-4" />
            Delivery channels
          </h3>
          {channelList.map((c) => (
            <div key={c.id} className="flex items-center gap-3 py-2">
              <c.icon className="size-4" />
              <Label className="mr-auto" htmlFor={c.id}>
                {c.label}
              </Label>
              <Switch
                id={c.id}
                checked={channels[c.id]}
                disabled={!!running}
                onCheckedChange={(checked) => setChannels({ ...channels, [c.id]: checked })}
              />
            </div>
          ))}
          <p className={muted}>
            {enabled.length
              ? "Deliver saved reviews to fill missing channels, or generate fresh reviews for the whole roster."
              : "Select at least one channel."}
          </p>
          <div className="flex flex-wrap gap-2">
            {jobButton("deliver")}
            {jobButton("send", true)}
          </div>
        </section>
      )}
      <AlertDialog
        open={!!pending}
        onOpenChange={(v) => {
          if (!v) setPending(null)
        }}
      >
        <AlertDialogContent className="!animate-none">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending && actions[pending]} · {label}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending === "deliver"
                ? "Use saved reviews for up to " +
                  savedReviewCount +
                  " students. Already delivered channels are skipped."
                : pending === "missing"
                  ? "Create reviews for " + missingReviewCount + " students without a review."
                  : "Generate reviews for all " +
                    studentCount +
                    " students and replace existing reviews for this period. New reviews start with a fresh delivery history."}{" "}
              Students can see saved reviews.{" "}
              {pending === "send" || pending === "deliver"
                ? "Send via " + enabled.join(", ") + "."
                : "No messages will be sent."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={locked} onClick={() => pending && run(pending)}>
              {pending && actions[pending]}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog
        open={previewOpen}
        onOpenChange={(open) => {
          if (!open) {
            request.current++
            setPreviewLoading(false)
          }
          setPreviewOpen(open)
        }}
      >
        <DialogContent className="max-w-3xl rounded-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {history ? "Review" : label} — {previewContext?.studentName}
            </DialogTitle>
            <DialogDescription>
              {previewContext?.mode === "sent"
                ? `Saved ${previewContext.createdAt ? formatCentralDateTime(previewContext.createdAt) : ""}${
                    previewContext.emailSentAt ? " · Email sent" : ""
                  }`
                : "Private preview. Generating a batch creates new text."}
            </DialogDescription>
          </DialogHeader>
          {previewLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="size-8 animate-spin text-orange-500" />
            </div>
          ) : previewSections ? (
            <Tabs value={previewTab} onValueChange={setPreviewTab} className="gap-4">
              <AssessmentPillTabs
                label="Preview format"
                active={previewTab}
                options={
                  previewDelivery
                    ? [
                        { value: "review", label: "Review" },
                        { value: "email", label: "Email" },
                        { value: "announcement", label: "Announcement" },
                        { value: "notification", label: "Notification" },
                      ]
                    : [{ value: "review", label: "Review" }]
                }
              />
              <TabsContent value="notification">
                <p className={panel}>{previewDelivery?.notificationPreview}</p>
              </TabsContent>
              <TabsContent value="review">
                <ReviewPreview sections={previewSections} />
              </TabsContent>
              <TabsContent value="email">
                {previewDelivery ? (
                  <EmailPreview subject={previewDelivery.emailSubject} html={previewDelivery.emailHtml} />
                ) : null}
              </TabsContent>
              <TabsContent value="announcement">
                {previewDelivery ? (
                  <AnnouncementPreview
                    title={previewDelivery.announcementTitle}
                    content={previewDelivery.announcementContent}
                  />
                ) : null}
              </TabsContent>
            </Tabs>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** @deprecated Use ProgressReviewPanel */
export const MidtermProgressReviewPanel = ProgressReviewPanel
