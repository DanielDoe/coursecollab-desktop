"use client"
import { queryOptions, type QueryClient } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { readJson } from "@/lib/data/fetch-json"
import type { CourseDigitalNote } from "@/lib/course-digital-notes"
export type Summary = Pick<
  CourseDigitalNote,
  "id" | "title" | "topic" | "session" | "updatedAt" | "isPublished"
> & { excerpt: string; hasInk: boolean }
export function noteScope() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-course-notes",
    // Session refresh rotates loginTime without switching the faculty account.
    ...facultyOfferingsQuery().queryKey.slice(1, 4),
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function noteQuery<T>(path: string) {
  const scope = noteScope(),
    headers = buildInstructorApiHeaders()
  return queryOptions({
    queryKey: [...scope, path],
    enabled: Boolean(headers["x-course-id"] && headers["x-instructor-id"]),
    staleTime: path.startsWith("?") ? 90000 : 45000,
    gcTime: 300000,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async ({ signal }) => {
      if (JSON.stringify(scope) !== JSON.stringify(noteScope())) throw Error("Course changed")
      return readJson<T>(
        await instructorApiFetch("/api/instructor/course-notes" + path, { signal, cache: "no-store" }),
      )
    },
  })
}
export const noteDetail = (id: number, version: string) =>
  noteQuery<{ note: CourseDigitalNote }>("/" + id + "?v=" + encodeURIComponent(version))
export const notesLibrary = () =>
  noteQuery<{ notes: Summary[]; canManage: boolean; canAnalyze: boolean; session: string }>("?summary=1")
export async function changeNote(
  qc: QueryClient,
  scope: ReturnType<typeof noteScope>,
  path: string,
  method: string,
  body?: unknown,
) {
  if (JSON.stringify(scope) !== JSON.stringify(noteScope())) throw Error("Reopen the current course.")
  const result = await readJson<{ note?: CourseDigitalNote }>(
    await instructorApiFetch("/api/instructor/course-notes" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  )
  await Promise.all([
    qc.invalidateQueries({ queryKey: scope.slice(0, -3) }),
    qc.invalidateQueries({
      queryKey: ["faculty-module-activity"],
      predicate: (q) => q.queryKey.at(-1) === "notes",
    }),
  ])
  return result
}
