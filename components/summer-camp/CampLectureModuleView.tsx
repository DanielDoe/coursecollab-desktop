"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CampBlockRenderer } from "@/components/summer-camp/CampBlockRenderer"
import { CampPresentationModuleLayout } from "@/components/summer-camp/CampPresentationModuleLayout"
import { CampLectureContext } from "@/components/summer-camp/camp-lecture-context"
import { FacultySummerCampShell } from "@/components/instructor/FacultySummerCampShell"
import { campQuery } from "@/lib/data/faculty-camp"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { filterBlocksForLecture, layoutLectureModuleBlocks } from "@/lib/summer-camp/lecture-mode"
import { shouldOmitLeadingSectionHeading } from "@/lib/summer-camp/group-module-blocks"
import type { CampModuleBlock } from "@/lib/summer-camp/types"
import { normalizeCampModuleBlock } from "@/lib/summer-camp/block-content"
import { cn } from "@/lib/utils"

type ModuleMeta = {
  id: number
  title: string
  training_id: number
  training_title: string
  training_slug?: string
  project_kind?: string
}

type Props = {
  moduleId: string
  backHref?: string
  /** When true, omit faculty shell chrome (embedded / fullscreen). */
  bare?: boolean
}

export function CampLectureModuleView({ moduleId, backHref, bare = false }: Props) {
  const feed = useQuery(
    campQuery<{ module: ModuleMeta; blocks: CampModuleBlock[] }>(
      "blocks?moduleId=" + encodeURIComponent(moduleId),
      true,
      60000,
    ),
  )
  const moduleMeta = feed.data?.module,
    loading = feed.isLoading,
    loadError = feed.error?.message
  const blocks = useMemo(() => (feed.data?.blocks ?? []).map((b) => normalizeCampModuleBlock(b)), [feed.data])
  const [fullscreen, setFullscreen] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)

  const lectureBlocks = useMemo(() => filterBlocksForLecture(blocks), [blocks])
  const layoutItems = useMemo(() => layoutLectureModuleBlocks(blocks), [blocks])
  const skippedCount = blocks.length - lectureBlocks.length

  const toggleFullscreen = useCallback(async () => {
    const el = stageRef.current
    if (!el) return
    if (el.hasAttribute("popover")) {
      el.hidePopover()
      el.removeAttribute("popover")
      setFullscreen(false)
      return
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await el.requestFullscreen()
    } catch {
      if (!document.fullscreenElement && typeof el.showPopover === "function") {
        el.setAttribute("popover", "manual")
        el.showPopover()
        setFullscreen(true)
      } else toast.error("Fullscreen is unavailable in this window.")
    }
  }, [])

  useEffect(() => {
    const onFs = () =>
      setFullscreen(!!document.fullscreenElement && document.fullscreenElement === stageRef.current)
    document.addEventListener("fullscreenchange", onFs)
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stageRef.current?.hasAttribute("popover")) void toggleFullscreen()
    }
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("fullscreenchange", onFs)
      document.removeEventListener("keydown", escape)
    }
  }, [toggleFullscreen])

  const trainingId = moduleMeta?.training_id
  const resolvedBack =
    backHref ??
    (trainingId
      ? `/faculty/dashboard/summer-camp/training/${trainingId}?tab=modules`
      : "/faculty/dashboard/summer-camp")

  const renderSectionBlock = (block: CampModuleBlock, omitLeadingSectionHeading: boolean) => (
    <CampBlockRenderer block={block} readOnly omitLeadingSectionHeading={omitLeadingSectionHeading} />
  )

  const body = (
    <div
      ref={stageRef}
      className={cn(
        "space-y-4 min-w-0",
        fullscreen &&
          "fixed inset-0 m-0 h-dvh w-screen max-w-none max-h-none border-0 bg-[var(--card)] text-[var(--cc-text)] p-3 sm:p-6 overflow-y-auto",
      )}
    >
      {!bare && !fullscreen && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link href={resolvedBack} className="inline-flex items-center gap-2 font-medium hover:underline">
            <ArrowLeft size={16} />
            Back to modules
          </Link>
          <span className="text-[var(--cc-text-secondary)]">{moduleMeta?.training_title}</span>
        </div>
      )}
      <header className="min-w-0 space-y-1">
        <h1 className="break-words text-lg font-semibold tracking-tight text-[var(--cc-text)] sm:text-xl">
          {moduleMeta?.title || "Lecture"}
        </h1>
        {!fullscreen && (
          <p className="text-sm text-[var(--cc-text-secondary)]">
            Instructor presentation · {lectureBlocks.length} content blocks
            {skippedCount > 0 ? " · " + skippedCount + " interactive blocks hidden" : ""}
          </p>
        )}
      </header>
      {lectureBlocks.length === 0 ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-8 text-center text-sm text-amber-900 dark:text-amber-200">
          No lecture slides in this module — add text, callouts, hero, or presentational cards.
        </div>
      ) : (
        <CampLectureContext.Provider value={true}>
          <CampPresentationModuleLayout
            mode="lecture"
            layoutItems={layoutItems}
            renderSectionBlock={renderSectionBlock}
            shouldOmitLeadingSectionHeading={shouldOmitLeadingSectionHeading}
            renderKnowledgeCheck={() => null}
            onToggleFullscreen={() => void toggleFullscreen()}
            isFullscreen={fullscreen}
          />
        </CampLectureContext.Provider>
      )}
    </div>
  )

  if (loading) {
    const loader = (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
      </div>
    )
    return bare ? loader : <FacultySummerCampShell>{loader}</FacultySummerCampShell>
  }

  if (loadError) {
    const err = (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        <Button variant="outline" onClick={() => void feed.refetch()}>
          Retry
        </Button>
        {loadError}
      </div>
    )
    return bare ? err : <FacultySummerCampShell>{err}</FacultySummerCampShell>
  }

  if (bare) return body

  return <FacultySummerCampShell>{body}</FacultySummerCampShell>
}
