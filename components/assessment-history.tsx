"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { dbTimeToCDT } from "@/lib/timezone"
import { useAssessmentCache } from "@/components/student/dashboard-v2/assessment-cache"
import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"
import { getStudentData, studentApiFetch } from "@/lib/auth"
import { cn } from "@/lib/utils"
import { getStudentNavGroupTheme } from "@/lib/student-module-themes"
import {
  PORTAL_CTA,

  PORTAL_OUTLINE_BTN,
} from "@/lib/appearance/portal-nav-classes"
import { getBackPathForAssessmentV2 } from "@/lib/student-dashboard-paths"
import {
  BookOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye,
  History,
  Calendar,
  Zap,
  ClipboardList,
} from "lucide-react"

interface AssessmentAttempt {
  id: number
  attempt_number?: number
  started_at: string
  completed_at: string | null
  is_completed: boolean
  score: number | null
  total_questions: number
  percentage: number | null
}

interface AssessmentHistoryItem {
  id: number
  title: string
  description: string
  available_until: string
  retake_limit: number
  assessment_type: string
  status: string
  attempts: AssessmentAttempt[]
}

interface AssessmentStats {
  total: number
  completed: number
  pending: number
  overdue: number
}

/** Light jeans card; dark keeps elevated module chrome. */
const HISTORY_CARD = cn(
  "rounded-xl border bg-white border-gray-200 shadow-md",
  "transition-shadow duration-300 hover:shadow-lg",
  "dark:border-white/15 dark:bg-[var(--card)]",
  "dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_8px_22px_rgba(0,0,0,0.45)]",

)

const HISTORY_TITLE = "text-gray-800 dark:text-[var(--cc-text)]"
const HISTORY_BODY = "text-gray-700 dark:text-[var(--cc-text-muted)]"
const HISTORY_MUTED = "text-gray-700/80 dark:text-[var(--cc-text-muted)]"

function normalizeAssessmentType(type: string): string {
  return type.trim().toLowerCase().replace(/-/g, "_").replace(/^midsem$/, "mid_semester")
}

function getAssessmentTypeLabel(type: string): string {
  const t = normalizeAssessmentType(type)
  if (t === "homework") return "Homework"
  if (t === "quiz") return "Quiz"
  if (t === "mid_semester" || t === "midsem") return "Mid-Semester"
  if (t === "final") return "Final"
  return type
}

/** Layout-accurate skeleton: stats row + timeline cards with rail + attempt nodes. */
export function AssessmentHistorySkeleton({ embedInDashboard }: { embedInDashboard?: boolean }) {
  const theme = getStudentNavGroupTheme("assessments")
  return (
    <div className="w-full min-w-0 space-y-5" aria-busy aria-label="Loading assessment history">
      {!embedInDashboard ? (
        <div className="space-y-2">
          <div className="h-7 w-48 animate-pulse rounded-lg bg-gray-200 dark:bg-white/10" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-gray-100 dark:bg-white/5" />
        </div>
      ) : null}

      <div className="space-y-3 border-b border-[var(--border)] pb-3">
        <div className="space-y-1">
          <div className="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          <div className="h-4 w-56 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/5" />
        </div>
        <div className="flex flex-wrap gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-5 w-24 animate-pulse rounded-md bg-gray-100 dark:bg-white/10" />
          ))}
        </div>
      </div>

      <div className="relative space-y-4 pl-1 sm:pl-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="relative flex gap-3 sm:gap-4">
            <div className="relative z-10 mt-5 flex w-3.5 shrink-0 justify-center">
              <span
                className={cn(
                  "h-3.5 w-3.5 animate-pulse rounded-full ring-4 ring-white dark:ring-[var(--card)]",
                  theme.page.iconBg,
                )}
              />
            </div>
            <div className={cn(HISTORY_CARD, "min-w-0 flex-1 p-4 sm:p-5")}>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className={cn("h-5 w-14 animate-pulse rounded-full", theme.page.iconBg)} />
                <div className="h-5 w-20 animate-pulse rounded-full bg-gray-100 dark:bg-white/10" />
              </div>
              <div className="mb-2 h-5 w-3/5 max-w-xs animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="mb-4 h-3 w-2/5 max-w-[12rem] animate-pulse rounded bg-gray-100 dark:bg-white/5" />
              <div className="space-y-3 border-t border-gray-100 pt-4 dark:border-white/10">
                {Array.from({ length: 2 }).map((__, j) => (
                  <div key={j} className="flex gap-3">
                    <div className="mt-1.5 h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-gray-300 dark:bg-white/20" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="h-3.5 w-28 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
                      <div className="h-3 w-40 animate-pulse rounded bg-gray-100 dark:bg-white/5" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function AssessmentHistory({
  embedInDashboard = false,
  typeFilter,
}: {
  embedInDashboard?: boolean
  /** When set, only show one assessment type (e.g. homework-only legacy view). */
  typeFilter?: string
}) {
  const router = useRouter()
  const assessmentsTheme = getStudentNavGroupTheme("assessments")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<AssessmentHistoryItem[]>([])
  const [stats, setStats] = useState<AssessmentStats>({ total: 0, completed: 0, pending: 0, overdue: 0 })

  const cache = useAssessmentCache()
  const [retry, setRetry] = useState(0)
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("total")
  const [category, setCategory] = useState("")
  const [expanded, setExpanded] = useState<number[]>([])
  const rememberFilters = () => {
    const student = getStudentData()
    if (student) cache?.write("history-filters:"+student.databaseId+":"+student.section+":"+typeFilter,{query,status,category,expanded})
  }

  useEffect(() => {
    const student = getStudentData()
    const id = student?.databaseId || student?.id
    if (!id || !student?.section) {
      router.replace("/student/login")
      return
    }
    const filterKey = "history-filters:"+student.databaseId+":"+student.section+":"+typeFilter
    const saved = cache?.read<{query:string;status:string;category:string;expanded:number[]}>(filterKey)
    if (saved) {
      setQuery(saved.query)
      setStatus(saved.status)
      setCategory(saved.category)
      setExpanded(saved.expanded)
    }
    const params = new URLSearchParams({studentId:String(id),session:student.section})
    if (typeFilter) params.set("type",typeFilter)
    const url = appendStudentCatalogScopeToUrl("/api/student/assessment-history?"+params)
    type Payload = {assessmentHistory:AssessmentHistoryItem[];stats:AssessmentStats}
    const display = (data:Payload) => {
      setHistory(data.assessmentHistory)
      setStats(data.stats)
      setError(null)
      setLoading(false)
    }
    const hit = cache?.read<Payload>(url)
    if (hit) display(hit)
    else { setLoading(true); setError(null) }
    const controller = new AbortController()
    let busy = false
    let last = 0
    const load = async () => {
      if (busy || document.hidden || Date.now()-last < 5000) return
      busy = true
      try {
        const res = await studentApiFetch(url, {
          cache:"no-store", signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])
        })
        if (!res.ok) throw new Error()
        const data:Payload = await res.json()
        if (controller.signal.aborted) return
        if (!Array.isArray(data.assessmentHistory) || !data.stats) throw new Error()
        cache?.write(url,data)
        display(data)
        last = Date.now()
      } catch {
        if (!controller.signal.aborted) {
          cache?.remove(url)
          setError("Couldn’t refresh assessment history.")
          setLoading(false)
        }
      } finally { busy = false }
    }
    const start = window.setTimeout(() => { cache?.remove(filterKey); void load() },0)
    window.addEventListener("focus",load)
    document.addEventListener("visibilitychange",load)
    return () => {
      clearTimeout(start)
      controller.abort()
      window.removeEventListener("focus",load)
      document.removeEventListener("visibilitychange",load)
    }
  }, [router,typeFilter,cache,retry])

  const getBestScore = (attempts: AssessmentAttempt[]) => {
    const completed = attempts.filter((a) => a.is_completed && a.percentage != null)
    if (completed.length === 0) return null
    return Math.max(...completed.map((a) => Number(a.percentage)))
  }

  const getStatusBadge = (status: string) => {
    if (status === "completed") {
      return (
        <Badge className="border-0 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
          <CheckCircle2 className="mr-1 h-3 w-3" />
          Completed
        </Badge>
      )
    }
    if (status === "overdue") {
      return (
        <Badge className="border-0 bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
          <AlertCircle className="mr-1 h-3 w-3" />
          Overdue
        </Badge>
      )
    }
    return (
      <Badge className="border-0 bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-300">
        <Clock className="mr-1 h-3 w-3" />
        Pending
      </Badge>
    )
  }

  const reportUrl = (item:AssessmentHistoryItem, id:number) =>
    "/student/dashboard-v2/quiz-history/"+id+"?from=history&type="+encodeURIComponent(normalizeAssessmentType(item.assessment_type))

  if (loading) return <AssessmentHistorySkeleton embedInDashboard={embedInDashboard} />

  if (error) {
    return (
      <Alert variant="destructive" className="rounded-2xl">
        <AlertDescription>{error} <button className="underline" onClick={()=>setRetry(n=>n+1)}>Try again</button></AlertDescription>
      </Alert>
    )
  }

  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center sm:py-16">
        <div
          className={cn(
            "mb-4 flex size-14 items-center justify-center rounded-2xl",
            assessmentsTheme.page.iconBg,
          )}
        >
          <History className={cn("h-7 w-7", assessmentsTheme.page.iconText)} />
        </div>
        <h3 className={cn("mb-2 text-lg font-semibold sm:text-xl", HISTORY_TITLE)}>No History Yet</h3>
        <p className={cn("mb-6 max-w-sm px-4 text-sm sm:text-base", HISTORY_BODY)}>
          Completed assessments and attempts will appear here.
        </p>
        <Link href={getBackPathForAssessmentV2(typeFilter ?? "quiz")} className={cn("inline-flex min-h-11 items-center gap-2 rounded-xl px-4", PORTAL_CTA)}>
            <BookOpen className="h-4 w-4" />
            Browse Assessments
        </Link>
      </div>
    )
  }

  const visible = history.filter(item =>
    (status === "total" || status === item.status) &&
    (!category || normalizeAssessmentType(item.assessment_type) === category) &&
    item.title.toLowerCase().includes(query.trim().toLowerCase()))
  const statStrip = [
    { label: "total", value: stats.total, color: "var(--cc-accent)", icon: ClipboardList },
    { label: "completed", value: stats.completed, color: "#10B981", icon: CheckCircle2 },
    { label: "pending", value: stats.pending, color: "#F59E0B", icon: Clock },
    { label: "overdue", value: stats.overdue, color: "#F43F5E", icon: AlertCircle },
  ]

  return (
    <div className="w-full min-w-0 space-y-5">
      <div className="space-y-3 border-b border-[var(--border)] pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">History</h1>
          <p className="mt-0.5 text-sm text-[var(--cc-text)]">
            Attempts and scores
            <span className="text-[var(--cc-text-muted)]"> · most recent activity first</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4">
          {statStrip.map((stat) => (
            <button key={stat.label} type="button" aria-pressed={status===stat.label} onClick={()=>setStatus(stat.label)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-sm hover:bg-[var(--muted)] aria-pressed:bg-[var(--muted)] aria-pressed:ring-1 aria-pressed:ring-[var(--cc-accent)]">
              <stat.icon className="h-3.5 w-3.5 shrink-0" style={{ color: stat.color }} aria-hidden />
              <span className="font-semibold tabular-nums">
                {stat.value}
              </span>
              <span className="text-[var(--cc-text-muted)]">{stat.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Search history" placeholder="Search by assessment title" value={query} onChange={e=>setQuery(e.target.value)} className="h-11 min-w-0 flex-[1_1_14rem] rounded-xl border bg-[var(--card)] px-3 text-sm"/>
        {!typeFilter && <select aria-label="Assessment type" value={category} onChange={e=>setCategory(e.target.value)} className="h-11 min-w-0 flex-auto rounded-xl border bg-[var(--card)] pl-3 sm:flex-none pr-9 text-sm">
          <option value="">All assessments</option>
          <option value="quiz">Quizzes</option><option value="homework">Homework</option>
          <option value="mid_semester">Mid-Semester</option><option value="final">Finals</option>
        </select>}
        {(query || category || status !== "total") && <button className="min-h-10 px-2 text-sm font-medium text-[var(--cc-accent)]" onClick={()=>{setQuery("");setCategory("");setStatus("total")}}>Reset filters</button>}
      </div>
      {!visible.length && <p role="status" className="py-6 text-center text-sm">No assessments match these filters.</p>}
      <div className="relative space-y-4 pl-1 sm:pl-2">
        {visible.map((item, index) => {
          const bestScore = getBestScore(item.attempts)
          const latestAttempt = item.attempts.find(a=>a.is_completed)
          const attempts = expanded.includes(item.id) ? item.attempts : item.attempts.slice(0,5)
          const typeLabel = getAssessmentTypeLabel(item.assessment_type)
          const isLast = index === visible.length - 1

          return (
            <div key={item.id} className="relative flex gap-3 sm:gap-4">
              <div className="relative z-10 mt-5 flex w-3.5 shrink-0 flex-col items-center">
                {!isLast ? (
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-[7px] bottom-[-1.75rem] w-px -translate-x-1/2 bg-gradient-to-b from-[var(--cc-accent)] via-gray-200 to-gray-100 dark:via-white/15 dark:to-transparent"
                  />
                ) : null}
                <span
                  className={cn(
                    "relative z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white dark:ring-[var(--card)]",
                    item.status === "completed"
                      ? "bg-emerald-500"
                      : item.status === "overdue"
                        ? "bg-rose-500"
                        : "bg-[var(--cc-accent)]",
                  )}
                />
              </div>

              <div className={cn(HISTORY_CARD, "min-w-0 flex-1 p-4 sm:p-5")}>
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0 text-xs font-semibold",
                          assessmentsTheme.page.badge,
                          assessmentsTheme.page.border,
                        )}
                      >
                        {typeLabel}
                      </Badge>
                      {getStatusBadge(item.status)}
                      {bestScore !== null && (
                        <Badge
                          variant="outline"
                          className="border-emerald-300 text-emerald-800 dark:border-emerald-700 dark:text-emerald-300"
                        >
                          Best {Math.round(bestScore)}%
                        </Badge>
                      )}
                    </div>
                    <h3 className={cn("break-words text-base font-bold sm:text-lg", HISTORY_TITLE)}>
                      {item.title}
                    </h3>
                    {item.description ? (
                      <p className={cn("mt-1 break-words text-xs sm:text-sm", HISTORY_BODY)}>
                        {item.description}
                      </p>
                    ) : null}
                    <div className={cn("mt-3 flex flex-wrap items-center gap-3 text-xs", HISTORY_MUTED)}>
                      {item.available_until ? (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--cc-accent-dark)] dark:text-[var(--cc-accent)]" />
                          Due: {dbTimeToCDT(item.available_until)}
                        </span>
                      ) : null}
                      <span className="flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5 shrink-0 text-[var(--cc-accent-dark)] dark:text-[var(--cc-accent)]" />
                        {item.attempts.length} {item.attempts.length === 1 ? "attempt" : "attempts"}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    {latestAttempt && <Link className={cn("inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium",PORTAL_CTA)} onClick={rememberFilters} href={reportUrl(item,latestAttempt.id)} prefetch={false}>
                      <Eye size={16}/>View Report
                    </Link>}
                    {(!latestAttempt || !item.attempts[0]?.is_completed) && <Link
                      className={cn("inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium",PORTAL_OUTLINE_BTN)}
                      href={getBackPathForAssessmentV2(normalizeAssessmentType(item.assessment_type))} prefetch={false}>
                      <BookOpen size={16}/>View {typeLabel}
                    </Link>}
                  </div>
                </div>

                {item.attempts.length > 0 ? (
                  <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50/80 p-3 dark:border-white/10 dark:bg-black/20 sm:p-4">
                    <p className={cn("mb-3 text-xs font-semibold uppercase tracking-wide", HISTORY_TITLE)}>
                      Attempt timeline
                    </p>
                    <ol className="relative space-y-0">
                      {attempts.map((attempt, idx) => {
                        const attemptNo = attempt.attempt_number ?? item.attempts.length - idx
                        const isAttemptLast = idx === attempts.length - 1
                        return (
                          <li key={attempt.id} className="relative flex gap-3 pb-4 last:pb-0">
                            <div className="relative flex w-2.5 shrink-0 flex-col items-center">
                              {!isAttemptLast ? (
                                <span
                                  aria-hidden
                                  className="absolute left-1/2 top-[9px] bottom-0 w-px -translate-x-1/2 bg-gray-200 dark:bg-white/15"
                                />
                              ) : null}
                              <span
                                className={cn(
                                  "relative z-10 mt-1 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[var(--card)]",
                                  attempt.is_completed
                                    ? "bg-emerald-500"
                                    : "bg-amber-400 dark:bg-amber-500",
                                )}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span className={cn("text-sm font-semibold", HISTORY_TITLE)}>
                                  Attempt {attemptNo}
                                </span>
                                <span
                                  className={cn(
                                    "shrink-0 text-sm font-bold tabular-nums",
                                    attempt.is_completed && attempt.percentage != null
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : HISTORY_MUTED,
                                  )}
                                >
                                  {attempt.is_completed
                                    ? attempt.percentage == null ? "Under review" : `${Math.round(attempt.percentage)}%`
                                    : "Incomplete"}
                                </span>
                              </div>
                              <p className={cn("mt-0.5 break-words text-xs", HISTORY_MUTED)}>
                                {attempt.completed_at ? "Submitted "+dbTimeToCDT(attempt.completed_at) : "Started "+dbTimeToCDT(attempt.started_at)}
                              </p>
                            </div>
                            {attempt.is_completed && <Link aria-label={"Review attempt "+attemptNo+" for "+item.title} onClick={rememberFilters} href={reportUrl(item,attempt.id)} prefetch={false} className="inline-flex size-10 items-center justify-center rounded-lg border bg-[var(--card)] hover:text-[var(--cc-accent)]"><Eye size={16}/></Link>}
                          </li>
                        )
                      })}
                    </ol>
                    {item.attempts.length>5 && <button aria-expanded={expanded.includes(item.id)} className="mt-2 min-h-10 text-sm font-semibold" onClick={()=>setExpanded(ids=>ids.includes(item.id)?ids.filter(id=>id!==item.id):[...ids,item.id])}>{expanded.includes(item.id)?"Show fewer":"Show all "+item.attempts.length+" attempts"}</button>}
                  </div>
                ) : null}

              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
