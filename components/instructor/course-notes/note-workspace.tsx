"use client"
import { useState, useEffect, type MutableRefObject } from "react"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { CourseDigitalNote } from "@/lib/course-digital-notes"
import { noteDetail, noteScope, changeNote } from "@/hooks/data/use-faculty-course-notes-query"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { toast } from "@/lib/app-toast"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react"
const Reader = dynamic(
  () => import("@/components/student/digital-notes/student-course-notes-panel").then((m) => m.CourseNoteReader),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const Write = dynamic(
  () => import("@/components/student/digital-notes/digital-note-editor").then((m) => m.DigitalNoteEditor),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
type Props = {
  seed: { id?: number; title: string; topic: string }
  session: string
  topics: string[]
  version: string
  canManage: boolean
  dirty: MutableRefObject<boolean>
  saving: MutableRefObject<boolean>
  close: () => void
  previous?: () => void
  next?: () => void
}
export default function Workspace(p: Props) {
  const id = p.seed.id,
    query = noteDetail(id ?? 0, p.version)
  const q = useQuery({ ...query, enabled: !!id && query.enabled })
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={p.close}>
          <ArrowLeft />
          Back
        </Button>
        {id && (
          <div className="ml-auto flex gap-1">
            <Button
              size="icon"
              variant="outline"
              aria-label="Previous note"
              disabled={!p.previous}
              onClick={p.previous}
            >
              <ChevronLeft />
            </Button>
            <Button size="icon" variant="outline" aria-label="Next note" disabled={!p.next} onClick={p.next}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      {id && !q.data ? (
        q.isError ? (
          <div role="alert">
            Couldn’t load note. <Button onClick={() => void q.refetch()}>Retry</Button>
          </div>
        ) : (
          <ModuleListSkeleton rows={4} />
        )
      ) : (
        <Form {...p} existing={q.data?.note} />
      )}
    </>
  )
}
function Form({
  existing,
  seed,
  dirty,
  saving,
  close,
  session,
  topics,
  canManage,
}: Props & { existing?: CourseDigitalNote }) {
  const qc = useQueryClient(),
    [scope] = useState(noteScope)
  const [initial] = useState<CourseDigitalNote>(
    () =>
      existing ?? {
        id: 0,
        title: seed.title,
        topic: seed.topic,
        bodyText: "",
        session: session === "ALL" ? null : session,
        courseId: 0,
        instructorId: null,
        inkWorkspace: null,
        isPublished: false,
        createdAt: "",
        updatedAt: "",
      },
  )
  const [note, set] = useState(initial),
    [preview, show] = useState(!canManage),
    [busy, setBusy] = useState(false)
  const changed =
    note.title !== initial.title ||
    note.bodyText !== initial.bodyText ||
    note.isPublished !== initial.isPublished ||
    note.topic !== initial.topic
  useEffect(() => {
    dirty.current = changed
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ""
    }
    if (changed) window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [changed, dirty])
  async function submit(remove = false) {
    if (!canManage || saving.current || (remove && !confirm("Move this note to Deleted items?"))) return
    saving.current = true
    setBusy(true)
    try {
      await changeNote(
        qc,
        scope,
        note.id ? "/" + note.id : "",
        remove ? "DELETE" : note.id ? "PATCH" : "POST",
        remove
          ? undefined
          : {
              title: note.title.trim(),
              topic: note.topic?.trim() || null,
              bodyText: note.bodyText,
              isPublished: note.isPublished,
              expectedUpdatedAt: initial.updatedAt,
            },
      )
      toast.success(
        remove ? "Note moved to Deleted items" : note.isPublished ? "Published note saved" : "Draft saved",
      )
      dirty.current = false
      saving.current = false
      close()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save note")
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <>
      <header className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-xl font-semibold">
            {preview ? "Student preview" : note.id ? "Edit note" : "New note"}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {note.session || "All sections"}
            {changed ? " · Unsaved changes" : ""}
          </p>
        </div>
        {canManage && (
          <Button variant="outline" disabled={busy} onClick={() => show(!preview)}>
            {preview ? "Edit" : "Student preview"}
          </Button>
        )}
      </header>
      {preview ? (
        <div className="h-[56dvh] min-h-80">
          <Reader note={{ ...note, title: note.title || "Untitled note" }} trackView={false} />
        </div>
      ) : (
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <div className="grid gap-3 @[520px]/notes:grid-cols-2">
            <label className="space-y-1 text-sm">
              Title
              <Input
                placeholder="Note title"
                value={note.title}
                onChange={(e) => set({ ...note, title: e.target.value })}
              />
            </label>
            <label className="space-y-1 text-sm">
              Topic
              <Input
                placeholder="General"
                list="note-topics"
                value={note.topic ?? ""}
                onChange={(e) => set({ ...note, topic: e.target.value })}
              />
            </label>
            <datalist id="note-topics">
              {topics.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
          <Write
            noteKey={note.id}
            disabled={busy}
            value={note.bodyText}
            onChange={(bodyText) => set((n) => ({ ...n, bodyText }))}
            className="min-h-72"
            placeholder="Write a course note…"
          />
          <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
            <label htmlFor="publish-note" className="text-sm">
              Publish to students
              <span className="block text-xs text-slate-600 dark:text-slate-300">
                Applies on save and follows topic access.
              </span>
            </label>
            <Switch
              id="publish-note"
              checked={note.isPublished}
              onCheckedChange={(isPublished) => set({ ...note, isPublished })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {!!note.id && (
              <Button variant="outline" className="mr-auto" onClick={() => void submit(true)}>
                Delete note
              </Button>
            )}
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button disabled={busy || !note.title.trim() || (!!note.id && !changed)} onClick={() => void submit()}>
              {busy
                ? "Saving…"
                : note.isPublished
                  ? "Save & publish"
                  : initial.isPublished
                    ? "Save & unpublish"
                    : "Save draft"}
            </Button>
          </div>
        </fieldset>
      )}
    </>
  )
}
