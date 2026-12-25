import { getStudentAuthHeaders, studentApiFetch } from "@/lib/auth"
import { readJson } from "@/lib/data/fetch-json"
import type { CourseDigitalNote } from "@/lib/course-digital-notes"
import type { FlashcardDeck } from "@/lib/flashcards-types"
import type { StudentDigitalNote } from "@/lib/student-digital-notes"

import type { ProgressReviewSections } from "@/lib/midterm-progress-review/types"
import type { ProgressReviewGradebook } from "@/lib/midterm-progress-review/adjust-gradebook-for-review"
import { queryKeys } from "@/lib/data/query-keys"
import type { ClientScope } from "@/lib/data/types"

export type ReviewPayload = {
  id: number
  reviewPeriod: string
  asOfDate: string | null
  sections: ProgressReviewSections | null
  contentMarkdown: string | null
  progressData: {
    gradebook?: ProgressReviewGradebook | null
    student?: { fullName: string }
    courseCode?: string | null
  } | null
  createdAt: string
}

export function progressReviewOptions(scope: ClientScope) {
  return {
    queryKey: [...queryKeys.scope(scope), "student", "progress-review"] as const,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    retry: false,
    queryFn: async () => {
      const response = await studentApiFetch("/api/student/progress-review?studentId=" + encodeURIComponent(scope.userId ?? ""), {
        cache: "no-store", signal: AbortSignal.timeout(18000),
      })
      const data = await readJson<{success: boolean; review: ReviewPayload | null}>(response)
      if (!data.success || data.review === undefined) throw new Error("Review unavailable")
      return data.review
    },
  }
}

export type StudentAnnouncement = {
  allow_reactions?: boolean
  allow_comments?: boolean
  ai_summary?: string | null
  id: number
  title: string
  content: string
  author_name?: string
  pinned: boolean
  views_count: number
  reactions_count: number
  reactions_breakdown?: Record<string, number>
  created_at: string
  updated_at: string
  attachments?: Array<{ name: string; url: string; type: string }>
  priority?: "urgent" | "important" | "normal"
  type?: string
  category?: string
  comments_count?: number
  is_read?: boolean
  viewed_by_me?: boolean
  my_reaction?: string | null
  student_content_locked?: boolean
  attachment_count?: number
}

export type StudentLectureRow = {
  id: number
  week: number
  title: string
  session: string
  description: string
  materials_url: string | null
  created_at: string
  status?: string
  progress_percentage?: number
  last_accessed?: string | null
  [key: string]: unknown
}

function withRefresh(init: RequestInit, refresh: boolean): RequestInit {
  return refresh ? { ...init, cache: "reload" } : init
}

export async function fetchStudentNotes(refresh = false): Promise<StudentDigitalNote[]> {
  const res = await studentApiFetch("/api/student/digital-notes", withRefresh({
    headers: getStudentAuthHeaders(), signal: AbortSignal.timeout(12_000),
  }, refresh))
  const data = await readJson<{ notes?: StudentDigitalNote[] }>(res)
  return data.notes ?? []
}

export async function fetchStudentCourseNotes(refresh = false): Promise<CourseDigitalNote[]> {
  const res = await studentApiFetch("/api/student/course-notes", withRefresh({
    headers: getStudentAuthHeaders(), signal: AbortSignal.timeout(12_000),
  }, refresh))
  const data = await readJson<{ notes?: CourseDigitalNote[] }>(res)
  return data.notes ?? []
}

export async function fetchStudentFlashcards(practiceHub = false, refresh = false): Promise<{
  courseDecks: FlashcardDeck[]
  myDecks: FlashcardDeck[]
}> {
  const qs = practiceHub ? "?summary=true&practiceHub=true" : "?summary=true"
  const res = await studentApiFetch(`/api/student/flashcards/decks${qs}`, withRefresh({
    signal: AbortSignal.timeout(18000), cache: "no-store",
    headers: getStudentAuthHeaders(),
  }, refresh))
  const data = await readJson<{ courseDecks?: FlashcardDeck[]; myDecks?: FlashcardDeck[] }>(res)
  return {
    courseDecks: data.courseDecks ?? [],
    myDecks: data.myDecks ?? [],
  }
}

export function normalizeStudentAnnouncement(ann: StudentAnnouncement): StudentAnnouncement {
  return {
    ...ann,
    attachments: Array.isArray(ann.attachments) ? ann.attachments : [],
    views_count: Number(ann.views_count ?? 0),
    reactions_count: Number(ann.reactions_count ?? 0),
    category: ann.category || ann.type || "General",
    comments_count: Number(ann.comments_count ?? 0),
    is_read: ann.viewed_by_me ?? ann.is_read ?? false,
  }
}

export async function fetchStudentAnnouncements(studentId: string, refresh = false): Promise<StudentAnnouncement[]> {
  const res = await studentApiFetch(
    `/api/announcements?studentId=${encodeURIComponent(studentId)}`,
    { cache: refresh ? "reload" : "no-store", signal: AbortSignal.timeout(18000) },
  )
  const data = await readJson<{ announcements?: StudentAnnouncement[] }>(res)
  if (!Array.isArray(data.announcements)) throw new Error("Announcements unavailable")
  return data.announcements.map(normalizeStudentAnnouncement)
}

export async function fetchStudentLectures(studentId: string, refresh = false): Promise<StudentLectureRow[]> {
  const res = await studentApiFetch(
    `/api/student/lectures?view=summary&studentId=${encodeURIComponent(studentId)}`,
    withRefresh({ headers: getStudentAuthHeaders(), signal: AbortSignal.timeout(12_000) }, refresh),
  )
  const data = await readJson<{ lectures?: StudentLectureRow[] }>(res)
  return data.lectures ?? []
}

export async function fetchStudentLectureBookmarks(studentId: string, refresh = false): Promise<number[]> {
  const res = await studentApiFetch(
    `/api/lectures/bookmarks?studentId=${encodeURIComponent(studentId)}`,
    withRefresh({ headers: getStudentAuthHeaders(), signal: AbortSignal.timeout(12_000) }, refresh),
  )
  const data = await readJson<Array<{ lecture_id: number }> | { bookmarks?: Array<{ lecture_id: number }> }>(res)
  const rows = Array.isArray(data) ? data : data.bookmarks ?? []
  return rows.map((row) => Number(row.lecture_id))
}

export async function fetchStudentLectureReminders(studentId: string, refresh = false): Promise<number[]> {
  const res = await studentApiFetch(
    `/api/lectures/reminders?studentId=${encodeURIComponent(studentId)}`,
    withRefresh({ headers: getStudentAuthHeaders(), signal: AbortSignal.timeout(12_000) }, refresh),
  )
  const data = await readJson<Array<{ lecture_id: number }> | { reminders?: Array<{ lecture_id: number }> }>(res)
  const rows = Array.isArray(data) ? data : data.reminders ?? []
  return rows.map((row) => Number(row.lecture_id))
}
