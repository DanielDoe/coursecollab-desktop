export type PracticeCoaching = {
  explanation: string
  fixes: string[]
  percent?: number
  pending: boolean
  preview?: number
}
function copy(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}
export function practiceCoaching(raw: Record<string, unknown>): PracticeCoaching {
  const pending = Boolean(raw.requiresManualReview || raw.provisionalScore || raw.uploadPending)
  const fixes = new Set<string>()
  if (Array.isArray(raw.itemizedIssues))
    for (const item of raw.itemizedIssues) {
      const fix = copy(item?.fix)
      if (fix) fixes.add([copy(item?.issue), fix].filter(Boolean).join(" — "))
    }
  for (const list of [raw.improvements, raw.suggestions])
    if (Array.isArray(list)) for (const text of list) if (copy(text)) fixes.add(copy(text))
  const explanation =
    copy(raw.detailedExplanation) ||
    copy(raw.feedback) ||
    copy(raw.solutionFeedback) ||
    copy(raw.statusMessage)
  const score =
    typeof raw.score === "number" && Number.isFinite(raw.score) ? Math.round(raw.score) : undefined
  const preview =
    raw.provisionalScore && typeof raw.previewPercent === "number"
      ? Math.round(raw.previewPercent)
      : undefined
  return {
    explanation,
    fixes: [...fixes].filter((x) => !explanation.includes(x)).slice(0, 3),
    pending,
    percent: pending ? undefined : score,
    preview,
  }
}
