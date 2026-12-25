import { normalizeQuestionBankOptions } from "./question-bank-normalize"

export type PracticeTask = { kind: "order" | "match" | "choice"; items: string[]; choices: string[] }

export function practiceTask(row: Record<string, unknown>): PracticeTask | undefined {
  const items = normalizeQuestionBankOptions(row.options)
  if (row.question_type === "code_reorder") return { kind: "order", items, choices: [] }
  if (row.question_type !== "scenario_match") return
  const key = row.correct_answer
  if (key && typeof key === "object" && !Array.isArray(key)) {
    return { kind: "match", items, choices: Object.values(key).map(String).sort() }
  }
  return { kind: "choice", items, choices: [] }
}
export function practiceSolution(row: Record<string, unknown>): string[] {
  const task = practiceTask(row)
  const key = row.correct_answer
  if (!task) return []
  if (task.kind === "match")
    return task.items.map((item) => String((key as Record<string, unknown>)[item] ?? ""))
  if (task.kind === "choice") return [String(Array.isArray(key) ? key[0] : key)]
  if (!Array.isArray(key)) return []
  return key.map((x) => (typeof x === "number" ? task.items[x] : String(x)))
}
export function gradeTask(row: Record<string, unknown>, answer: unknown) {
  const task = practiceTask(row)
  if (!task) return
  const expected = practiceSolution(row)
  if (
    !expected.length ||
    expected.some((x) => !x) ||
    (task.kind === "order" && expected.length !== task.items.length)
  )
    return null
  let values: unknown = answer
  if (typeof answer === "string") {
    try {
      values = JSON.parse(answer)
    } catch {
      return null
    }
  }
  if (
    !Array.isArray(values) ||
    values.length !== expected.length ||
    values.some((x) => typeof x !== "string" || !x.trim())
  )
    return null
  const correct = expected.every((x, i) => x === (values as string[])[i])
  return {
    isCorrect: correct,
    score: correct ? 100 : 0,
    feedback: correct ? "Correct" : "Check the solution below.",
    requiresAI: false,
  }
}
export function taskText(task: PracticeTask, values: string[]) {
  return values
    .map((value, i) =>
      task.kind === "match"
        ? task.items[i] + " → " + value
        : task.kind === "order"
          ? i + 1 + ". " + value
          : value,
    )
    .join("\n")
}
