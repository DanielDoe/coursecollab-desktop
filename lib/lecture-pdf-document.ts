import { loadPdfJsBrowser } from "@/lib/pdfjs-browser-loader"

export type LecturePdfDocument = {
  destroy?: () => Promise<void>
  numPages: number
  getPage: (pageNumber: number) => Promise<LecturePdfPage>
}

export type LecturePdfPage = {
  getViewport: (opts: { scale: number }) => { width: number; height: number }
  getTextContent: () => Promise<{ items: Array<{ str?: string }> }>
  render: (opts: {
    canvas: HTMLCanvasElement
    canvasContext: CanvasRenderingContext2D
    viewport: { width: number; height: number }
  }) => { promise: Promise<void>; cancel?: () => void }
}

const PDF_FETCH_ATTEMPTS = 4

export function isRetryablePdfFetchFailure(error: unknown): boolean {
  if (error instanceof TypeError) return true
  const message = error instanceof Error ? error.message : String(error)
  return /PDF fetch failed \(50[234]\)/.test(message) || /Failed to fetch|network|ECONNRESET|socket hang up/i.test(message)
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchLecturePdfDocumentOnce(
  url: string,
  options?: RequestInit,
): Promise<LecturePdfDocument> {
  const [pdfjs, res] = await Promise.all([
    loadPdfJsBrowser(),
    fetch(url, { credentials: "same-origin", cache: "no-cache", ...options }),
  ])
  const contentType = res.headers.get("content-type") ?? ""
  if (!res.ok) {
    let message = `PDF fetch failed (${res.status})`
    if (contentType.includes("json")) {
      try {
        const body = (await res.json()) as { error?: string }
        if (body.error?.trim()) message = body.error.trim()
      } catch {
        /* ignore parse errors */
      }
    }
    throw new Error(message)
  }
  if (!contentType.includes("pdf")) {
    let detail = contentType || "unknown type"
    if (contentType.includes("json")) {
      try {
        const body = (await res.json()) as { error?: string }
        if (body.error?.trim()) detail = body.error.trim()
      } catch {
        /* ignore parse errors */
      }
    }
    throw new Error(
      detail === "Forbidden"
        ? "You don’t have access to this PDF for the selected course."
        : `PDF fetch returned ${detail}`,
    )
  }
  const data = await res.arrayBuffer()
  return pdfjs.getDocument({ data }).promise as Promise<LecturePdfDocument>
}

export async function fetchLecturePdfDocument(
  url: string,
  options?: RequestInit,
): Promise<LecturePdfDocument> {
  let lastError: unknown
  for (let attempt = 0; attempt < PDF_FETCH_ATTEMPTS; attempt++) {
    try {
      return await fetchLecturePdfDocumentOnce(url, options)
    } catch (error) {
      if (options?.signal?.aborted) throw error
      lastError = error
      if (!isRetryablePdfFetchFailure(error) || attempt === PDF_FETCH_ATTEMPTS - 1) {
        throw error
      }
      await delay(400 * 2 ** attempt)
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Could not load PDF")
}

export async function fetchLecturePdfDocumentForStudent(
  lectureId: number,
  studentRosterId: string,
): Promise<LecturePdfDocument> {
  const url = `/api/pdf-proxy/${lectureId}?studentId=${encodeURIComponent(studentRosterId)}`
  return fetchLecturePdfDocument(url)
}
