export type PlaygroundLeaderboardPollStatus = "waiting" | "playing" | "completed"

export function playgroundParticipantStatus(
  joinedAtQuestion: number,
  questionsAnswered: number,
  questionCount: number,
  completedAt: string | null | undefined,
): PlaygroundLeaderboardPollStatus {
  if (joinedAtQuestion < 0) return "waiting"
  if (completedAt || (questionCount > 0 && questionsAnswered >= questionCount)) return "completed"
  return "playing"
}

type PollEntry = { status?: PlaygroundLeaderboardPollStatus | string }
type PollStats = { waitingParticipants?: number; activeParticipants?: number } | null
type PollSession = { is_active?: boolean; game_started?: boolean; isActive?: boolean; gameStarted?: boolean } | null

/** True while scores may still change; false when the board is finalized. */
export function playgroundLeaderboardShouldPoll(
  entries: PollEntry[],
  stats?: PollStats,
  session?: PollSession,
): boolean {
  const sessionActive = session?.is_active ?? session?.isActive
  const gameStarted = session?.game_started ?? session?.gameStarted

  if (sessionActive === false) return false

  const hasWaiting =
    entries.some((entry) => entry.status === "waiting") || (stats?.waitingParticipants ?? 0) > 0
  const hasPlaying = entries.some((entry) => entry.status === "playing")

  if (hasWaiting || hasPlaying) return true

  if (entries.length === 0) return sessionActive === true || gameStarted === true

  return false
}

export function playgroundStudentLeaderboardFingerprint(
  entries: Array<{
    rank: number
    resultId?: number
    displayName: string
    score: number
    correctAnswers?: number
    questionsAnswered?: number
    status?: string
  }>,
): string {
  return entries
    .map((entry) =>
      [
        entry.resultId ?? 0,
        entry.rank,
        entry.displayName,
        entry.score,
        entry.correctAnswers ?? 0,
        entry.questionsAnswered ?? 0,
        entry.status ?? "",
      ].join(":"),
    )
    .join("|")
}

type InstructorLeaderboardEntry = {
  resultId: number
  rank: number | null
  score: number
  questionsAnswered: number
  correctAnswers: number
  status: string
  displayName: string
  studentName: string
}

type StatsSlice = {
  uniqueStudents?: number
  waitingParticipants?: number
  avgScore?: number
  maxScore?: number
} | null

type RankedSessionCounts = {
  ranked_student_count?: number | string | null
  participant_count?: number | string | null
  waiting_count?: number | string | null
}

function asCount(value: number | string | null | undefined): number {
  const n = Number(value ?? 0)
  return Number.isFinite(n) ? Math.max(0, n) : 0
}

/** Students who joined and played (not waiting-room only). */
export function playgroundRankedStudentCount(session: RankedSessionCounts): number {
  if (session.ranked_student_count != null && session.ranked_student_count !== "") {
    return asCount(session.ranked_student_count)
  }
  return Math.max(0, asCount(session.participant_count) - asCount(session.waiting_count))
}

export function playgroundSessionHasLeaderboard(session: RankedSessionCounts): boolean {
  return playgroundRankedStudentCount(session) > 0
}

export function pickDefaultPlaygroundLeaderboardSessionId<T extends RankedSessionCounts & { id: number }>(
  sessions: T[],
  currentId?: string | null,
): string | null {
  if (sessions.length === 0) return null
  if (currentId && sessions.some((session) => session.id.toString() === currentId)) return currentId
  const withRankings = sessions.find((session) => playgroundSessionHasLeaderboard(session))
  return String((withRankings ?? sessions[0]).id)
}

export function playgroundLeaderboardFingerprint(
  entries: InstructorLeaderboardEntry[],
  stats: StatsSlice,
): string {
  const entrySlice = entries.map((entry) =>
    [
      entry.resultId,
      entry.rank,
      entry.score,
      entry.questionsAnswered,
      entry.correctAnswers,
      entry.status,
      entry.displayName || entry.studentName,
    ].join(":"),
  )
  const statsSlice = stats
    ? [
        stats.uniqueStudents ?? 0,
        stats.waitingParticipants ?? 0,
        stats.avgScore ?? 0,
        stats.maxScore ?? 0,
      ].join(":")
    : ""
  return `${entrySlice.join("|")}#${statsSlice}`
}
