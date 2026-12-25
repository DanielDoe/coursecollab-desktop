import type { PointTrend } from "@/lib/data/faculty-classroom"
import { classroomRawPointsToGradePoints10 } from "@/lib/classroom-points-grade-scale"
type Learner = { student_id: number; full_name: string; total_points: number; award_count: number }
const central = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})
export function centralDay(date: Date) {
  const parts = central.formatToParts(date)
  return ["year", "month", "day"].map((key) => parts.find((p) => p.type === key)?.value).join("-")
}
export function pointActivity(
  students: Learner[],
  activity: PointTrend[],
  cap: number,
  range: number,
  today: string,
) {
  const categories = new Map<string, number>(),
    queue = new Map<string, number>()
  const daily = new Map<string, { points: number; awards: number }>()
  let waiting = 0
  for (const a of activity) {
    const count = Number(a.count) || 0
    if (a.status === "pending") {
      waiting += count
      const key = a.title || "Other"
      queue.set(key, (queue.get(key) || 0) + count)
      continue
    }
    const pts = Number(a.points) || 0
    const name = (a.category || "Other").replaceAll("_", " ")
    categories.set(name, (categories.get(name) || 0) + pts)
    if (!a.day || a.day > today) continue
    const d = daily.get(a.day) ?? { points: 0, awards: 0 }
    d.points += pts
    d.awards += count
    daily.set(a.day, d)
  }
  const days = [...daily.keys()].sort()
  const end = range ? today : (days.at(-1) ?? today)
  const start = range
    ? new Date(Date.parse(end) - (range - 1) * 86400000).toISOString().slice(0, 10)
    : (days[0] ?? end)
  const series = []
  // Roll longer histories up by month to keep the plot legible.
  const monthly = Date.parse(end) - Date.parse(start) > 120 * 86400000
  if (monthly) {
    const months = new Map<string, { date: string; points: number; awards: number }>()
    for (const day of days) {
      const date = day.slice(0, 7) + "-01"
      const bucket = months.get(date) ?? { date, points: 0, awards: 0 }
      const item = daily.get(day)!
      bucket.points += item.points
      bucket.awards += item.awards
      months.set(date, bucket)
    }
    const cursor = new Date(start.slice(0, 7) + "-01")
    while (cursor.getTime() <= Date.parse(end)) {
      const date = cursor.toISOString().slice(0, 10)
      series.push(months.get(date) ?? { date, points: 0, awards: 0 })
      cursor.setUTCMonth(cursor.getUTCMonth() + 1)
    }
  } else {
    for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000) {
      const date = new Date(t).toISOString().slice(0, 10)
      series.push({ date, ...(daily.get(date) ?? { points: 0, awards: 0 }) })
    }
  }
  const bands = [0, 0, 0, 0],
    grades = [0, 0, 0, 0, 0]
  const raw = students.map((s) => Number(s.total_points) || 0).sort((a, b) => a - b)
  for (const s of students) {
    const n = Number(s.award_count) || 0
    bands[n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : 3]++
    const grade = classroomRawPointsToGradePoints10(Number(s.total_points) || 0, cap)
    grades[Math.max(0, Math.min(4, Math.ceil(grade / 2) - 1))]++
  }
  const mid = Math.floor(raw.length / 2)
  const median = raw.length % 2 ? raw[mid] : ((raw[mid - 1] ?? 0) + (raw[mid] ?? 0)) / 2
  const ranked = (values: Map<string, number>) =>
    Array.from(values, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  return {
    series,
    monthly,
    waiting,
    median,
    engaged: students.length - bands[0],
    categories: ranked(categories),
    queue: ranked(queue),
    bands: ["No awards", "1–2 awards", "3–5 awards", "6+ awards"].map((name, i) => ({ name, value: bands[i] })),
    grades: ["0–2", "Over 2 to 4", "Over 4 to 6", "Over 6 to 8", "Over 8 to 10"].map((name, i) => ({
      name,
      value: grades[i],
    })),
    top: [...students]
      .filter((s) => Number(s.total_points) > 0)
      .sort((a, b) => Number(b.total_points) - Number(a.total_points))
      .slice(0, 8)
      .map((s) => ({ name: s.full_name, value: Number(s.total_points) })),
  }
}
