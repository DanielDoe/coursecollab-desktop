import { facultyReadQuery } from "./faculty-read"
export type GradeRow = {
  student_id: number
  full_name: string
  student_number?: string | null
  section?: string | null
  grade_session?: string | null
  quiz_score?: number | null
  homework_score?: number | null
  midterm_score?: number | null
  final_score?: number | null
  attendance_score?: number | null
  project_score?: number | null
  classroom_score?: number | null
  total_score?: number | null
  email?: string
  last_calculated_at?: string
  is_locked?: boolean
  engagement_credits?: number | null
  letter_grade?: string | null
}

type GradePage = { grades: GradeRow[]; pagination: { totalPages: number; total: number } }
export const gradeKey = "faculty-class-grades"
export function gradeQuery(id: number, session: string) {
  const path = "grades/list?" + new URLSearchParams({ instructorId: String(id), session, limit: "200" })
  const first = facultyReadQuery<GradePage>(gradeKey, path, 60000, !!id)
  return {
    ...first,
    meta: { persist: false },
    queryFn: async (ctx: { signal: AbortSignal }) => {
      const initial = await first.queryFn(ctx)
      const rows = [...initial.grades]
      const { totalPages, total } = initial.pagination
      for (let page = 2; page <= totalPages; page += 3) {
        const pages = await Promise.all(
          Array.from({ length: Math.min(3, totalPages - page + 1) }, (_, i) => {
            const next = facultyReadQuery<GradePage>(gradeKey, path + "&page=" + (page + i))
            if (JSON.stringify(next.queryKey.slice(0, -1)) !== JSON.stringify(first.queryKey.slice(0, -1)))
              throw Error("Course changed")
            return next.queryFn(ctx)
          }),
        )
        for (const batch of pages) rows.push(...batch.grades)
      }
      if (rows.length !== Number(total) || new Set(rows.map((r) => r.student_id)).size !== rows.length)
        throw Error("Roster changed. Refresh grades.")
      return rows
    },
  }
}
export function score(value: unknown) {
  if (value == null || value === "") return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}
export function needsHelp(row: GradeRow, scale: number) {
  const n = score(row.total_score)
  if (row.letter_grade?.trim()) return /^[DF]/i.test(row.letter_grade.trim())
  return n !== null && scale > 0 && n / scale < 0.7
}
export function filterGrades(rows: GradeRow[], view: string, search: string, sort: string, scale: number) {
  const q = search.trim().toLowerCase()
  const result = rows.filter(
    (r) =>
      (view === "help" ? needsHelp(r, scale) : view === "missing" ? score(r.total_score) === null : true) &&
      (!q ||
        [r.full_name, r.student_number, r.section, r.email].some((v) =>
          String(v ?? "")
            .toLowerCase()
            .includes(q),
        )),
  )
  if (sort !== "name")
    result.sort((a, b) => {
      const left = score(a.total_score),
        right = score(b.total_score)
      if (left === null || right === null) return Number(left === null) - Number(right === null)
      return (left - right) * (sort === "low" ? 1 : -1)
    })
  return result
}
