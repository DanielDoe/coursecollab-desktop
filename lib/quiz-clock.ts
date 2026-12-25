// Each clock carries fractional seconds across delayed browser ticks and navigation.
export function elapsedTicks(
  carry: Map<string, number>,
  key: string,
  from: number,
  now: number,
  graceEnd: number,
) {
  const elapsed = (carry.get(key) ?? 0) + Math.max(0, now - Math.max(from, graceEnd))
  carry.set(key, elapsed % 1000)
  return Math.floor(elapsed / 1000)
}

export function evaluationAnswer(answer: unknown, type: string, plot?: string | null) {
  return type === "code_write_plot" && plot ? JSON.stringify({ code: answer, plotImage: plot }) : answer
}

export function canRetryEvaluation(status: number) {
  return status === 408 || status >= 500
}

// Only drafts can be coalesced. Preserve explicit submissions and all other questions.
export function withoutOldDraft<T extends { attemptId: number; questionId: number; autoSave?: boolean }>(
  queue: T[],
  attemptId: number,
  questionId: number,
) {
  const keep = queue.filter(
    (row) => !(row.autoSave && row.attemptId === attemptId && row.questionId === questionId),
  )
  return keep.length === queue.length ? queue : keep
}

export function serverSecondsLeft(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}

export function shouldRetryQuizGrade(status: number | undefined, elapsedMs: number, cancelled = false) {
  return !cancelled && elapsedMs < 15_000 && (status === undefined || canRetryEvaluation(status))
}
