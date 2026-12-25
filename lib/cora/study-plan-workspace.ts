import type { CoraStudentContextPayload } from "@/lib/cora/fetch-student-context"
import { buildSessionPlan } from "@/lib/cora/learn-workspace"

export type StudyPlanStage = "coach" | "session" | "complete"

export type JourneyStepId = "lecture" | "practice" | "walkthrough" | "flashcards" | "quiz"

export type JourneyStep = {
  id: JourneyStepId
  title: string
  topic: string
  detail: string
  minutes: number
  progressLabel: string
  progressPct: number
  href?: string
  action?: "solve" | "learn" | "workspace"
}

export type PlanWhyItem = {
  id: string
  topic: string
  reason: string
  meta: string
}

export type DeadlineItem = {
  id: string
  label: string
  when: string
  days: number
  priority: "high" | "medium" | "low"
  note: string
}

export type PreparedResource = {
  id: string
  label: string
  meta: string
  ready: boolean
}

export type WeeklyGoal = {
  id: string
  label: string
  current: number
  target: number
  unit?: string
}

export type ScheduleDay = {
  id: string
  label: string
  focus: string
  minutes: number
  done: boolean
  isToday: boolean
  blocks?: Array<{ time: string; title: string }>
}

export type SessionDuration = {
  id: "15" | "30" | "45" | "60"
  minutes: number
  steps: string[]
}

function clamp(n: number, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, Math.round(n)))
}

function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return null
  const day = (dt: number) =>
    Date.parse(new Date(dt).toLocaleDateString("sv-SE", { timeZone: "America/Chicago" }) + "T00:00:00Z")
  return (day(t) - day(Date.now())) / 86400000
}

function formatDays(d: number): string {
  if (d <= 0) return "Today"
  if (d === 1) return "Tomorrow"
  return `${d} days`
}

export function greetingForNow(date = new Date()): "Good morning" | "Good afternoon" | "Good evening" {
  const h = Number(
    date.toLocaleString("en-US", { timeZone: "America/Chicago", hourCycle: "h23", hour: "2-digit" }),
  )
  if (h < 12) return "Good morning"
  if (h < 17) return "Good afternoon"
  return "Good evening"
}

export function deriveFocusTopics(ctx: CoraStudentContextPayload | null | undefined): string[] {
  const weak = ctx?.strugglingTopics || []
  const mastery = (ctx?.topicMastery || [])
    .filter((t) => Number(t.mastery) < 70)
    .sort((a, b) => Number(a.mastery) - Number(b.mastery))
    .map((t) => t.topic)
  const merged = [...new Set([...weak, ...mastery])].filter(Boolean)
  if (merged.length) return merged.slice(0, 3)
  return [ctx?.account?.courseTitle || "Course review"]
}

export function deriveEstimatedMinutes(topics: string[], upcomingCount: number): number {
  return clamp(35 + topics.length * 8 + Math.min(20, upcomingCount * 5), 25, 120)
}

export function deriveJourneySteps(topics: string[], ctx?: CoraStudentContextPayload | null): JourneyStep[] {
  const primary = topics[0] || "today's topic"
  const lectures = ctx?.summary
  const lecturePct =
    lectures && lectures.lecturesViewed
      ? clamp((lectures.lecturesCompleted / Math.max(1, lectures.lecturesViewed)) * 100)
      : 0
  const decks = ctx?.flashcardDecks || []
  const cards = Math.min(
    18,
    decks.reduce((n, d) => n + (d.cardCount || 0), 0),
  )

  return [
    {
      id: "lecture",
      title: "Review Lecture",
      topic: primary,
      detail: `${primary}`,
      minutes: 15,
      progressLabel: `${lecturePct}% complete`,
      progressPct: lecturePct,
      href: "/student/dashboard-v2/lectures",
    },
    {
      id: "practice",
      title: "Practice",
      topic: primary,
      detail: "5 adaptive problems",
      minutes: 15,
      progressLabel: "Not started",
      progressPct: 0,
      href: "/student/dashboard-v2/practice",
    },
    {
      id: "walkthrough",
      title: "AI Walkthrough",
      topic: primary,
      detail: "2 difficult problems",
      minutes: 12,
      progressLabel: "Not started",
      progressPct: 0,
      action: "solve",
    },
    {
      id: "flashcards",
      title: "Flashcards",
      topic: primary,
      detail: `${cards} cards`,
      minutes: 14,
      progressLabel: `${cards} cards ready`,
      progressPct: 0,
      href: "/student/dashboard-v2/flashcards",
    },
    {
      id: "quiz",
      title: "Mini Quiz",
      topic: primary,
      detail: "10 questions",
      minutes: 15,
      progressLabel: "Not started",
      progressPct: 0,
      href: "/student/dashboard-v2/practice",
    },
  ]
}

export function derivePlanWhy(
  ctx: CoraStudentContextPayload | null | undefined,
  topics: string[],
): PlanWhyItem[] {
  const masteryMap = new Map((ctx?.topicMastery || []).map((t) => [t.topic, clamp(Number(t.mastery) || 0)]))
  return topics.map((topic, i) => ({
    id: "focus-" + i,
    topic,
    reason: masteryMap.has(topic)
      ? "Review this topic and check your understanding."
      : "Suggested focus for this session.",
    meta: masteryMap.has(topic) ? String(masteryMap.get(topic)) + "% mastery" : "Practice suggestion",
  }))
}

export function deriveDeadlines(ctx: CoraStudentContextPayload | null | undefined): DeadlineItem[] {
  const upcoming = [...(ctx?.upcomingAssessments || [])]
    .filter((a) => daysUntil(a.dueDate) != null && new Date(a.dueDate!).getTime() > Date.now())
    .map((a) => {
      const d = daysUntil(a.dueDate)!
      const priority: DeadlineItem["priority"] = d <= 1 ? "high" : d <= 7 ? "medium" : "low"
      const note =
        priority === "high" ? "High priority" : priority === "medium" ? "Due this week" : "On the horizon"
      return {
        id: a.id,
        label: a.title || a.type,
        when: formatDays(d),
        days: d,
        priority,
        note,
      }
    })
    .sort((a, b) => a.days - b.days)
    .slice(0, 4)

  return upcoming
}

export function derivePreparedResources(topics: string[] = []): PreparedResource[] {
  return ["Study Notes", "Flashcards", "Practice Quiz", "Formula Sheet"].map((label) => ({
    id: label,
    label,
    meta: topics[0] || "Course review",
    ready: false,
  }))
}

export function deriveWeeklyGoals(ctx: CoraStudentContextPayload | null | undefined): WeeklyGoal[] {
  const s = ctx?.summary
  return [
    {
      id: "lec",
      label: "Lecture",
      current: Math.min(4, s?.lecturesCompleted ?? 0),
      target: 4,
    },
    {
      id: "prac",
      label: "Practice",
      current: Math.min(60, s?.totalPracticeAttempts ?? 0),
      target: 60,
    },
    {
      id: "fc",
      label: "Flashcards",
      current: Math.min(
        200,
        (ctx?.flashcardDecks || []).reduce((n, d) => n + (d.cardCount || 0), 0),
      ),
      target: 200,
    },
    {
      id: "quiz",
      label: "Quiz",
      current: Math.min(2, s?.totalQuizAttempts ?? 0),
      target: 2,
    },
    {
      id: "hw",
      label: "Homework",
      current: clamp(s?.avgHomeworkScore ?? 0),
      target: 100,
      unit: "%",
    },
  ]
}

export function weeklyCompletionPct(goals: WeeklyGoal[]): number {
  if (!goals.length) return 0
  const ratios = goals.map((g) => Math.min(1, g.current / Math.max(1, g.target)))
  return clamp(avg(ratios) * 100)
}

function avg(nums: number[]) {
  if (!nums.length) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

export function deriveStudySchedule(topics: string[], todayMinutes: number): ScheduleDay[] {
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
  const todayIdx = labels.indexOf(
    new Date().toLocaleDateString("en-US", { weekday: "short", timeZone: "America/Chicago" }),
  )
  const primary = topics[0] || "Programming"
  const secondary = topics[1] || "Review"
  const focuses = ["Lecture", "Practice", primary, secondary, "Quiz Prep", "Light review", "Rest / catch-up"]
  const minutes = [35, 42, todayMinutes, 45, 30, 20, 15]

  return labels.map((label, i) => {
    const isToday = i === todayIdx
    return {
      id: `d-${i}`,
      label,
      focus: focuses[i]!,
      minutes: isToday ? todayMinutes : minutes[i]!,
      done: false,
      isToday,
      blocks: isToday
        ? buildSessionPlan(todayMinutes).map((b) => ({ time: b.mins + " min", title: b.label }))
        : undefined,
    }
  })
}

export function deriveSessionDurations(topics: string[]): SessionDuration[] {
  const t = topics[0] || "your focus topic"
  return (
    [
      {
        id: "15",
        minutes: 15,
        steps: buildSessionPlan(15).map((b) => `${b.mins}m ${b.label.toLowerCase()}`),
      },
      {
        id: "30",
        minutes: 30,
        steps: [...buildSessionPlan(30).map((b) => `${b.mins}m ${b.label.toLowerCase()}`)],
      },
      {
        id: "45",
        minutes: 45,
        steps: buildSessionPlan(45).map((b) => `${b.mins}m ${b.label.toLowerCase()}`),
      },
      {
        id: "60",
        minutes: 60,
        steps: buildSessionPlan(60).map((b) => `${b.mins}m ${b.label.toLowerCase()}`),
      },
    ] satisfies SessionDuration[]
  ).map((d) => (d.id === "30" ? { ...d, steps: [...d.steps, `Focus: ${t}`] } : d))
}

export function deriveCoachMessage(
  topics: string[],
  strengths: string[],
): { body: string; priority: string } {
  const priority = topics[0] || "Introduction to Programming"
  return {
    priority,
    body:
      "Begin with " +
      priority +
      ". Try one example without notes, then explain your reasoning." +
      (strengths[0] ? " Connect it to " + strengths[0] + "." : ""),
  }
}

/** Scale journey minutes to fit a chosen session budget. */
export function scaleJourneyMinutes(steps: JourneyStep[], budgetMinutes: number): JourneyStep[] {
  const total = steps.reduce((s, x) => s + x.minutes, 0) || 1
  let used = 0
  let weight = 0
  return steps.map((step) => {
    weight += step.minutes
    const end = Math.round((budgetMinutes * weight) / total)
    const minutes = end - used
    used = end
    return { ...step, minutes }
  })
}

export const PLAN_STORAGE_KEY = "coraStudyPlanProgress"
