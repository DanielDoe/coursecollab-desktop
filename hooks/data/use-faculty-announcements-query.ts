"use client"

import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { queryKeys } from "@/lib/data/query-keys"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { readJson } from "@/lib/data/fetch-json"
import { fetchFacultyAnnouncements, type FacultyAnnouncement } from "@/lib/data/resources/faculty-reads"

export function announcementScope() {
  const h = buildInstructorApiHeaders()
  const userId = h["x-instructor-id"],
    courseId = h["x-course-id"],
    section = h["x-session-code"] || null
  const key = [
    ...queryKeys.faculty.announcements({ role: "faculty", userId, courseId: Number(courseId), section }, userId),
    ...facultyOfferingsQuery().queryKey.slice(2),
    h["x-academic-term-id"],
    h["x-session-id"],
  ]
  return { userId, courseId, section, key }
}
export type Scope = ReturnType<typeof announcementScope>
export function feedOptions(scope = announcementScope()) {
  return queryOptions({
    queryKey: [...scope.key, "feed"],
    queryFn: ({ signal }) => fetchFacultyAnnouncements(scope.userId, scope.courseId, signal),
    enabled: Boolean(scope.userId && scope.courseId),
    staleTime: 90000,
    gcTime: 600000,
    retry: false,
    refetchOnWindowFocus: true,
  })
}
type Change = { id: number; patch?: { pinned: boolean } | { student_content_locked: boolean } }
export function useFacultyAnnouncementsQuery(scope: Scope, selected?: FacultyAnnouncement) {
  const client = useQueryClient()
  const options = feedOptions(scope)
  const list = useQuery(options)
  const detail = useQuery({
    queryKey: [...scope.key, "post", selected?.id, selected?.updated_at],
    enabled: !!selected,
    staleTime: 90000,
    gcTime: 300000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const res = await instructorApiFetch("/api/announcements?postId=" + selected!.id, { signal, cache: "no-store" })
      const { announcement } = await readJson<{ announcement: FacultyAnnouncement }>(res)
      if (!announcement || Number(announcement.course_id) !== Number(scope.courseId))
        throw Error("This announcement is unavailable.")
      return announcement
    },
  })
  const invalidate = () => client.invalidateQueries({ queryKey: scope.key })
  const change = useMutation({
    mutationFn: async ({ id, patch }: Change) => {
      if (JSON.stringify(scope.key) !== JSON.stringify(announcementScope().key))
        throw Error("Course changed. Reopen this announcement.")
      const res = await instructorApiFetch(
        "/api/announcements/" + id,
        patch
          ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }
          : { method: "DELETE" },
      )
      return readJson(res)
    },
    onMutate: async ({ id, patch }) => {
      await client.cancelQueries({ queryKey: options.queryKey })
      const previous = client.getQueryData(options.queryKey)
      client.setQueryData(
        options.queryKey,
        previous?.flatMap((row) => (row.id !== id ? [row] : patch ? [{ ...row, ...patch }] : [])),
      )
      return { previous }
    },
    onError: (_error, _change, context) => {
      if (context?.previous) client.setQueryData(options.queryKey, context.previous)
    },
    onSuccess: () => {
      void invalidate()
    },
  })
  return { list, detail, change, invalidate }
}
