"use client"

import { useCallback, useEffect, useMemo, useState, useDeferredValue, useRef } from "react"
import {
  BookOpen,
  ChevronRight,
  ArrowLeft,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  RefreshCw,
  NotebookPen,
  Plus,
  Search,
  Share2,
  UserRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SolidListThumbTile } from "@/components/student/dashboard-v2/SignatureListCard"
import { useNotesChrome } from "@/hooks/use-notes-chrome"
import { notesListThumbFor } from "@/lib/notes-list-theme"
import type { StudentDigitalNote } from "@/lib/student-digital-notes"
import { workspaceHasContent } from "@/lib/circuit-workspace"
import { useStudentNotesQuery } from "@/hooks/data/use-student-notes-query"
import { ModuleListSkeleton, StaleRefreshHint } from "@/components/data/module-list-skeleton"
import { noteContentPreviewText } from "@/lib/digital-note-content"
import { cn } from "@/lib/utils"
import dynamic from "next/dynamic"

import {
  CreateNoteDialog,
  type CreateNoteDraft,
} from "@/components/student/digital-notes/create-note-dialog"
import { toast } from "@/lib/app-toast"

const panelLoading = () => <ModuleListSkeleton rows={4} />
const StudentDigitalNotesPanel = dynamic(() => import("./student-digital-notes-panel").then(m => m.StudentDigitalNotesPanel), { loading: panelLoading })
const StudentCourseNotesPanel = dynamic(() => import("./student-course-notes-panel").then(m => m.StudentCourseNotesPanel), { loading: panelLoading })

type NoteSelection =
  | { kind: "mine"; id: number }
  | { kind: "course"; id: number }
  | null

type BrowseFilter = "all" | "mine" | "shared" | "course"
type NoteSort = "recent" | "title"
type ContentFilter = "all" | "typed" | "ink" | "both"

type Props = {
  nativeLayout?: boolean
  initialNoteId?: number | null
}

function SidebarDivider({ label }: { label: string }) {
  return (
    <li className="flex items-center gap-3 px-2 py-2.5">
      <div className="h-px flex-1 bg-[var(--border)]" />
      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--cc-text-muted)]">
        {label}
      </span>
      <div className="h-px flex-1 bg-[var(--border)]" />
    </li>
  )
}

export function StudentNotesHub({ nativeLayout = false, initialNoteId = null }: Props) {
  const chrome = useNotesChrome()
  const { roles: ROLES } = chrome
  const deepLinkNoteId =
    initialNoteId != null && Number.isFinite(initialNoteId) && initialNoteId > 0
      ? initialNoteId
      : null

  const [createOpen, setCreateOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [browseFilter, setBrowseFilter] = useState<BrowseFilter>("all")
  const [sort, setSort] = useState<NoteSort>("recent")
  const [contentFilter, setContentFilter] = useState<ContentFilter>("all")
  const [selection, setSelection] = useState<NoteSelection>(null)
  const [nativeStacked, setNativeStacked] = useState(false)
  const {
    myNotes,
    courseNotes,
    isLoading: loading,
    refreshFailed, loadError, isRefreshing, updateNote,
    refetch,
    createNote,
    setMyNotes,
  } = useStudentNotesQuery()
  const creating = createNote.isPending
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 1024)
  const query = useDeferredValue(search.trim().toLowerCase())
  const [reading, setReading] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  useEffect(() => {
    if (!focusMode) return
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector('[role="dialog"],[role="alertdialog"],[role="menu"]')) setFocusMode(false)
    }
    window.addEventListener("keydown", exit)
    return () => window.removeEventListener("keydown", exit)
  }, [focusMode])
  const [openedCourseId, setOpenedCourseId] = useState<number | null>(null)
  const deepOpened = useRef<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const listPosition = useRef(0)
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)")
    const sync = () => setNarrow(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0
    listPosition.current = 0
  }, [query, sort, browseFilter, contentFilter])

  const showReader = () => {
    if (nativeLayout) setNativeStacked(true)
    else {
      listPosition.current = listRef.current?.scrollTop ?? 0
      setReading(true)
    }
  }
  useEffect(() => {
    if (!narrow || nativeLayout) return
    if (reading) backRef.current?.focus()
    else if (listRef.current) listRef.current.scrollTop = listPosition.current
  }, [reading, narrow, nativeLayout])

  useEffect(() => {
    if (loading) return
    setSelection((prev) => {
      if (prev && (prev.kind === "mine" ? myNotes : courseNotes).some(n => n.id === prev.id)) return prev
      if (deepLinkNoteId != null && deepOpened.current !== deepLinkNoteId && myNotes.some((note) => note.id === deepLinkNoteId)) {
        return { kind: "mine", id: deepLinkNoteId }
      }
      if (creating) return null
      if (myNotes.length > 0) return { kind: "mine", id: myNotes[0].id }
      if (courseNotes.length > 0) return { kind: "course", id: courseNotes[0].id }
      return null
    })
  }, [deepLinkNoteId, myNotes, courseNotes, creating, loading])

  useEffect(() => {
    if (deepLinkNoteId != null && deepOpened.current !== deepLinkNoteId && myNotes.some((note) => note.id === deepLinkNoteId)) {
      deepOpened.current = deepLinkNoteId
      setReading(true)
      setSelection({ kind: "mine", id: deepLinkNoteId })
      if (nativeLayout) setNativeStacked(true)
    }
  }, [deepLinkNoteId, myNotes, nativeLayout])

  const resetFilters = () => {
    setSearch("")
    setBrowseFilter("all")
    setContentFilter("all")
    setSort("recent")
  }

  const mineCount = myNotes.filter((note) => note.isOwner !== false).length
  const sharedCount = myNotes.filter((note) => note.isOwner === false).length
  const courseCount = courseNotes.length
  const totalCount = myNotes.length + courseCount

  const browseCounts: Record<BrowseFilter, number> = {
    all: totalCount,
    mine: mineCount,
    shared: sharedCount,
    course: courseCount,
  }

  const filteredMine = useMemo(() => {
    if (browseFilter === "course") return []

    let next = myNotes.filter((note) => {
      if (browseFilter === "mine" && note.isOwner === false) return false
      if (browseFilter === "shared" && note.isOwner !== false) return false

      const hasTyped = Boolean(note.bodyText.trim())
      const hasInk = workspaceHasContent(note.inkWorkspace)
      if (contentFilter === "typed" && (!hasTyped || hasInk)) return false
      if (contentFilter === "ink" && (!hasInk || hasTyped)) return false
      if (contentFilter === "both" && !(hasTyped && hasInk)) return false

      if (!query) return true
      return (
        note.title.toLowerCase().includes(query) ||
        note.bodyText.toLowerCase().includes(query) ||
        (note.ownerName?.toLowerCase().includes(query) ?? false)
      )
    })

    next = [...next].sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title)
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    })

    return next
  }, [myNotes, browseFilter, contentFilter, query, sort])

  const filteredCourse = useMemo(() => {
    if (browseFilter === "mine" || browseFilter === "shared") return []

    let next = courseNotes.filter(note => {
      if (contentFilter === "all") return true
      const typed = Boolean(note.bodyText.trim())
      const ink = Boolean(note.inkWorkspace && workspaceHasContent(note.inkWorkspace))
      return contentFilter === "both" ? typed && ink : contentFilter === "typed" ? typed && !ink : ink && !typed
    })
    if (browseFilter === "course" || browseFilter === "all") {
      if (query) {
        next = next.filter(
          (note) =>
            note.title.toLowerCase().includes(query) ||
            note.bodyText.toLowerCase().includes(query) ||
            (note.topic?.toLowerCase().includes(query) ?? false),
        )
      }
      next = [...next].sort((a, b) => {
        if (sort === "title") return a.title.localeCompare(b.title)
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      })
    }
    return next
  }, [courseNotes, browseFilter, contentFilter, query, sort])

  const openMine = (id: number) => {
    setSelection({ kind: "mine", id })
    showReader()
  }

  const openCourse = (id: number) => {
    setOpenedCourseId(id)
    setSelection({ kind: "course", id })
    showReader()
  }

  const handleCreateNote = async (draft: CreateNoteDraft) => {
    try {
      const created = await createNote.mutateAsync(draft)
      setSelection({ kind: "mine", id: created.id })
      resetFilters()
      setBrowseFilter("mine")
      setCreateOpen(false)
      showReader()
    } catch (err: unknown) {
      toast.error("Could not create note", {
        description: err instanceof Error ? err.message : undefined,
      })
    }
  }

  const syncMyNotes = useCallback(
    (next: StudentDigitalNote[]) => {
      setMyNotes(next)
      if (
        selection?.kind === "mine" &&
        !next.some((note) => note.id === selection.id)
      ) {
        setReading(false)
        setFocusMode(false)
        setNativeStacked(false)
        if (next[0]) setSelection({ kind: "mine", id: next[0].id })
        else if (courseNotes[0]) setSelection({ kind: "course", id: courseNotes[0].id })
        else setSelection(null)
      }
    },
    [selection, courseNotes, setMyNotes],
  )

  const visibleSelection: NoteSelection = selection &&
    (selection.kind === "mine" ? filteredMine : filteredCourse).some(n => n.id === selection.id)
    ? selection : filteredMine[0] ? { kind: "mine", id: filteredMine[0].id }
    : filteredCourse[0] ? { kind: "course", id: filteredCourse[0].id } : null
  const current = nativeLayout ? selection : visibleSelection
  const isSelected = (kind: "mine" | "course", id: number) =>
    current?.kind === kind && current.id === id

  const listEmpty = filteredMine.length === 0 && filteredCourse.length === 0
  const showCourseDivider = browseFilter === "all" && filteredMine.length > 0 && filteredCourse.length > 0

  const renderNoteList = (variant: "web" | "native") => {
    if (listEmpty) {
      return (
        <div className={cn(variant === "native" ? "cc-native-empty-block" : "px-3 py-8 text-center")}>
          {variant === "native" ? (
            <span className="cc-native-icon-tile cc-native-icon-tile-accent cc-native-empty-icon">
              <NotebookPen className="h-5 w-5" />
            </span>
          ) : (
            <NotebookPen className="mx-auto h-8 w-8" style={{ color: ROLES.create.fill }} />
          )}
          <p
            className={cn(
              variant === "native"
                ? "cc-native-empty-title"
                : "mt-2 text-sm font-medium text-[var(--cc-text)]",
            )}
          >
            {totalCount === 0 ? "No notes yet" : "No matches"}
          </p>
          <p
            className={cn(
              variant === "native"
                ? "cc-native-empty-body"
                : "mt-1 text-xs text-[var(--cc-text-secondary)]",
            )}
          >
            {totalCount === 0
              ? "Create a note or wait for instructor materials."
              : "Try another search or filter."}
          </p>
        </div>
      )
    }

    const webItemClass = (selected: boolean) =>
      cn(
        "relative flex min-h-[72px] w-full items-center gap-3 rounded-xl border border-transparent px-3 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cc-accent)]",
        selected
          ? "bg-[var(--cc-accent-soft)] before:absolute before:left-0 before:h-7 before:w-[3px] before:rounded-full before:bg-[var(--cc-accent)]"
          : "hover:bg-[var(--muted)]",
      )

    return (
      <ul className={cn(variant === "native" ? "cc-native-list" : "flex flex-col gap-1")}>
        {filteredMine.map((note, index) => {
          const selected = isSelected("mine", note.id)
          const hasInk = workspaceHasContent(note.inkWorkspace)
          return (
            <li
              key={`mine-${note.id}`}
              className={cn(
                variant === "native" && "cc-native-note-item",
                variant === "native" &&
                  index === filteredMine.length - 1 &&
                  filteredCourse.length === 0 &&
                  "cc-native-note-item-last",
              )}
            >
              <button
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={() => openMine(note.id)}
                className={
                  variant === "native"
                    ? "cc-native-row cc-native-note-link cc-native-row-last w-full"
                    : webItemClass(selected)
                }
              >
                {variant === "native" ? (
                  <>
                    <span className="cc-native-icon-tile cc-native-icon-tile-accent">
                      {note.isOwner === false ? (
                        <Share2 className="h-4 w-4" />
                      ) : (
                        <NotebookPen className="h-4 w-4" />
                      )}
                    </span>
                    <span className="cc-native-row-copy min-w-0 flex-1">
                      <span className="cc-native-row-title block truncate">{note.title}</span>
                      <span className="cc-native-row-subtitle block truncate">
                        {note.isOwner === false && note.ownerName
                          ? `Shared · ${note.ownerName}`
                          : note.bodyText.trim()
                            ? noteContentPreviewText(note.bodyText, 64)
                            : hasInk
                              ? "Handwritten"
                              : "Empty note"}
                      </span>
                    </span>
                    <ChevronRight className="cc-native-row-chevron" aria-hidden />
                  </>
                ) : (
                  <>
                    <SolidListThumbTile size="compact"
                      thumb={notesListThumbFor(chrome, {
                        index,
                        kind: note.isOwner === false ? "shared" : "mine",
                        hasTyped: Boolean(note.bodyText?.trim()),
                        hasInk,
                        iconColor: note.iconColor,
                      })}
                      icon={note.isOwner === false ? Share2 : NotebookPen}
                    />
                    <span className="min-w-0 flex-1">
                      <p className="line-clamp-2 break-words text-sm font-medium leading-snug text-[var(--cc-text)]">{note.title}</p>
                      <p className="mt-1 truncate text-xs text-[var(--cc-text-secondary)]">
                        {note.isOwner === false && note.ownerName
                          ? `Shared by ${note.ownerName}`
                          : note.bodyText.trim()
                            ? noteContentPreviewText(note.bodyText, 72)
                            : hasInk
                              ? "Handwritten note"
                              : "Empty note"}
                      </p>
                    </span>
                  </>
                )}
              </button>
            </li>
          )
        })}

        {showCourseDivider ? <SidebarDivider label="From instructor" /> : null}

        {filteredCourse.map((note, index) => {
          const selected = isSelected("course", note.id)
          const hasInk = note.inkWorkspace != null && workspaceHasContent(note.inkWorkspace)
          return (
            <li
              key={`course-${note.id}`}
              className={cn(
                variant === "native" && "cc-native-note-item",
                variant === "native" &&
                  index === filteredCourse.length - 1 &&
                  "cc-native-note-item-last",
              )}
            >
              <button
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={() => openCourse(note.id)}
                className={
                  variant === "native"
                    ? "cc-native-row cc-native-note-link cc-native-row-last w-full"
                    : webItemClass(selected)
                }
              >
                {variant === "native" ? (
                  <>
                    <span className="cc-native-icon-tile cc-native-icon-tile-accent">
                      <BookOpen className="h-4 w-4" />
                    </span>
                    <span className="cc-native-row-copy min-w-0 flex-1">
                      <span className="cc-native-row-title block truncate">{note.title}</span>
                      <span className="cc-native-row-subtitle block truncate">
                        {note.topic || "Course material"}
                        {hasInk ? " · Ink" : ""}
                      </span>
                    </span>
                    <ChevronRight className="cc-native-row-chevron" aria-hidden />
                  </>
                ) : (
                  <>
                    <SolidListThumbTile size="compact"
                      thumb={notesListThumbFor(chrome, {
                        index,
                        kind: "course",
                        hasTyped: Boolean(note.bodyText?.trim()),
                        hasInk,
                      })}
                      icon={BookOpen}
                    />
                    <span className="min-w-0 flex-1">
                      <p className="line-clamp-2 break-words text-sm font-medium leading-snug text-[var(--cc-text)]">{note.title}</p>
                      <p className="mt-1 truncate text-xs text-[var(--cc-text-secondary)]">
                        {note.topic || "Course material"}
                        {hasInk ? " · Handwritten" : ""}
                      </p>
                    </span>
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  const browseMenuItems = [
    { id: "all" as const, label: "All notes", icon: NotebookPen, badge: browseCounts.all },
    { id: "mine" as const, label: "Mine", icon: UserRound, badge: browseCounts.mine },
    { id: "shared" as const, label: "Shared", icon: Share2, badge: browseCounts.shared },
    { id: "course" as const, label: "Course", icon: BookOpen, badge: browseCounts.course },
  ]

  const createDialog = (
    <CreateNoteDialog
      open={createOpen}
      creating={creating}
      onOpenChange={setCreateOpen}
      onSubmit={handleCreateNote}
    />
  )

  const detailPane = !current ? (
    <div className="m-auto flex flex-col items-center gap-3 text-sm text-[var(--cc-text-secondary)]">
      <NotebookPen className="size-7" />
      {totalCount ? "No notes match these filters" : "Create a note to get started"}
      {totalCount > 0 && <Button variant="outline" onClick={resetFilters}>Reset filters</Button>}
    </div>
  ) : current.kind === "course" ? (
      <StudentCourseNotesPanel
        key={current.id}
        nativeLayout={nativeLayout}
        layout="detail"
        controlledActiveId={current.id}
        trackView={openedCourseId === current.id}
        notesOverride={courseNotes}
        onNativeStackChange={(stacked) => {
          if (!stacked) {
            setNativeStacked(false)
            setSelection(null)
          }
        }}
      />
    ) : (
      <StudentDigitalNotesPanel
        nativeLayout={nativeLayout}
        layout="detail"
        key={current.id}
        controlledActiveId={current.id}
        onSaved={updateNote}
        sharedSearch={search}
        notesOverride={myNotes}
        onNotesChange={syncMyNotes}
        onNativeStackChange={(stacked) => {
          if (!stacked) {
            setNativeStacked(false)
            setSelection(null)
          }
        }}
      />
    )

  if (loading) {
    return <ModuleListSkeleton rows={7} className="min-h-[50vh] p-1" />
  }

  if (loadError && !totalCount) return (
    <div role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center">
      <p className="mb-3 text-sm">Your notes could not be loaded.</p>
      <Button onClick={refetch}>Try again</Button>
    </div>
  )

  if (nativeLayout && nativeStacked) {
    return (
      <div data-student-notes-native-root className="cc-native-notetaker">
        {detailPane}
      </div>
    )
  }

  if (nativeLayout) {
    return (
      <div data-student-notes-native-root className="cc-native-notetaker space-y-3">
        <div className="cc-native-search-row">
          <Search className="cc-native-search-icon" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search notes" placeholder="Search notes…"
            className="cc-native-search-input"
          />
        </div>

        <section className="cc-native-section">
          <h2 className="cc-native-section-header">Browse</h2>
          <div className="cc-native-group">
            {browseMenuItems.map((item, index, arr) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  "cc-native-row",
                  index === arr.length - 1 && "cc-native-row-last",
                  browseFilter === item.id && "bg-[var(--sidebar-accent)]/35",
                )}
                onClick={() => setBrowseFilter(item.id)}
              >
                <span className="cc-native-row-copy">
                  <span className="cc-native-row-title">{item.label}</span>
                  <span className="cc-native-row-subtitle">{item.badge} notes</span>
                </span>
                {browseFilter === item.id ? (
                  <span className="cc-native-status-pill">Active</span>
                ) : null}
              </button>
            ))}
          </div>
        </section>

        <section className="cc-native-section">
          <h2 className="cc-native-section-header">Notes</h2>
          <div className="cc-native-group">{renderNoteList("native")}</div>
        </section>

        <Button
          type="button"
          className="h-12 w-full gap-2 rounded-xl bg-[var(--cc-accent)] text-white hover:bg-[var(--cc-accent-hover)]"
          onClick={() => setCreateOpen(true)}
          disabled={creating}
        >
          <Plus className="size-4" />
          New note
        </Button>
        {createDialog}
      </div>
    )
  }

  const markReading = () => {
    setReading(true)
    if (current?.kind === "course") setOpenedCourseId(current.id)
  }
  const mobileReader = narrow && (reading || focusMode) && Boolean(current)
  const focused = focusMode && Boolean(current)
  const hideLibrary = focused || mobileReader
  const activeFilters = contentFilter !== "all" || sort !== "recent"
  const count = filteredMine.length + filteredCourse.length
  const personal = current?.kind === "mine" ? myNotes.find(note => note.id === current.id) : null
  const sectionName = current?.kind === "course" ? "Course note" : personal?.isOwner === false ? "Shared with me" : "Personal note"

  return (
    <section className="notes-studio flex min-w-0 flex-col gap-3 text-[var(--cc-text)]">
      <StaleRefreshHint visible={refreshFailed || Boolean(loadError)} onRetry={refetch} />
      <h1 className="sr-only">My Notes</h1>
      <div className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm",
        hideLibrary ? "h-[max(420px,calc(100dvh-9.5rem))] lg:h-[max(480px,calc(100dvh-11rem))]" : "h-[max(430px,calc(100dvh-10rem))] lg:h-[max(495px,calc(100dvh-11rem))]")}>
        <div hidden={hideLibrary} className="shrink-0 border-b border-[var(--border)]">
          <div className="flex flex-col-reverse gap-2 px-2.5 pt-3 sm:px-4 min-[1180px]:flex-row min-[1180px]:items-center min-[1180px]:justify-between min-[1180px]:pt-0">
            <div className="grid grid-cols-4 gap-1 sm:flex sm:gap-2 2xl:gap-4">
              {browseMenuItems.map(({id,label,badge,icon: Icon}) => (
                <button key={id} type="button" onClick={() => setBrowseFilter(id)} aria-pressed={browseFilter === id}
                  className={cn("inline-flex min-h-11 items-center justify-center gap-1 whitespace-nowrap border-b-2 text-[11px] font-medium min-[360px]:text-xs sm:gap-1.5 sm:px-1 sm:text-sm lg:min-h-16",
                    browseFilter === id ? "border-[var(--cc-accent)] text-[var(--cc-accent-dark)]" : "border-transparent text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]")}>
                  <Icon className="hidden size-4 2xl:block" aria-hidden />
                  <span className="sm:hidden">{id === "all" ? "All" : label}</span>
                  <span className="hidden sm:inline">{label}</span>
                  <span className={cn("rounded-md px-1 py-0.5 text-[10px] tabular-nums sm:px-1.5 sm:text-xs", browseFilter === id ? "bg-[var(--cc-accent-soft)]" : "bg-[var(--muted)]")}>{badge}</span>
                </button>
              ))}
            </div>
            <div className="flex min-w-0 gap-1 sm:gap-2">
              <div className="relative min-w-0 flex-1 min-[1180px]:w-40 2xl:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search notes" placeholder="Search notes…"
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pl-10 pr-3 text-base sm:text-sm text-[var(--cc-text)] placeholder:text-[var(--cc-text-muted)] outline-none focus:border-[var(--cc-accent)]/40"
                />
              </div>
              <button type="button" title="Sort and filter notes" aria-label="Sort and filter notes" aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen(open => !open)}
                className={cn("flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-3 text-sm font-medium",
                  (filtersOpen || activeFilters) && "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]")}>
                <SlidersHorizontal className="size-4" /><span className="hidden sm:inline">Filters</span>
                {activeFilters && <span className="size-1.5 rounded-full bg-[var(--cc-accent)]" />}
              </button>
              <button type="button" aria-label="Refresh notes" title="Refresh notes" disabled={isRefreshing || creating} onClick={refetch}
                className="grid size-10 place-items-center rounded-xl text-[var(--cc-text-secondary)] hover:bg-[var(--muted)] disabled:opacity-50">
                <RefreshCw className={cn("size-4", isRefreshing && "motion-safe:animate-pulse")} />
              </button>
              <Button type="button" title="New note" className="h-10 shrink-0 gap-2 rounded-xl border-0 px-3 sm:px-3.5 font-semibold shadow-sm"
                style={{ backgroundColor: ROLES.create.fill, color: ROLES.create.icon }}
                onClick={() => setCreateOpen(true)} disabled={creating}>
                <Plus className="size-4" /><span className="max-sm:sr-only">New note</span>
              </Button>
            </div>
          </div>
          {filtersOpen && <div className="grid grid-cols-2 gap-2 border-t border-[var(--border)] p-2.5 sm:grid-cols-[9rem_10rem] sm:justify-end">
            <Select value={sort} onValueChange={(value) => setSort(value as NoteSort)}>
              <SelectTrigger aria-label="Sort notes" className="h-10 w-full shrink-0 rounded-xl border-[var(--border)] bg-[var(--muted)]/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Recent</SelectItem>
                <SelectItem value="title">Title A–Z</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={contentFilter}
              onValueChange={(value) => setContentFilter(value as ContentFilter)}
            >
              <SelectTrigger aria-label="Content type" className="flex h-10 w-full shrink-0 rounded-xl border-[var(--border)] bg-[var(--muted)]/40 sm:flex">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All content</SelectItem>
                <SelectItem value="typed">Typed only</SelectItem>
                <SelectItem value="ink">Ink only</SelectItem>
                <SelectItem value="both">Typed + ink</SelectItem>
              </SelectContent>
            </Select>
          </div>}
        </div>
        <div className={cn("grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)]", !hideLibrary && "lg:grid-cols-[minmax(265px,31%)_minmax(0,1fr)]")}>
          <aside className={cn("min-h-0 min-w-0 flex-col bg-[var(--muted)]/20 p-2 lg:border-r lg:border-[var(--border)]", hideLibrary ? "hidden" : "flex")}>
            <div className="flex min-h-10 items-center justify-between px-2 text-xs font-medium text-[var(--cc-text-secondary)]">
              <span aria-live="polite">{count === totalCount ? `${count} notes` : `${count} of ${totalCount} notes`}</span>
              {(search || browseFilter !== "all" || activeFilters) ?
                <button className="min-h-9 px-2 font-semibold text-[var(--cc-accent-dark)]" onClick={resetFilters}>Reset</button> :
                <span>Most recent</span>}
            </div>
            <div ref={listRef} data-notes-scroll className="min-h-0 overflow-y-auto overscroll-contain">
              {renderNoteList("web")}
            </div>
          </aside>
          {(!narrow || mobileReader || focused) && <div className="flex min-h-0 min-w-0 flex-col overflow-hidden px-3 pb-3 sm:px-5 sm:pb-5">
            <div className="flex min-h-12 shrink-0 items-center justify-between gap-2">
              {narrow ? (
                <button ref={backRef} type="button" className="inline-flex min-h-10 items-center gap-2 self-start rounded-xl px-2 text-sm font-medium text-[var(--cc-accent-dark)]"
                  onClick={() => {
                    setReading(false)
                    setFocusMode(false)
                    requestAnimationFrame(() => listRef.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus({preventScroll:true}))
                  }}>
                  <ArrowLeft className="size-4" /> My notes
                </button>
              ) : current ? <div className="flex items-center gap-2 text-xs font-medium text-[var(--cc-text-secondary)]">
                {current.kind === "course" ? <BookOpen className="size-4" /> : <NotebookPen className="size-4" />}
                {sectionName}
                {current.kind === "course" && <span className="rounded-md bg-[var(--muted)] px-2 py-1 text-[11px]">Read only</span>}
              </div> : null}
              {current && !narrow && <button type="button" aria-pressed={focused} onClick={() => { markReading(); setFocusMode(v => !v) }}
                className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-medium text-[var(--cc-text-secondary)] hover:bg-[var(--muted)]">
                {focused ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                {focused ? "Exit focus" : "Focus mode"}
              </button>}
            </div>
            <div className="min-h-0 flex-1" onFocusCapture={markReading} onPointerDownCapture={markReading} onWheel={markReading}>
              {detailPane}
            </div>
          </div>}
        </div>
      </div>
      {createDialog}
    </section>
  )
}
