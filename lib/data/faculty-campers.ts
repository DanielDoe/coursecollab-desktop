import { facultyReadQuery } from "./faculty-read"
import { normalizeDirectoryText } from "@/lib/directory-search"
export type Program = { id: number; title: string }
export type Person = {
  id: number
  student_id: string
  full_name: string
  email: string | null
  created_at: string
}
export type Camper = Person & { student_program_role: string; programs: number[]; enrollments: number }
export type Application = Person & {
  status: string
  request_kind: string
  email_verified_at: string | null
  organization: string | null
  school_affiliation: string | null
  camp_id: number | null
  program: string | null
  rejection_reason: string | null
}
export type Track = Program & {
  program: string
  status: string
  completed: number
  total: number
  enrolled_at: string
}
export const campersKey = "faculty-campers"
const path = "instructor/summer-camp/campers"
export const campersQuery = () =>
  facultyReadQuery<{ campers: Camper[]; programs: Program[]; pending: number }>(campersKey, path, 45000)
export const applicationsQuery = (enabled: boolean) =>
  facultyReadQuery<{ requests: Application[] }>(campersKey, path + "?tab=requests", 15000, enabled)
export const trackQuery = (id?: number) =>
  facultyReadQuery<{ tracks: Track[] }>(campersKey, path + "?student=" + id, 30000, !!id)
export const resetRequest = (r: Application) => r.request_kind === "camp_password_reset"
export const awaitingEmail = (r: Application) =>
  !resetRequest(r) && !!r.email?.includes("@") && !r.email_verified_at
export const ready = (r: Application) =>
  r.status === "pending" && !resetRequest(r) && !awaitingEmail(r) && !!r.camp_id
export function matchCampRows(
  rows: (Camper | Application)[],
  text: string,
  filter: string,
  program: string,
  programs: Program[],
) {
  const words = normalizeDirectoryText(text).split(" ")
  const titles = new Map(programs.map((p) => [p.id, p.title]))
  return rows.filter((r) => {
    const roster = "enrollments" in r
    const ids = roster ? r.programs : r.camp_id ? [r.camp_id] : []
    if (program !== "all" && !ids.includes(Number(program))) return false
    if (
      filter !== "all" &&
      !(roster
        ? filter === "active"
          ? r.enrollments > 0
          : r.enrollments === 0
        : filter === "ready"
          ? ready(r)
          : filter === "waiting"
            ? r.status === "pending" && awaitingEmail(r)
            : filter === "reset"
              ? resetRequest(r)
              : r.status === filter)
    )
      return false
    const fields = normalizeDirectoryText(
      [
        r.full_name,
        r.email,
        r.student_id,
        ...ids.map((id) => titles.get(id)),
        ...(roster ? [] : [r.organization, r.school_affiliation, r.program]),
      ].join(" "),
    )
    return words.every((w) => fields.includes(w))
  })
}
