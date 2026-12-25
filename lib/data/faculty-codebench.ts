"use client"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "./faculty-offerings"
import { readJson } from "./fetch-json"
export function benchScope() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-codebench",
    ...facultyOfferingsQuery().queryKey.slice(1),
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function benchQuery<T>(path: string, ttl = 30000, enabled = true) {
  const scope = benchScope(),
    h = buildInstructorApiHeaders()
  return {
    queryKey: [...scope, path],
    enabled: enabled && !!h["x-instructor-id"] && !!h["x-course-id"],
    staleTime: ttl,
    gcTime: 180000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      if (JSON.stringify(scope) !== JSON.stringify(benchScope())) throw Error("The course changed.")
      return readJson<T>(
        await instructorApiFetch("/api/" + path, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
          cache: "no-store",
        }),
      )
    },
  }
}
