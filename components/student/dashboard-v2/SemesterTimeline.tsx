"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { LayoutGrid, ListTree, CalendarDays, BookOpen, Radio, Clock3, AlarmClock, CircleCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  resolveStudentDatabaseId,
  resolveStudentDisplayId,
  resolveStudentSection,
} from "@/lib/auth"
import { getStudentSemesterTimeline } from "@/lib/student-semester-timeline-client"
import {
  filterTimelineByLane,
  filterTimelineByStatus,
  type SemesterTimelineItem,
  type SemesterTimelineStatus,
  type TimelineLane,
} from "@/lib/student-semester-timeline"
import { STUDENT_CONTENT } from "@/lib/student-color-hunt-theme"
import { CardWrapper } from "./CardWrapper"
import {
  SemesterScheduleTable,
  SemesterScheduleView,
} from "./SemesterTimelineSchedule"

type Filter = "all" | SemesterTimelineStatus
type ViewMode = "timeline" | "table"

type Props = {
  compact?: boolean
  limit?: number
  showFilters?: boolean
  showViewToggle?: boolean
  className?: string
}

export function SemesterTimeline({
  compact = false,
  limit,
  showFilters = !compact,
  showViewToggle = !compact,
  className,
}: Props) {
  const [items, setItems] = useState<SemesterTimelineItem[]>([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [lane, setLane] = useState<TimelineLane>("happened")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [viewMode, setViewMode] = useState<ViewMode>("timeline")

  useEffect(() => {
    const dbId = resolveStudentDatabaseId()
    const displayId = resolveStudentDisplayId()
    const section = resolveStudentSection()
    if (!dbId) {
      setFailed(true)
      setLoading(false)
      return
    }

    setLoading(true)
    setFailed(false)
    let active = true
    getStudentSemesterTimeline(dbId, displayId || dbId, section, rows => {
      if (active) setItems(rows)
    })
      .then(rows => { if(active) setItems(rows) })
      .catch(() => {
        if (!active) return
        setFailed(true)
      })
      .finally(() => { if(active) setLoading(false) })
    return () => { active = false }
  }, [attempt])

  const laneItems = useMemo(() => filterTimelineByLane(items, lane), [items, lane])
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const matches = filterTimelineByStatus(laneItems, filter)
    return query ? matches.filter(item => item.title.toLowerCase().includes(query)) : matches
  }, [laneItems, filter, search])
  const visible = useMemo(() => {
    if (!limit) return filtered
    if (!compact) return filtered.slice(0, limit)
    const now = Date.now()
    const next = filtered.findIndex(item => Date.parse(item.sortAt) >= now)
    const start = next < 0 ? filtered.length - limit : Math.min(next - 1, filtered.length - limit)
    return filtered.slice(Math.max(0, start), Math.max(0, start) + limit)
  }, [compact, filtered, limit])

  const happenedCount = useMemo(() => filterTimelineByLane(items, "happened").length, [items])
  const plannedCount = useMemo(() => filterTimelineByLane(items, "planned").length, [items])

  const filterCounts = useMemo(() => {
    const counts: Record<Filter, number> = {
      all: laneItems.length,
      coming_soon: 0,
      open: 0,
      past_due: 0,
      completed: 0,
      syllabus: 0,
    }
    for (const item of laneItems) counts[item.status]++
    return counts
  }, [laneItems])

  function selectLane(next: TimelineLane) {
    setSearch("")
    setLane(next)
    setFilter("all")
  }

  if (failed && !loading && !items.length) {
    return <div role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm">
      The timeline could not load. <button className="underline" onClick={() => setAttempt(n => n + 1)}>Retry</button>
    </div>
  }
  if (loading && !items.length) {
    return (
      <div role="status" aria-label="Loading semester timeline" className={cn("space-y-3 motion-safe:animate-pulse",className)}>
        {!compact && <div className="grid grid-cols-2 gap-2">{[0,1].map(i=><div key={i} className="h-12 rounded-xl bg-[var(--muted)]"/>)}</div>}
        {!compact && <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{[0,1,2,3].map(i=><div key={i} className="h-28 rounded-2xl bg-[var(--muted)]"/>)}</div>}
        {Array.from({length:compact ? 3 : 5}, (_,i)=><div key={i} className="flex items-center gap-3 py-2">
          <div className="size-11 rounded-xl bg-[var(--muted)]"/>
          <div className="flex-1 space-y-2"><div className="h-4 w-2/3 rounded bg-[var(--muted)]"/><div className="h-3 w-1/3 rounded bg-[var(--muted)]"/></div>
        </div>)}
      </div>
    )
  }

  return (
    <div data-semester="" className={className}>
      {failed && <div role="alert" className="mb-2 text-sm">Some dates are unavailable. <button className="min-h-11 underline" onClick={()=>setAttempt(n=>n+1)}>Retry</button></div>}
      {loading && <p role="status" className="mb-2 text-xs text-[var(--cc-text-muted)]">Loading remaining dates…</p>}
      {!compact ? (
        <div className="mb-4">
          <div role="group" aria-label="Timeline source" className="rounded-2xl bg-[var(--muted)] p-1">
            <div className="relative isolate grid grid-cols-2">
              <span aria-hidden className={cn("absolute inset-y-0 left-0 -z-10 w-1/2 rounded-xl bg-[var(--cc-accent)] shadow-sm motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out",lane==="planned" && "translate-x-full")} />
              {([
                ["happened","Posted work",CalendarDays,happenedCount],
                ["planned","Syllabus plan",BookOpen,plannedCount],
              ] as const).map(([id,title,Icon,count]) => (
                <button key={id} type="button" aria-pressed={lane===id} onClick={()=>selectLane(id)}
                  className={cn("flex min-h-12 items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold motion-safe:transition-colors sm:gap-2 sm:text-sm",lane===id?"text-white":"text-[var(--cc-text)]")}>
                  <Icon aria-hidden className="hidden size-4 sm:block"/>{title}
                  <span className={cn("rounded-lg px-1.5 py-0.5 text-xs tabular-nums",lane===id?"bg-white/20":"bg-[var(--card)]")}>{count}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--cc-text-muted)]">
            {lane === "happened"
              ? "Class meetings and assessment dates in Central Time."
              : "Original weekly topics and dates. Check posted work for current deadlines."}
          </p>
        </div>
      ) : null}

      {!compact && lane === "happened" && laneItems.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4 sm:gap-3" role="group" aria-label="Filter posted work">
          {([
            ["open","Open now",Radio,"text-teal-700 dark:text-teal-300","bg-teal-500/10"],
            ["coming_soon","Coming soon",Clock3,"text-amber-700 dark:text-amber-300","bg-amber-500/10"],
            ["past_due","Past due",AlarmClock,"text-rose-700 dark:text-rose-300","bg-rose-500/10"],
            ["completed","Done",CircleCheck,"text-indigo-700 dark:text-indigo-300","bg-indigo-500/10"],
          ] as const).map(([id,label,Icon,color,tint])=>(
            <button key={id} type="button" aria-pressed={filter===id}
              onClick={()=>setFilter(filter===id?"all":id)}
              className={cn("flex min-w-0 flex-col rounded-2xl border p-3 text-left shadow-sm motion-safe:transition hover:shadow-md sm:p-4",color,tint,filter===id?"border-current ring-1 ring-current":"border-transparent")}>
              <span className="flex w-full flex-wrap items-center justify-between gap-1 text-xs font-semibold sm:text-sm">{label}<Icon aria-hidden className="size-4"/></span>
              <span className="mt-2 text-2xl font-semibold tracking-tight text-[var(--cc-text)] tabular-nums sm:text-3xl">{filterCounts[id]}</span>
              <span aria-hidden className={cn("mt-3 h-1.5 w-full rounded-full",tint)}><span className="block h-full rounded-full bg-current motion-safe:transition-[width]" style={{width:100*filterCounts[id]/laneItems.length+"%"}}/></span>
            </button>
          ))}
        </div>
      )}

      {showFilters && laneItems.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {lane === "happened"
              ? <button type="button" onClick={()=>setFilter("all")} aria-pressed={filter==="all"}
                  className="min-h-10 rounded-xl border border-[var(--border)] px-3 text-sm font-medium aria-pressed:bg-[var(--muted)]">
                  {filter==="all"?"All posted work":"Show all"} ({laneItems.length})
                </button>
              : (
                <span className="text-xs text-[var(--cc-text-muted)]">
                  Syllabus outline
                </span>
              )}
          </div>

          {showViewToggle ? (
            <div className="flex rounded-lg border border-[var(--border)] p-0.5">
              <button
                type="button"
                aria-pressed={viewMode === "timeline"} onClick={() => setViewMode("timeline")}
                className={cn(
                  "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  viewMode === "timeline"
                    ? "bg-[var(--cc-accent)] text-white shadow-sm"
                    : "text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]",
                )}
              >
                <ListTree className="size-3.5" />
                Timeline
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")}
                className={cn(
                  "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  viewMode === "table"
                    ? "bg-[var(--cc-accent)] text-white shadow-sm"
                    : "text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]",
                )}
              >
                <LayoutGrid className="size-3.5" />
                Table
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {!compact && laneItems.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Search timeline" placeholder="Search by title…" value={search} onChange={event => setSearch(event.target.value)} className="h-11 min-w-0 basis-full rounded-xl sm:flex-1 border border-[var(--border)] bg-[var(--card)] px-3 text-base sm:text-sm" />
        <span aria-live="polite" className="text-xs tabular-nums text-[var(--cc-text-muted)]">{visible.length} of {laneItems.length}</span>
        {viewMode === "timeline" && visible.length > 0 && <button className="min-h-11 rounded-xl bg-[var(--muted)] px-3 text-sm font-medium" onClick={e => e.currentTarget.closest("[data-semester]")?.querySelector("[data-timeline-now]")?.scrollIntoView({ block: "center" })}>Jump to nearest</button>}
      </div>}
      {!laneItems.length && (loading || failed) ? (
        loading && <div aria-hidden className="h-28 rounded-xl bg-[var(--muted)] motion-safe:animate-pulse" />
      ) : visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--cc-text-muted)]">
          {search.trim() ? "No matching titles. Try another search." : items.length === 0
            ? "No scheduled assignments yet. Check the syllabus or ask your instructor when items will be posted."
            : lane === "planned"
              ? "No syllabus weekly schedule is published for this section."
              : "No items match this filter."}
        </p>
      ) : viewMode === "table" && !compact ? (
        <SemesterScheduleTable items={visible} />
      ) : (
        <SemesterScheduleView items={visible} compact={compact} />
      )}
    </div>
  )
}

export function SemesterTimelinePanel() {
  return (
    <CardWrapper delay={0.2} hover={false}>
      <div className="p-4 sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold tracking-tight text-[var(--cc-text)]">
              Semester timeline
            </h3>
            <p className="mt-1 text-sm text-[var(--cc-text-secondary)]">
              Recent and upcoming classes and assignments
            </p>
          </div>
          <Link
            href="/student/dashboard-v2/timeline"
            className="shrink-0 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium hover:bg-[var(--muted)]"
            style={{ color: STUDENT_CONTENT.link }}
          >
            View all
          </Link>
        </div>
        <SemesterTimeline compact limit={4} showFilters={false} />
      </div>
    </CardWrapper>
  )
}
