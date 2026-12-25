"use client"


import { useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/lib/data/query-keys"
import { readClientScope } from "@/lib/data/scope"
import { studentApiFetch } from "@/lib/auth"
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  AlertCircle,
  PenLine,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { fetchLecturePdfDocument, type LecturePdfDocument } from "@/lib/lecture-pdf-document"
import { withInstructorApiInit } from "@/lib/instructor-api-headers"
import { lecturePdfDownloadName, buildLecturePdfProxyUrl } from "@/lib/resolve-lecture-pdf-url"
import { cn } from "@/lib/utils"

export type LecturePdfViewerHandle = {
  getPageCount: () => number
  getActivePage: () => number
  scrollToPage: (page: number) => void
}

export type LecturePdfViewerProps = {
  pdfUrl: string
  title?: string
  allowDownload: boolean
  lectureId: number
  studentIdString: string | null
  /** Load PDF via same-origin proxy with instructor course headers (no student session). */
  useInstructorPdfProxy?: boolean
  /** Match faculty portal surfaces (--cc-accent, --card, --border). */
  facultyChrome?: boolean
  className?: string
  fillHeight?: boolean
  viewerCaptureRef?: React.RefObject<HTMLDivElement | null>
  onActivePageChange?: (page: number) => void
  workspaceEnabled?: boolean
  workspaceLabel?: string
  workspaceQuestionCount?: number
  onOpenWorkspace?: () => void
}

function PdfPageCanvas({
  pdf,
  pageNumber,
  width,
  shouldRender,
  aspect,
}: {
  aspect: number
  pdf: LecturePdfDocument
  pageNumber: number
  width: number
  shouldRender: boolean
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ratio, setRatio] = useState(aspect)

  useEffect(() => {
    if (!shouldRender || width < 40) {
      if (canvasRef.current) canvasRef.current.width = canvasRef.current.height = 0
      return
    }
    let cancelled = false
    let renderTask: { cancel?: () => void; promise: Promise<void> } | null = null

    ;(async () => {
      try {
        const page = await pdf.getPage(pageNumber)
        if (cancelled) return
        const base = page.getViewport({ scale: 1 })
        const scale = width / base.width
        const viewport = page.getViewport({ scale })
        const canvas = canvasRef.current
        if (!canvas) return
        const pixelWidth = Math.floor(viewport.width)
        const pixelHeight = Math.floor(viewport.height)
        const density = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.floor(pixelWidth * density)
        canvas.height = Math.floor(pixelHeight * density)
        canvas.style.width = `${pixelWidth}px`
        canvas.style.height = `${pixelHeight}px`
        setRatio(base.width / base.height)
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        renderTask = page.render({ canvas, canvasContext: ctx, viewport: page.getViewport({ scale: scale * density }) })
        await renderTask.promise
      } catch (err) {
        if (cancelled) return
        console.warn("[PdfPageCanvas]", pageNumber, err)
      }
    })()

    return () => {
      cancelled = true
      renderTask?.cancel?.()
    }
  }, [shouldRender, pdf, pageNumber, width])

  return (
    <div
      ref={wrapRef}
      data-page={pageNumber}
      className="mx-auto w-full max-w-full bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-white dark:ring-white/10"
      style={{ aspectRatio: ratio, overflow: "hidden" }}
    >
      <canvas ref={canvasRef} className="mx-auto block !h-auto !w-full" />
    </div>
  )
}

/** PDF.js scroll viewer — tracks active page for AI assistant (native iframe PDF does not expose page). */
export const LecturePdfViewer = forwardRef<LecturePdfViewerHandle, LecturePdfViewerProps>(
  function LecturePdfViewer(
    {
      pdfUrl,
      title,
      allowDownload,
      lectureId,
      studentIdString,
      useInstructorPdfProxy = false,
      facultyChrome = false,
      className,
      fillHeight = false,
      viewerCaptureRef,
      onActivePageChange,
      workspaceEnabled = false,
      workspaceLabel = "Workspace",
      workspaceQuestionCount,
      onOpenWorkspace,
    },
    ref,
  ) {
    const fileUrl = useMemo(() => {
      if (studentIdString) {
        return buildLecturePdfProxyUrl(lectureId, { studentId: studentIdString })
      }
      if (useInstructorPdfProxy) {
        return buildLecturePdfProxyUrl(lectureId)
      }
      if (typeof window === "undefined") return pdfUrl
      if (!pdfUrl.startsWith("http://") && !pdfUrl.startsWith("https://")) {
        return `${window.location.origin}${pdfUrl.startsWith("/") ? "" : "/"}${pdfUrl}`
      }
      return pdfUrl
    }, [pdfUrl, lectureId, studentIdString, useInstructorPdfProxy])

    const downloadUrl = useMemo(
      () =>
        studentIdString
          ? buildLecturePdfProxyUrl(lectureId, { studentId: studentIdString, download: true })
          : useInstructorPdfProxy
            ? buildLecturePdfProxyUrl(lectureId, { download: true })
            : fileUrl,
      [fileUrl, lectureId, studentIdString, useInstructorPdfProxy],
    )

    const scrollRef = useRef<HTMLDivElement>(null)
    const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
    const activePageRef = useRef(1)
    const pdfRef = useRef<LecturePdfDocument | null>(null)
    const viewedPagesRef = useRef<Set<number>>(new Set([1]))
    const pendingScrollPageRef = useRef<number | null>(null)
    const [reloadToken, setReloadToken] = useState(0)
    const [progressHydrated, setProgressHydrated] = useState(false)

    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const lastGesture = useRef(0)

    const [expanded, setExpanded] = useState(false)
    useEffect(() => {
      if (!expanded) return
      const close = (e: KeyboardEvent) => { if (e.key === "Escape") setExpanded(false) }
      window.addEventListener("keydown", close)
      return () => window.removeEventListener("keydown", close)
    }, [expanded])
    const [pdf, setPdf] = useState<LecturePdfDocument | null>(null)
    const [numPages, setNumPages] = useState(0)
    const [currentPage, setCurrentPage] = useState(1)
    const [pageInput, setPageInput] = useState("1")
    const queryClient = useQueryClient()
    const [aspect, setAspect] = useState(16 / 9)
    const [viewerWidth, setViewerWidth] = useState(960)

    const publishActivePage = useCallback(
      (page: number, force = false) => {
        const next = Math.max(1, Math.min(numPages || page, page))
        if (!force && activePageRef.current === next) return
        activePageRef.current = next
        viewedPagesRef.current.add(next)
        setCurrentPage(next)
        setPageInput(String(next))
        onActivePageChange?.(next)
      },
      [numPages, onActivePageChange],
    )

    const scrollToPage = useCallback(
      (page: number) => {
        lastGesture.current = 0
        const target = Math.max(1, Math.min(numPages || 1, page))
        const el = pageRefs.current.get(target)
        if (el) {
          const root = scrollRef.current
          if (root) root.scrollTop += el.getBoundingClientRect().top - root.getBoundingClientRect().top
        }
        publishActivePage(target, true)
      },
      [numPages, publishActivePage],
    )

    useImperativeHandle(
      ref,
      () => ({
        getPageCount: () => numPages,
        getActivePage: () => activePageRef.current,
        scrollToPage,
      }),
      [scrollToPage, numPages],
    )

    useEffect(() => {
      setLoading(true)
      setLoadError(null)
      setPdf(null)
      setNumPages(0)
      pdfRef.current = null
      activePageRef.current = 1
      setCurrentPage(1)
      setPageInput("1")
    }, [fileUrl])

    useEffect(() => {
      const controller = new AbortController()
      let cancelled = false
      ;(async () => {
        try {
          // Strict Mode may clean up the first mount before the request starts.
          await Promise.resolve()
          if (cancelled) return
          const doc = await fetchLecturePdfDocument(
            fileUrl,
            useInstructorPdfProxy ? withInstructorApiInit({ cache: "no-store", signal: controller.signal }) : { signal: controller.signal },
          )
          if (cancelled) { void doc.destroy?.(); return }
          pdfRef.current = doc
          const base = (await doc.getPage(1)).getViewport({ scale: 1 })
          if (cancelled) return
          setAspect(base.width / base.height)
          setPdf(doc)
          setNumPages(doc.numPages)
        } catch (err) {
          if (!cancelled) {
            setLoadError(err instanceof Error ? err.message : "Could not load PDF")
          }
        } finally {
          if (!cancelled) setLoading(false)
        }
      })()
      return () => {
        cancelled = true
        controller.abort()
        void pdfRef.current?.destroy?.()
        pdfRef.current = null
      }
    }, [fileUrl, useInstructorPdfProxy, reloadToken])

    useEffect(() => {
      const el = scrollRef.current
      if (!el) return
      let frame = 0
      const measure = () => {
        lastGesture.current = 0
        const next = Math.max(160, el.clientWidth - (window.innerWidth >= 640 ? 32 : 16))
        setViewerWidth(next)
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
          if (!numPages || lastGesture.current) return
          const target = pageRefs.current.get(activePageRef.current)
          if (target) el.scrollTop += target.getBoundingClientRect().top - el.getBoundingClientRect().top
        })
      }
      const ro = new ResizeObserver(measure)
      ro.observe(el)
      return () => { ro.disconnect(); cancelAnimationFrame(frame) }
    }, [loading, numPages])

    const updateActivePageFromScroll = useCallback(() => {
      const root = scrollRef.current
      if (!root || numPages < 1 || pendingScrollPageRef.current ||  (studentIdString && !progressHydrated)) return
      if (Date.now() - lastGesture.current > 1500 || document.querySelector('[role="dialog"]')) return
      const rootRect = root.getBoundingClientRect()
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 2 && root.scrollTop > 0) {
        publishActivePage(numPages)
        return
      }
      const centerY = rootRect.top + Math.min(100, rootRect.height * 0.25)

      let bestPage = 1
      let bestDistance = Number.POSITIVE_INFINITY

      for (let page = 1; page <= numPages; page++) {
        const el = pageRefs.current.get(page)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        const distance = Math.max(rect.top - centerY, centerY - rect.bottom, 0)
        if (distance < bestDistance) {
          bestDistance = distance
          bestPage = page
        }
      }

      publishActivePage(bestPage)

    }, [numPages, publishActivePage, progressHydrated, studentIdString])

    useEffect(() => {
      const root = scrollRef.current
      if (!root || numPages < 1) return

      const markGesture = () => { lastGesture.current = Date.now() }
      const events = ["wheel", "touchmove", "pointerdown", "keydown"]
      events.forEach(type => root.addEventListener(type, markGesture, { passive: true }))
      let raf = 0
      const onScroll = () => {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(updateActivePageFromScroll)
      }
      root.addEventListener("scroll", onScroll, { passive: true })
      return () => {
        events.forEach(type => root.removeEventListener(type, markGesture))
        root.removeEventListener("scroll", onScroll)
        cancelAnimationFrame(raf)
      }
    }, [numPages, updateActivePageFromScroll])

    useEffect(() => {
      if (!studentIdString || !lectureId) return

      let cancelled = false
      const loadProgress = async () => {
        await Promise.resolve()
        if (cancelled) return
        try {
          const res = await fetch(
            `/api/student/lectures/${lectureId}/progress?studentId=${encodeURIComponent(studentIdString)}`,
          )
          if (!res.ok) return
          const data = await res.json()
          if (cancelled) return
          const completed = Array.isArray(data.progress?.completed_slides)
            ? data.progress.completed_slides.map((v: unknown) => Number(v)).filter((n: number) => n > 0)
            : []
          if (completed.length > 0) {
            viewedPagesRef.current = new Set(completed)
          }
          const lastPage = Number(data.progress?.last_viewed_slide_order)
          if (Number.isFinite(lastPage) && lastPage > 0) {
            viewedPagesRef.current.add(lastPage)
            activePageRef.current = lastPage
            setCurrentPage(lastPage)
            setPageInput(String(lastPage))
            pendingScrollPageRef.current = lastPage
          }
        } catch {
          /* ignore */
        } finally {
          if (!cancelled) setProgressHydrated(true)
        }
      }

      void loadProgress()
      return () => { cancelled = true }
    }, [lectureId, studentIdString])

    useEffect(() => {
      if (!studentIdString || !lectureId || numPages < 1 || !progressHydrated) return

      const scope = readClientScope()
      const key = queryKeys.student.lectures(scope, scope.userId ?? studentIdString)
      let lastSaved = Date.now()
      let savedPage = 0
      const saveProgress = () => {
        if (document.hidden || !document.hasFocus()) return
        const elapsed = Math.min(45, Math.floor((Date.now() - lastSaved) / 1000))
        lastSaved += elapsed * 1000
        const page = activePageRef.current
        const completedSlides = [...viewedPagesRef.current].sort((a, b) => a - b)
        studentApiFetch(`/api/student/lectures/${lectureId}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            student_id: studentIdString,
            current_slide: activePageRef.current,
            total_slides: numPages,
            completed_slides: completedSlides,
            bookmarked: false,
            confused: false,
            time_spent_seconds: elapsed,
            notes: "",
          }),
        }).then(res => {
          if (res.ok && savedPage !== page) {
            savedPage = page
            void queryClient.invalidateQueries({ queryKey: key, exact: true })
          }
        }).catch(() => {})
      }

      const interval = window.setInterval(saveProgress, 45_000)
      let timer = 0
      const root = scrollRef.current
      const schedule = () => {
        window.clearTimeout(timer)
        timer = window.setTimeout(saveProgress, 750)
      }
      schedule()
      root?.addEventListener("scroll", schedule, { passive: true })
      return () => {
        root?.removeEventListener("scroll", schedule)
        window.clearTimeout(timer)
        window.clearInterval(interval)
        if (Date.now() - lastSaved > 1000) saveProgress()
      }
    }, [lectureId, studentIdString, numPages, progressHydrated, queryClient])

    useEffect(() => {
      if (!progressHydrated || numPages < 1) return
      const page = pendingScrollPageRef.current
      if (!page || page <= 1) {
        pendingScrollPageRef.current = null
        viewedPagesRef.current.add(1)
        return
      }
      pendingScrollPageRef.current = null
      scrollToPage(page)
    }, [progressHydrated, numPages, scrollToPage])

    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.defaultPrevented || document.querySelector('[role="dialog"]')) return
        const tag = (e.target as HTMLElement | null)?.tagName
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault()
          scrollToPage(activePageRef.current - 1)
        } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault()
          scrollToPage(activePageRef.current + 1)
        }
      }
      window.addEventListener("keydown", onKeyDown)
      return () => window.removeEventListener("keydown", onKeyDown)
    }, [scrollToPage])

    // Use the viewport so portalled Workspace and Cora dialogs stay reachable on mobile.
    const toggleFullscreen = () => setExpanded(value => !value)

    const goPrev = () => scrollToPage(activePageRef.current - 1)
    const goNext = () => scrollToPage(activePageRef.current + 1)

    const commitPageInput = () => {
      const parsed = Number.parseInt(pageInput, 10)
      if (Number.isFinite(parsed)) scrollToPage(parsed)
      else setPageInput(String(currentPage))
    }

    if (loadError) {
      return (
        <div
          className={cn(
            "flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-500/30 dark:bg-red-500/10",
            className,
          )}
        >
          <AlertCircle className="h-10 w-10 text-red-500 dark:text-red-400" />
          <div>
            <p className="font-medium text-red-800 dark:text-red-200">Could not load PDF</p>
            <p className="mt-1 text-sm text-red-600/90 dark:text-red-300/80">{loadError}</p>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setLoadError(null)
                setLoading(true)
                setReloadToken((token) => token + 1)
              }}
            >
              Try again
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                Open PDF in new tab
              </a>
            </Button>
          </div>
        </div>
      )
    }

    return (
      <div
        data-lecture-expanded={expanded || undefined}
        className={cn(
          "flex w-full min-w-0 flex-col overflow-hidden rounded-xl shadow-sm sm:rounded-2xl",
          facultyChrome
            ? "border border-[var(--border)] bg-[var(--card)]"
            : "border border-slate-200/90 bg-white dark:border-white/[0.08] dark:bg-slate-900/80",
          fillHeight && "h-full min-h-0 flex-1",
          expanded && "!fixed !inset-0 z-[85] !h-dvh !w-screen !rounded-none !bg-[var(--card)]",
          className,
        )}
      >
        <div
          className={cn(
            "flex shrink-0 items-center justify-between gap-2 px-2 py-1.5 sm:gap-3 sm:px-4 sm:py-2",
            facultyChrome ? "border-b border-[var(--border)]" : "border-b border-slate-200/80 dark:border-white/[0.06]",
          )}
        >
          <div className="flex min-w-0 items-center gap-0.5 sm:gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={goPrev}
              disabled={loading || currentPage <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-1 text-xs sm:gap-1.5 sm:text-sm">
              <Input
                className="h-8 w-11 px-1 text-center sm:w-14 sm:px-2"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={commitPageInput}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    commitPageInput()
                  }
                }}
                disabled={loading || numPages < 1}
                aria-label="PDF page"
              />
              <span className="text-muted-foreground whitespace-nowrap tabular-nums">/ {numPages || "—"}</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={goNext}
              disabled={loading || currentPage >= numPages}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0 sm:hidden" asChild>
              <a href={fileUrl} target="_blank" rel="noopener noreferrer" aria-label="Open PDF in new tab">
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
            <Button type="button" variant="outline" size="sm" className="hidden h-8 gap-1.5 px-2.5 sm:inline-flex" asChild>
              <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                Open
              </a>
            </Button>
            {workspaceEnabled && onOpenWorkspace ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 shrink-0 sm:hidden"
                  onClick={onOpenWorkspace}
                  aria-label={workspaceLabel}
                >
                  <PenLine className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="hidden h-8 gap-1.5 px-2.5 sm:inline-flex"
                  onClick={onOpenWorkspace}
                >
                  <PenLine className="h-3.5 w-3.5 shrink-0" />
                  {workspaceLabel}
                  {workspaceQuestionCount != null && workspaceQuestionCount > 0 ? (
                    <Badge variant="secondary" className="ml-0.5 h-5 min-w-5 px-1 text-[10px]">
                      {workspaceQuestionCount}
                    </Badge>
                  ) : null}
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={toggleFullscreen}
              aria-label={expanded ? "Exit fullscreen" : "Fullscreen"}
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
            {allowDownload ? (
              <>
                <Button
                  variant="default"
                  size="icon"
                  className={cn(
                    "h-8 w-8 shrink-0 sm:hidden",
                    facultyChrome
                      ? "bg-[var(--cc-accent)] hover:bg-[var(--cc-accent-hover)] text-white border-0"
                      : "bg-primary hover:bg-primary/90 shadow-purple",
                  )}
                  asChild
                >
                  <a
                    href={downloadUrl}
                    download={lecturePdfDownloadName(title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Download PDF"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  className={cn(
                    "hidden h-8 gap-1.5 px-2.5 sm:inline-flex",
                    facultyChrome
                      ? "bg-[var(--cc-accent)] hover:bg-[var(--cc-accent-hover)] text-white border-0"
                      : "bg-primary hover:bg-primary/90 shadow-purple",
                  )}
                  asChild
                >
                  <a
                    href={downloadUrl}
                    download={lecturePdfDownloadName(title)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    Download
                  </a>
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <div
          ref={(node) => {
            scrollRef.current = node
            if (viewerCaptureRef) {
              ;(viewerCaptureRef as React.MutableRefObject<HTMLDivElement | null>).current = node
            }
          }}
          className={cn(
            "relative overflow-y-auto overscroll-contain touch-pan-y [overflow-anchor:none]",
            facultyChrome ? "bg-[var(--muted)]" : "bg-slate-100 dark:bg-slate-950",
            fillHeight ? "h-0 min-h-0 flex-1" : "max-h-[min(70vh,720px)] min-h-[min(60vh,640px)]",
          )}
          tabIndex={-1}
          aria-label="PDF slide scroll area"
        >
          {loading ? (
            <div role="status" aria-label="Loading slides" aria-busy="true" className="absolute inset-0 overflow-hidden p-3 sm:p-4">
              <div className="aspect-video space-y-5 rounded-lg border border-[var(--border)] bg-[var(--card)] p-[6%] motion-safe:animate-pulse">
                <div className="mx-auto h-6 w-1/2 rounded bg-[var(--border)]" />
                {[75, 55, 62, 48].map(w => <div key={w} className="h-3 rounded bg-[var(--border)]" style={{ width: w + "%" }} />)}
              </div>
            </div>
          ) : null}

          {pdf && numPages > 0 ? (
            <div className="grid grid-cols-1 gap-3 p-2 sm:gap-4 sm:p-4">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNumber) => (
                <div
                  key={pageNumber}
                  ref={(el) => {
                    if (el) pageRefs.current.set(pageNumber, el)
                    else pageRefs.current.delete(pageNumber)
                  }}
                >
                  <PdfPageCanvas
                    pdf={pdf}
                    pageNumber={pageNumber}
                    aspect={aspect}
                    width={viewerWidth}
                    shouldRender={pageNumber >= currentPage - 2 && pageNumber <= currentPage + Math.max(3, Math.ceil(1100 * aspect / viewerWidth))}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    )
  },
)
