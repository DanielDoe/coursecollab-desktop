"use client"

import { useQueryClient } from "@tanstack/react-query"
import { letterScope } from "./use-letter-inbox"
import { useEffect, useRef, useState } from "react"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { Button } from "@/components/ui/button"

export function SavedLetterPreview({ instructorId }: { instructorId: string }) {
  const client = useQueryClient()
  const pages = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)
  const [ready, setReady] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const target = pages.current!
    let dispose: (() => void) | undefined
    const render = async () => {
      const src = "/pdf.min.mjs"
      const [pdfjs, bytes] = await Promise.all([
        import(/* webpackIgnore: true */ /* @vite-ignore */ src),
        client.fetchQuery({
          queryKey: [...letterScope(), "/settings/preview", instructorId],
          staleTime: 60000,
          gcTime: 120000,
          retry: false,
          queryFn: async ({ signal }) => {
            const response = await instructorApiFetch("/api/instructor/recommendations/settings/preview", {
              headers: { "x-instructor-id": instructorId },
              signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
              cache: "no-store",
            })
            if (!response.ok || !response.headers.get("content-type")?.includes("application/pdf")) throw Error()
            return response.arrayBuffer()
          },
        }),
      ])
      // PDF.js transfers the buffer to its worker. Keep the cached original intact.
      const data = bytes.slice(0)
      if (controller.signal.aborted) return
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs"
      const task = pdfjs.getDocument({ data, isEvalSupported: false })
      dispose = () => {
        void task.destroy()
      }
      const doc = await task.promise
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const canvas = document.createElement("canvas")
        const viewport = page.getViewport({
          scale: Math.min(
            2.5,
            Math.max(
              1.25,
              ((target.clientWidth || 612) * window.devicePixelRatio) / page.getViewport({ scale: 1 }).width,
            ),
          ),
        })
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        canvas.style.cssText =
          "display:block;width:100%;height:auto;background:white;box-shadow:0 3px 16px #02061718"
        canvas.setAttribute("role", "img")
        canvas.setAttribute("aria-label", "Saved letterhead PDF, page " + i)
        await page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport }).promise
        if (controller.signal.aborted) return
        target.append(canvas)
      }
      setReady(true)
    }
    void render().catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    return () => {
      controller.abort()
      dispose?.()
      target.replaceChildren()
    }
  }, [client, instructorId, attempt])
  return (
    <div className="mx-auto w-full max-w-[46rem]">
      {error ? (
        <div role="alert" className="space-y-3 rounded-xl bg-[var(--card)] p-5 text-sm">
          <p>PDF unavailable. Check the saved logo and signature.</p>
          <Button
            type="button"
            onClick={() => {
              setError(false)
              setAttempt((a) => a + 1)
            }}
          >
            Retry preview
          </Button>
        </div>
      ) : (
        !ready && (
          <div role="status" className="aspect-[8.5/11] bg-white p-8 motion-safe:animate-pulse">
            <span className="sr-only">Rendering saved PDF</span>
            <div className="mb-10 h-16 w-2/3 rounded-lg bg-slate-100" />
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="mb-3 h-3 rounded bg-slate-100" />
            ))}
          </div>
        )
      )}
      <div className="space-y-4" ref={pages} />
    </div>
  )
}
