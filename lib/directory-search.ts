export interface DirectoryStudent {
  id: number
  student_id: string
  full_name: string
  email?: string | null
  session_code?: string
  section: string
  session_id: number
  created_at: string
  quiz_attempts: number
  sis_user_id?: string | null
  sis_login_id?: string | null
  canvas_section?: string | null
}
export const normalizeDirectoryText = (q: string) =>
  q
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[,\s]+/g, " ")
    .trim()
export function directoryIndex(students: DirectoryStudent[]) {
  return students.map((student) => ({
    student,
    text: normalizeDirectoryText(
      [
        student.full_name,
        student.student_id,
        student.email,
        student.sis_user_id,
        student.sis_login_id,
        student.session_code,
        student.section,
        student.canvas_section,
      ].join(" "),
    ),
  }))
}
export function searchDirectory(
  index: ReturnType<typeof directoryIndex>,
  query: string,
  section: string,
  sort: string,
  filter: string,
) {
  const words = normalizeDirectoryText(query).split(" ")
  return index
    .filter(
      ({ student: s, text }) =>
        (section === "all" || String(s.session_id) === section) &&
        words.every((w) => text.includes(w)) &&
        (filter === "all" ||
          (filter === "missing"
            ? !s.canvas_section?.trim()
            : filter === "email"
              ? !s.email
              : s.quiz_attempts === 0)),
    )
    .map((r) => r.student)
    .sort(
      (a, b) =>
        (sort === "recent"
          ? Date.parse(b.created_at) - Date.parse(a.created_at)
          : sort === "attempts"
            ? b.quiz_attempts - a.quiz_attempts
            : sort === "id"
              ? a.student_id.localeCompare(b.student_id, undefined, { numeric: true })
              : 0) ||
        a.full_name.localeCompare(b.full_name) ||
        a.id - b.id,
    )
}
