/** Load pdf.js for browser/Electron lecture viewers. */

export type PdfJsBrowserModule = {
  getDocument: (src: unknown) => { promise: Promise<PdfDocument> }
  GlobalWorkerOptions: { workerSrc: string }
  version: string
}

type PdfDocument = {
  numPages: number
  getPage: (n: number) => Promise<PdfPage>
}

type PdfPage = {
  getViewport: (opts: { scale: number }) => { width: number; height: number }
  getTextContent: () => Promise<{ items: Array<{ str?: string }> }>
  render: (opts: {
    canvas: HTMLCanvasElement
    canvasContext: CanvasRenderingContext2D
    viewport: { width: number; height: number }
  }) => { promise: Promise<void> }
}

let pdfjsPromise: Promise<PdfJsBrowserModule> | null = null

/**
 * Prefer the local `pdfjs-dist` package (works offline / in Electron).
 */
export async function loadPdfJsBrowser(): Promise<PdfJsBrowserModule> {
  if (typeof window === "undefined") {
    throw new Error("loadPdfJsBrowser is client-only")
  }
  if (!pdfjsPromise) {
    pdfjsPromise = loadLocalPdfJs().catch((error) => {
      pdfjsPromise = null
      throw error
    })
  }
  return pdfjsPromise
}

async function loadLocalPdfJs(): Promise<PdfJsBrowserModule> {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs as unknown as PdfJsBrowserModule
}
