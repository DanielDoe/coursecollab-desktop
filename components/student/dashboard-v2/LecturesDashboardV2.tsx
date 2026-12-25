"use client"

import dynamic from "next/dynamic"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Bookmark, LayoutGrid, List, RefreshCw, Search, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import { usePersistedState } from "@/hooks/use-persisted-state"
import { cn } from "@/lib/utils"
import { StudentLectureListCard, StudentLectureListCardActions } from "@/components/student/lectures/student-lecture-list-card"
import { buildStudentLectureViewerHref } from "@/lib/student-lecture-viewer-path"
import { clampLectureProgress, LECTURE_FILTER_OPTIONS, resolveLectureCardKind, type LectureFilter } from "@/lib/lecture-list-utils"
import { useNotificationModuleRefresh } from "@/lib/notification-module-refresh"
import { useStudentLecturesQuery } from "@/hooks/data/use-student-lectures-query"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { formatElegScopedText, formatLectureIndexLabel } from "@/lib/lecture-index-label"
import { useClientScope } from "@/lib/data/scope"
import type { StudentLectureRow } from "@/lib/data/resources/student-reads"

const LectureAiNotesPanel = dynamic(() => import("@/components/lecture-ai-notes-panel").then(m => m.LectureAiNotesPanel),
  { loading: () => <p role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-lg">Opening notes…</p> })

function displayLectureTitle(title: string | null | undefined, courseCode: string | null) {
  const scoped = formatElegScopedText(String(title ?? ""), courseCode)
  return scoped
    .replace(/^ECE\s*2202:\s*Circuit Analysis II\s*[—–-]\s*/i, "")
    .replace(/^ELEG\s*130[14]:\s*Lecture\s+\d+\s*[—–-]\s*/i, "")
    .replace(/^ELEG\s*130X:\s*Lecture\s+\d+\s*[—–-]\s*/i, "")
    .replace(/^Lecture\s+(\d+):\s*/i, "Lecture $1 · ")
    .trim()
}

export function LecturesDashboardV2() {
  const router = useRouter()
  const { toast } = useToast()
  const scope = useClientScope()
  const studentId = scope.userId
  const courseCode = scope.section
  const query = useStudentLecturesQuery(studentId)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<LectureFilter | "saved">("all")
  const [showNotes, setShowNotes] = useState(false)
  const [view, setView] = usePersistedState<"list" | "grid">("student-lecture-view", "list")
  useNotificationModuleRefresh("lectures", query.refetch)

  const reset = () => { setSearch(""); setFilter("all") }
  const open = (lecture: StudentLectureRow) => {
    const href = buildStudentLectureViewerHref(lecture.id, lecture.week)
    if (href === "/student/dashboard-v2/lectures") {
      toast({ title: "Lecture unavailable", variant: "destructive" })
      return
    }
    router.push(href)
  }

  if (!studentId || query.isLoading) return <ModuleListSkeleton rows={6} className="min-h-[280px]" />

  const lectures = query.lectures.map((lecture) => ({
    ...lecture,
    title: displayLectureTitle(lecture.title, courseCode) || `Lecture ${lecture.week}`,
    label: formatLectureIndexLabel(lecture.week, { title: lecture.title, courseCode }),
    kind: resolveLectureCardKind(lecture),
  }))
  const completed = lectures.filter(l => l.kind === "completed").length
  const active = lectures.filter(l => l.kind === "in_progress")
  const resume = active.sort((a, b) => (Date.parse(b.last_accessed ?? "") || 0) - (Date.parse(a.last_accessed ?? "") || 0))[0]
  const progress = lectures.length ? Math.round(lectures.reduce((total, l) =>
    total + (l.kind === "completed" ? 100 : clampLectureProgress(l.progress_percentage)), 0) / lectures.length) : 0
  const term = search.toLowerCase().trim()
  const results = lectures.filter(l =>
    (filter === "all" || (filter === "saved" ? query.bookmarks.has(l.id) : l.kind === filter)) &&
    (!term || [l.title, l.label, l.description, `week ${l.week}`].some(v => v?.toLowerCase().includes(term))))
  const filters = [...LECTURE_FILTER_OPTIONS.filter(o => o.value !== "locked" || lectures.some(l => l.kind === "locked")),
    { value: "saved", label: "Saved" } as const]
  const failure = (title: string) => toast({ title, variant: "destructive" })
  return (
    <section className="min-w-0 space-y-4 pb-6 text-foreground">
      <h1 className="sr-only">Lectures</h1>
      <header className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div role="progressbar" aria-label="Average lecture progress" aria-valuenow={progress}
            className="grid size-14 shrink-0 shrink-0 place-items-center rounded-full">
            <svg aria-hidden className="col-start-1 row-start-1 size-full -rotate-90" viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="3.5" className="text-slate-200 dark:text-zinc-800"/>
              <circle cx="24" cy="24" r="21" fill="none" stroke="var(--cc-accent)" strokeWidth="3.5" pathLength="100" strokeDasharray={progress + " 100"} strokeLinecap="round"/>
            </svg>
            <span className="col-start-1 row-start-1 text-sm font-semibold">{progress}%</span>
          </div>
          <div><p className="text-sm font-semibold">Average progress</p>
            <p className="text-xs text-slate-600 dark:text-zinc-400 sm:text-sm">{completed} of {lectures.length} completed · {active.length} in progress</p>
          </div>
        </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" aria-label="Refresh lectures" disabled={query.isRefreshing} onClick={query.refetch}>
              <RefreshCw className={cn("size-4", query.isRefreshing && "animate-spin")} />
            </Button>
            <Button className="min-h-10 rounded-xl px-3" onClick={() => setShowNotes(true)}><Sparkles className="size-4" />AI Notes</Button>
          </div>
        </div>
        {resume && <button onClick={() => open(resume)} className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-left transition-colors hover:border-[var(--cc-accent)]">
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-[var(--cc-accent)] dark:text-violet-300">Resume {resume.label}</span>
            <span className="mt-0.5 block text-sm font-semibold">{resume.title}</span>
          </span>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--cc-accent-soft)] text-[var(--cc-accent)] dark:text-violet-300"><ArrowRight className="size-4" /></span>
        </button>}
      </header>
      {(query.failed || query.refreshFailed || query.actionsFailed) && <div role="alert" className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm">
        {query.failed ? "Lectures could not load." : query.refreshFailed ? "Showing saved results. Refresh failed." : "Bookmarks or reminders are unavailable."}
        <Button variant="outline" className="ml-2" onClick={query.refetch}>Retry</Button>
      </div>}
      {!query.failed && <>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 size-5 text-slate-600 dark:text-slate-300" />
            <Input type="search" aria-label="Search lectures" placeholder="Search lectures" value={search} onChange={e => setSearch(e.target.value)}
              className="h-11 rounded-xl border-[var(--border)] bg-[var(--card)] pl-10 text-base sm:text-sm" />
          </div>
          <div className="flex shrink-0 rounded-xl border border-[var(--border)] bg-[var(--card)] p-1" role="group" aria-label="View">
            {(["list","grid"] as const).map(mode => (
              <button key={mode} aria-label={mode === "list" ? "List view" : "Grid view"} aria-pressed={mode === view}
                className={cn("flex size-9 items-center justify-center rounded-lg", mode === view ? "bg-[var(--cc-accent-soft)] text-[var(--cc-accent)] dark:text-violet-300" : "text-slate-600 dark:text-slate-300 hover:bg-[var(--muted)]")}
                onClick={() => setView(mode)}>{mode === "list" ? <List className="size-4" /> : <LayoutGrid className="size-4" />}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter lectures">
          {filters.map(o => (
            <button key={o.value} aria-pressed={filter === o.value} onClick={() => setFilter(o.value)}
              className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                filter === o.value ? "border-primary bg-primary text-primary-foreground" : "border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)]")}>
              {o.value === "saved" && <Bookmark className="size-3.5" />}{o.label}
            </button>
          ))}
          <span role="status" className="ml-auto text-xs text-slate-600 dark:text-slate-300">{results.length} of {lectures.length}</span>
        </div>
        {!results.length && <div className="rounded-2xl border border-dashed bg-[var(--card)] p-8 text-center text-sm">
          <p>{!lectures.length ? "No lectures published yet." : filter === "saved" && !term ? "Bookmark a lecture to find it here." : "No lectures match these filters."}</p>
          {(term || filter !== "all") && <Button variant="outline" className="mt-3" onClick={reset}><X className="size-4" />Clear filters</Button>}
        </div>}
        <div className={view === "grid" ? "grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3" : "flex flex-col gap-2.5"}>
          {results.map(l => (
            <StudentLectureListCard key={l.id} lecture={l} courseLabel={l.label} viewMode={view} onPress={() => open(l)}
              trailing={<StudentLectureListCardActions title={l.title} isBookmarked={query.bookmarks.has(l.id)}
                hasReminder={query.reminders.has(l.id)} bookmarkDisabled={!query.bookmarksReady} reminderDisabled={!query.remindersReady}
                onToggleBookmark={() => {
                  const isBookmarked = query.bookmarks.has(l.id)
                  query.toggleBookmark.mutate({ lectureId: l.id, isBookmarked }, {
                    onSuccess: () => toast({ title: isBookmarked ? "Bookmark removed" : "Lecture bookmarked" }),
                    onError: () => failure("Could not update bookmark"),
                  })
                }}
                onSetReminder={() => query.addReminder.mutate(l.id, {
                  onSuccess: () => toast({ title: "Reminder set for tomorrow" }),
                  onError: () => failure("Could not set reminder"),
                })} />}
            />
          ))}
        </div>
      </>}
      {showNotes && <LectureAiNotesPanel open onOpenChange={setShowNotes} studentRosterId={studentId} />}
    </section>
  )
}
