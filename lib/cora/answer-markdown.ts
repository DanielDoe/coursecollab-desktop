import { normalizeAiFeedbackMath } from "../math-markdown"

// Keep escape sequences and indentation intact for display and Copy.
export function answerMarkdown(text: string) {
  const code: string[] = []
  let marker = "\uE000"
  while (text.includes(marker)) marker += "\uE001"
  const protectedText = text.replace(
    /^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$|``[^`\n]+``|`[^`\n]+`/gm,
    (snippet) => marker + (code.push(snippet) - 1) + "\uE002",
  )
  return normalizeAiFeedbackMath(protectedText).replace(
    new RegExp(marker + "(\\d+)\uE002", "g"),
    (_, index) => code[Number(index)],
  )
}
