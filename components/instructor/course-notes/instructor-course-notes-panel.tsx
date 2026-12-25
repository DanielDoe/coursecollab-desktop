"use client"
import dynamic from "next/dynamic"
import { useEffect, useMemo, useState, useRef } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useNativeApp } from "@/hooks/use-native-app"
import { useInstructorScopeKey } from "@/hooks/use-instructor-scope-key"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { FacultyViewOrganizer } from "@/components/instructor/dashboard-v2/FacultyViewOrganizer"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import {
  Search,
  X,
  FilePenLine,
  FolderOpen,
  SlidersHorizontal,
  Trash2,
  Users,
  Library,
  Plus,
  RefreshCw,
  ChevronRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectTrigger, SelectContent, SelectValue, SelectItem } from "@/components/ui/select"
import {
  notesLibrary,
  noteScope,
  noteDetail,
  noteQuery,
  type Summary,
} from "@/hooks/data/use-faculty-course-notes-query"
const loading = () => <ModuleListSkeleton rows={4} />
const Native = dynamic(
  () => import("./instructor-course-notes-native-panel").then((m) => m.InstructorCourseNotesNativePanel),
  { loading },
)
const Canvas = dynamic(() => import("../lectures/lecture-canvas").then((m) => m.LectureCanvas), { loading })
const Activity = dynamic(
  () =>
    import("../module-activity/InstructorModuleStudentActivityView").then(
      (m) => m.InstructorModuleStudentActivityView,
    ),
  { loading },
)
const Editor = dynamic(() => import("./note-workspace"), { loading })
const Settings = dynamic(() => import("./note-management"), { loading })
const menu = [
  { id: "all", section: "Library", label: "All notes", icon: FilePenLine },
  { id: "topics", section: "Library", label: "Topics", icon: FolderOpen },
  { id: "canvas", section: "Library", label: "eCourses", icon: Library },
  { id: "deleted", section: "Library", label: "Deleted items", icon: Trash2 },
  { id: "configuration", section: "Teaching", label: "Topic access", icon: SlidersHorizontal },
  { id: "student-activity", section: "Teaching", label: "Student activity", icon: Users },
] as const
export type CourseNoteMenu = (typeof menu)[number]["id"]
export function InstructorCourseNotesPanel() {
  const key = useInstructorScopeKey(),
    native = useNativeApp()
  return native ? <Native key={key} /> : <Panel key={JSON.stringify([key, ...noteScope()])} />
}
const muted = "text-xs text-slate-600 dark:text-slate-300"
function Panel() {
  const pane = useRef<HTMLDivElement>(null),
    dirty = useRef(false),
    saving = useRef(false)
  const [tab, setTab] = useState("all"),
    [draft, setDraft] = useState<{ id?: number; title: string; topic: string } | null>(null)
  const [search, setSearch] = useState(""),
    [topic, setTopic] = useState(""),
    [status, setStatus] = useState("all"),
    [page, setPage] = useState(1),
    [mode, setMode] = useState<"grid" | "list">("list")
  const options = notesLibrary(),
    q = useQuery(options),
    data = q.data
  const notes = useMemo(() => data?.notes ?? [], [data?.notes])
  const qc = useQueryClient()
  const intent = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancelWarm = () => clearTimeout(intent.current)
  useEffect(() => cancelWarm, [])
  function warm(note: Summary) {
    cancelWarm()
    const options = noteDetail(note.id, note.updatedAt)
    intent.current = setTimeout(() => {
      void import("./note-workspace")
      void qc.prefetchQuery(options)
    }, 180)
  }
  const topics = useMemo(() => {
    const groups = new Map<string, number>()
    for (const n of notes) {
      const name = n.topic?.trim() || "General"
      groups.set(name, (groups.get(name) || 0) + 1)
    }
    return [...groups.keys()]
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((title) => ({ title, count: groups.get(title)! }))
  }, [notes])
  const folders = tab === "topics",
    term = search.trim().toLowerCase()
  const [phrase, commit] = useState("")
  useEffect(() => {
    const timer = setTimeout(() => commit(term), 300)
    return () => clearTimeout(timer)
  }, [term])
  const searching = !!term && tab === "all" && !draft
  const searchOptions = noteQuery<{ ids: number[] }>("?bodySearch=" + encodeURIComponent(phrase))
  const matches = useQuery({
    ...searchOptions,
    enabled: searching && phrase === term && !!searchOptions.enabled,
    gcTime: 60000,
  })
  const ids = new Set(phrase === term ? matches.data?.ids : [])
  const filtered = notes.filter(
    (n) =>
      (!topic || (n.topic?.trim() || "General") === topic) &&
      (status === "all" || n.isPublished === (status === "published")) &&
      (ids.has(n.id) || [n.title, n.topic || "General", n.excerpt].some((v) => v.toLowerCase().includes(term))),
  )
  const rows = folders ? topics.filter((t) => t.title.toLowerCase().includes(term)) : filtered
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)))
  function top() {
    pane.current?.scrollTo({ top: 0 })
  }
  function open(next: typeof draft) {
    if (saving.current || (dirty.current && !confirm("Discard unsaved changes?"))) return false
    dirty.current = false
    setDraft(next)
    top()
    return true
  }
  function navigate(id: string, t = "") {
    if (!open(null)) return
    setTab(id)
    setPage(1)
    setSearch("")
    setStatus("all")
    setTopic(t)
  }
  const index = filtered.findIndex((n) => n.id === draft?.id)
  function step(i: number) {
    const n = filtered[i]
    if (n && open({ id: n.id, title: n.title, topic: n.topic || "" })) setPage(Math.floor(i / 10) + 1)
  }
  useEffect(() => {
    pane.current?.querySelector("[data-note-list]")?.scrollTo({ top: 0 })
  }, [search, status, mode, topic, tab])
  const browsing = !!data && !draft && (tab === "all" || folders)
  const sidebar = (
    <FacultyModuleSideMenu
      {...facultyInnerMenuProps}
      moduleId="course-notes"
      title="Course Notes"
      activeId={tab}
      onSelect={(id) => navigate(id)}
      items={menu
        .filter((i) =>
          i.id === "student-activity" ? data?.canAnalyze : data?.canManage || ["all", "topics"].includes(i.id),
        )
        .map((i) => ({ ...i, badge: i.id === "all" && data ? notes.length : undefined }))}
    />
  )
  return (
    <FacultyModuleSplitLayout menu={sidebar} menuWidthClass="lg:w-48 xl:w-52" className="min-h-0 lg:gap-4">
      <div
        ref={pane}
        style={
          browsing
            ? { overflowY: "hidden", display: "flex", flexDirection: "column", paddingRight: 0, paddingBottom: 0 }
            : undefined
        }
        data-notes-pane
        className="scrollbar-themed min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-2 pb-2 @container/notes"
      >
        {!options.enabled ? (
          <p>Select a course to view notes.</p>
        ) : q.isPending ? (
          loading()
        ) : !data ? (
          <div role="alert">
            Couldn’t load notes. <Button onClick={() => void q.refetch()}>Retry</Button>
          </div>
        ) : (
          <>
            {q.isError && (
              <p role="alert">
                Showing cached notes. <button onClick={() => void q.refetch()}>Retry</button>
              </p>
            )}
            {draft ? (
              <Editor
                key={draft.id ?? "new"}
                seed={draft}
                version={notes.find((n) => n.id === draft.id)?.updatedAt ?? ""}
                session={data.session}
                topics={topics.map((t) => t.title)}
                canManage={data.canManage}
                dirty={dirty}
                saving={saving}
                close={() => open(null)}
                previous={index > 0 ? () => step(index - 1) : undefined}
                next={index >= 0 && index + 1 < filtered.length ? () => step(index + 1) : undefined}
              />
            ) : tab === "canvas" && data.canManage ? (
              <Canvas notes rows={notes} copy={(m) => open({ title: m.title, topic: m.title })} />
            ) : tab === "student-activity" && data.canAnalyze ? (
              <Activity module="notes" moduleId="course-notes" />
            ) : (tab === "configuration" || tab === "deleted") && data.canManage ? (
              <Settings key={tab} deleted={tab === "deleted"} />
            ) : (
              <>
                <header className="flex shrink-0 flex-wrap items-center gap-2">
                  <div className="mr-auto min-w-0 flex-1">
                    <h2 className="text-[22px] font-semibold tracking-tight">
                      {folders ? "Topics" : "Course notes"}
                    </h2>
                    <p className={muted}>
                      {notes.length} notes · {notes.filter((n) => n.isPublished).length} published ·{" "}
                      {topics.length} topics
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label="Refresh notes"
                    disabled={q.isFetching}
                    onClick={() => void q.refetch()}
                  >
                    <RefreshCw className={q.isFetching ? "animate-spin" : ""} />
                  </Button>
                  {data.canManage && (
                    <Button
                      aria-label="New note"
                      className="max-[380px]:size-9 max-[380px]:p-0"
                      onClick={() => open({ title: "", topic })}
                    >
                      <Plus />
                      <span className="max-[380px]:sr-only">New note</span>
                    </Button>
                  )}
                </header>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--border)] px-3 focus-within:border-violet-500">
                    <Search size={16} className="shrink-0 opacity-60" />
                    <input
                      aria-label="Search"
                      type="search"
                      className="min-w-0 flex-1 appearance-none bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:hidden"
                      value={search}
                      placeholder={folders ? "Search topics" : "Search notes"}
                      onChange={(e) => {
                        setSearch(e.target.value)
                        setPage(1)
                      }}
                    />
                    {search && (
                      <button
                        aria-label="Clear search"
                        onClick={() => {
                          setSearch("")
                          setPage(1)
                        }}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </label>
                  <FacultyViewOrganizer
                    moduleId="course-notes"
                    viewMode={mode}
                    onViewModeChange={setMode}
                    className="shrink-0 @[630px]/notes:order-last"
                  />
                  {!folders && (
                    <div className="grid min-w-0 basis-full grid-cols-2 gap-2 @[630px]/notes:basis-[316px]">
                      <Select
                        value={topic ? "t:" + topic : "all"}
                        onValueChange={(v) => {
                          setTopic(v === "all" ? "" : v.slice(2))
                          setPage(1)
                        }}
                      >
                        <SelectTrigger
                          aria-label="Topic"
                          className="h-10! w-full min-w-0 rounded-xl shadow-none [&>span]:truncate"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper" className="max-h-64 max-w-[85vw]">
                          <SelectItem value="all">All topics</SelectItem>
                          {topics.map((t) => (
                            <SelectItem key={t.title} value={"t:" + t.title}>
                              {t.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        value={status}
                        onValueChange={(v) => {
                          setStatus(v)
                          setPage(1)
                        }}
                      >
                        <SelectTrigger
                          aria-label="Publication status"
                          className="h-10! w-full min-w-0 rounded-xl shadow-none [&>span]:truncate"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All statuses</SelectItem>
                          <SelectItem value="published">Published</SelectItem>
                          <SelectItem value="draft">Drafts</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <div
                  data-note-list
                  tabIndex={0}
                  aria-label="Scrollable library"
                  className="scrollbar-themed min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable] [scrollbar-width:thin]"
                >
                  {searching && (phrase !== term || matches.isFetching) ? (
                    <p role="status" className={muted}>
                      Searching note content…
                    </p>
                  ) : searching && matches.isError ? (
                    <p role="alert">
                      Body search unavailable. <button onClick={() => void matches.refetch()}>Retry</button>
                    </p>
                  ) : null}
                  {!rows.length && !(searching && (phrase !== term || matches.isFetching)) && (
                    <div className="rounded-2xl border border-dashed p-8 text-center text-sm">
                      {notes.length ? (
                        <>
                          <p>No matches</p>
                          <Button variant="ghost" onClick={() => navigate(tab)}>
                            Clear filters
                          </Button>
                        </>
                      ) : (
                        "No course notes yet."
                      )}
                    </div>
                  )}
                  <div
                    className={
                      mode === "grid"
                        ? "grid gap-3 @[520px]/notes:grid-cols-2 @[920px]/notes:grid-cols-3"
                        : "space-y-2"
                    }
                  >
                    {rows.slice((current - 1) * 10, current * 10).map((row) => {
                      const folder = "count" in row,
                        Icon = folder ? FolderOpen : FilePenLine
                      return (
                        <button
                          key={folder ? row.title : row.id}
                          aria-label={folder ? undefined : "Open " + row.title}
                          onMouseEnter={() => !folder && warm(row)}
                          onMouseLeave={cancelWarm}
                          onFocus={() => !folder && warm(row)}
                          onBlur={cancelWarm}
                          className="flex w-full min-w-0 items-center gap-3 rounded-2xl border border-[var(--border)] p-3 text-left transition-colors hover:border-violet-400 hover:bg-violet-500/5 focus-visible:outline-violet-500"
                          onClick={() =>
                            folder
                              ? navigate("all", row.title)
                              : open({ id: row.id, title: row.title, topic: row.topic || "" })
                          }
                        >
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-300">
                            <Icon size={18} />
                          </span>
                          <span className="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
                            <span className="block text-sm font-semibold">{row.title}</span>
                            {folder ? (
                              <span className={muted}>
                                {row.count} {row.count === 1 ? "note" : "notes"}
                              </span>
                            ) : (
                              <>
                                <span className={"flex flex-wrap items-center gap-2 " + muted}>
                                  <span
                                    className={
                                      "rounded-full px-2 py-0.5 " +
                                      (row.isPublished
                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                        : "bg-slate-500/10")
                                    }
                                  >
                                    {row.isPublished ? "Published" : "Draft"}
                                  </span>
                                  {row.topic || "General"} · {row.session || "All sections"} ·{" "}
                                  {new Date(row.updatedAt).toLocaleDateString()}
                                  {row.hasInk ? " · Ink" : ""}
                                </span>
                                <span className={"line-clamp-1 " + muted}>
                                  {row.excerpt
                                    .replace(/<[^>]*(>|$)/g, " ")
                                    .replace(/[*#`]+/g, "")
                                    .replace(/\s+/g, " ")
                                    .trim()
                                    .replace(/^(.{1,100}?) · /, (match, text) =>
                                      text === row.title ? "" : match,
                                    )}
                                </span>
                              </>
                            )}
                          </span>
                          <ChevronRight size={16} className="shrink-0 opacity-60" />
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className="shrink-0">
                  <LecturePagination
                    count={rows.length}
                    size={10}
                    page={current}
                    label={folders ? "Topic" : "Note"}
                    change={(v) => {
                      setPage(v)
                      pane.current?.querySelector("[data-note-list]")?.scrollTo({ top: 0 })
                    }}
                  />
                </div>
              </>
            )}
          </>
        )}
      </div>
    </FacultyModuleSplitLayout>
  )
}
