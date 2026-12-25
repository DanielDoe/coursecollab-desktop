import { formatElegScopedText, resolveElegCatalogDigits } from "@/lib/lecture-index-label"

export const ANNOUNCEMENT_STUDENT_LOCKED_MESSAGE =
  "This announcement is locked until your instructor unlocks it in class. You can see the title now; content and files will appear after it is unlocked."

export function isAnnouncementStudentContentLocked(row: {
  student_content_locked?: boolean | null
}): boolean {
  return row.student_content_locked === true
}

export const ANNOUNCEMENT_LOCKED_AI_SUMMARY =
  "AI summary will appear after your instructor unlocks this announcement in class."

/** Strip body, attachment URLs, and interactions for student-facing API responses. */
export function redactAnnouncementForStudent<T extends Record<string, unknown>>(announcement: T): T {
  if (!isAnnouncementStudentContentLocked(announcement)) {
    return { ...announcement, student_content_locked: false } as T
  }

  const attachments = Array.isArray(announcement.attachments) ? announcement.attachments : []
  return {
    ...announcement,
    student_content_locked: true,
    content: ANNOUNCEMENT_STUDENT_LOCKED_MESSAGE,
    ai_summary: ANNOUNCEMENT_LOCKED_AI_SUMMARY,
    attachments: [],
    attachment_count: attachments.length,
    allow_reactions: false,
    allow_comments: false,
  } as T
}

function scopeElegFields<T extends Record<string, unknown>>(
  row: T,
  scopeCourseCode?: string | null,
): T {
  if (!scopeCourseCode || !resolveElegCatalogDigits(scopeCourseCode)) return row
  const next = { ...row }
  const fields: Record<string, unknown> = next
  if (typeof next.title === "string") {
    fields.title = formatElegScopedText(next.title, scopeCourseCode)
  }
  if (typeof next.content === "string") {
    fields.content = formatElegScopedText(next.content, scopeCourseCode)
  }
  if (typeof next.ai_summary === "string") {
    fields.ai_summary = formatElegScopedText(next.ai_summary, scopeCourseCode)
  }
  return next as T
}

/** Redact locked content, then rewrite ELEG 130X → 1301/1304 for the student's catalog. */
export function finalizeAnnouncementForStudent<T extends Record<string, unknown>>(
  announcement: T,
  options?: { scopeCourseCode?: string | null },
): T {
  return scopeElegFields(redactAnnouncementForStudent(announcement), options?.scopeCourseCode)
}
