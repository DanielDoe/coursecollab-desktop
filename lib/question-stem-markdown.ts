const FENCE_LANG =
  "cpp|c\\+\\+|python|java|javascript|typescript|matlab"
const FENCE_LANG_OR_C = `${FENCE_LANG}|c`
const INLINE_ESCAPE = "\uE000"

/**
 * Keep `\n` / `\t` inside `inline code` as the characters students must read.
 * Fenced code blocks still turn `\n` into real line breaks.
 */
export function protectInlineEscapeSequences(input: string): string {
  if (!input) return input
  return input.replace(/```[\s\S]*?```|`([^`\n]+)`/g, (full, inline: string | undefined) => {
    if (inline == null) return full
    return (
      "`" +
      inline
        .replace(/\\n/g, `${INLINE_ESCAPE}n`)
        .replace(/\\t/g, `${INLINE_ESCAPE}t`)
        .replace(/\\r/g, `${INLINE_ESCAPE}r`) +
      "`"
    )
  })
}

export function restoreInlineEscapeSequences(input: string): string {
  if (!input) return input
  return input
    .replace(new RegExp(`${INLINE_ESCAPE}n`, "g"), "\\n")
    .replace(new RegExp(`${INLINE_ESCAPE}t`, "g"), "\\t")
    .replace(new RegExp(`${INLINE_ESCAPE}r`, "g"), "\\r")
}

/** True when a stem was saved as a JSON string (`\n`, `\"`) instead of real text. */
export function looksJsonEscapedStem(input: string): boolean {
  const escapedNewlines = input.split("\\n").length - 1
  const escapedQuotes = input.split('\\"').length - 1
  const realNewlines = input.split("\n").length - 1
  return (escapedNewlines >= 2 && escapedNewlines > realNewlines) || escapedQuotes >= 2
}

/** Turn dumped JSON escapes into real newlines and quotes. Already-clean text is unchanged. */
export function unescapeJsonEscapedStem(input: string): string {
  if (!input || !looksJsonEscapedStem(input)) return input
  const placeholder = "\u0000"
  return input
    .replace(/\\\\/g, placeholder)
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\"/g, '"')
    .replace(new RegExp(placeholder, "g"), "\\")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}


/** ``cpp → ```cpp. Avoids lookbehind so older WebKit does not throw. */
function upgradeLooseFences(input: string): string {
  const langRe = new RegExp(`^(${FENCE_LANG})\\b`, "i")
  let out = ""
  for (let i = 0; i < input.length; i++) {
    const prev = i > 0 ? input[i - 1] : ""
    if (input[i] === "`" && input[i + 1] === "`" && prev !== "`") {
      const rest = input.slice(i + 2)
      const lang = rest.match(langRe)
      if (lang) {
        out += "```" + lang[1]
        i += 1 + lang[1].length
        continue
      }
      if (/^c(?![a-z+])/i.test(rest)) {
        out += "```c"
        i += 2
        continue
      }
    }
    out += input[i]
  }
  return out
}

/** Normalize instructor stems so ``` / `` fences render in QuestionTextRenderer. */
export function normalizeQuestionStemMarkdown(input: string): string {
  if (!input) return input

  let t = unescapeJsonEscapedStem(input).replace(/\\n/g, "\n")

  t = upgradeLooseFences(t)

  // Opening fence glued to code on same line: ```cpp #include → ```cpp\n#include
  t = t.replace(
    new RegExp(`\`\`\`(${FENCE_LANG})([ \\t]+)(?!\\n)`, "gi"),
    "```$1\n",
  )
  // ```cpp#include (no space) — do not use a bare `|c|` alt here or ```cpp becomes ```c + p
  t = t.replace(
    new RegExp(`\`\`\`(${FENCE_LANG})(?=[#/"'{(\\[]|[A-Za-z_])`, "gi"),
    "```$1\n",
  )
  t = t.replace(/\`\`\`c(?=[#/"'{(\\[])/gi, "```c\n")

  // Legacy: entire stem is "cpp\n#include ..."
  const bareLang = t.match(new RegExp(`^(${FENCE_LANG_OR_C})\\n`, "i"))
  if (bareLang) {
    const language = bareLang[1]
    const codeContent = t.substring(bareLang[0].length)
    t = `\`\`\`${language}\n${codeContent}\n\`\`\``
  }

  const fenceCount = (t.match(/```/g) || []).length
  if (fenceCount % 2 === 1) {
    t = `${t.trimEnd()}\n\`\`\``
  }

  return t
}

export function questionStemHasCodeFence(text: string): boolean {
  if (text.includes("```") || text.includes("~~~")) return true
  const langRe = /^(?:cpp|c\+\+|c|python|java|javascript|typescript|matlab)\b/i
  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] === "`" && text[i + 1] === "`" && text[i - 1] !== "`" && langRe.test(text.slice(i + 2))) {
      return true
    }
  }
  return false
}

/** True when a fenced block is only default C++ main boilerplate (not the actual problem). */
export function isCppStarterBoilerplate(code: string): boolean {
  const raw = code.replace(/\r/g, "").trim()
  if (!raw) return true

  const noLineComments = raw.replace(/\/\/[^\n]*/g, "")
  const noComments = noLineComments.replace(/\/\*[\s\S]*?\*\//g, "")
  const collapsed = noComments.replace(/\s+/g, " ").trim().toLowerCase()
  if (!collapsed.includes("int main")) return false

  const mainMatch = collapsed.match(/int\s+main\s*\(\s*(?:void\s*)?\)\s*\{([\s\S]*)\}/)
  if (!mainMatch) return false

  let mainBody = mainMatch[1].trim()
  if (!mainBody || mainBody === "return 0;" || mainBody === "return0;") return true

  if (/cout\s*<<[\s\S]*hello[\s\S]*world/i.test(mainBody) && mainBody.length < 160) return true

  const withoutReturn = mainBody.replace(/return\s+0\s*;/g, "").trim()
  if (!withoutReturn) return true
  if (
    /your code|start your code|write your code|goes in here|code here|todo|fixme/i.test(withoutReturn) &&
    !/[a-z_][a-z0-9_]*\s*\(/i.test(withoutReturn)
  ) {
    return true
  }

  return false
}

/** Remove starter/boilerplate code blocks and labels from assessment question stems. */
export function stripStarterBoilerplateFromQuestionStem(text: string): string {
  if (!text?.trim()) return text

  let t = text.replace(/\\n/g, "\n")

  t = t.replace(
    /^\s*(?:starter\s*code|boilerplate(?:\s*code)?|template\s*code|sample\s*code|skeleton\s*code)\s*:?\s*$/gim,
    "",
  )
  t = t.replace(
    /(starter\s*code|boilerplate(?:\s*code)?|template\s*code|sample\s*code)\s*:?\s*(?=\n?\s*```)/gim,
    "",
  )

  t = t.replace(/```(?:cpp|c\+\+|c|python|java|javascript|typescript|matlab)?\s*\n([\s\S]*?)```/gi, (full, code) => {
    const lang = (full.match(/```(\w+)/i)?.[1] || "cpp").toLowerCase()
    if (lang === "cpp" || lang === "c++" || lang === "c" || !lang) {
      return isCppStarterBoilerplate(code) ? "\n" : full
    }
    const trimmed = code.trim()
    if (!trimmed) return "\n"
    if (lang === "matlab" && /^(%[^\n]*\n)*\s*disp\s*\(\s*['"]Hello[\s\S]*$/i.test(trimmed)) return "\n"
    return full
  })

  return t.replace(/\n{3,}/g, "\n\n").trim()
}
