"use client"

import { getStudentData, getStudentAuthHeaders } from "@/lib/auth"
import { cachedFetchJson, invalidateClientCache } from "@/lib/student-client-cache"
import type { SyllabusDeadlineRow } from "@/lib/calendar/syllabus-deadlines"
import { getStudentAssessmentFeed, readStudentSchedule } from "@/lib/student-assessment-feed-client"
import {
  buildSemesterTimeline,
  type ClassMeetingRow,
  type SemesterTimelineItem,
} from "@/lib/student-semester-timeline"

type SyllabusDeadlinesResponse = {
  published: boolean
  deadlines: Array<Omit<SyllabusDeadlineRow, "parsedDate"> & { parsedDate: string | null }>
}

async function fetchSyllabusDeadlines(): Promise<SyllabusDeadlineRow[]> {
  const res = await readStudentSchedule("/api/student/syllabus-deadlines", {
    headers: getStudentAuthHeaders(),
  })
  if (!res.ok) throw new Error("Timeline source unavailable")
  const data = (await res.json()) as SyllabusDeadlinesResponse
  if (!data.published || !Array.isArray(data.deadlines)) return []
  return data.deadlines.map((d) => ({
    key: d.key,
    title: d.title,
    dateText: d.dateText,
    source: d.source,
    parsedDate: d.parsedDate ? new Date(d.parsedDate) : null,
  }))
}

function normalizeClassMeeting(raw: Record<string, unknown>): ClassMeetingRow | null {
  const startTime = String(raw.startTime ?? raw.start_time ?? "").trim()
  if (!startTime) return null
  const record =
    raw.record && typeof raw.record === "object"
      ? (raw.record as ClassMeetingRow["record"])
      : raw.record_status
        ? { status: String(raw.record_status) }
        : null
  return {
    id: Number(raw.id),
    classTitle: String(raw.classTitle ?? raw.class_title ?? "Class session"),
    startTime,
    endTime: raw.endTime != null ? String(raw.endTime) : raw.end_time != null ? String(raw.end_time) : null,
    sessionType:
      raw.sessionType != null
        ? String(raw.sessionType)
        : raw.session_type != null
          ? String(raw.session_type)
          : null,
    record,
  }
}

async function fetchClassMeetings(studentId: string): Promise<ClassMeetingRow[]> {
  const res = await readStudentSchedule(
    `/api/attendance/student-sessions?studentId=${encodeURIComponent(studentId)}`,
    { headers: getStudentAuthHeaders() },
  )
  if (!res.ok) throw new Error("Timeline source unavailable")
  const data = (await res.json()) as { sessions?: Array<Record<string, unknown>> }
  if (!Array.isArray(data.sessions)) return []
  return data.sessions.map(normalizeClassMeeting).filter((row): row is ClassMeetingRow => row != null)
}

export async function getStudentSemesterTimeline(
  dbId: string,
  displayId: string,
  section: string,
  onPartial?: (rows: SemesterTimelineItem[]) => void,
): Promise<SemesterTimelineItem[]> {
  const key = `semester-timeline:v7:${getStudentData()?.courseId ?? "none"}:${dbId}:${displayId}:${section}`
  let feed: Awaited<ReturnType<typeof getStudentAssessmentFeed>> = {
    quizzes: [], homeworkAssessments: [], homeworkHistory: [], midSemesters: [],
    finals: [], missingSubmissions: [], classroomSubmissions: [],
  }
  let syllabusDeadlines: SyllabusDeadlineRow[] = []
  let classMeetings: ClassMeetingRow[] = []
  function build() {
    return buildSemesterTimeline({
      quizzes: feed.quizzes as Parameters<typeof buildSemesterTimeline>[0]["quizzes"],
      homeworkAssessments: feed.homeworkAssessments as Parameters<
        typeof buildSemesterTimeline
      >[0]["homeworkAssessments"],
      homeworkHistory: feed.homeworkHistory as Parameters<
        typeof buildSemesterTimeline
      >[0]["homeworkHistory"],
      midSemesters: feed.midSemesters as Parameters<typeof buildSemesterTimeline>[0]["midSemesters"],
      finals: feed.finals as Parameters<typeof buildSemesterTimeline>[0]["finals"],
      missingSubmissions: feed.missingSubmissions as Parameters<
        typeof buildSemesterTimeline
      >[0]["missingSubmissions"],
      classroomSubmissions: feed.classroomSubmissions as Parameters<
        typeof buildSemesterTimeline
      >[0]["classroomSubmissions"],
      classMeetings,
      syllabusDeadlines,
    })
  }
  // Keep successful sources available when one API stalls or fails.
  const report = () => { if (onPartial) onPartial(build()) }
  const results = await Promise.allSettled([
    getStudentAssessmentFeed(dbId, displayId, section, onPartial ? data => { feed = data; report() } : undefined).then(data => { feed = data }),
    cachedFetchJson(key+":syllabus", fetchSyllabusDeadlines, 120_000).then(data => { syllabusDeadlines = data; report() }),
    cachedFetchJson(key+":classes", () => fetchClassMeetings(dbId), 120_000).then(data => { classMeetings = data; report() }),
  ])
  if (results.some(r => r.status === "rejected")) throw new Error("Incomplete semester timeline")
  return build()
}

if (typeof window !== "undefined") {
  window.addEventListener("student-assessments-updated", () => {
    invalidateClientCache("semester-timeline:")
  })
}
