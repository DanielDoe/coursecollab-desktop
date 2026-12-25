"use client"
import { queryOptions } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { readJson } from "@/lib/data/fetch-json"

export function practiceKey() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-practice",
    ...facultyOfferingsQuery().queryKey.slice(1),
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function practiceQuery<T = unknown>(resource: string, params = "", enabled = true) {
  const h = buildInstructorApiHeaders(),
    scope = practiceKey()
  return queryOptions({
    queryKey: [...scope, resource, params],
    enabled: !!(enabled && h["x-instructor-id"] && h["x-course-id"]),
    staleTime: resource === "topics" ? 90000 : resource === "ecourses" ? 120000 : 45000,
    gcTime: 600000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (JSON.stringify(scope) !== JSON.stringify(practiceKey())) throw Error("Course changed. Reopen Practice.")
      return readJson<T>(
        await instructorApiFetch("/api/instructor/practice/" + resource + (params ? "?" + params : ""), {
          cache: "no-store",
          signal: AbortSignal.timeout(25000),
        }),
      )
    },
  })
}
export function validLimit(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 50
}
export function topicChange(
  topicName: string,
  session: string,
  current: { is_available: boolean; daily_limit: number },
) {
  return { topicName, session, isAvailable: !current.is_available, dailyLimit: current.daily_limit }
}
