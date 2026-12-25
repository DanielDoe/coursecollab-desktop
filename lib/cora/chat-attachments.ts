export type ChatAttachment = {
  id: string
  name: string
  mimeType: string
  kind: "image" | "text"
  previewUrl?: string
  dataUrl?: string
  text?: string
  size: number
  truncated?: boolean
}

const MAX_FILE_BYTES = 5 * 1024 * 1024
const MAX_ATTACHMENTS = 5

const TEXT_FILE_PATTERN =
  /\.(txt|m|md|csv|json|cpp|c|cc|cxx|h|hpp|py|java|js|ts|tsx|jsx|html|css|xml|yaml|yml|tex|rtf|cs|go|rs|sql|sh|bat)$/i

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ""))
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"))
    reader.readAsDataURL(file)
  })
}

function isTextLikeFile(file: File): boolean {
  return file.type.startsWith("text/") || TEXT_FILE_PATTERN.test(file.name)
}

export async function processChatFiles(files: File[]): Promise<ChatAttachment[]> {
  const results: ChatAttachment[] = []

  for (const file of files) {
    if (results.length >= MAX_ATTACHMENTS) break
    if (!file.size || file.size > MAX_FILE_BYTES) continue

    if (file.type.startsWith("image/")) {
      if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) continue
      const dataUrl = await readAsDataUrl(file)
      if (!dataUrl.startsWith("data:image/")) continue
      results.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: file.type,
        kind: "image",
        previewUrl: await thumbnail(file),
        dataUrl,
        size: file.size,
      })
      continue
    }

    const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name)
    if (pdf || isTextLikeFile(file)) {
      let text = ""
      let truncated = false
      if (pdf) {
        try {
          const { loadPdfJsBrowser } = await import("@/lib/pdfjs-browser-loader")
          const reader = await loadPdfJsBrowser()
          const job = reader.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false })
          try {
            const doc = await job.promise
            for (let n = 1; n <= doc.numPages; n++) {
              if (n > 30 || text.length >= 16000) {
                truncated = true
                break
              }
              const content = await (await doc.getPage(n)).getTextContent()
              const line = content.items
                .map((x) => x.str)
                .join(" ")
                .trim()
              if (line) text += "\n[Page " + n + "] " + line
            }
          } finally {
            if ("destroy" in job && typeof job.destroy === "function") await job.destroy()
          }
        } catch {
          continue
        }
      } else text = await file.text()
      if (!text.trim()) continue
      truncated = truncated || text.length > 16000
      text = text.slice(0, 16000)
      results.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: file.type || "text/plain",
        kind: "text",
        text,
        truncated,
        size: file.size,
      })
    }
  }

  return results
}

export function buildAttachmentContext(attachments: ChatAttachment[]): string {
  let block = ""
  for (const att of attachments) {
    if (att.kind === "text" && att.text) {
      block += `\n\n--- ${att.name} ---\n${att.text}${att.truncated ? "\n[Excerpt only]" : ""}\n---`
    } else if (att.kind === "image") {
      block += `\n\n[Attached image: ${att.name}]`
    }
  }
  return block
}

export function imageAttachmentsForApi(
  attachments: ChatAttachment[],
): Array<{ name: string; mimeType: string; dataUrl: string }> {
  return attachments
    .filter((a) => a.kind === "image" && a.dataUrl?.startsWith("data:image/"))
    .map((a) => ({ name: a.name, mimeType: a.mimeType, dataUrl: a.dataUrl! }))
}

async function thumbnail(file: File) {
  try {
    const bitmap = await createImageBitmap(file)
    try {
      const scale = Math.min(1, 360 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      ctx.fillStyle = "white"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const url = canvas.toDataURL("image/jpeg", 0.78)
      if (url.length < 65000) return url
    } finally {
      bitmap.close()
    }
  } catch {
    return
  }
}

// Store offsets into the model context so transcripts contain one copy of each file.
export function fileReceipts(files: ChatAttachment[], start: number) {
  let cursor = start
  return files.map(({ id, name, mimeType, kind, size, truncated, previewUrl, text }) => {
    const file = { id, name, mimeType, kind, size, truncated, previewUrl }
    const block = buildAttachmentContext([{ ...file, text }])
    const offset = cursor + (text ? block.indexOf("\n", 2) + 1 : 0)
    cursor += block.length
    return { ...file, offset, length: text?.length ?? 0, end: cursor, start }
  })
}
export type FileReceipts = ReturnType<typeof fileReceipts>
export function displayFiles(message: { content: string; files?: FileReceipts }) {
  const { files, content } = message
  if (!files?.length) return { prompt: content, items: [] }
  const start = files[0].start,
    end = files[files.length - 1].end
  const items = files.map((f) => ({ ...f, text: content.slice(f.offset, f.offset + f.length) }))
  if (content.slice(start, end) !== buildAttachmentContext(items)) return { prompt: content, items: [] }
  return { prompt: content.slice(0, start) + content.slice(end), items }
}
