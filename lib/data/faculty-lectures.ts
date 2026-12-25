"use client"
import { queryOptions } from "@tanstack/react-query"
import {
  buildInstructorApiHeaders,
  instructorApiFetch,
  usesInstructorScopedCourseApi,
} from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { readJson } from "@/lib/data/fetch-json"

export interface Lecture {
  id: number
  week: number
  title: string
  session: string | null
  description: string
  materials_url: string | null
  created_at: string
  session_access: string[] | null
  is_published: boolean
  pdf_url?: string | null
  original_file_url?: string | null
  original_file_type?: string | null
  content_mode?: string | null
  allow_download?: boolean
  views?: number
  comments?: number
  updated_at?: string
}
export function lectureKey() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-lectures",
    ...facultyOfferingsQuery().queryKey.slice(1),
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function lectureOptions() {
  const faculty = usesInstructorScopedCourseApi(),
    h = buildInstructorApiHeaders()
  const key = faculty
    ? lectureKey()
    : [
        "admin-lectures",
        typeof window === "undefined" ? null : sessionStorage.getItem("adminId"),
        h["x-course-id"],
      ]
  return queryOptions({
    queryKey: [...key, "library"],
    enabled: faculty ? !!(h["x-instructor-id"] && h["x-course-id"]) : !!key[1],
    staleTime: 90000,
    gcTime: 600000,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const res = faculty
        ? await instructorApiFetch("/api/instructor/lectures/library", { cache: "no-store" })
        : await fetch("/api/lectures", { cache: "no-store" })
      const result = await readJson<{ lectures: Lecture[] }>(res)
      if (!Array.isArray(result.lectures)) throw Error("Invalid lecture response.")
      return result.lectures
    },
  })
}
export function filterLectures(rows: Lecture[], search: string, session: string, week: string, status: string) {
  const term = search.trim().toLowerCase()
  return rows
    .filter((r) => {
      if (
        session !== "all" &&
        r.session !== session &&
        !(
          r.session_access?.includes(session) ||
          r.session_access?.includes("all") ||
          (!r.session && !r.session_access?.length)
        )
      )
        return false
      if (week !== "all" && r.week !== Number(week)) return false
      if (
        (status === "draft" && r.is_published) ||
        (status === "published" && !r.is_published) ||
        (status === "deck" && !r.pdf_url && !r.original_file_url)
      )
        return false
      return (
        !term ||
        [r.title, r.description, r.session, "week " + r.week, "lecture " + r.week].some((x) =>
          x?.toLowerCase().includes(term),
        )
      )
    })
    .sort((a, b) => a.week - b.week)
}

// A failed second step must never cause the form to create the same lecture again.
export async function finishLectureCreation(
  id: number,
  file: File | null,
  publish: boolean,
  download: boolean,
  upload: (id: number, file: File) => Promise<void>,
  headers: () => Record<string, string>,
) {
  try {
    if (file) await upload(id, file)
    if (download || (file && publish)) {
      const res = await instructorApiFetch("/api/instructor/lectures/" + id, {
        method: "PATCH",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify({ allow_download: download, ...(file ? { is_published: publish } : {}) }),
      })
      if (!res.ok) throw Error("Could not confirm publication or download settings.")
    }
    return null
  } catch (e) {
    return (
      (e instanceof Error ? e.message : "Could not complete setup.") +
      " Open the saved lecture to check the deck and settings before retrying."
    )
  }
}
