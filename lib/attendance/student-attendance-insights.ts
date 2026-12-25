import { isAttendedAttendanceStatus, isMissedAttendanceStatus } from "../attendance-status"

/** Common syllabus attendance floor — used for student-facing goal copy. */
export const DEFAULT_ATTENDANCE_GOAL_PCT = 90

export type AttendanceGoalInsight = {
  goalPct: number
  currentPct: number
  met: boolean
  sessionsNeeded: number
  message: string
}

export type WeekDayStatus = "present" | "absent" | "none"

export function sessionsNeededForGoal(
  attended: number,
  scoredSessions: number,
  goalPct: number = DEFAULT_ATTENDANCE_GOAL_PCT,
): number {
  if (scoredSessions <= 0) return 0
  const goal = goalPct / 100
  const current = attended / scoredSessions
  if (current >= goal) return 0
  const needed = (goalPct * scoredSessions - 100 * attended) / (100 - goalPct)
  return Math.ceil(Math.max(0, needed))
}

export function buildAttendanceGoalInsight(
  attended: number,
  scoredSessions: number,
  goalPct: number = DEFAULT_ATTENDANCE_GOAL_PCT,
): AttendanceGoalInsight {
  const currentPct = scoredSessions > 0 ? (attended / scoredSessions) * 100 : 0
  const sessionsNeeded = sessionsNeededForGoal(attended, scoredSessions, goalPct)
  const met = sessionsNeeded === 0 && scoredSessions > 0

  let message = "Mark your first session to start tracking toward your goal."
  if (scoredSessions > 0 && met) {
    message = `You're at or above ${goalPct}% — keep your streak alive.`
  } else if (scoredSessions > 0 && sessionsNeeded === 1) {
    message = `Attend your next class to reach ${goalPct}%.`
  } else if (scoredSessions > 0 && sessionsNeeded > 1) {
    message = `You attended ${attended} of ${scoredSessions} scored sessions. Check the session log for missed classes.`
  } else if (scoredSessions > 0) {
    message = `You're at ${currentPct.toFixed(1)}% — every check-in counts.`
  }

  return { goalPct, currentPct, met, sessionsNeeded, message }
}

export function projectRateIfPresent(
  attended: number,
  scoredSessions: number,
  extraPresent: number,
): number {
  if (scoredSessions + extraPresent <= 0) return 0
  return ((attended + extraPresent) / (scoredSessions + extraPresent)) * 100
}

export function nextStreakMilestone(current: number): { target: number; remaining: number } | null {
  const milestones = [3, 5, 10, 15, 20]
  const target = milestones.find((m) => m > current)
  if (!target) return null
  return { target, remaining: target - current }
}

export function buildRecentWeekStrip(
  records: { startTime: string; status: string }[],
  days = 5,
): { label: string; status: WeekDayStatus }[] {
  const dates = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Chicago" })
  const byDay = new Map<string, WeekDayStatus>()
  for (const { startTime, status } of records) {
    const time = new Date(startTime)
    if (!Number.isFinite(time.getTime())) continue
    const key = dates.format(time)
    if (isAttendedAttendanceStatus(status)) byDay.set(key, "present")
    else if (isMissedAttendanceStatus(status) && !byDay.has(key)) byDay.set(key, "absent")
  }
  return [...byDay.keys()].sort().slice(-days).map(key => ({
    label: key.slice(5).replace("-", "/"),
    status: byDay.get(key)!,
  }))
}

export function rankClimbHint(
  rank: number,
  totalPoints: number,
  leaderboard: { rank?: number; total_points?: number; totalPoints?: number }[],
): string | null {
  if (rank <= 1) return "You're at the top — defend your spot."
  const above = leaderboard.find((e) => Number(e.rank) === rank - 1)
  if (!above) return null
  const abovePts = Number(above.total_points ?? above.totalPoints) || 0
  const gap = abovePts - totalPoints
  if (gap <= 0) return "You're closing in on the next rank."
  return `${gap} pt${gap === 1 ? "" : "s"} to reach #${rank - 1}.`
}
