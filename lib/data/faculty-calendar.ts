"use client"
import { queryOptions } from "@tanstack/react-query"
import { format } from "date-fns"
import { fromZonedTime, toZonedTime } from "date-fns-tz"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "./faculty-offerings"
import type { InstructorCalendarPayload, InstructorCalendarView } from "@/lib/calendar/instructor-calendar-events"

export const zone = "America/Chicago"
export const campusNow = () => toZonedTime(new Date(), zone)
export const scopeKey = "cc.faculty.calendar.scope"
export function storedScope(): InstructorCalendarView {
  try {
    return localStorage.getItem(scopeKey) === "selected" ? "selected" : "all"
  } catch {
    return "all"
  }
}

export function calendarQuery(date = campusNow(), scope = storedScope(), source = "local") {
  const headers = buildInstructorApiHeaders()
  const actor = facultyOfferingsQuery().queryKey.slice(1)
  const year = date.getFullYear(),
    month = date.getMonth()
  const start = new Date(year, month, 1)
  start.setDate(1 - start.getDay())
  const end = new Date(year, month + 2, 0, 23, 59, 59, 999)
  const canvas = source !== "local"
  const params = new URLSearchParams({
    scope,
    startDate: canvas ? format(start, "yyyy-MM-dd") : fromZonedTime(start, zone).toISOString(),
    endDate: canvas ? format(end, "yyyy-MM-dd") : fromZonedTime(end, zone).toISOString(),
  })
  if (canvas && source !== "linked") params.set("preview", source)
  return queryOptions({
    queryKey: [
      "faculty-calendar",
      ...actor,
      headers["x-academic-term-id"],
      headers["x-course-id"],
      headers["x-session-id"],
      headers["x-session-code"],
      scope,
      year,
      month,
      source,
    ],
    enabled: Boolean(actor[0] && headers["x-course-id"]),
    gcTime: 600000,
    staleTime: 90000,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }): Promise<InstructorCalendarPayload & { linkedCount?: number }> => {
      const res = await instructorApiFetch(
        "/api/instructor/calendar" + (canvas ? "/ecourses" : "") + "?" + params,
        { signal, cache: "no-store" },
      )
      if (!res.ok) throw Error("Calendar unavailable")
      const data = await res.json()
      if (!Array.isArray(data.events)) throw Error("Invalid calendar")
      return data
    },
  })
}
export function previewCoursesQuery() {
  return queryOptions({
    queryKey: ["faculty-calendar", "preview", ...facultyOfferingsQuery().queryKey.slice(1)],
    staleTime: 180000,
    gcTime: 300000,
    retry: false,
    queryFn: async ({ signal }): Promise<{ canvasCourseId: number; name: string; termName: string }[]> => {
      const res = await instructorApiFetch("/api/instructor/canvas/courses", { signal, cache: "no-store" })
      if (!res.ok) throw Error("Check your eCourses connection.")
      return (await res.json()).courses
    },
  })
}
