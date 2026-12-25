"use client"

import "./camp-slide-paper.css"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useReducedMotion } from "framer-motion"
import { ChevronLeft, ChevronRight, Clock, LayoutGrid, Maximize2, Minimize2 } from "lucide-react"
import { Button } from "@/components/ui/button"

import { cn } from "@/lib/utils"
import type { CampModuleBlock } from "@/lib/summer-camp/types"
import type { ModuleLayoutItem } from "@/lib/summer-camp/group-module-blocks"
import { sectionDisplayLabel } from "@/lib/summer-camp/group-module-blocks"
import { CampPresentationContext } from "@/components/summer-camp/camp-presentation-context"
import { CAMP_PRESENTATION_SLIDE_BODY } from "@/lib/summer-camp/camp-presentation-styles"

type Slide = {
  id: string
  title: string
  subtitle?: string
  estimatedMinutes?: number
  kind: "section" | "knowledge_check"
  /** Opening cover hero — full-bleed visual behind module title */
  isCoverSlide?: boolean
  render: () => ReactNode
}

/** Keep presentation slides scannable — chunk dense sections at block boundaries. */
const MAX_BLOCKS_PER_SLIDE = 4
const MAX_CHARS_PER_SLIDE = 3200

function chunkSectionBlocks(blocks: CampModuleBlock[]): CampModuleBlock[][] {
  if (blocks.length <= MAX_BLOCKS_PER_SLIDE) {
    const size = blocks.reduce((n, b) => n + JSON.stringify(b.content ?? {}).length, 0)
    if (size <= MAX_CHARS_PER_SLIDE) return [blocks]
  }

  const chunks: CampModuleBlock[][] = []
  let current: CampModuleBlock[] = []
  let currentSize = 0

  const flush = () => {
    if (current.length === 0) return
    chunks.push(current)
    current = []
    currentSize = 0
  }

  for (const block of blocks) {
    const blockSize = JSON.stringify(block.content ?? {}).length
    const wouldOverflow =
      current.length >= MAX_BLOCKS_PER_SLIDE ||
      (current.length > 0 && currentSize + blockSize > MAX_CHARS_PER_SLIDE)

    if (wouldOverflow) flush()

    current.push(block)
    currentSize += blockSize
  }

  flush()
  return chunks.length > 0 ? chunks : [blocks]
}

function parsePartMeta(title: string): { label: string; subtitle?: string; minutes?: number } {
  const partMatch = title.match(/^Part ([IVXLC\d]+)\s*[—–-]\s*(.+)$/i)
  if (partMatch) {
    return { label: `Part ${partMatch[1]}`, subtitle: partMatch[2].trim() }
  }
  const sectionMatch = title.match(/^Section \d+\s*[—–-]\s*(.+)$/)
  if (sectionMatch) return { label: sectionDisplayLabel(title), subtitle: sectionMatch[1].trim() }
  return { label: sectionDisplayLabel(title) }
}

function slideListTitle(slide: Slide): string {
  if (slide.kind === "knowledge_check") return slide.title
  return slide.subtitle ?? slide.title
}

function SlideNavigatorList({
  slides,
  activeIndex,
  onSelect,
  search,
}: {
  slides: Slide[]
  search: string
  activeIndex: number
  onSelect: (index: number) => void
}) {
  return (
    <div className="max-h-[min(42vh,380px)] overflow-y-auto space-y-1 pr-1 scrollbar-themed">
      {slides.map((s, i) => {
        if (![i + 1, s.title, s.subtitle].join(" ").toLowerCase().includes(search.trim().toLowerCase()))
          return null
        const isActive = i === activeIndex
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(i)}
            className={cn(
              "w-full text-left rounded-lg px-3 py-2.5 transition-colors",
              isActive
                ? "bg-[var(--cc-accent-soft)] text-[var(--cc-text)]"
                : "hover:bg-violet-50 dark:hover:bg-violet-950/40 text-slate-800 dark:text-slate-200",
            )}
          >
            <div className="flex items-start gap-2.5">
              <span
                className={cn(
                  "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-bold",
                  isActive
                    ? "bg-[var(--card)] text-[var(--cc-text)]"
                    : "bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200",
                )}
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug">{slideListTitle(s)}</p>
                {s.kind === "section" && s.subtitle && s.subtitle !== s.title ? (
                  <p className={cn("text-xs mt-0.5 leading-snug", "text-[var(--cc-text-secondary)]")}>{s.title}</p>
                ) : null}
                {s.kind === "knowledge_check" ? (
                  <p
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-wide mt-1",
                      isActive ? "text-amber-100" : "text-amber-700 dark:text-amber-400",
                    )}
                  >
                    Knowledge check
                  </p>
                ) : null}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

type Props = {
  checkTarget?: { blockId: number }
  layoutItems: ModuleLayoutItem[]
  renderSectionBlock: (block: CampModuleBlock, omitLeadingSectionHeading: boolean) => ReactNode
  shouldOmitLeadingSectionHeading: (block: CampModuleBlock, groupTitle: string) => boolean
  renderKnowledgeCheck: (block: CampModuleBlock) => ReactNode
  /** Instructor lecture deck — content-only slides, no student assessments. */
  mode?: "student" | "lecture"
  isFullscreen?: boolean
  onToggleFullscreen?: () => void
}

export function CampPresentationModuleLayout({
  layoutItems,
  renderSectionBlock,
  shouldOmitLeadingSectionHeading,
  renderKnowledgeCheck,

  checkTarget,
  isFullscreen = false,
  onToggleFullscreen,
}: Props) {
  const slides = useMemo(() => {
    const out: Slide[] = []
    for (const item of layoutItems) {
      if (item.type === "knowledge_check") {
        out.push({
          id: `kc-${item.block.id}`,
          title: String((item.block.content as { title?: string }).title ?? "Knowledge Check"),
          kind: "knowledge_check",
          render: () => (
            <CampPresentationContext.Provider value={true}>
              {renderKnowledgeCheck(item.block)}
            </CampPresentationContext.Provider>
          ),
        })
        continue
      }
      const group = item.group
      const meta = parsePartMeta(group.title)
      const coverHero = group.blocks.find(
        (b) =>
          b.block_type === "hero" && String((b.content as { variant?: string } | null)?.variant ?? "") === "cover",
      )
      const blockChunks = chunkSectionBlocks(group.blocks)

      blockChunks.forEach((chunkBlocks, chunkIndex) => {
        const multiChunk = blockChunks.length > 1
        out.push({
          id: multiChunk ? `${group.id}-chunk-${chunkIndex}` : group.id,
          title: meta.label,
          subtitle: multiChunk
            ? `${meta.subtitle ?? sectionDisplayLabel(group.title)} (${chunkIndex + 1}/${blockChunks.length})`
            : meta.subtitle,
          kind: "section",
          isCoverSlide: Boolean(coverHero) && chunkIndex === 0,
          render: () => (
            <CampPresentationContext.Provider value={true}>
              <div className={coverHero && chunkIndex === 0 ? "space-y-0" : "space-y-4 sm:space-y-5"}>
                {chunkBlocks.map((block, blockIndex) => {
                  const node = renderSectionBlock(
                    block,
                    blockIndex === 0 && chunkIndex === 0 && shouldOmitLeadingSectionHeading(block, group.title),
                  )
                  const isHero = block.block_type === "hero"
                  const isCoverChunk = Boolean(coverHero) && chunkIndex === 0

                  if (isHero) {
                    return <div key={block.id}>{node}</div>
                  }
                  if (isCoverChunk) {
                    return (
                      <div
                        key={block.id}
                        className="px-4 sm:px-6 py-3 sm:py-4 first-of-type:pt-4 sm:first-of-type:pt-5 last:pb-5 sm:last:pb-6"
                      >
                        <div className={CAMP_PRESENTATION_SLIDE_BODY}>{node}</div>
                      </div>
                    )
                  }
                  return (
                    <div key={block.id}>
                      <div className={CAMP_PRESENTATION_SLIDE_BODY}>{node}</div>
                    </div>
                  )
                })}
              </div>
            </CampPresentationContext.Provider>
          ),
        })
      })
    }
    return out
  }, [layoutItems, renderKnowledgeCheck, renderSectionBlock, shouldOmitLeadingSectionHeading])

  const [index, setIndex] = useState(0)
  const [navOpen, setNavOpen] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [search, setSearch] = useState("")

  const slide = slides[index]
  const total = slides.length

  const goTo = useCallback(
    (next: number) => {
      setSearch("")
      setNavOpen(false)
      bar.current?.scrollIntoView({ block: "nearest" })
      setIndex(Math.min(Math.max(next, 0), Math.max(total - 1, 0)))
    },
    [total],
  )

  const checkIndex = checkTarget ? slides.findIndex((s) => s.id === "kc-" + checkTarget.blockId) : -1
  useEffect(() => {
    if (checkTarget && checkIndex >= 0) {
      goTo(checkIndex)
      setNavOpen(false)
    }
  }, [checkTarget, checkIndex, goTo])
  const go = useCallback(
    (delta: number) => {
      goTo(index + delta)
    },
    [goTo, index],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && navOpen) {
        setNavOpen(false)
        return
      }
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        navOpen ||
        (e.target instanceof Element &&
          e.target.closest("input,textarea,select,button,[contenteditable=true],[role=combobox],[role=slider]"))
      )
        return
      if (["Home", "End", "PageDown", "PageUp", "ArrowRight", "ArrowLeft"].includes(e.key)) e.preventDefault()
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1)
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1)
      if (e.key === "Home") goTo(0)
      if (e.key === "End") goTo(total - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, goTo, total, navOpen])

  if (!slide || total === 0) return null

  const selectSlide = (i: number) => {
    goTo(i)
    setNavOpen(false)
  }

  const query = search.trim().toLowerCase()
  const hasMatch = slides.some((s, i) => [i + 1, s.title, s.subtitle].join(" ").toLowerCase().includes(query))
  return (
    <div className="min-w-0 space-y-3">
      <div ref={bar} className="scroll-mt-3" />
      <div className="sticky top-0 z-30 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 text-[var(--cc-text)]">
        <div className="flex items-center gap-1 sm:gap-2">
          <Button size="sm" variant="ghost" aria-label="Previous slide" disabled={!index} onClick={() => go(-1)}>
            <ChevronLeft size={17} />
            <span className="hidden sm:inline">Previous</span>
          </Button>
          <button
            className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-1 py-2 text-sm hover:bg-[var(--muted)]"
            type="button"
            aria-expanded={navOpen}
            onClick={() => {
              setSearch("")
              setNavOpen((v) => !v)
            }}
          >
            <LayoutGrid className="size-4 shrink-0" />
            <span className="shrink-0 font-medium tabular-nums">
              Slide {index + 1} of {total}
            </span>
            <span className="hidden truncate text-[var(--cc-text-secondary)] md:inline">
              {slideListTitle(slide)}
            </span>
          </button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Next slide"
            disabled={index === total - 1}
            onClick={() => go(1)}
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight size={17} />
          </Button>
          {onToggleFullscreen && (
            <Button
              variant="outline"
              size="icon"
              className="size-8 shrink-0 shadow-none"
              aria-label={isFullscreen ? "Exit fullscreen" : "Present fullscreen"}
              onClick={onToggleFullscreen}
            >
              {isFullscreen ? <Minimize2 /> : <Maximize2 />}
            </Button>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="Slide progress"
          aria-valuemin={1}
          aria-valuenow={index + 1}
          aria-valuemax={total}
          className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--muted)]"
        >
          <div
            className={cn("h-full rounded-full bg-[var(--primary)]", !reduced && "transition-[width]")}
            style={{ width: ((index + 1) / total) * 100 + "%" }}
          />
        </div>
        {navOpen && (
          <section className="pt-2">
            <input
              aria-label="Search slides"
              placeholder="Find a slide by title or number"
              className="mb-2 h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {hasMatch ? (
              <SlideNavigatorList slides={slides} activeIndex={index} onSelect={selectSlide} search={search} />
            ) : (
              <p role="status" className="p-3 text-sm">
                No matching slides
              </p>
            )}
          </section>
        )}
      </div>
      <article
        key={slide.id}
        className={cn(
          "min-w-0 overflow-hidden rounded-2xl border border-[var(--border)]",
          slide.isCoverSlide ? "bg-slate-950" : "bg-[var(--card)]",
        )}
      >
        {!slide.isCoverSlide && slide.kind !== "knowledge_check" && (
          <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-4 sm:px-6">
            <div className="min-w-0">
              {slide.subtitle && slide.subtitle !== slide.title && (
                <p className="mb-1 text-xs font-medium text-[var(--cc-text-secondary)]">{slide.title}</p>
              )}
              <h2 className="break-words text-xl font-semibold tracking-tight text-[var(--cc-text)] sm:text-2xl">
                {slide.subtitle || slide.title}
              </h2>
            </div>
            {slide.estimatedMinutes ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-[var(--cc-text-secondary)]">
                <Clock size={14} />
                {slide.estimatedMinutes} min
              </span>
            ) : null}
          </header>
        )}
        <div className={cn("min-w-0", !slide.isCoverSlide && slide.kind !== "knowledge_check" && "p-3 sm:p-5")}>
          {slide.render()}
        </div>
      </article>
      {total > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={() => go(-1)} disabled={index === 0}>
            Previous
          </Button>
          <Button size="sm" disabled={index === total - 1} onClick={() => go(1)}>
            {index === total - 1 ? "Last slide" : "Continue"}
            <ChevronRight size={15} />
          </Button>
        </div>
      )}
    </div>
  )
}
