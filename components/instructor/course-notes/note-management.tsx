"use client"
import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { noteScope, changeNote, noteQuery, type Summary } from "@/hooks/data/use-faculty-course-notes-query"
import type { CourseNoteConfiguration } from "@/lib/instructor-course-note-topics"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { LecturePagination } from "../lectures/lecture-pagination"
import { toast } from "@/lib/app-toast"
export default function Management({ deleted }: { deleted: boolean }) {
  const [scope] = useState(noteScope),
    qc = useQueryClient(),
    [busy, lock] = useState(false),
    [search, set] = useState(""),
    [page, go] = useState(1)
  const q = useQuery(
    noteQuery<CourseNoteConfiguration | { notes: (Summary & { deletedAt: string })[] }>(
      deleted ? "/deleted" : "/configuration",
    ),
  )
  if (!q.data)
    return q.isError ? (
      <p role="alert">
        Unable to load. <Button onClick={() => void q.refetch()}>Retry</Button>
      </p>
    ) : (
      <ModuleListSkeleton rows={4} />
    )
  const data = q.data,
    sections = "sections" in data ? data.sections : []
  const rows = ("notes" in data ? data.notes : data.topics).filter((n) =>
    ("title" in n ? n.title : n.name).toLowerCase().includes(search.trim().toLowerCase()),
  )
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 8)))
  async function apply(method: string, body: object, prompt?: string) {
    if (busy || (prompt && !confirm(prompt))) return
    lock(true)
    try {
      await changeNote(qc, scope, deleted ? "/deleted" : "/topics/toggle", method, body)
      toast.success(
        deleted ? (method === "PATCH" ? "Note restored" : "Note permanently deleted") : "Topic access updated",
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed")
    } finally {
      lock(false)
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[22px] font-semibold">{deleted ? "Deleted items" : "Topic access"}</h2>
        <Button variant="outline" size="sm" disabled={busy || q.isFetching} onClick={() => void q.refetch()}>
          Refresh
        </Button>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {deleted
          ? "Deleted notes from all sections of this course. Restoring keeps the original publication status."
          : "Choose which sections can read published notes by topic. Drafts stay private."}
      </p>
      <Input
        aria-label="Search"
        placeholder={deleted ? "Search deleted notes" : "Search topics"}
        value={search}
        onChange={(e) => {
          set(e.target.value)
          go(1)
        }}
      />
      {q.isError && <p role="alert">Refresh failed. Showing cached results.</p>}
      {!rows.length && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm">
          {search ? "No matches" : deleted ? "No deleted notes" : "Create a note to manage topics."}
        </p>
      )}
      {rows.slice((current - 1) * 8, current * 8).map((n) =>
        "title" in n ? (
          <article key={n.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-4 text-sm">
            <div className="mr-auto min-w-0 [overflow-wrap:anywhere]">
              <h3 className="font-semibold">{n.title}</h3>
              <p>
                {n.session || "All sections"} · {n.isPublished ? "Published" : "Draft"} ·{" "}
                {new Date(n.deletedAt).toLocaleDateString()}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void apply(
                  "PATCH",
                  { noteIds: [n.id] },
                  n.isPublished ? "Restore this published note to students?" : undefined,
                )
              }
            >
              Restore
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() =>
                void apply("DELETE", { noteIds: [n.id] }, "Permanently delete this note? This cannot be undone.")
              }
            >
              Delete permanently
            </Button>
          </article>
        ) : (
          <article className="rounded-2xl border p-4 text-sm" key={n.name}>
            <h3 className="mb-2 font-semibold [overflow-wrap:anywhere]">
              {n.name} · {n.note_count}
            </h3>
            {!sections.length ? (
              <p>Add sections in Academic Terms first.</p>
            ) : (
              <div className="divide-y">
                {["ALL", ...sections.map((s) => s.code)].map((code) => {
                  const all = code === "ALL",
                    label = all ? "All sections" : code,
                    checked = all
                      ? sections.every((s) => n.availability[s.code]?.is_available)
                      : n.availability[code]?.is_available
                  return (
                    <div key={code} className="flex items-center justify-between gap-3 py-2">
                      <span>
                        {label}
                        {all && !checked && sections.some((s) => n.availability[s.code]?.is_available)
                          ? " · Mixed"
                          : ""}
                      </span>
                      <Switch
                        disabled={busy}
                        aria-label={n.name + " for " + label}
                        checked={!!checked}
                        onCheckedChange={(v) =>
                          void apply(
                            "POST",
                            { topicName: n.name, session: code, isAvailable: v },
                            all ? "Change access for all sections in this course?" : undefined,
                          )
                        }
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </article>
        ),
      )}
      <LecturePagination
        count={rows.length}
        size={8}
        label={deleted ? "Note" : "Topic"}
        page={current}
        change={(v) => {
          go(v)
          document.querySelector("[data-notes-pane]")?.scrollTo({ top: 0 })
        }}
      />
    </>
  )
}
