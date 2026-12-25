"use client"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyReadQuery, facultyReadScope } from "./faculty-read"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import { defaultFacultySessionFilter } from "@/hooks/use-instructor-scope-key"
import { uniqueSessionCodes } from "@/lib/unique-session-codes"
import { useMemo } from "react"
export const attendanceKey = "faculty-attendance"
export type AttendanceStudent = {
  id: number
  student_id: string
  full_name: string
  section: string
  total_classes: number
  attendance_percentage: number | null
  absent_count: number
  late_count: number
  present_count: number
  excused_count: number
}
type Analytics = {
  overall: { total_sessions: number; average_attendance_rate: number }
  studentSummaries: AttendanceStudent[]
  chronicAbsentees: AttendanceStudent[]
  flaggedStudents: AttendanceStudent[]
  excusedStudents: AttendanceStudent[]
  weeklyTrend: { week: string; attendance_rate: number; check_ins: number; sessions: number }[]
  statusBreakdown: { status: string; count: number }[]
}
export function attendanceAnalytics(section = "all") {
  const actor = buildInstructorApiHeaders()["x-instructor-id"]
  return facultyReadQuery<{ analytics: Analytics }>(
    attendanceKey,
    "attendance/analytics?instructorId=" +
      encodeURIComponent(actor) +
      (section === "all" ? "" : "&section=" + encodeURIComponent(section)),
    30000,
  )
}
export function attendanceMeetings<T>(id: string) {
  return facultyReadQuery<{ sessions: T[] }>(
    attendanceKey,
    "attendance/sessions?instructorId=" + encodeURIComponent(id),
    15000,
    !!id,
  )
}
export function useAttendanceSections() {
  const selected = defaultFacultySessionFilter()
  const q = useQuery(
    facultyReadQuery<{ sessions: { code: string }[] }>(
      attendanceKey,
      "instructor/sessions",
      120000,
      selected === "all",
    ),
  )
  const availableSessions = useMemo(
    () => (selected === "all" ? uniqueSessionCodes(q.data?.sessions ?? []) : [{ code: selected }]),
    [q.data, selected],
  )
  return { availableSessions, loadingSessions: q.isLoading, sectionsError: q.error }
}
export function useAttendanceRefresh() {
  const client = useQueryClient()
  const queryKey = facultyReadScope(attendanceKey)
  return () => client.invalidateQueries({ queryKey })
}
