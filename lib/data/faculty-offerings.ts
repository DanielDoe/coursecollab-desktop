"use client"

import { queryOptions, type QueryClient } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import type { FacultyCourseOffering } from "@/lib/faculty-course-offerings-shared"

export const OFFERINGS_CHANGED = "faculty-offerings-changed"

export function facultyOfferingsQuery() {
  const headers = buildInstructorApiHeaders()
  let session: Record<string, unknown> = {}
  try {
    session = JSON.parse(localStorage.getItem("instructorSession") || "{}")
  } catch {
    /* signed out */
  }
  const actor = headers["x-instructor-id"]
  // This endpoint lists all sections available to the actor, independent of the active one.
  return queryOptions({
    queryKey: ["faculty-offerings", actor, headers["x-university-id"], session?.role, session?.loginTime],
    enabled: Boolean(actor),
    staleTime: 60_000,
    gcTime: 300_000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!actor) throw new Error("Sign in to load courses.")
      const response = await instructorApiFetch("/api/instructor/courses", { signal, cache: "no-store" })
      if (!response.ok) throw new Error("Could not load your courses.")
      const data = await response.json()
      const offerings = data.offerings ?? data.courses
      if (!Array.isArray(offerings)) throw new Error("Invalid course list.")
      return {
        offerings: offerings as FacultyCourseOffering[],
        activeTerm: data.activeTerm as { label: string } | null,
      }
    },
  })
}

export function refreshFacultyOfferings(client: QueryClient) {
  const { queryKey } = facultyOfferingsQuery()
  void client.invalidateQueries({ queryKey: ["faculty-terms", ...queryKey.slice(1)] })
  void client.invalidateQueries({ queryKey: ["faculty-calendar"] })
  void client.cancelQueries({ queryKey })
  void client.invalidateQueries({ queryKey })
  window.dispatchEvent(new Event(OFFERINGS_CHANGED))
}
