import { readClientScope, scopeToken } from "@/lib/data/scope"
import { practiceCoaching, type PracticeCoaching } from "@/lib/practice-coaching"

// Keep a bounded, tab-local explanation cache. Never use it for points or access.
function key(attempt: string | number) {
  return "practice:coaching:" + scopeToken(readClientScope()) + ":" + attempt
}
type Entries = Record<string, PracticeCoaching>
export function readCoaching(attempt: string | number): Entries {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(key(attempt)) || "null")
    if (!parsed || Date.now() - parsed.time > 6 * 3600000) return {}
    return parsed.items ?? {}
  } catch {
    return {}
  }
}
export function rememberCoaching(attempt: number | null, id: number, data: Record<string, unknown>) {
  const coaching = practiceCoaching(data)
  if (attempt)
    try {
      const items = readCoaching(attempt)
      items[id] = coaching
      sessionStorage.setItem(key(attempt), JSON.stringify({ items, time: Date.now() }))
    } catch {
      /* Storage limits should never block a saved answer. */
    }
  return coaching
}
export function restoredCoaching(cached: PracticeCoaching | undefined, type: string, answer: unknown) {
  if (
    type === "circuit_submission" &&
    answer &&
    typeof answer === "object" &&
    "submission_status" in answer
  ) {
    if (answer.submission_status === "graded") return undefined
    if (answer.submission_status === "submitted" && !cached)
      return {
        pending: true,
        explanation:
          "instructor_feedback" in answer && typeof answer.instructor_feedback === "string"
            ? answer.instructor_feedback
            : "",
        fixes: [],
      }
  }
  return cached
}
