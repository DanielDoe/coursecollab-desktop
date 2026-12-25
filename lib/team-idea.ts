export type TeamIdea = { title: string; summary: string }
export function ideaKey(student: number, group: number) {
  return "cc:project-idea:" + student + ":" + group
}
export function readIdea(student: number, group: number): TeamIdea | null {
  try {
    const data = JSON.parse(localStorage.getItem(ideaKey(student, group)) || "null")
    return typeof data?.title === "string" && typeof data?.summary === "string" ? data : null
  } catch {
    return null
  }
}
