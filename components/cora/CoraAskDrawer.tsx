"use client"

import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion } from "framer-motion"
import { MessageSquare, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CORA_NAME } from "@/lib/cora/constants"
import type { CoraProblemContext } from "@/lib/cora/types"
import { cn } from "@/lib/utils"

// Keep optional tutoring code and its charts out of the assessment startup path.
function createPanel() {
  return lazy(() => import("@/components/codebench/CodebenchAskCoraPanel")
    .then(module => ({ default: module.CodebenchAskCoraPanel })))
}

let CodebenchAskCoraPanel = createPanel()

class TutorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() {
    // React.lazy retains a failed import. Opening the drawer again should retry.
    CodebenchAskCoraPanel = createPanel()
  }
  render() {
    if (this.state.failed) return (
      <p role="alert" className="p-3 text-sm text-[var(--cc-text)]">
        Cora couldn’t load. Close and reopen this panel to try again.
      </p>
    )
    return this.props.children
  }
}

type Props = {
  open: boolean
  onClose: () => void
  problem: CoraProblemContext | null
  studentId: string | null
  title?: string
  subtitle?: string
  theme?: "light" | "dark"
  /**
   * `panel` — third column beside quiz content (nothing covered).
   * `overlay` — fixed slide-over (e.g. lecture workspace).
   */
  variant?: "panel" | "overlay"
  topOffsetPx?: number
  className?: string
}

function useOverlayTopPx(open: boolean, topOffsetPx?: number) {
  const [topPx, setTopPx] = useState(topOffsetPx ?? 0)

  useEffect(() => {
    if (!open) return
    if (topOffsetPx !== undefined) {
      setTopPx(topOffsetPx)
      return
    }
    const measure = () => {
      const chrome = document.querySelector("[data-quiz-chrome]")
      const next = chrome ? Math.round(chrome.getBoundingClientRect().height) : 0
      setTopPx((prev) => (prev === next ? prev : next))
    }
    measure()
    const chrome = document.querySelector("[data-quiz-chrome]")
    const ro = chrome ? new ResizeObserver(measure) : null
    ro?.observe(chrome as Element)
    window.addEventListener("resize", measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [open, topOffsetPx])

  return topPx
}

function CoraAskDrawerBody({
  title,
  subtitle,
  onClose,
  problem,
  studentId,
  theme,
  panelKey,
  importedLabel,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  problem: CoraProblemContext | null
  studentId: string | null
  theme: "light" | "dark"
  panelKey: string
  importedLabel: string | null
}) {
  return (
    <>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--card)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]">
            <MessageSquare className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--cc-text)]">{title}</p>
            {subtitle ? (
              <p className="truncate text-xs text-[var(--cc-text-muted)]">{subtitle}</p>
            ) : null}
          </div>
        </div>
        <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full" onClick={onClose}>
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4">
        {problem ? (
          <TutorBoundary key={panelKey}>
            <Suspense fallback={<p role="status" className="p-3 text-sm text-[var(--cc-text-muted)]">Loading Cora…</p>}>
              <CodebenchAskCoraPanel
                code=""
                studentId={studentId}
                theme={theme}
                learningMode="intermediate"
                assessmentEmbed
                skipHandoffConsume
                retainImportedQuestion
                initialImportedQuestion={problem}
                initialImportedLabel={importedLabel}
                className="h-full min-h-0"
              />
            </Suspense>
          </TutorBoundary>
        ) : null}
      </div>
    </>
  )
}

export function CoraAskDrawer({
  open,
  onClose,
  problem,
  studentId,
  title = `Ask ${CORA_NAME}`,
  subtitle,
  theme = "dark",
  variant = "panel",
  topOffsetPx,
  className,
}: Props) {
  const [mounted, setMounted] = useState(false)
  const topPx = useOverlayTopPx(variant === "overlay" && open, topOffsetPx)
  const importedLabel = problem?.title ?? subtitle ?? null
  const panelKey = problem
    ? `${problem.source}-${problem.questionId ?? problem.quizId ?? "q"}-${problem.questionText.slice(0, 32)}`
    : "empty"

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open) return null

  const body = (
    <CoraAskDrawerBody
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      problem={problem}
      studentId={studentId}
      theme={theme}
      panelKey={panelKey}
      importedLabel={importedLabel}
    />
  )

  if (variant === "panel") {
    return (
      <aside
        role="complementary"
        aria-label={title}
        className={cn(
          "flex min-h-0 w-[min(100%,26rem)] shrink-0 flex-col self-stretch overflow-hidden border-l border-[var(--border)] bg-[var(--cc-background)] text-[var(--cc-text)]",
          "max-lg:w-[min(100%,22rem)] max-md:h-[min(44dvh,440px)] max-md:w-full max-md:border-l-0 max-md:border-t",
          className,
        )}
      >
        {body}
      </aside>
    )
  }

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      <motion.aside
        key="cora-ask-overlay"
        role="dialog"
        aria-modal="false"
        aria-label={title}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 260 }}
        className={cn(
          "fixed right-0 z-[10040] flex flex-col border-l border-[var(--border)] bg-[var(--cc-background)] text-[var(--cc-text)] shadow-2xl",
          "w-[min(100vw,28rem)] sm:w-[min(100vw,30rem)]",
          className,
        )}
        style={{
          top: topPx,
          height: `calc(100dvh - ${topPx}px)`,
        }}
      >
        {body}
      </motion.aside>
    </AnimatePresence>,
    document.body,
  )
}
