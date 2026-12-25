"use client"

import { Input } from "@/components/ui/input"
import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { campQuery, campKey, campWrite } from "@/lib/data/faculty-camp"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { toast } from "sonner"
import { Check, MessageCircle, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"

import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

export type FacultyDiscussionThread = {
  id: number
  module_id: number
  module_title: string
  training_title?: string
  training_id?: number
  student_name: string
  title: string | null
  body: string
  status: string
  created_at?: string
  updated_at?: string
  replies?: Array<{
    id: number
    body: string
    author_name?: string
    author_type?: string
    created_at?: string
  }>
}

type FacultyCampDiscussionsProps = {
  trainingId?: number
  showTrainingLabel?: boolean
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("") || "?"
  ).toUpperCase()
}

function formatWhen(iso?: string) {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

function Avatar({ name, faculty }: { name: string; faculty?: boolean }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
        faculty ? "bg-[var(--cc-accent)] !text-white" : "bg-[var(--muted)] text-[var(--cc-text)]",
      )}
    >
      {initials(name)}
    </span>
  )
}

export function FacultyCampDiscussions({ trainingId, showTrainingLabel = false }: FacultyCampDiscussionsProps) {
  const { card, solid, quiet, danger } = facultyEmbedChrome("summer-camp")
  const [statusFilter, setStatusFilter] = useState<"open" | "all">("open")
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [sendingId, setSendingId] = useState<number | null>(null)

  const client = useQueryClient(),
    scope = campKey()
  const [page, setPage] = useState(1)
  const feed = useQuery(
    campQuery<{ discussions: FacultyDiscussionThread[] }>(
      "discussions" + (trainingId ? "?trainingId=" + trainingId : ""),
      true,
      15000,
    ),
  )
  const [search, setSearch] = useState("")
  const all = feed.data?.discussions ?? []
  const discussions = all.filter(
    (d) =>
      (statusFilter !== "open" || d.status === "open") &&
      [d.student_name, d.module_title, d.training_title, d.body]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  const current = Math.min(page, Math.max(1, Math.ceil(discussions.length / 8)))
  const loading = feed.isLoading
  const load = () => client.invalidateQueries({ queryKey: scope })
  const openCount = all.filter((d) => d.status === "open").length

  const replyDiscussion = async (thread: FacultyDiscussionThread) => {
    const text = (drafts[thread.id] ?? "").trim()
    if (!text) return
    setSendingId(thread.id)
    try {
      await campWrite("discussions", "POST", { module_id: thread.module_id, parent_id: thread.id, body: text })
      setDrafts((prev) => ({ ...prev, [thread.id]: "" }))
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Reply failed")
    } finally {
      setSendingId(null)
    }
  }

  const updateStatus = async (discussionId: number, status: string) => {
    setSendingId(discussionId)
    try {
      await campWrite("discussions", "PATCH", { discussion_id: discussionId, status })
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update discussion")
    } finally {
      setSendingId(null)
    }
  }
  if (feed.isError)
    return (
      <Button variant="outline" onClick={() => void feed.refetch()}>
        Unable to load discussions. Retry
      </Button>
    )
  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-full rounded-xl" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40 w-full rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
          {openCount > 0
            ? `${openCount} open conversation${openCount === 1 ? "" : "s"} need a reply`
            : "No open conversations — campers can post from any module."}
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            className={cn("h-8 rounded-lg", statusFilter === "open" ? solid : quiet)}
            aria-pressed={statusFilter === "open"}
            onClick={() => {
              setStatusFilter("open")
              setPage(1)
            }}
          >
            Open
          </Button>
          <Button
            size="sm"
            className={cn("h-8 rounded-lg", statusFilter === "all" ? solid : quiet)}
            aria-pressed={statusFilter === "all"}
            onClick={() => {
              setStatusFilter("all")
              setPage(1)
            }}
          >
            All
          </Button>
        </div>
      </div>

      <Input
        type="search"
        aria-label="Search discussions"
        placeholder="Find a camper, module or question"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(1)
        }}
      />
      {discussions.length === 0 ? (
        <div className={cn(card, "p-8 text-center")}>
          <MessageCircle className={cn("mx-auto mb-2 h-8 w-8", PORTAL_TEXT_MUTED)} />
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
            {search.trim()
              ? "No matching conversations."
              : all.length
                ? "All conversations resolved. Select All to see replies."
                : "No camper conversations yet."}
          </p>
        </div>
      ) : (
        discussions.slice((current - 1) * 8, current * 8).map((d) => {
          const isOpen = d.status === "open"
          const draft = drafts[d.id] ?? ""
          const sending = sendingId === d.id
          const context = [showTrainingLabel ? d.training_title : null, d.module_title].filter(Boolean).join(" · ")

          return (
            <article key={d.id} className={cn(card, "overflow-hidden")}>
              <header className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
                <Avatar name={d.student_name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={cn("truncate text-sm font-semibold", PORTAL_TEXT)}>{d.student_name}</p>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                        isOpen ? solid : quiet,
                      )}
                    >
                      {d.status}
                    </span>
                  </div>
                  <p className="truncate text-xs text-[var(--cc-text-secondary)]">
                    {d.title ? `${d.title} · ` : ""}
                    {context}
                    {d.created_at ? ` · ${formatWhen(d.created_at)}` : ""}
                  </p>
                </div>
              </header>

              <div className="space-y-3 px-4 py-4 sm:px-5">
                <div className="flex items-end gap-2">
                  <Avatar name={d.student_name} />
                  <div className="max-w-[min(100%,36rem)] rounded-2xl rounded-bl-md bg-[var(--muted)] px-3.5 py-2.5">
                    <p className={cn("whitespace-pre-wrap text-sm leading-relaxed", PORTAL_TEXT)}>{d.body}</p>
                  </div>
                </div>

                {(d.replies ?? []).map((r) => {
                  const faculty = r.author_type === "instructor"
                  const name = r.author_name ?? (faculty ? "You" : d.student_name)
                  return (
                    <div key={r.id} className={cn("flex items-end gap-2", faculty && "flex-row-reverse")}>
                      <Avatar name={name} faculty={faculty} />
                      <div
                        className={cn(
                          "max-w-[min(100%,36rem)] px-3.5 py-2.5",
                          faculty
                            ? "rounded-2xl rounded-br-md bg-[var(--cc-accent)] !text-white"
                            : "rounded-2xl rounded-bl-md bg-[var(--muted)]",
                        )}
                      >
                        <p
                          className={cn(
                            "text-[11px] font-medium",
                            faculty ? "text-white/80" : "text-[var(--cc-text-secondary)]",
                          )}
                        >
                          {name}
                          {r.created_at ? ` · ${formatWhen(r.created_at)}` : ""}
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 whitespace-pre-wrap text-sm leading-relaxed",
                            faculty ? "!text-white" : PORTAL_TEXT,
                          )}
                        >
                          {r.body}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>

              {isOpen ? (
                <footer className="flex flex-wrap items-end gap-2 border-t border-[var(--border)] bg-[var(--muted)]/40 px-4 py-3 sm:px-5">
                  <Avatar name="You" faculty />
                  <Textarea
                    disabled={sending}
                    value={draft}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    placeholder="Write a reply…"
                    rows={2}
                    className="min-h-[44px] basis-48 grow resize-none rounded-xl bg-[var(--card)]"
                  />
                  <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                    <Button
                      size="sm"
                      className={cn("h-9 rounded-lg", solid)}
                      disabled={sendingId !== null || !draft.trim()}
                      onClick={() => void replyDiscussion(d)}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </Button>
                    <Button
                      size="sm"
                      className={cn("h-9 rounded-lg", danger)}
                      disabled={sendingId !== null}
                      onClick={() => void updateStatus(d.id, "resolved")}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Resolve
                    </Button>
                  </div>
                </footer>
              ) : null}
            </article>
          )
        })
      )}
      <LecturePagination count={discussions.length} size={8} page={current} change={setPage} label="Discussions" />
    </div>
  )
}
