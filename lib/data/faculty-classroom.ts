import { facultyReadQuery } from "./faculty-read"
import { assignmentOptions } from "@/hooks/use-instructor-classroom-assignments"
import { defaultFacultySessionFilter } from "@/hooks/use-instructor-scope-key"
import type { QueryClient } from "@tanstack/react-query"
export type PointTrend = {
  day: string
  category: string
  points: number
  count: number
  status: string
  title: string | null
}
export function pointsQueries<S, P>(session = defaultFacultySessionFilter(), page = 1, size = 10) {
  const filter = session === "all" ? "" : "&session=" + encodeURIComponent(session)
  return {
    summary: facultyReadQuery<{ summary: S[]; activity: PointTrend[] }>(
      "faculty-classroom",
      "classroom-points/summary?activity=1" + filter,
      45000,
    ),
    awards: facultyReadQuery<{ points: P[]; total: number }>(
      "faculty-classroom",
      "classroom-points/summary?view=awards&page=" + page + "&size=" + size + filter,
      30000,
    ),
    approvals: facultyReadQuery<{ points: P[] }>(
      "faculty-classroom",
      "classroom-points?status=pending&limit=100" + filter,
      15000,
    ),
    practice: facultyReadQuery<{ points: P[] }>(
      "faculty-classroom",
      "practice-points?status=pending&limit=100" + filter,
      15000,
    ),
    assignments: assignmentOptions(session),
  }
}
export async function prefetchPoints(qc: QueryClient) {
  const { summary, assignments } = pointsQueries()
  await Promise.all([
    summary.enabled && qc.prefetchQuery(summary),
    assignments.enabled && qc.prefetchQuery(assignments),
  ])
}
