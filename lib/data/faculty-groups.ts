"use client"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "./faculty-offerings"
import { readJson } from "./fetch-json"
export function groupScope() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-groups",
    ...facultyOfferingsQuery().queryKey.slice(1),
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function groupQuery<T>(path: string, ttl = 30000, enabled = true) {
  const scope = groupScope(),
    h = buildInstructorApiHeaders()
  return {
    // Course policies apply to every section of the same course.
    queryKey: [...(path === "instructor/courses/policies?view=teams" ? scope.slice(0, -3) : scope), path],
    meta: { persist: false },
    enabled: enabled && !!h["x-instructor-id"] && !!h["x-course-id"],
    staleTime: ttl,
    gcTime: 120000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      if (JSON.stringify(scope) !== JSON.stringify(groupScope())) throw Error("The course changed.")
      return readJson<T>(
        await instructorApiFetch("/api/" + path, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
          cache: "no-store",
        }),
      )
    },
  }
}
