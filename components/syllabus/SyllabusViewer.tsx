"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  GraduationCap,
  MapPin,
  Percent,
  Search,
  Shield,
  Target,
  User,
  Building2,
  X,
} from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SyllabusSectionView } from "@/components/syllabus/SyllabusSectionView"
import { SyllabusPdfViewer } from "@/components/syllabus/SyllabusPdfViewer"
import { SyllabusUniversityHeader } from "@/components/syllabus/SyllabusUniversityHeader"
import { SyllabusViewTracker } from "@/components/syllabus/SyllabusViewTracker"
import { filterSectionsByQuery } from "@/lib/syllabus/section-search"
import { getStudentVisibleSections } from "@/lib/syllabus/syllabus-section-merge"
import type { SyllabusCourseInfo } from "@/lib/syllabus/syllabus-course-info"
import type { CourseSyllabus, SyllabusSection } from "@/lib/syllabus/types"
import { SyllabusAccentProvider, useSyllabusAccent } from "@/lib/syllabus/syllabus-accent"
import { PORTAL_OUTLINE_BTN } from "@/lib/appearance/portal-nav-classes"
import { SYLLABUS_TILE } from "@/lib/syllabus/syllabus-surface-classes"
import { cn } from "@/lib/utils"

type SyllabusViewerProps = {
  syllabus: CourseSyllabus
  courseInfo?: SyllabusCourseInfo | null
  showStatusBadge?: boolean
  studentId?: string
  interactive?: boolean
}

const SECTION_ICONS: Record<string, typeof BookOpen> = {
  "instructor-info": User,
  "general-course-info": MapPin,
  "objectives-outcomes": Target,
  "required-materials": BookOpen,
  "schedule-assessments": CalendarDays,
  "exam-quiz-schedule": ClipboardList,
  "lecture-topics": GraduationCap,
  grading: Percent,
  "course-policies": Shield,
  "university-policies": Building2,
}

function sectionBadge(section: SyllabusSection): string | null {
  const rows = section.content.rows?.length ?? 0
  const tableRows =
    section.content.tables?.reduce((sum, t) => sum + (t.rows?.length ?? 0), 0) ?? 0
  if (section.sectionId === "schedule-assessments" && tableRows) return `${tableRows} assessments`
  if (section.sectionId === "lecture-topics" && rows) return `${rows} lectures`
  if (section.sectionId === "grading" && rows) return `${rows} categories`
  return null
}

function SyllabusViewerBody({
  syllabus,
  courseInfo,
  showStatusBadge = false,
  studentId,
  interactive = false,
}: SyllabusViewerProps) {
  const accent = useSyllabusAccent()
  const [searchQuery, setSearchQuery] = useState("")
  const [openSections, setOpenSections] = useState<string[]>([])
  const [activeSection, setActiveSection] = useState<string | null>(null)
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({})
  const toolbarRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [scrollRootReady, setScrollRootReady] = useState(false)

  const bindScrollRef = useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node
    setScrollRootReady(Boolean(node))
  }, [])

  const visibleSections = useMemo(
    () => getStudentVisibleSections(syllabus.sections),
    [syllabus.sections],
  )
  const hasPdf = Boolean(syllabus.pdfUrl)
  const isPdfMode =
    (syllabus.contentMode === "pdf" && hasPdf) ||
    (visibleSections.length === 0 && hasPdf)

  const filteredSections = useMemo(
    () => filterSectionsByQuery(visibleSections, searchQuery),
    [visibleSections, searchQuery],
  )

  useEffect(() => {
    if (isPdfMode) return
    if (searchQuery.trim()) {
      setOpenSections(filteredSections.map((s) => s.sectionId))
      return
    }
    setOpenSections(visibleSections.map((s) => s.sectionId))
  }, [visibleSections, filteredSections, searchQuery, isPdfMode])

  useEffect(() => {
    if (!interactive || isPdfMode) return
    const root = scrollRef.current
    if (!root) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id.replace("syllabus-section-", ""))
        }
      },
      { root, rootMargin: "-12% 0px -55% 0px", threshold: [0, 0.25, 0.5] },
    )
    filteredSections.forEach((s) => {
      const el = sectionRefs.current[s.sectionId]
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [filteredSections, interactive, isPdfMode, scrollRootReady])

  const scrollToSection = useCallback((sectionId: string) => {
    setOpenSections((prev) => (prev.includes(sectionId) ? prev : [...prev, sectionId]))
    requestAnimationFrame(() => {
      const container = scrollRef.current
      const el = sectionRefs.current[sectionId]
      if (!el) return
      if (!container) {
        el.scrollIntoView({ behavior: "smooth", block: "start" })
        return
      }
      const offset = el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 8
      container.scrollTo({ top: offset, behavior: "smooth" })
    })
  }, [])

  const expandAll = () => setOpenSections(filteredSections.map((s) => s.sectionId))
  const collapseAll = () => setOpenSections([])

  const lastUpdated = new Date(syllabus.updatedAt).toLocaleDateString(undefined, {
    timeZone: "America/Chicago", year: "numeric",
    month: "long",
    day: "numeric",
  })

  const calendarContext = useMemo(
    () => ({
      courseTitle: syllabus.title,
      term: syllabus.term,
    }),
    [syllabus.title, syllabus.term],
  )

  if (isPdfMode) {
    return (
      <SyllabusPdfViewer
        syllabus={syllabus}
        showStatusBadge={showStatusBadge}
        studentId={studentId}
      />
    )
  }

  const universityHeader = (
    <SyllabusUniversityHeader
      className={interactive ? "rounded-2xl bg-[var(--muted)]/40 p-4 text-left sm:p-5 [&>div:first-child]:float-left [&>div:first-child]:mr-4 [&>div:first-child]:mb-2 [&>div:first-child]:rounded-xl [&>div:first-child]:bg-white [&>div:first-child]:p-2 [&>div:first-child_img]:max-h-14 [&>div:first-child_img]:w-14 [&>h1]:text-lg dark:[&>h1_span]:!text-white [&>div:last-child]:clear-both sm:[&>div:last-child]:justify-start" : undefined}
      courseInfo={courseInfo}
      syllabus={syllabus}
      showStatusBadge={
        showStatusBadge ? (
          <Badge
            variant="secondary"
            className={
                syllabus.status === "published"
                ? "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
            }
          >
            {syllabus.status === "published" ? "Published" : "Draft"}
          </Badge>
        ) : undefined
      }
      footer={
        <p className="flex items-center gap-2 text-xs text-[var(--cc-text-muted)]">
          <CalendarDays className="h-3.5 w-3.5" />
          Last updated {lastUpdated}
        </p>
      }
    />
  )

  const syllabusToolbar = (
    <div
      id="syllabus-toolbar"
      ref={toolbarRef}
      className="shrink-0 space-y-2.5 border-b border-[var(--border)] px-4 py-4 sm:px-5 sm:py-4"
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search syllabus" placeholder="Search syllabus…"
            className="h-11 rounded-xl border-0 bg-[var(--muted)] pl-9 pr-9 shadow-none focus-visible:ring-1 focus-visible:ring-[var(--cc-accent)]/30"
          />
          {searchQuery ? (
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--cc-text-muted)] hover:bg-[var(--card)]"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5 [&>button]:flex-1">
          <Button type="button" variant="ghost" size="sm" onClick={expandAll} className={cn("h-11 rounded-xl", PORTAL_OUTLINE_BTN)}>
            <ChevronDown className="mr-1 h-4 w-4" />
            Expand all
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={collapseAll} className={cn("h-11 rounded-xl", PORTAL_OUTLINE_BTN)}>
            <ChevronUp className="mr-1 h-4 w-4" />
            Collapse all
          </Button>
        </div>
      </div>

      <div className="relative lg:hidden">
        <select aria-label="Jump to syllabus section" value=""
          className="h-11 w-full appearance-none rounded-xl border border-[var(--border)] bg-[var(--card)] pl-3 pr-10 text-sm font-medium text-[var(--cc-text)]"
          onChange={e => { if (e.target.value) scrollToSection(e.target.value) }}>
          <option value="" disabled>Jump to section ({filteredSections.length})</option>
          {filteredSections.map(section => <option key={section.sectionId} value={section.sectionId}>{section.title}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" />
      </div>

      {searchQuery ? (
        <p className="break-words text-xs text-[var(--cc-text-muted)]">
          Showing {filteredSections.length} of {visibleSections.length} sections matching &ldquo;{searchQuery}&rdquo;
        </p>
      ) : null}
      <p className="text-xs text-[var(--cc-accent-dark)]">
        First review · 1.5 engagement credits
      </p>
    </div>
  )

  const sectionsBody =
    filteredSections.length === 0 ? (
      <p className="py-12 text-center text-muted-foreground">
        {searchQuery ? "No sections match your search." : "No syllabus sections are visible yet."}
      </p>
    ) : (
      <div className={cn(interactive && "relative z-0 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6")}>
        {interactive ? (
          <aside className="hidden lg:block">
            <nav
              aria-label="Syllabus sections"
              className="sticky top-0 z-10 flex max-h-[min(70vh,calc(100dvh-14rem))] flex-col overflow-hidden rounded-xl bg-[var(--muted)]/50"
            >
              <p className="shrink-0 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--cc-text-muted)]">
                On this page
              </p>
              <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-2 [scrollbar-width:thin]">
                {visibleSections.map((section) => {
                  const isActive = activeSection === section.sectionId
                  const matchesSearch =
                    !searchQuery.trim() ||
                    filteredSections.some((s) => s.sectionId === section.sectionId)
                  if (!matchesSearch) return null
                  const badge = sectionBadge(section)
                  return (
                    <li key={section.sectionId}>
                      <button
                        type="button"
                        disabled={!matchesSearch} aria-current={isActive ? "location" : undefined} onClick={() => scrollToSection(section.sectionId)}
                        className={cn(
                          "w-full rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                          isActive
                            ? accent.navActive
                            : "text-[var(--cc-text-muted)] hover:bg-[var(--card)] hover:text-[var(--cc-text)]",
                        )}
                      >
                        <span className="line-clamp-2">{section.title}</span>
                        {badge ? (
                          <span className="mt-0.5 block text-[10px] font-normal text-[var(--cc-text-muted)]">
                            {badge}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </nav>
          </aside>
        ) : null}

        <Accordion
          type="multiple"
          value={interactive ? openSections : undefined}
          defaultValue={interactive ? undefined : visibleSections.map((s) => s.sectionId)}
          onValueChange={interactive ? setOpenSections : undefined}
          className={cn(
            "relative z-0 min-w-0 flex-1",
            interactive ? "divide-y divide-[var(--border)]" : "space-y-3",
          )}
        >
          {filteredSections.map((section) => {
            const Icon = SECTION_ICONS[section.sectionId] ?? BookOpen
            const badge = sectionBadge(section)
            return (
              <div
                key={section.sectionId}
                id={`syllabus-section-${section.sectionId}`}
                ref={(el) => {
                  sectionRefs.current[section.sectionId] = el
                }}
                className="scroll-mt-3"
              >
                <AccordionItem
                  value={section.sectionId}
                  className={cn(
                    "relative z-0 border-0 px-1",
                    interactive ? "bg-transparent shadow-none" : cn(SYLLABUS_TILE, "px-4"),
                  )}
                >
                  <AccordionTrigger className="py-4 text-left hover:no-underline">
                    <span className="flex min-w-0 items-center gap-3">
                      {interactive ? (
                        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", accent.bgIcon)}>
                          <Icon className="h-4 w-4" />
                        </span>
                      ) : null}
                      <span className="min-w-0">
                        <span className={cn("block font-semibold", accent.text)}>
                          {section.title}
                        </span>
                        {badge ? (
                          <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{badge}</span>
                        ) : null}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-5">
                    <SyllabusSectionView
                      section={section}
                      highlight={searchQuery}
                      interactive={interactive}
                      calendarContext={calendarContext}
                      studentId={studentId}
                    />
                  </AccordionContent>
                </AccordionItem>
              </div>
            )
          })}
        </Accordion>
      </div>
    )

  if (interactive) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        {studentId ? <SyllabusViewTracker syllabus={syllabus} studentId={studentId} /> : null}
        {syllabusToolbar}
        <div
          ref={bindScrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]"
        >
          <div className="space-y-6 px-4 pb-6 pt-4 sm:px-5">
            {universityHeader}
            {sectionsBody}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {studentId ? <SyllabusViewTracker syllabus={syllabus} studentId={studentId} /> : null}
      {universityHeader}
      {sectionsBody}
    </div>
  )
}

export function SyllabusViewer(props: SyllabusViewerProps) {
  const accentMode = props.interactive ? "portal" : "brand"
  return (
    <SyllabusAccentProvider accent={accentMode}>
      <SyllabusViewerBody {...props} />
    </SyllabusAccentProvider>
  )
}
