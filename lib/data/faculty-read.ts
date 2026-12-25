"use client"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "./faculty-offerings"
import { readJson } from "./fetch-json"
export function facultyReadScope(module: string) {
  const h = buildInstructorApiHeaders()
  return [
    module,
    ...facultyOfferingsQuery().queryKey.slice(1),
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function facultyReadQuery<T>(module: string, path: string, ttl = 30000, enabled = true) {
  const scope = facultyReadScope(module),
    h = buildInstructorApiHeaders()
  return {
    queryKey: [...scope, path],
    enabled:
      enabled &&
      !!h["x-instructor-id"] &&
      (module === "faculty-exchange" ||
        module === "faculty-camp" ||
        module === "faculty-campers" ||
        !!h["x-course-id"]),
    staleTime: ttl,
    gcTime: 120000,
    retry: (failures: number, error: Error) => {
      const status = (error as { status?: number }).status
      return (
        failures === 0 &&
        (error instanceof TypeError ||
          error.name === "TimeoutError" ||
          status === 502 ||
          status === 503 ||
          status === 504 ||
          status === 500)
      )
    },
    retryDelay: 600,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      if (JSON.stringify(scope) !== JSON.stringify(facultyReadScope(module))) throw Error("The course changed.")
      return readJson<T>(
        await instructorApiFetch("/api/" + path, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
          cache: "no-store",
        }),
      )
    },
  }
}
