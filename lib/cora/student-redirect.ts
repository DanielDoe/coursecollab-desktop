import * as responses from "./disclosure/safe-responses"
import { coraScopeRedirectMessage } from "./scope/redirect-copy"

export const STUDY_REDIRECT =
  "Let’s focus on your studies. Share a course question, a concept you’re learning, or a skill you’d like to practice."
const boundaries = new Set<string>([
  ...Object.values(responses),
  STUDY_REDIRECT,
  coraScopeRedirectMessage("student"),
])
export function isStudyBoundary(text: string) {
  return boundaries.has(text.trim())
}
