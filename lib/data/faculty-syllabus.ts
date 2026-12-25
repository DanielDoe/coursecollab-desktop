"use client"
import { queryOptions } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { readJson } from "@/lib/data/fetch-json"
import type { CourseSyllabus } from "@/lib/syllabus/types"
import type { SyllabusCourseInfo } from "@/lib/syllabus/syllabus-course-info"
export type FacultySyllabusData = {
  syllabus: CourseSyllabus
  courseInfo: SyllabusCourseInfo | null
  canEdit: boolean
}
export function syllabusQuery() {
  const h = buildInstructorApiHeaders(),
    courseId = Number(h["x-course-id"])
  const queryKey = [
    "faculty-syllabus",
    ...facultyOfferingsQuery().queryKey.slice(1),
    courseId,
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
  return queryOptions({
    queryKey,
    enabled: Boolean(h["x-instructor-id"] && courseId),
    staleTime: 120000,
    gcTime: 600000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => {
      // Allow the same in-flight request to survive React's development remount.
      const res = await instructorApiFetch("/api/instructor/syllabus", { cache: "no-store" })
      const data = await readJson<FacultySyllabusData>(res)
      if (
        Number(data.syllabus?.courseId) !== courseId ||
        (data.syllabus.sessionId != null && String(data.syllabus.sessionId) !== h["x-session-id"])
      )
        throw Error("Syllabus course changed.")
      return data
    },
  })
}
