/** Portable presentation contract. Never send task keys, course rosters or raw answers to a renderer. */
export type Audience = "student" | "faculty" | "institution"
export type Decision = "confirm" | "return" | "dispute"
export type Review = { id: string; revision: number; decision: Decision }
export type OutcomeItem = {
  id: string
  revision: number
  title: string
  subtitle: string
  evidence: string[]
  next: string
  actions: Decision[]
}
export type OutcomeView = { state: "disabled" | "empty" | "ready"; items: OutcomeItem[] }
export const actions: Record<Decision, string> = {
  confirm: "Confirm review",
  return: "Return for correction",
  dispute: "Request a review",
}
export const emptyText = "No learning checks are registered for this selection."
export const unavailableText = "Learning checks are unavailable. Check your selection or try again."
export const notice = "Pilot evidence only. These checks do not change grades."
export function isReview(input: unknown): input is Review {
  if (!input || typeof input !== "object") return false
  const r = input as Review
  return Object.keys(input).length === 3 && typeof r.id === "string" &&
    /^[a-zA-Z0-9_-]{1,64}$/.test(r.id) && Number.isSafeInteger(r.revision) && r.revision > 0 &&
    (r.decision === "confirm" || r.decision === "return" || r.decision === "dispute")
}
export function readView(value: unknown, audience: Audience): OutcomeView {
  const view = value as OutcomeView
  if (!view || !["disabled", "empty", "ready"].includes(view.state) || !Array.isArray(view.items) ||
      (view.state === "ready") !== (view.items.length > 0)) throw new Error("Unexpected response")
  for (const item of view.items) {
    if (!item || ![item.title, item.subtitle, item.next, item.id].every(s => typeof s === "string" && s.trim()) ||
        !Number.isSafeInteger(item.revision) || !Array.isArray(item.evidence) ||
        !item.evidence.every(s => typeof s === "string") || !Array.isArray(item.actions) ||
        !item.actions.every(a => audience === "student" ? a === "dispute" :
          audience === "faculty" && (a === "confirm" || a === "return"))) throw new Error("Invalid evidence")
  }
  return view
}
