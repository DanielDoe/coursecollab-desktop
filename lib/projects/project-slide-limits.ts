export const SLIDE_DECK_MAX_BYTES = 15 * 1024 * 1024
export const SLIDE_DECK_MAX_LABEL = "15 MB"
export const SLIDE_DECK_ACCEPT =
  ".pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"

const DECK_EXT = /\.(pptx|pdf)$/i

export function isPresentationSection(title: string) {
  return /presentation|visual aid|demonstration|slide deck|talk slides/i.test(title)
}

export function isSlideDeckField(field: { id?: string; label?: string; help?: string | null } | null | undefined) {
  if (!field) return false
  if (field.id === "talk-slides" || field.id === "s15-slides" || /-slides$/i.test(field.id || "")) return true
  return /powerpoint|slide deck|appendix b|\.pptx/i.test(`${field.label || ""} ${field.help || ""}`)
}

export function looksLikeSlideDeck(name: string, mime = "") {
  const blob = `${name} ${mime}`.toLowerCase()
  if (DECK_EXT.test(name) || blob.includes("presentationml") || blob.includes("application/pdf")) return true
  return false
}

export function formatByteSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 102.4) / 10} KB`
  return `${Math.round(bytes / (1024 * 102.4)) / 10} MB`
}

export function slideDeckUploadError(file: { name: string; type?: string; size: number }) {
  if (!looksLikeSlideDeck(file.name, file.type || "")) {
    return `Upload a PowerPoint (.pptx) or PDF, ${SLIDE_DECK_MAX_LABEL} or smaller.`
  }
  if (file.size > SLIDE_DECK_MAX_BYTES) {
    return `This deck is ${formatByteSize(file.size)}. The limit is ${SLIDE_DECK_MAX_LABEL} so a 10-minute talk stays easy to open and grade.`
  }
  return null
}
