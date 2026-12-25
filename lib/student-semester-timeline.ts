import { ensureUtcDate } from "@/lib/timezone"
/** Unified semester timeline — assessments + syllabus dates, including not-yet-open work. */

import { buildAssessmentHubItem, type StudentAssessmentHubType } from "@/lib/student-assessment-hub"
import type { SyllabusDeadlineRow } from "@/lib/calendar/syllabus-deadlines"

export type SemesterTimelineStatus =
  | "coming_soon"
  | "open"
  | "past_due"
  | "completed"
  | "syllabus"

/** Happened = class meetings + posted work. Planned = syllabus written before the term. */
export type TimelineLane = "happened" | "planned"

export type SemesterTimelineItem = {
  id: string
  title: string
  type: StudentAssessmentHubType | "syllabus" | "class"
  status: SemesterTimelineStatus
  lane: TimelineLane
  /** Primary sort key (opensAt, dueDate, or syllabus date) */
  sortAt: string
  opensAt?: string
  dueDate?: string
  instructions?: string
  href?: string
  moduleHref?: string
  source: "assessment" | "syllabus" | "class"
  assessmentId?: number
  gradeReleased?: boolean
  score?: number
  syllabusSource?: string
  dateLabel?: string
}

type AssessmentFeedRow = {
  id: number
  title?: string
  description?: unknown
  available_from?: string | null
  available_until?: string | null
  expires_at?: string | null
  due_at?: string | null
  created_at?: string | null
  duration_hours?: number | null
  completed?: boolean
  attempted?: boolean
  can_take?: boolean
  session_active?: boolean
  session_access_active?: boolean
  calendar_open?: boolean
  grade_released?: boolean
  score?: number
  status?: string
  is_active?: boolean
}

export type ClassMeetingRow = {
  id: number
  classTitle?: string | null
  startTime: string
  endTime?: string | null
  sessionType?: string | null
  record?: { status?: string | null } | null
}

/** Future classroom dues that many problems share are a seeded problem bank, not class days. */
export const BULK_CLASSROOM_DUE_MIN = 10

export function isCatchAllLiveClassroomTitle(title: string | null | undefined): boolean {
  return /open live classroom/i.test(String(title ?? "").trim())
}

export function classroomDueDayKey(due: string | Date): string {
  const ms = due instanceof Date ? due.getTime() : Date.parse(due)
  if (!Number.isFinite(ms)) return ""
  return new Date(ms).toISOString().slice(0, 10)
}

export function bulkFutureClassroomDueDays(
  rows: Array<{ due_at?: string | null }>,
  now: Date,
  minGroup = BULK_CLASSROOM_DUE_MIN,
): Set<string> {
  const counts = new Map<string, number>()
  for (const row of rows) {
    if (!row.due_at) continue
    if (ensureUtcDate(row.due_at).getTime() <= now.getTime()) continue
    const key = classroomDueDayKey(row.due_at)
    if (!key) continue
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  const bulk = new Set<string>()
  for (const [key, count] of counts) {
    if (count >= minGroup) bulk.add(key)
  }
  return bulk
}

function syllabusLooksLikeDeadline(title: string): boolean {
  return /\b(quiz|exam|midterm|mid-semester|homework|final|holiday|closed|no class|study day|first day|last day)\b/i.test(
    title,
  )
}

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
}

function titlesSimilar(a: string, b: string): boolean {
  const na = normalizeTitle(a)
  const nb = normalizeTitle(b)
  if (!na || !nb) return false
  return na === nb || na.includes(nb) || nb.includes(na)
}

function datesWithinDays(a: Date | null, b: Date | null, days = 2): boolean {
  if (!a || !b) return false
  return Math.abs(a.getTime() - b.getTime()) <= days * 86400000
}

export function resolveAssessmentTimelineStatus(
  row: AssessmentFeedRow,
  now: Date,
): SemesterTimelineStatus {
  if (row.completed === true || row.status === "completed") return "completed"

  const opensAt = row.available_from ? ensureUtcDate(row.available_from) : null
  const due = row.available_until ? ensureUtcDate(row.available_until) : null

  if (opensAt && opensAt.getTime() > now.getTime()) return "coming_soon"

  const sessionOn = row.session_active === true || row.session_access_active === true
  if (!sessionOn && (opensAt || due)) {
    if (!due || due.getTime() > now.getTime()) return "coming_soon"
  }

  if (due && due.getTime() < now.getTime()) return "past_due"

  if (row.can_take === true) return "open"

  if (sessionOn && due && due.getTime() >= now.getTime()) return "open"

  if (opensAt || due) return "coming_soon"

  return "coming_soon"
}

function sortKeyForAssessment(row: AssessmentFeedRow, status: SemesterTimelineStatus): string {
  const opens = row.available_from ?? undefined
  const due = row.available_until ?? row.expires_at ?? undefined
  if (status === "coming_soon" && opens) return opens
  if (due) return due
  if (opens) return opens
  return new Date().toISOString()
}

function assessmentToTimelineItem(
  row: AssessmentFeedRow,
  type: StudentAssessmentHubType,
  idPrefix: string,
  now: Date,
): SemesterTimelineItem | null {
  const opens = row.available_from ?? undefined
  const due = row.available_until ?? undefined
  if (!opens && !due && row.completed !== true) return null

  const status = resolveAssessmentTimelineStatus({ ...row, expires_at: due ?? null }, now)
  const hub = buildAssessmentHubItem({
    type,
    id: row.id,
    title: row.title,
    description: row.description,
    available_from: row.available_from,
    available_until: row.available_until,
    status: status === "coming_soon" ? "coming_soon" : status === "open" ? "pending" : "open",
    idPrefix,
  })

  return {
    id: hub.id,
    title: hub.title,
    type,
    status,
    sortAt: sortKeyForAssessment({ ...row, available_until: due, expires_at: due }, status),
    opensAt: opens,
    dueDate: due,
    instructions: hub.instructions,
    href: status === "coming_soon" ? hub.moduleHref : hub.href,
    moduleHref: hub.moduleHref,
    source: "assessment",
    lane: "happened",
    assessmentId: row.id,
    gradeReleased: row.grade_released === true,
    score: typeof row.score === "number" ? row.score : undefined,
  }
}

const CLASSROOM_DUE_MAX_DAYS_AFTER_CREATED = 21

function classroomToTimelineItem(
  row: AssessmentFeedRow,
  bulkFutureDueDays: Set<string>,
  now: Date,
): SemesterTimelineItem | null {
  const title = String(row.title ?? "").trim()
  if (!title || isCatchAllLiveClassroomTitle(title)) return null

  const didWork = row.attempted === true || row.completed === true || row.status === "completed"
  const explicitDue = row.due_at || null
  if (explicitDue && bulkFutureDueDays.has(classroomDueDayKey(explicitDue))) return null

  const created = row.created_at || null
  // Duration-only expiry (created + duration_hours + 72h) is not a class day.
  // Keep a problem on the calendar only if the student did it, or it has a
  // real due date close to when it was assigned.
  if (!didWork) {
    if (!explicitDue || !created) return null
    const dueMs = Date.parse(explicitDue)
    const createdMs = Date.parse(created)
    if (!Number.isFinite(dueMs) || !Number.isFinite(createdMs)) return null
    if (dueMs - createdMs > CLASSROOM_DUE_MAX_DAYS_AFTER_CREATED * 86400000) return null
  }
  if (!explicitDue && !created) return null

  const sortAt = didWork ? created || explicitDue! : explicitDue!
  const sortMs = new Date(sortAt).getTime()
  if (!Number.isFinite(sortMs)) return null

  let status: SemesterTimelineStatus
  if (didWork) {
    status = "completed"
  } else if (explicitDue) {
    status = resolveAssessmentTimelineStatus(
      { ...row, available_from: created, available_until: explicitDue, expires_at: explicitDue },
      now,
    )
  } else if (row.is_active === true && sortMs >= now.getTime() - 3 * 86400000) {
    status = "open"
  } else if (sortMs > now.getTime()) {
    status = "coming_soon"
  } else {
    status = "completed"
  }

  const hub = buildAssessmentHubItem({
    type: "code_submission",
    id: row.id,
    title,
    description: row.description,
    available_from: created,
    available_until: explicitDue,
    status: status === "coming_soon" ? "coming_soon" : status === "open" ? "pending" : "open",
    idPrefix: "sub",
  })

  return {
    id: hub.id,
    title: hub.title,
    type: "code_submission",
    status,
    sortAt,
    opensAt: created ?? undefined,
    dueDate: explicitDue ?? undefined,
    dateLabel: explicitDue ? undefined : "In class",
    instructions: hub.instructions,
    href: status === "coming_soon" ? hub.moduleHref : hub.href,
    moduleHref: hub.moduleHref,
    source: "assessment",
    lane: "happened",
    assessmentId: row.id,
    gradeReleased: row.grade_released === true,
    score: typeof row.score === "number" ? row.score : undefined,
  }
}

function syllabusToTimelineItem(row: SyllabusDeadlineRow): SemesterTimelineItem | null {
  if (!row.parsedDate) return null
  const title = String(row.title ?? "").trim()
  if (!title || /^[-—–•.]+$/.test(title)) return null
  const isDeadline = syllabusLooksLikeDeadline(title)
  return {
    id: `syllabus-${row.key}`,
    title,
    type: "syllabus",
    status: "syllabus",
    sortAt: row.parsedDate.toISOString(),
    dueDate: isDeadline ? row.parsedDate.toISOString() : undefined,
    dateLabel: row.dateText,
    instructions: `From syllabus: ${row.source}`,
    href: "/student/dashboard-v2/syllabus",
    moduleHref: "/student/dashboard-v2/syllabus",
    source: "syllabus",
    lane: "planned",
    syllabusSource: row.source,
  }
}

function classMeetingToTimelineItem(row: ClassMeetingRow, now: Date): SemesterTimelineItem | null {
  const start = row.startTime
  if (!start) return null
  const startMs = Date.parse(start)
  if (!Number.isFinite(startMs)) return null
  const attended = Boolean(row.record?.status)
  const past = startMs < now.getTime()
  const title = String(row.classTitle ?? "Class session").trim() || "Class session"
  return {
    id: `class-${row.id}`,
    title,
    type: "class",
    status: attended || past ? "completed" : "coming_soon",
    sortAt: start,
    opensAt: start,
    dueDate: row.endTime ?? undefined,
    dateLabel: row.sessionType === "STRUCTURED_COURSECOLLAB" ? "Structured session" : "Class meeting",
    href: "/student/dashboard-v2/attendance",
    moduleHref: "/student/dashboard-v2/attendance",
    source: "class",
    lane: "happened",
  }
}

function pushUniqueAssessment(
  map: Map<number, SemesterTimelineItem>,
  row: AssessmentFeedRow,
  type: StudentAssessmentHubType,
  idPrefix: string,
  now: Date,
) {
  const item = assessmentToTimelineItem(row, type, idPrefix, now)
  if (!item) return
  const existing = map.get(row.id)
  if (!existing || new Date(item.sortAt).getTime() < new Date(existing.sortAt).getTime()) {
    map.set(row.id, item)
  }
}

export function buildSemesterTimeline(input: {
  quizzes: AssessmentFeedRow[]
  homeworkAssessments: AssessmentFeedRow[]
  homeworkHistory: AssessmentFeedRow[]
  midSemesters: AssessmentFeedRow[]
  finals: AssessmentFeedRow[]
  missingSubmissions: AssessmentFeedRow[]
  classroomSubmissions?: AssessmentFeedRow[]
  classMeetings?: ClassMeetingRow[]
  syllabusDeadlines: SyllabusDeadlineRow[]
  now?: Date
}): SemesterTimelineItem[] {
  const now = input.now ?? new Date()
  const byAssessmentId = new Map<number, SemesterTimelineItem>()

  for (const q of input.quizzes) {
    pushUniqueAssessment(byAssessmentId, q, "quiz", "quiz", now)
  }
  for (const h of input.homeworkAssessments) {
    pushUniqueAssessment(byAssessmentId, h, "homework", "hw", now)
  }
  for (const h of input.homeworkHistory) {
    pushUniqueAssessment(byAssessmentId, h, "homework", "hw", now)
  }
  for (const m of input.midSemesters) {
    pushUniqueAssessment(byAssessmentId, m, "midterm", "mid", now)
  }
  for (const f of input.finals) {
    pushUniqueAssessment(byAssessmentId, f, "final", "final", now)
  }

  const classroomRows = [
    ...(input.classroomSubmissions ?? []),
    ...input.missingSubmissions,
  ]
  const bulkFutureDueDays = bulkFutureClassroomDueDays(classroomRows, now)
  for (const s of classroomRows) {
    const item = classroomToTimelineItem(s, bulkFutureDueDays, now)
    if (!item || item.assessmentId == null) continue
    const existing = byAssessmentId.get(item.assessmentId)
    if (!existing || new Date(item.sortAt).getTime() < new Date(existing.sortAt).getTime()) {
      byAssessmentId.set(item.assessmentId, item)
    }
  }

  const assessmentItems = [...byAssessmentId.values()]

  const syllabusItems: SemesterTimelineItem[] = []
  for (const row of input.syllabusDeadlines) {
    const item = syllabusToTimelineItem(row)
    if (!item) continue
    const dup = assessmentItems.some((a) => {
      const aDue = a.dueDate ? ensureUtcDate(a.dueDate) : null
      const sDue = item.dueDate ? ensureUtcDate(item.dueDate) : null
      return titlesSimilar(a.title, item.title) && datesWithinDays(aDue, sDue)
    })
    if (!dup) syllabusItems.push(item)
  }

  const classItems: SemesterTimelineItem[] = []
  for (const meeting of input.classMeetings ?? []) {
    const item = classMeetingToTimelineItem(meeting, now)
    if (item) classItems.push(item)
  }

  return [...assessmentItems, ...syllabusItems, ...classItems].sort(
    (a, b) => new Date(a.sortAt).getTime() - new Date(b.sortAt).getTime(),
  )
}

/** Classroom work that belongs on student deadlines / pending — same rules as the timeline. */
export function postedClassroomWork(
  rows: AssessmentFeedRow[],
  now?: Date,
): SemesterTimelineItem[] {
  const at = now ?? new Date()
  const bulk = bulkFutureClassroomDueDays(rows, at)
  const byId = new Map<number, SemesterTimelineItem>()
  for (const row of rows) {
    const item = classroomToTimelineItem(row, bulk, at)
    if (!item || item.assessmentId == null) continue
    byId.set(item.assessmentId, item)
  }
  return [...byId.values()]
}

export function timelineLane(item: SemesterTimelineItem): TimelineLane {
  return item.lane ?? (item.source === "syllabus" ? "planned" : "happened")
}

export function filterTimelineByLane(
  items: SemesterTimelineItem[],
  lane: TimelineLane,
): SemesterTimelineItem[] {
  return items.filter((item) => timelineLane(item) === lane)
}

export function filterTimelineByStatus(
  items: SemesterTimelineItem[],
  filter: "all" | SemesterTimelineStatus,
): SemesterTimelineItem[] {
  if (filter === "all") return items
  return items.filter((i) => i.status === filter)
}

export function timelineStatusLabel(status: SemesterTimelineStatus): string {
  switch (status) {
    case "coming_soon":
      return "Coming soon"
    case "open":
      return "Open"
    case "past_due":
      return "Past due"
    case "completed":
      return "Completed"
    case "syllabus":
      return "Planned"
  }
}

export const TIMELINE_TYPE_LABELS: Record<
  StudentAssessmentHubType | "syllabus" | "class",
  string
> = {
  quiz: "Quiz",
  homework: "Homework",
  midterm: "Midterm",
  final: "Final",
  code_submission: "Classroom",
  syllabus: "Plan",
  class: "Class",
}
