"use client"

import { queryOptions, type QueryClient } from "@tanstack/react-query"
import { getInstructorData } from "@/lib/auth"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import type { DashboardActivityItem, FacultyDashboardStats } from "./types"

type ChartSeries = {
  scoreTrend: { week: string; avgScore: number | null; attempts: number }[]
  assessmentBreakdown: { name: string; value: number; type: string }[]
  submissionsOverTime: { date: string; label: string; count: number }[]
}

type Summary = {
  stats: FacultyDashboardStats
  scope?: { sessionCode?: string; termLabel?: string }
}

function scopedRead<T>(path: string, parse: (payload: T) => T) {
  const headers = buildInstructorApiHeaders()
  const actor = getInstructorData()
  const enabled = Boolean(actor?.selectedCourseId && headers["x-instructor-id"] &&
    String(actor.selectedCourseId) === headers["x-course-id"])
  return queryOptions({
    queryKey: ["faculty", "dashboard", path, actor?.id, actor?.loginTime, actor?.role, actor?.staffRoleForCourse, headers] as const,
    enabled,
    staleTime: 30_000,
    gcTime: 120_000,
    retry: false,
    queryFn: async () => {
      // A delayed prefetch must never use a newly selected course for the old key.
      if (!enabled || JSON.stringify(buildInstructorApiHeaders()) !== JSON.stringify(headers)) {
        throw new Error("Course selection changed")
      }
      const response = await instructorApiFetch("/api/instructor/" + path, {
        headers, cache: "no-store", signal: AbortSignal.timeout(25_000),
      })
      if (!response.ok) throw new Error("Dashboard request failed")
      return parse(await response.json())
    },
  })
}

export const facultyStatsQuery = () => scopedRead<Summary>("dashboard/stats", payload => {
  if (payload?.stats?.totalAttempts == null || payload.stats.totalStudents == null) throw new Error("Missing dashboard metrics")
  return payload
})

export const facultyChartsQuery = () => scopedRead<ChartSeries>("dashboard/charts", payload => {
  if (![payload?.scoreTrend, payload?.assessmentBreakdown, payload?.submissionsOverTime].every(Array.isArray)) {
    throw new Error("Missing dashboard series")
  }
  return payload
})

export const facultyActivityQuery = () => scopedRead<{ recentActivity: DashboardActivityItem[] }>("recent-activity", payload => {
  if (!Array.isArray(payload?.recentActivity)) throw new Error("Missing recent activity")
  return payload
})

export async function primeFacultyDashboard(client: QueryClient) {
  const stats = facultyStatsQuery()
  if (!stats.enabled) return
  await Promise.all([client.prefetchQuery(stats), client.prefetchQuery(facultyChartsQuery())])
}
