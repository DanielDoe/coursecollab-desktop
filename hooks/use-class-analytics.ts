"use client"

import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { facultyReadScope } from "@/lib/data/faculty-read"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { getInstructorData } from "@/lib/auth"
import {
  buildClassAnalyticsRows,
  buildEngagementDistribution,
  computeClassAnalyticsOverview,
  filterClassAnalyticsRows,
  sortClassAnalyticsRows,
  type ClassAnalyticsSort,
} from "@/lib/class-analytics-utils"
import type {
  ClassAnalyticsAssessmentResult,
  ClassAnalyticsAttendanceSummary,
  ClassAnalyticsAttendanceTrendPoint,
  ClassAnalyticsInstructorStudent,
  ClassAnalyticsModuleFlashcardRow,
  ClassAnalyticsModuleLectureRow,
  ClassAnalyticsPlaygroundRow,
  ClassAnalyticsPointsRow,
  ClassAnalyticsPracticeRow,
} from "@/lib/class-analytics-types"
import type { ModuleStudentActivityPayload } from "@/lib/instructor-module-student-activity"

function parseLectureCompleted(label: string): number {
  const match = label.match(/(\d+)\s+completed/)
  return match ? Number(match[1]) : 0
}

function parseStudyEvents(detail: string | null | undefined): number {
  if (!detail) return 0
  const match = detail.match(/(\d+)\s+study event/)
  return match ? Number(match[1]) : 0
}

function mapFlashcardActivity(payload: ModuleStudentActivityPayload | null): ClassAnalyticsModuleFlashcardRow[] {
  return (payload?.students ?? []).map((row) => ({
    studentDbId: row.studentDbId,
    decksStudied: row.activityCount,
    studyEvents: parseStudyEvents(row.detail),
    pointsAwarded: row.pointsAwarded,
  }))
}

function mapLectureActivity(payload: ModuleStudentActivityPayload | null): ClassAnalyticsModuleLectureRow[] {
  return (payload?.students ?? []).map((row) => ({
    studentDbId: row.studentDbId,
    lecturesOpened: row.activityCount,
    lecturesCompleted: parseLectureCompleted(row.activityLabel),
  }))
}

function mapPlaygroundActivity(
  body: {
    leaderboard?: Array<{
      studentId?: string
      score?: number
      sessionsPlayed?: number
      accuracyPercentage?: number
    }>
  } | null,
): ClassAnalyticsPlaygroundRow[] {
  return (body?.leaderboard ?? []).map((row) => ({
    studentId: String(row.studentId ?? ""),
    sessionsPlayed: Number(row.sessionsPlayed ?? 1),
    totalScore: Number(row.score ?? 0),
    accuracy: row.accuracyPercentage != null ? Math.round(Number(row.accuracyPercentage)) : null,
  }))
}

export function useClassAnalytics(courseScopeVersion: number, enabled = true) {
  const key = facultyReadScope("faculty-class-analytics")
  const query = useQuery({
    queryKey: [...key, "engagement", courseScopeVersion],
    enabled: enabled && !!buildInstructorApiHeaders()["x-course-id"],
    staleTime: 90000,
    gcTime: 240000,
    meta: { persist: false },
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (JSON.stringify(key) !== JSON.stringify(facultyReadScope("faculty-class-analytics")))
        throw Error("Course changed")
      const failures: string[] = []
      async function read(path: string, label: string) {
        try {
          const response = await instructorApiFetch("/api/" + path, {
            headers,
            cache: "no-store",
            signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
          })
          if (!response.ok) throw Error(label)
          return await response.json()
        } catch {
          if (label === "Roster" || signal.aborted) throw Error("Could not load class roster.")
          failures.push(label)
          return null
        }
      }
      const headers = buildInstructorApiHeaders()
      const instructorId = getInstructorData()?.id ?? headers["x-instructor-id"]
      const courseId = headers["x-course-id"]

      const attendanceParams = new URLSearchParams()
      if (instructorId) attendanceParams.set("instructorId", String(instructorId))
      if (courseId) attendanceParams.set("courseId", courseId)

      const [
        practiceBody,
        pointsBody,
        attendanceBody,
        assessmentBody,
        flashcardsBody,
        lecturesBody,
        playgroundBody,
      ] = await Promise.all([
        read("instructor/practice/student-progress", "Practice"),
        read("classroom-points/summary", "Classroom points"),
        read("attendance/analytics?" + attendanceParams, "Attendance"),
        read("instructor/advanced-analytics?panel=roster", "Roster"),
        read("instructor/module-student-activity?module=flashcards", "Flashcards"),
        read("instructor/module-student-activity?module=lectures", "Lectures"),
        read("instructor/playground/leaderboard", "Playground"),
      ])
      const attendanceSummaries: ClassAnalyticsAttendanceSummary[] =
        attendanceBody?.analytics?.studentSummaries ?? []
      const trend: ClassAnalyticsAttendanceTrendPoint[] = attendanceBody?.analytics?.weeklyTrend ?? []
      const assessmentResults: ClassAnalyticsAssessmentResult[] = assessmentBody?.attempts ?? []
      const roster: ClassAnalyticsInstructorStudent[] = assessmentBody.roster
      const ids = new Set(roster.map((r) => Number(r.id)))
      const built = buildClassAnalyticsRows({
        roster,
        practice: (practiceBody?.students ?? []).filter((r: ClassAnalyticsPracticeRow) =>
          ids.has(Number(r.student_id)),
        ),
        attendanceSummaries,
        pointsSummary: (pointsBody?.summary ?? []) as ClassAnalyticsPointsRow[],
        assessmentResults,
        flashcardActivity: mapFlashcardActivity(flashcardsBody),
        lectureActivity: mapLectureActivity(lecturesBody),
        playgroundActivity: mapPlaygroundActivity(playgroundBody),
      })

      return { rows: built.filter((r) => ids.has(Number(r.student.id))), weeklyTrend: trend, failures }
    },
  })
  const rows = useMemo(() => query.data?.rows ?? [], [query.data])
  const weeklyTrend = query.data?.weeklyTrend ?? []
  const overview = useMemo(() => computeClassAnalyticsOverview(rows), [rows])
  const engagementDistribution = useMemo(() => buildEngagementDistribution(rows), [rows])

  return {
    rows,
    overview,
    engagementDistribution,
    weeklyTrend,
    loading: query.isPending,
    fetching: query.isFetching,
    failures: query.data?.failures ?? [],
    error: query.error?.message,
    reload: query.refetch,
    filterAndSort: (query: string, sort: ClassAnalyticsSort, section = "ALL") =>
      sortClassAnalyticsRows(filterClassAnalyticsRows(rows, query, section), sort),
  }
}
