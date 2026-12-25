"use client"

import { useCallback, useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { classroomAssignmentAvailableForInstructorManage } from "@/lib/classroom-submission-availability"
import { defaultFacultySessionFilter } from "@/hooks/use-instructor-scope-key"
import { benchQuery, benchScope } from "@/lib/data/faculty-codebench"
import type { ClassroomAssignmentRow } from "@/lib/codebench-instructor-classroom"

export function useBenchSections() {
  const result = useQuery(benchQuery<{ sessions: { code: string }[] }>("instructor/sessions", 120000))
  return useMemo(
    () => Array.from(new Set(["all", ...(result.data?.sessions ?? []).map((s) => s.code).filter(Boolean)])),
    [result.data],
  )
}
export function useInvalidateAssignments() {
  const qc = useQueryClient()
  return useCallback(
    () =>
      qc.invalidateQueries({
        queryKey: benchScope().slice(0, -3),
        predicate: (q) => String(q.queryKey.at(-1)).startsWith("classroom-points/submissions?"),
      }),
    [qc],
  )
}
export function assignmentOptions(sessionFilter = defaultFacultySessionFilter()) {
  const params = new URLSearchParams({ manage: "1" })
  if (sessionFilter !== "all") params.set("session", sessionFilter)
  return benchQuery<{ submissions: ClassroomAssignmentRow[] }>("classroom-points/submissions?" + params, 20000)
}
export function useInstructorClassroomAssignments(sessionFilter = defaultFacultySessionFilter()) {
  const query = useQuery(assignmentOptions(sessionFilter))
  const client = useQueryClient()
  const refreshIfStale = useCallback(() => {
    const opts = assignmentOptions(sessionFilter)
    if (opts.enabled) return client.prefetchQuery(opts)
  }, [sessionFilter, client])
  const submissions = useMemo(
    () =>
      (query.data?.submissions ?? []).map((row) => ({
        ...row,
        is_active: classroomAssignmentAvailableForInstructorManage(row),
      })),
    [query.data],
  )
  const reload = useInvalidateAssignments()
  return {
    submissions,
    refreshIfStale,
    reload,
    refreshing: query.isFetching,
    loading: query.isLoading,
    error: query.error?.message ?? null,
  }
}
