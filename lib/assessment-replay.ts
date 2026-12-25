import { getDocumentAtTime, normalizeTypingReplay, type TypingReplay } from "./typing-replay"

// Track editor changes, never key presses outside the answer field. Both editors
// deliver complete strings, including replacements, undo and multi-cursor edits.
export function recordCodeEdit(
  log: TypingReplay | undefined,
  before: string,
  after: string,
  now = Date.now(),
): TypingReplay | undefined {
  if (before === after) return log
  const replay = log ?? { startTime: now, initialDocument: before, events: [] }
  let offset = 0,
    end = 0
  while (offset < before.length && before[offset] === after[offset]) offset++
  while (
    end < Math.min(before.length, after.length) - offset &&
    before[before.length - end - 1] === after[after.length - end - 1]
  )
    end++
  const t = Math.max(replay.events.at(-1)?.t ?? 0, now - replay.startTime)
  const len = before.length - end - offset
  const text = after.slice(offset, after.length - end)
  if (len) replay.events.push({ op: "d", offset, len, text: "", t })
  if (text) replay.events.push({ op: "i", offset, text, t })
  return replay
}

export function answerObject(raw: unknown): Record<string, unknown> {
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw
    return value && typeof value === "object" && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

// Reuse history only when it actually reconstructs the submitted answer.
export function keepMatchingReplay(existing: unknown, incoming: Record<string, unknown>, code: unknown) {
  if (typeof code !== "string" || !code.trim()) return incoming
  const prior = normalizeTypingReplay(answerObject(existing).typing_replay)
  if (!prior) return incoming
  const next = normalizeTypingReplay(incoming.typing_replay)
  if (next && next.events.length >= prior.events.length) return incoming
  if (getDocumentAtTime(prior, Infinity).trim() !== code.trim()) return incoming
  return { ...incoming, typing_replay: prior }
}

export function inspectRecording(q: { question_type?: string; answer_data?: unknown; selected_answer?: unknown }) {
  const data = answerObject(q.answer_data)
  const replay = normalizeTypingReplay(data.typing_replay)
  if (
    !replay &&
    !["code_write", "code_debug", "code_problem", "code_write_plot", "debug_code", "code_explain"].includes(
      q.question_type?.toLowerCase() ?? "",
    )
  )
    return null
  const code =
    typeof data.code === "string" ? data.code : typeof q.selected_answer === "string" ? q.selected_answer : ""
  if (!replay) return data.typing_replay ? "Invalid recording" : code.trim() ? "No recording" : "No code"
  if (
    code.trim() &&
    getDocumentAtTime(replay, Infinity).replace(/\r\n/g, "\n").trim() !== code.replace(/\r\n/g, "\n").trim()
  )
    return "Code differs"
  return replay.events.length === 1 ? "Single event" : "Edit history"
}
