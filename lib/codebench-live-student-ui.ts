import { isAnyCodebenchBoilerplate, isCodebenchBoilerplate, normalizeCodebenchLanguageId } from "@/lib/codebench-languages"
import type { StudentLiveClassroomSession } from "@/lib/codebench-live-classroom-types"

/** Ignore empty/partial live-session polls right after join. */
export const LIVE_JOIN_GRACE_MS = 20_000

/** Consecutive polls that must omit the assignment before we treat the session as ended. */
export const LIVE_SESSION_END_CONFIRM_MISSES = 2

export function assignmentHasOpenLiveSession(
  sessions: StudentLiveClassroomSession[],
  assignmentId: string | number | null | undefined,
): boolean {
  const id = String(assignmentId ?? "").trim()
  if (!id) return false
  return sessions.some((session) => String(session.assignmentId) === id)
}

/**
 * When the instructor closes one live assignment and opens another, the editor
 * should follow the newest open session instead of dropping the student.
 *
 * Follow as soon as the list shows a different open session.
 * Join grace and the two-miss confirm are for an empty poll. They must not
 * keep the editor posting to a closed assignment while the next one is already open.
 */
export function openReplacementLiveSession<T extends { assignmentId: number; startedAt: string }>(input: {
  isJoined: boolean
  listSupported: boolean | null
  loading: boolean
  assignmentId: string | number | null | undefined
  sessions: T[]
}): T | null {
  if (!input.isJoined || input.listSupported !== true || input.loading) return null
  if (!String(input.assignmentId ?? "").trim()) return null
  if (assignmentHasOpenLiveSession(input.sessions, input.assignmentId)) return null
  return replacementLiveSession(input.sessions, input.assignmentId)
}

export type LiveAssignmentPinUpdate = {
  assignmentId: string
  restartGrace: boolean
  enableSharing: boolean
}

/**
 * The parent assignment id is re-read on every live-session poll.
 * Restarting join grace on each poll holds the 20s window open forever, so the
 * editor never treats the classroom as ended and keeps streaming the old file.
 * A closed pin follows the open session instead of pulling the editor back.
 */
export function liveAssignmentPinUpdate(input: {
  pinChanged: boolean
  pinnedAssignmentId: string
  currentAssignmentId: string
  listSettled: boolean
  listSupported: boolean | null
  allowFollow: boolean
  sessions: { assignmentId: number; startedAt: string }[]
}): LiveAssignmentPinUpdate | null {
  const pinned = input.pinnedAssignmentId.trim()
  if (!pinned) return null
  const current = String(input.currentAssignmentId ?? "").trim()
  const listReady = input.listSettled && input.listSupported === true
  const pinnedOpen = assignmentHasOpenLiveSession(input.sessions, pinned)
  const replacement =
    input.allowFollow && listReady && !pinnedOpen
      ? replacementLiveSession(input.sessions, pinned)
      : null

  if (replacement && String(replacement.assignmentId) !== current) {
    return {
      assignmentId: String(replacement.assignmentId),
      restartGrace: true,
      enableSharing: true,
    }
  }
  if (replacement) return null

  if (!input.pinChanged) {
    if (listReady && pinnedOpen && current === pinned) {
      return { assignmentId: pinned, restartGrace: false, enableSharing: true }
    }
    return null
  }

  return {
    assignmentId: pinned,
    restartGrace: true,
    enableSharing: input.listSettled && (input.listSupported !== true || pinnedOpen),
  }
}

export function replacementLiveSession<T extends { assignmentId: number; startedAt: string }>(
  sessions: T[],
  currentAssignmentId: string | number | null | undefined,
): T | null {
  const current = String(currentAssignmentId ?? "").trim()
  let latest: T | null = null
  let latestMs = Number.NEGATIVE_INFINITY
  for (const session of sessions) {
    if (String(session.assignmentId) === current) continue
    const startedMs = Date.parse(session.startedAt)
    const ms = Number.isFinite(startedMs) ? startedMs : 0
    if (!latest || ms > latestMs) {
      latest = session
      latestMs = ms
    }
  }
  return latest
}

/** Whether the student editor should stream keystrokes for live classroom. */
export function studentLiveSnapshotShouldRun(input: {
  liveSharing: boolean
  studentId: string | null
  classroomSubmissionId: string
  listSupported: boolean | null
  sessions: StudentLiveClassroomSession[]
  joinGraceUntilMs?: number
}): boolean {
  if (!input.liveSharing || !input.studentId || !input.classroomSubmissionId) return false
  // Keep streaming for the whole join. The live-sessions list can omit an open
  // assignment (alias/section timing), and the POST is already server-gated (410).
  // Session-ended detection lives in shouldTreatLiveSessionAsEnded, not here.
  return true
}

export function editorLooksLikeStudentWork(code: string, languageId: string): boolean {
  const trimmed = code.trim()
  if (!trimmed) return false
  if (isAnyCodebenchBoilerplate(code)) return false
  return !isCodebenchBoilerplate(code, normalizeCodebenchLanguageId(languageId))
}

/**
 * Don't let empty/boilerplate React state (or a failed restore) wipe typed work.
 * Real instructor pushes still apply because they look like student-authored code.
 */
export function shouldReplaceLiveEditorBuffer(
  localCode: string,
  incomingCode: string,
  languageId: string,
): boolean {
  if (localCode === incomingCode) return false
  if (!incomingCode.trim()) return false
  if (editorLooksLikeStudentWork(localCode, languageId) && !editorLooksLikeStudentWork(incomingCode, languageId)) {
    return false
  }
  return true
}

/** Restore a saved snapshot only when the local buffer is still empty/template. */
export function shouldRestoreLiveStudentCode(
  localCode: string,
  savedCode: string,
  languageId: string,
  localIsOtherAssignment = false,
): boolean {
  if (!savedCode.trim()) return false
  if (localCode === savedCode) return false
  if (localIsOtherAssignment) return true
  if (editorLooksLikeStudentWork(localCode, languageId)) return false
  return true
}

export function shouldTreatLiveSessionAsEnded(input: {
  isJoined: boolean
  listSupported: boolean | null
  loading: boolean
  joinGraceUntilMs: number
  assignmentId: string | number | null | undefined
  sessions: StudentLiveClassroomSession[]
  missCount: number
  now?: number
}): { ended: boolean; nextMissCount: number } {
  if (!input.isJoined || input.listSupported !== true || input.loading) {
    return { ended: false, nextMissCount: 0 }
  }
  const now = input.now ?? Date.now()
  if (now < input.joinGraceUntilMs) {
    return { ended: false, nextMissCount: 0 }
  }
  if (!String(input.assignmentId ?? "").trim()) {
    return { ended: false, nextMissCount: 0 }
  }
  if (assignmentHasOpenLiveSession(input.sessions, input.assignmentId)) {
    return { ended: false, nextMissCount: 0 }
  }
  const nextMissCount = input.missCount + 1
  return {
    ended: nextMissCount >= LIVE_SESSION_END_CONFIRM_MISSES,
    nextMissCount,
  }
}

export function studentEditorAssignmentId(
  practiceAssignmentId: string | null | undefined,
  liveJoinAssignmentId: string | null | undefined,
): string | null {
  const practice = String(practiceAssignmentId ?? "").trim()
  if (practice) return practice
  const live = String(liveJoinAssignmentId ?? "").trim()
  return live || null
}

/** Bind live sharing only when the editor is actually on the joined assignment. */
export function liveJoinShouldBindEditor(
  practiceAssignmentId: string | null | undefined,
  liveJoinAssignmentId: string | null | undefined,
): boolean {
  const live = String(liveJoinAssignmentId ?? "").trim()
  if (!live) return false
  const practice = String(practiceAssignmentId ?? "").trim()
  return !practice || practice === live
}
