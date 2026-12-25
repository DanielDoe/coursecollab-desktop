export type PlaygroundLobbyCandidate = {
  id: number
  sessionCode: string
  selectedTopics: string[] | null
  allowedSessions: number[] | null
  isActive: boolean
  gameStarted: boolean
  courseId: number | null
  classmateWaitingCount: number
  viewerHasWaitingSeat: boolean
  viewerHasOtherAttempt: boolean
}

export type PlaygroundLobbyNotice = {
  sessionId: number
  sessionCode: string
  title: string
  classmateCount: number
  hasSeat: boolean
}

export type PlaygroundLobbyStudent = {
  sessionId: number | null
  courseId: number | null
}

export function playgroundLobbyDisplayTitle(
  topics: string[] | null | undefined,
  sessionCode: string,
): string {
  const list = topics ?? []
  const label = list.find((topic) => topic.includes("—") || topic.toLowerCase().includes("lecture"))
  const title = (label ?? list[0] ?? sessionCode).trim()
  return title || sessionCode
}

export function normalizePlaygroundAllowedSessionIds(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  const ids: number[] = []
  for (const entry of value) {
    const id = Number(entry)
    if (Number.isFinite(id) && id > 0) ids.push(Math.trunc(id))
  }
  return ids
}

/**
 * A lobby is visible only to the section it was opened for.
 * An empty allow-list stays inside that course. A listed section never crosses courses.
 */
export function playgroundLobbyVisibleToStudent(
  lobby: Pick<
    PlaygroundLobbyCandidate,
    "allowedSessions" | "courseId" | "isActive" | "gameStarted" | "viewerHasOtherAttempt"
  >,
  student: PlaygroundLobbyStudent,
): boolean {
  if (!lobby.isActive || lobby.gameStarted || lobby.viewerHasOtherAttempt) return false
  const studentSessionId =
    student.sessionId == null ? null : Math.trunc(Number(student.sessionId))
  if (studentSessionId == null || !Number.isFinite(studentSessionId) || studentSessionId <= 0) {
    return false
  }

  const lobbyCourseId = lobby.courseId == null ? null : Math.trunc(Number(lobby.courseId))
  const studentCourseId = student.courseId == null ? null : Math.trunc(Number(student.courseId))
  if (lobbyCourseId != null && studentCourseId != null && lobbyCourseId !== studentCourseId) {
    return false
  }

  const allowed = normalizePlaygroundAllowedSessionIds(lobby.allowedSessions)
  if (lobbyCourseId == null || studentCourseId == null) {
    return allowed.includes(studentSessionId)
  }
  if (allowed.length === 0) return true
  return allowed.includes(studentSessionId)
}

export function playgroundLobbyWaitingCopy(classmateCount: number): string {
  const count = Math.max(0, Math.trunc(Number(classmateCount)) || 0)
  if (count === 0) return "No classmates are waiting yet"
  if (count === 1) return "1 classmate is already waiting"
  return `${count} classmates are already waiting`
}

export function playgroundLobbyActionLabel(hasSeat: boolean): "Join" | "Open lobby" {
  return hasSeat ? "Open lobby" : "Join"
}

/** Hide the notice while the student is already in the waiting room or the game. */
export function playgroundLobbyNoticeVisible(presentInSession: boolean): boolean {
  return !presentInSession
}

/** First join spends one credit. Returning to a waiting-room seat does not. */
export function playgroundNoticeJoinChargesCredit(hasWaitingSeat: boolean): boolean {
  return !hasWaitingSeat
}

export function selectPlaygroundLobbyNotices(
  rows: PlaygroundLobbyCandidate[],
  student: PlaygroundLobbyStudent,
): PlaygroundLobbyNotice[] {
  const notices: PlaygroundLobbyNotice[] = []
  for (const row of rows) {
    if (!playgroundLobbyVisibleToStudent(row, student)) continue
    notices.push({
      sessionId: row.id,
      sessionCode: row.sessionCode,
      title: playgroundLobbyDisplayTitle(row.selectedTopics, row.sessionCode),
      classmateCount: Math.max(0, Math.trunc(Number(row.classmateWaitingCount)) || 0),
      hasSeat: row.viewerHasWaitingSeat === true,
    })
  }
  return notices
}
