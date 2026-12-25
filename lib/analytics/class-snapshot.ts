export type Attempt = {
  id: number
  student_id: number
  quiz_id: number
  title: string
  section: string
  type: string
  day: string
  completed: boolean
  percentage: number | null
}
export type Snapshot = { students: number; sections: string[]; attempts: Attempt[] }
function group(rows: Attempt[], key: (a: Attempt) => string) {
  const groups = new Map<string, Attempt[]>()
  for (const row of rows) {
    const k = key(row)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(row)
  }
  return Array.from(groups, ([label, batch]) => ({ label, ...stats(batch), first: batch[0] }))
}
function stats(rows: Attempt[]) {
  const values = rows
    .flatMap((row) =>
      row.completed && row.percentage != null && Number.isFinite(row.percentage) ? [row.percentage] : [],
    )
    .sort((a, b) => a - b)
  const n = values.length
  return {
    attempts: rows.length,
    unique_students: new Set(rows.map((r) => r.student_id)).size,
    completed: rows.filter((r) => r.completed).length,
    scored: n,
    avg_score: n ? values.reduce((a, b) => a + b, 0) / n : 0,
    min_score: values[0] ?? 0,
    max_score: values[n - 1] ?? 0,
    median_score: n ? (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2 : 0,
    pass_rate: n ? (100 * values.filter((x) => x >= 70).length) / n : 0,
  }
}
export function summarize(snapshot: Snapshot, type: string) {
  const rows = snapshot.attempts.filter((r) => type === "all" || r.type === type)
  const s = stats(rows)
  const assessments = group(rows, (r) => String(r.quiz_id)).sort((a, b) => b.attempts - a.attempts)
  const ranges = ["Below 50%", "50–59%", "60–69%", "70–79%", "80–89%", "90–100%"]
  const scoreDistribution = ranges.map((range, sort_order) => ({ range, count: 0, sort_order }))
  for (const row of rows)
    if (row.completed && row.percentage != null && Number.isFinite(row.percentage))
      scoreDistribution[Math.min(5, Math.max(0, Math.floor(row.percentage / 10) - 4))].count++
  return {
    overview: {
      ...s,
      total_attempts: s.attempts,
      average_score: s.avg_score,
      completed_attempts: s.completed,
      total_students: snapshot.students,
      total_assessments: assessments.length,
    },
    performanceSummary: {
      ...s,
      unique_learners: new Set(rows.filter((r) => r.completed).map((r) => r.student_id)).size,
    },
    assessmentTypePerformance: group(rows, (r) => r.type).map((x) => ({ ...x, type: x.label })),
    sessionPerformance: group(rows, (r) => r.section).map((x) => ({
      ...x,
      session_code: x.label,
      session_name: x.label,
    })),
    dailyTrends: group(rows, (r) => r.day)
      .map((x) => ({ ...x, date: x.label }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    assessments,
    scoreDistribution,
  }
}
