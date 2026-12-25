// Normalize card excerpts only. The IDE and assignment editor receive the full prompt.
export function questionPreview(text: string, max = 160) {
  const plain = text
    .replace(/^\s*\x60{3}[^\n]*$/gm, " ")
    .replace(/(^|\s)#{1,6}\s+/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\x60([^\x60]+)\x60/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
  return plain.length <= max ? plain : plain.slice(0, max).trim() + "…"
}
