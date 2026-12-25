"use client"
import { ensureUtcDate } from "@/lib/timezone"
import { formatCentralDateTime } from "@/lib/timezone"

import { useState, useEffect } from "react"
import { CalendarCheck2, Calendar, ClipboardList, BookOpen, FileText, GraduationCap, Code2, ChevronRight } from "lucide-react"
import { CardWrapper } from "./CardWrapper"
import Link from "next/link"
import { isAfter } from "date-fns"
import { cn } from "@/lib/utils"
import { getStudentModuleTheme } from "@/lib/student-module-themes"
import {
  resolveStudentDatabaseId,
  resolveStudentDisplayId,
  resolveStudentSection,
} from "@/lib/auth"
import { getStudentAssessmentFeed } from "@/lib/student-assessment-feed-client"
import {
  buildAssessmentHubItem,
  type StudentAssessmentHubItem,
  type StudentAssessmentHubType,
} from "@/lib/student-assessment-hub"
import { postedClassroomWork } from "@/lib/student-semester-timeline"

function pushUpcomingDeadline(
  items: StudentAssessmentHubItem[],
  row: {
    id: number
    title?: string
    description?: unknown
    available_from?: string | null
    available_until?: string | null
  },
  type: StudentAssessmentHubType,
  idPrefix: string,
  now: Date,
) {
  const due = row.available_until ? ensureUtcDate(row.available_until) : null
  if (!due || !isAfter(due, now)) return

  const opensAt = row.available_from ? ensureUtcDate(row.available_from) : null
  const status = opensAt && isAfter(opensAt, now) ? "coming_soon" : "open"

  items.push(
    buildAssessmentHubItem({
      type,
      id: row.id,
      title: row.title,
      description: row.description,
      available_from: row.available_from,
      available_until: row.available_until,
      status,
      idPrefix,
    }),
  )
}

export function UpcomingDeadlinesPanel() {
  const [deadlines, setDeadlines] = useState<StudentAssessmentHubItem[]>([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const dbId = resolveStudentDatabaseId()
    const displayId = resolveStudentDisplayId()
    const section = resolveStudentSection()

    if (!dbId) {
      setLoading(false)
      return
    }

    const fetchData = async () => {
      setLoading(true)
      setFailed(false)
      try {
        const feed = await getStudentAssessmentFeed(dbId, displayId || dbId, section)
        const items: StudentAssessmentHubItem[] = []
        const now = new Date()

        for (const q of feed.quizzes) {
          pushUpcomingDeadline(
            items,
            q as {
              id: number
              title?: string
              description?: unknown
              available_from?: string | null
              available_until?: string | null
            },
            "quiz",
            "quiz",
            now,
          )
        }

        for (const h of [...feed.homeworkAssessments, ...feed.homeworkHistory]) {
          const row = h as {
            id: number
            title?: string
            description?: unknown
            status?: string
            available_from?: string | null
            available_until?: string | null
          }
          if (row.status !== "completed") {
            pushUpcomingDeadline(items, row, "homework", "hw", now)
          }
        }

        for (const m of feed.midSemesters) {
          pushUpcomingDeadline(
            items,
            m as {
              id: number
              title?: string
              description?: unknown
              available_from?: string | null
              available_until?: string | null
            },
            "midterm",
            "mid",
            now,
          )
        }

        for (const f of feed.finals) {
          pushUpcomingDeadline(
            items,
            f as {
              id: number
              title?: string
              description?: unknown
              available_from?: string | null
              available_until?: string | null
            },
            "final",
            "final",
            now,
          )
        }

        const classroomRows = [
          ...(feed.classroomSubmissions ?? []),
          ...feed.missingSubmissions,
        ].flatMap(row => {
          const id = Number(row.id)
          return Number.isSafeInteger(id) && id > 0 ? [{ ...row, id }] : []
        })
        for (const item of postedClassroomWork(classroomRows, now)) {
          if (item.status !== "open" && item.status !== "coming_soon") continue
          if (!item.dueDate || item.assessmentId == null) continue
          items.push(
            buildAssessmentHubItem({
              type: "code_submission",
              id: item.assessmentId,
              title: item.title,
              available_from: item.opensAt,
              available_until: item.dueDate,
              status: item.status === "coming_soon" ? "coming_soon" : "open",
              idPrefix: "sub",
            }),
          )
        }

        items.sort((a, b) => {
          const aDate = a.dueDate ? ensureUtcDate(a.dueDate).getTime() : Infinity
          const bDate = b.dueDate ? ensureUtcDate(b.dueDate).getTime() : Infinity
          return aDate - bDate
        })
        setDeadlines(items.slice(0, 5))
      } catch (e) {
        console.error("[UpcomingDeadlinesPanel] Failed:", e)
        setFailed(true)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [attempt])

  const deadlineTheme = getStudentModuleTheme("dashboard").page
  const typeConfig = {
    quiz: { icon: ClipboardList, label: "Quiz", color: deadlineTheme.iconText },
    homework: { icon: BookOpen, label: "Homework", color: "text-gold" },
    midterm: { icon: FileText, label: "Midterm", color: "text-amber-500" },
    final: { icon: GraduationCap, label: "Final", color: "text-red-500" },
    code_submission: { icon: Code2, label: "Classroom assignment", color: "text-emerald-600" },
  }

  if (failed && !loading) {
    return <div role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm">
      Deadlines could not load. <button className="underline" onClick={() => setAttempt(n => n + 1)}>Retry</button>
    </div>
  }

  if (loading) {
    return (
      <CardWrapper hover={false} className="h-full sm:rounded-2xl shadow-sm" contentClassName="h-full">
        <div className="p-6 h-64 animate-pulse bg-slate-200/30 dark:bg-white/5 rounded-2xl" />
      </CardWrapper>
    )
  }

  return (
    <CardWrapper hover={false} className="h-full sm:rounded-2xl shadow-sm" contentClassName="h-full">
      <div className="flex h-full flex-col p-4 sm:p-5">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[var(--cc-text-muted)]" />
            <h3 className="text-base font-semibold tracking-tight text-[var(--cc-text)]">
              Upcoming deadlines
            </h3>
          </div>
          <Link
            href="/student/dashboard-v2/timeline"
            className={cn(
              "text-[11px] font-semibold uppercase tracking-[0.12em] hover:underline",
              deadlineTheme.iconText,
            )}
          >
            Timeline
          </Link>
        </div>

        {deadlines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl bg-[var(--muted)]/40 px-4 py-5 text-center">
            <span className="mb-1 grid size-11 place-items-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <CalendarCheck2 className="size-5" aria-hidden />
            </span>
            <p className="text-sm font-semibold text-[var(--cc-text)]">No upcoming deadlines</p>
            <Link href="/student/dashboard-v2/practice" className="inline-flex items-center gap-1 text-sm font-medium text-[var(--cc-accent-dark)] hover:underline">
              Start a practice session <ChevronRight className="size-4" />
            </Link>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {deadlines.map((d) => {
              const config = typeConfig[d.type]
              const Icon = config.icon
              const opensSoon =
                d.opensAt && isAfter(new Date(d.opensAt), new Date()) ? new Date(d.opensAt) : null
              return (
                <li key={d.id}>
                  <Link
                    href={d.href}
                    className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-[var(--muted)]/50"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--muted)]/55">
                      <Icon className={cn("h-4 w-4", config.color)} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--cc-text)]">
                        {d.title}
                      </p>
                      <p className="text-xs text-[var(--cc-text-muted)]">
                        {config.label}
                        {d.dueDate ? ` · Due ${formatCentralDateTime(d.dueDate, "MMM d, h:mm a z")}` : ""}
                        {opensSoon ? ` · Opens ${formatCentralDateTime(opensSoon, "MMM d, h:mm a z")}` : ""}
                      </p>
                      {d.instructions ? (
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--cc-text-secondary)]">
                          {d.instructions}
                        </p>
                      ) : null}
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--cc-text-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </CardWrapper>
  )
}
