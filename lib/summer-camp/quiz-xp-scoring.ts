export type QuizQuestionScoring = {
  id: string
  correctIndex?: number
  correctIndices?: number[]
  multiSelect?: boolean
}

function arraysEqual(a: number[], b: number[]) {
  if (a.length !== b.length) return false
  const sa = [...a].sort()
  const sb = [...b].sort()
  return sa.every((v, i) => v === sb[i])
}

export function isQuizAnswerCorrect(question: QuizQuestionScoring, selected: unknown): boolean {
  if (selected == null) return false
  if (question.multiSelect && question.correctIndices) {
    return Array.isArray(selected) && arraysEqual(selected as number[], question.correctIndices)
  }
  if (typeof selected === "number" && question.correctIndex != null) {
    return selected === question.correctIndex
  }
  return false
}

export function scoreQuizAnswers(
  questions: QuizQuestionScoring[],
  answers: Record<string, unknown> | undefined,
): { correct: number; total: number } {
  const safe = answers ?? {}
  const total = questions.length
  if (total === 0) return { correct: 0, total: 0 }
  let correct = 0
  for (const q of questions) {
    if (isQuizAnswerCorrect(q, safe[q.id])) correct += 1
  }
  return { correct, total }
}

/** XP for a knowledge check — scales with correct answers, capped per block. */
export function xpForQuizScore(correct: number, total: number): number {
  if (total <= 0 || correct <= 0) return 0
  const perCorrect = 8
  const maxPerBlock = 40
  return Math.min(maxPerBlock, correct * perCorrect)
}

export type CheckQuestion = QuizQuestionScoring & { options: string[]; prompt: string }
export function checkQuestions(type: string, content: Record<string, unknown>): CheckQuestion[] {
  if (type === "interactive" && content.variant === "git_quiz")
    return [
      {
        id: "git",
        prompt: "What is Git used for?",
        options: ["Downloading and managing code", "Playing videos", "Connecting cameras", "Updating WiFi"],
        correctIndex: 0,
      },
    ]
  if (type !== "quiz" || !Array.isArray(content.questions)) return []
  return content.questions as CheckQuestion[]
}
export function validChoice(question: CheckQuestion, answer: unknown) {
  const valid = (n: unknown) =>
    typeof n === "number" &&
    Number.isInteger(n) &&
    n >= 0 &&
    Array.isArray(question.options) &&
    n < question.options.length
  if (question.multiSelect)
    return (
      Array.isArray(answer) && answer.length > 0 && new Set(answer).size === answer.length && answer.every(valid)
    )
  return valid(answer)
}
export function missingAnswers(questions: CheckQuestion[], answers: unknown) {
  const values =
    answers && typeof answers === "object" && !Array.isArray(answers) ? (answers as Record<string, unknown>) : {}
  return questions.filter(
    (q) => !q || q.id == null || !Object.hasOwn(values, q.id) || !validChoice(q, values[q.id]),
  )
}
