"use client"
import { StudioWave, AudioFileArt } from "./capture-studio"
import { formatCentralDateTime } from "@/lib/timezone"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Clock,
  Mic,
  Upload,
  Loader2,
  Pencil,
  Trash2,
  AlertCircle,
  AudioLines,
  Search,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useNotetakerStudent } from "@/hooks/use-notetaker-student"
import { useLibrary, useRefreshLibrary } from "./use-library"
import {
  archiveNotetakerNote,
  loadArchivedNoteIds,
  removeArchivedNotetakerNote,
  restoreNotetakerNote,
} from "@/lib/notetaker-archive-storage"
import { NotetakerNativeHome } from "@/components/ai-notetaker/notetaker-native-home"
import { notetakerTextMuted } from "@/lib/ai-notetaker-ui-theme"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { toast } from "@/lib/app-toast"

import type { NoteRow } from "./use-library"
type BrowseFilter = "all" | "ready" | "processing" | "archived"
type NoteSort = "recent" | "title"

export function LibrarySkeleton() {
  return (
    <div role="status" aria-label="Loading lectures" className="space-y-3 p-4 motion-safe:animate-pulse">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-16 rounded-xl bg-[var(--muted)]" />
      ))}
    </div>
  )
}
function statusIsReady(status: string) {
  const s = status.toLowerCase()
  return s.includes("ready") || s.includes("complete") || s === "done"
}

function statusIsProcessing(status: string) {
  const s = status.toLowerCase()
  return (
    s.includes("process") ||
    s.includes("transcrib") ||
    s.includes("summar") ||
    s.includes("pending") ||
    s.includes("queue")
  )
}

function noteListIcon(status: string) {
  const s = status.toLowerCase()
  if (s.includes("fail") || s.includes("error")) return AlertCircle
  if (statusIsReady(status)) return CheckCircle2
  if (statusIsProcessing(status)) return Clock
  return Mic
}

export function NotetakerHome() {
  const { studentDbId, isNativeApp, navPath, goTo } = useNotetakerStudent()
  const [q, setQ] = useState("")
  const [debouncedQ, setDebouncedQ] = useState("")
  const library = useLibrary(studentDbId, debouncedQ)
  const load = useRefreshLibrary(studentDbId)
  const first = library.data?.pages[0]
  const notes = library.data?.pages.flatMap((page) => page.notes) ?? []
  const { usage = null, limits = null, tierBlockedMessage = null } = first ?? {}
  const notesLoading = library.isPending
  useEffect(() => {
    if (isNativeApp && first) {
      ;(
        window as Window & { ReactNativeWebView?: { postMessage: (msg: string) => void } }
      ).ReactNativeWebView?.postMessage(JSON.stringify({ type: "NOTETAKER_READY" }))
    }
  }, [first, isNativeApp])
  const [creatingMode, setCreatingMode] = useState<"record" | "upload" | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [notePendingDelete, setNotePendingDelete] = useState<NoteRow | null>(null)
  const [errorDialog, setErrorDialog] = useState<string | null>(null)
  const [archivedIds, setArchivedIds] = useState<Set<number>>(new Set())
  const [browseFilter, setBrowseFilter] = useState<BrowseFilter>("all")
  const [sort, setSort] = useState<NoteSort>("recent")
  const [renameNote, setRenameNote] = useState<NoteRow | null>(null)
  const [renameTitle, setRenameTitle] = useState("")
  const [renaming, setRenaming] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    if (!studentDbId) {
      setArchivedIds(new Set())
      return
    }
    setArchivedIds(loadArchivedNoteIds(studentDbId))
  }, [studentDbId])

  const goToNewLecture = (mode: "record" | "upload") => {
    goTo(`/student/dashboard-v2/ai-notetaker/new?mode=${mode}`)
  }

  const noteHref = (n: Pick<NoteRow, "id" | "slug">) =>
    navPath(`/student/dashboard-v2/ai-notetaker/${encodeURIComponent(n.slug ?? String(n.id))}`)

  const openDeleteConfirm = (n: NoteRow, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!studentDbId) return
    setNotePendingDelete(n)
  }

  const runDeleteNote = async () => {
    const n = notePendingDelete
    if (!n || !studentDbId) return
    setNotePendingDelete(null)
    setDeletingId(n.id)
    try {
      const seg = encodeURIComponent(n.slug ?? String(n.id))
      const res = await fetch(
        `/api/student/ai-notetaker/${seg}?studentDatabaseId=${encodeURIComponent(studentDbId)}`,
        { method: "DELETE" },
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Delete failed")
      }
      setArchivedIds(removeArchivedNotetakerNote(studentDbId, n.id))
      await load()
    } catch (err: unknown) {
      setErrorDialog(err instanceof Error ? err.message : "Delete failed")
    } finally {
      setDeletingId(null)
    }
  }

  const archivedCount = notes.filter((n) => archivedIds.has(n.id)).length
  const readyCount = notes.filter((n) => !archivedIds.has(n.id) && statusIsReady(n.processing_status)).length
  const processingCount = notes.filter(
    (n) => !archivedIds.has(n.id) && statusIsProcessing(n.processing_status),
  ).length
  const activeCount = notes.filter((n) => !archivedIds.has(n.id)).length

  const visibleNotes = notes
    .filter((n) => {
      const archived = archivedIds.has(n.id)
      if (browseFilter === "archived") return archived
      if (archived) return false
      if (browseFilter === "ready") return statusIsReady(n.processing_status)
      if (browseFilter === "processing") return statusIsProcessing(n.processing_status)
      return true
    })
    .slice()
    .sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title)
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })

  const showArchived = browseFilter === "archived"

  const archiveNote = (n: Pick<NoteRow, "id">, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!studentDbId) return
    setArchivedIds(archiveNotetakerNote(studentDbId, n.id))
    toast.success("Archived on this device")
  }

  const restoreNote = (n: Pick<NoteRow, "id">, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!studentDbId) return
    setArchivedIds(restoreNotetakerNote(studentDbId, n.id))
    toast.success("Restored")
  }

  const openRename = (n: NoteRow, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setRenameNote(n)
    setRenameTitle(n.title)
  }

  const saveRename = async () => {
    if (renaming || !renameTitle.trim() || !renameNote || !studentDbId) return
    const nextTitle = renameTitle.trim() || "Untitled lecture"
    setRenaming(true)
    try {
      const seg = encodeURIComponent(renameNote.slug ?? String(renameNote.id))
      const res = await fetch(
        `/api/student/ai-notetaker/${seg}?studentDatabaseId=${encodeURIComponent(studentDbId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: nextTitle }),
        },
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Rename failed")
      setRenameNote(null)
      toast.success("Title updated")
      await load()
    } catch (err: unknown) {
      setErrorDialog(err instanceof Error ? err.message : "Rename failed")
    } finally {
      setRenaming(false)
    }
  }

  const pctUsed =
    limits && usage
      ? Math.min(100, (usage.transcriptionMinutesUsed / Math.max(1, limits.transcriptionMinutes)) * 100)
      : 0

  const listDialogs = (
    <>
      <AlertDialog open={!!notePendingDelete} onOpenChange={(open) => !open && setNotePendingDelete(null)}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete lecture note?</AlertDialogTitle>
            <AlertDialogDescription>
              {notePendingDelete
                ? `Delete “${notePendingDelete.title}”? This cannot be undone.`
                : "This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <Button
              type="button"
              className="rounded-full bg-red-600 text-white hover:bg-red-700"
              onClick={() => void runDeleteNote()}
            >
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!renameNote} onOpenChange={(open) => !open && setRenameNote(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>Edit title</DialogTitle>
            <DialogDescription className={notetakerTextMuted}>
              Rename this lecture note without opening the full detail page.
            </DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Lecture title"
            maxLength={200}
            value={renameTitle}
            onChange={(e) => setRenameTitle(e.target.value)}
            className="rounded-lg"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                void saveRename()
              }
            }}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setRenameNote(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="rounded-full"
              disabled={renaming || !renameTitle.trim()}
              onClick={() => void saveRename()}
            >
              {renaming ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!errorDialog} onOpenChange={(open) => !open && setErrorDialog(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>Something went wrong</DialogTitle>
            <DialogDescription className={notetakerTextMuted}>{errorDialog}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" className="rounded-full" onClick={() => setErrorDialog(null)}>
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )

  if (!studentDbId) {
    if (isNativeApp) {
      return (
        <NotetakerNativeHome
          q={q}
          onSearchChange={setQ}
          limits={null}
          usage={null}
          pctUsed={0}
          tierBlockedMessage={null}
          notes={[]}
          notesLoading
          hasLoadedOnce={false}
          creatingMode={creatingMode}
          deletingId={deletingId}
          navPath={navPath}
          noteHref={noteHref}
          showArchived={false}
          archivedCount={0}
          onToggleArchived={() => setBrowseFilter("archived")}
          onRecord={() => goToNewLecture("record")}
          onUpload={() => goToNewLecture("upload")}
          onDeleteNote={openDeleteConfirm as never}
          onArchiveNote={archiveNote as never}
          onRestoreNote={restoreNote as never}
          onRenameNote={openRename as never}
        />
      )
    }

    return <LibrarySkeleton />
  }

  if (isNativeApp) {
    return (
      <>
        <NotetakerNativeHome
          q={q}
          onSearchChange={setQ}
          limits={limits}
          usage={usage}
          pctUsed={pctUsed}
          tierBlockedMessage={tierBlockedMessage}
          notes={visibleNotes}
          notesLoading={notesLoading}
          hasLoadedOnce={!!first}
          creatingMode={creatingMode}
          deletingId={deletingId}
          navPath={navPath}
          noteHref={noteHref}
          showArchived={showArchived}
          archivedCount={archivedCount}
          onToggleArchived={() => setBrowseFilter((prev) => (prev === "archived" ? "all" : "archived"))}
          onRecord={() => {
            setCreatingMode("record")
            goToNewLecture("record")
          }}
          onUpload={() => {
            setCreatingMode("upload")
            goToNewLecture("upload")
          }}
          onDeleteNote={openDeleteConfirm as never}
          onArchiveNote={archiveNote as never}
          onRestoreNote={restoreNote as never}
          onRenameNote={openRename as never}
        />

        {listDialogs}
      </>
    )
  }

  const browseItems = [
    { id: "all" as const, label: "All lectures", icon: Mic, badge: activeCount },
    { id: "ready" as const, label: "Ready", icon: CheckCircle2, badge: readyCount },
    { id: "processing" as const, label: "Processing", icon: Clock, badge: processingCount },
    { id: "archived" as const, label: "Archived", icon: Archive, badge: archivedCount },
  ]

  return (
    <section className="min-w-0 space-y-5 text-[var(--cc-text)]">
      <header className="relative isolate overflow-hidden rounded-2xl bg-[#191938] p-5 text-white shadow-sm sm:p-7">
        <div className="absolute inset-y-6 right-4 -z-10 hidden w-[38%] lg:block">
          <StudioWave />
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-[#83e2d1]">
          <AudioLines size={17} />
          Lecture studio
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">AI Notetaker</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#d1d1e7]">
          Turn class audio into a transcript and study guide.
        </p>
        {!tierBlockedMessage && (
          <div className="mt-5 flex flex-wrap gap-2 sm:gap-3">
            <button
              onClick={() => goToNewLecture("record")}
              className="inline-flex h-11 flex-auto items-center justify-center gap-2 rounded-xl bg-[#f9f9ff] px-3 text-sm font-semibold text-[#191938] hover:bg-indigo-100 sm:flex-none sm:px-5"
            >
              <Mic size={17} />
              Record lecture
            </button>
            <button
              onClick={() => goToNewLecture("upload")}
              className="inline-flex h-11 flex-auto items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-3 text-sm font-semibold text-white hover:bg-white/20 sm:flex-none sm:px-5"
            >
              <Upload size={17} />
              Upload audio
            </button>
          </div>
        )}
      </header>
      {tierBlockedMessage ? (
        <div className="space-y-3 rounded-2xl border p-6">
          {tierBlockedMessage}
          <Link className="block underline" href={navPath("/student/dashboard-v2/membership")}>
            View membership options
          </Link>
        </div>
      ) : (
        <>
          <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm">
            <div className="space-y-4 p-3 sm:p-5">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="mr-auto text-lg font-semibold tracking-tight">Lecture library</h2>
                <div className="flex w-full min-w-0 gap-2 sm:w-auto">
                  <label className="relative min-w-0 flex-1">
                    <Search className="absolute left-3 top-3 size-4 opacity-60" />
                    <Input
                      type="search"
                      aria-label="Search lectures"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Search lectures"
                      className="h-10 rounded-xl bg-transparent pl-9 text-base sm:text-sm"
                    />
                  </label>
                  <Select value={sort} onValueChange={(v) => setSort(v as NoteSort)}>
                    <SelectTrigger
                      aria-label="Sort lectures"
                      className="!h-10 w-24 shrink-0 rounded-xl bg-transparent sm:w-28"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recent">Recent</SelectItem>
                      <SelectItem value="title">A–Z</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div
                  className="flex flex-wrap gap-1.5 max-sm:w-full"
                  role="group"
                  aria-label="Filter lectures"
                >
                  {browseItems.map(({ id, label, badge }) => (
                    <button
                      key={id}
                      aria-pressed={browseFilter === id}
                      onClick={() => setBrowseFilter(id)}
                      className={cn(
                        "flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium transition max-sm:basis-[48%]",
                        browseFilter === id
                          ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                          : "hover:bg-[var(--muted)]",
                      )}
                    >
                      {label}
                      <span className="text-xs tabular-nums opacity-80">{badge}</span>
                    </button>
                  ))}
                </div>
                {limits && usage && (
                  <div className="w-full text-xs font-medium tabular-nums sm:w-auto">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="capitalize text-indigo-700 dark:text-indigo-300">{limits.tier}</span>
                      {usage.transcriptionMinutesUsed} / {limits.transcriptionMinutes} min this month
                    </div>
                    <Progress value={pctUsed} aria-label="Monthly transcription usage" className="h-1.5" />
                  </div>
                )}
              </div>
            </div>
            {library.isError && (
              <div role="alert" className="p-4">
                Couldn’t refresh lectures.{" "}
                <button className="underline" onClick={() => void load()}>
                  Retry
                </button>
              </div>
            )}
            {notesLoading || q.trim() !== debouncedQ ? (
              <LibrarySkeleton />
            ) : visibleNotes.length ? (
              <ul>
                {visibleNotes.map((n) => {
                  const Status = noteListIcon(n.processing_status),
                    Toggle = showArchived ? ArchiveRestore : Archive
                  return (
                    <li
                      key={n.id}
                      className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] px-4 py-3 hover:bg-[var(--muted)] sm:px-5"
                    >
                      <Link
                        prefetch={false}
                        className="flex min-w-0 flex-[1_1_14rem] items-center gap-3 rounded-xl py-1 hover:underline"
                        href={noteHref(n)}
                      >
                        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          <AudioLines />
                        </span>
                        <span className="min-w-0">
                          <strong className="block truncate">{n.title}</strong>
                          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs opacity-80">
                            <Status className="size-4" />
                            {statusIsReady(n.processing_status) ? "Ready" : n.processing_status} ·{" "}
                            {formatCentralDateTime(n.created_at, "MMM d, yyyy")} {n.course_name}
                          </span>
                        </span>
                      </Link>
                      <div className="ml-auto flex">
                        {[
                          { label: "Rename", action: openRename, Icon: Pencil },
                          {
                            label: showArchived ? "Restore" : "Archive",
                            action: showArchived ? restoreNote : archiveNote,
                            Icon: Toggle,
                          },
                          { label: "Delete", action: openDeleteConfirm, Icon: Trash2 },
                        ].map(({ label, action, Icon }) => (
                          <button
                            key={label}
                            aria-label={label + " " + n.title}
                            title={label}
                            onClick={(e) => action(n, e)}
                            className="grid size-11 place-items-center rounded-xl hover:bg-[var(--muted)]"
                          >
                            <Icon className="size-4" />
                          </button>
                        ))}
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              !library.isError && (
                <div
                  role="status"
                  className="border-t border-[var(--border)] px-4 py-10 text-center sm:py-14"
                >
                  <div className="mb-3">
                    <AudioFileArt />
                  </div>
                  <h3 className="font-semibold">
                    {q
                      ? "No matching lectures"
                      : showArchived
                        ? "No archived lectures"
                        : browseFilter === "all"
                          ? "Your first lecture starts here"
                          : "No lectures in this view"}
                  </h3>
                  <p className="mt-1 text-sm opacity-75">
                    {q
                      ? "Try a different word or clear your search."
                      : showArchived
                        ? "Lectures archived on this device appear here."
                        : browseFilter === "all"
                          ? "Record or upload audio above to create a study guide."
                          : "Choose All lectures to see your library."}
                  </p>
                </div>
              )
            )}
            {library.hasNextPage && (
              <button
                className="w-full p-4 font-medium"
                disabled={library.isFetching}
                onClick={() => void library.fetchNextPage()}
              >
                {library.isFetching ? "Loading…" : "Load more lectures"}
              </button>
            )}
          </div>
        </>
      )}
      {listDialogs}
    </section>
  )
}
