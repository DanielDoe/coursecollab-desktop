"use client"
import { useState, useEffect, useRef } from "react"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Layers,
  Loader2,
  MessagesSquare,
  MessageCircle,
  MessageCircleQuestion,
  Pin,
  PinOff,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "@/lib/data/fetch-json"
import { announcementScope, type Scope } from "@/hooks/data/use-faculty-announcements-query"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"

const Canvas = dynamic(() => import("@/components/instructor/AnnouncementCanvas"), {
  loading: () => <ModuleListSkeleton rows={3} />,
})
const folders = [
  { id: "all", label: "All discussions", icon: MessagesSquare },
  { id: "open", label: "Open", icon: CircleDashed },
  { id: "unanswered", label: "Unanswered", icon: MessageCircleQuestion },
  { id: "pinned", label: "Pinned", icon: Pin },
  { id: "resolved", label: "Resolved", icon: CheckCircle2 },
]
const endpoint = "/api/instructor/discussions"
const policy = { meta: { persist: false }, staleTime: 45000, gcTime: 300000, retry: false }
const muted = "text-slate-600 dark:text-slate-300"
const actionClass = "h-10 rounded-xl gap-2"
export type FacultyDiscussionThread = {
  id: number
  title: string
  description: string
  code_snippet?: string | null
  tags?: string[] | null
  upvotes: number
  downvotes: number
  reply_count: number
  is_anonymous: boolean
  is_pinned: boolean
  is_resolved: boolean
  created_at: string
  updated_at: string
  author_name: string | null
  author_section: string | null
  author_student_number?: string | null
}

type FacultyDiscussionReply = {
  id: number
  reply_text: string
  created_at: string
  author_name: string | null
  author_type: "instructor" | "student"
}

function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

type Feed = { threads: FacultyDiscussionThread[]; counts: Record<string, number>; total: number }
type Detail = { thread: FacultyDiscussionThread; replies: FacultyDiscussionReply[] }
function get<T>(params: string, signal: AbortSignal) {
  return instructorApiFetch(endpoint + "?" + params, { signal, cache: "no-store" }).then(readJson<T>)
}
function Status({ item }: { item: FacultyDiscussionThread }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-xs">
      {item.is_pinned && <Pin aria-label="Pinned" className="size-3.5 text-[var(--cc-accent-dark)]" />}
      <span
        className={
          item.is_resolved
            ? "inline-flex items-center gap-1 rounded-full px-2 py-1 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
            : "inline-flex items-center gap-1 rounded-full px-2 py-1 bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]"
        }
      >
        {item.is_resolved ? <CheckCircle2 className="size-3.5" /> : <CircleDashed className="size-3.5" />}
        {item.is_resolved ? "Resolved" : "Open"}
      </span>
    </span>
  )
}
function author(t: FacultyDiscussionThread) {
  return t.is_anonymous
    ? "Anonymous"
    : [t.author_name || "Student", t.author_section, t.author_student_number].filter(Boolean).join(" · ")
}
export function FacultyCourseDiscussions() {
  useInstructorDashboardV2()
  const scope = announcementScope()
  if (!scope.courseId || !scope.userId) return <p className="p-6">Select a course to view discussions.</p>
  return <DiscussionBoard key={JSON.stringify(scope.key)} scope={scope} />
}
function DiscussionBoard({ scope }: { scope: Scope }) {
  const client = useQueryClient()
  function checkScope() {
    if (JSON.stringify(announcementScope().key) !== JSON.stringify(scope.key))
      throw new Error("Course changed. Reopen discussions.")
  }
  const root = ["faculty-discussions", ...scope.key]
  const [canvasView, setCanvasView] = useState({ choice: "", page: 1 })
  const [folder, setFolder] = useState("all")
  const [search, setSearch] = useState("")
  const [term, setTerm] = useState("")
  const [sort, setSort] = useState("recent")
  const [page, setPage] = useState(1)
  const [id, setId] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState("")
  const [notice, setNotice] = useState("")
  const lock = useRef(false)
  const scroll = useRef<HTMLDivElement>(null)
  const position = useRef(0)
  const canvas = folder === "canvas"
  const draft = id ? (drafts[id] ?? "") : ""
  useEffect(() => {
    const timer = setTimeout(
      () => {
        setTerm(search.trim())
        setPage(1)
      },
      search.trim() ? 250 : 0,
    )
    return () => clearTimeout(timer)
  }, [search])
  const params = new URLSearchParams({ status: folder, sortBy: sort, search: term, page: String(page) }).toString()
  const list = useQuery({
    ...policy,
    queryKey: [...root, "list", params],
    enabled: !canvas && !id,
    queryFn: ({ signal }) => {
      checkScope()
      return get<Feed>(params, signal)
    },
  })
  const detail = useQuery({
    ...policy,
    staleTime: 20000,
    enabled: !!id && !canvas,
    queryKey: [...root, "thread", id],
    queryFn: ({ signal }) => {
      checkScope()
      return get<Detail>("threadId=" + id, signal)
    },
  })
  const feed = list.data
  const [totals, setTotals] = useState<Feed["counts"]>()
  useEffect(() => {
    if (!term && feed) setTotals(feed.counts)
  }, [term, feed])
  const current = id ? detail : list
  const item = detail.data?.thread
  const pages = feed ? Math.max(1, Math.ceil(feed.total / 15)) : 1
  useEffect(() => {
    if (feed && !id && page > pages) setPage(pages)
  }, [feed, page, pages, id])
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = id ? 0 : position.current
  }, [id, params])
  useEffect(() => {
    if (id) scroll.current?.focus({ preventScroll: true })
  }, [id])
  function reset() {
    setSearch("")
    setTerm("")
    setPage(1)
    setSort("recent")
    position.current = 0
  }
  function navigate(next: string) {
    if (lock.current) return
    setId(null)
    reset()
    setFolder(next)
    setNotice("")
  }
  function back() {
    setId(null)
    setNotice("")
  }
  async function change(action: "pin" | "resolve" | "delete" | "reply") {
    if (!id || !item || lock.current) return
    lock.current = true
    setBusy(action)
    setNotice("")
    const erase = action === "delete",
      post = action === "reply"
    try {
      checkScope()
      const response = await instructorApiFetch(endpoint + (erase ? "?threadId=" + id : ""), {
        method: erase ? "DELETE" : post ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: erase
          ? undefined
          : JSON.stringify({
              thread_id: id,
              ...(post
                ? { reply_text: draft.trim() }
                : action === "pin"
                  ? { is_pinned: !item.is_pinned }
                  : { is_resolved: !item.is_resolved }),
            }),
      })
      const result = await readJson<{ warning?: string }>(response)
      if (post || erase) setDrafts((prev) => ({ ...prev, [id]: "" }))
      if (erase) {
        client.removeQueries({ queryKey: [...root, "thread", id] })
        back()
        setNotice("Discussion deleted.")
      } else {
        setNotice(
          result.warning ??
            (post
              ? "Reply posted."
              : action === "pin"
                ? item.is_pinned
                  ? "Unpinned."
                  : "Pinned."
                : item.is_resolved
                  ? "Discussion reopened."
                  : "Marked resolved."),
        )
        await client.invalidateQueries({ queryKey: [...root, "thread", id] })
      }
      await client.invalidateQueries({ queryKey: [...root, "list"] })
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Update failed. Try again.")
    } finally {
      lock.current = false
      setBusy("")
    }
  }
  const refresh = (
    <Button
      variant="outline"
      className={actionClass}
      disabled={!!busy || current.isFetching}
      onClick={() => void current.refetch()}
      aria-label="Refresh discussions"
    >
      <RefreshCw className={current.isFetching ? "size-4 animate-spin" : "size-4"} />
      <span className="hidden @min-[34rem]:inline">Refresh</span>
    </Button>
  )
  return (
    <div className="flex h-[calc(100dvh-11rem)] min-h-[22rem] min-w-0 flex-col overflow-hidden p-3 lg:p-4 text-[var(--foreground)]">
      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        className="lg:gap-4"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            mobileHorizontal
            moduleId="discussions"
            title="Discussions"
            activeId={folder}
            onSelect={navigate}
            items={[
              ...folders.map((f) => ({ ...f, section: "Forum", badge: totals?.[f.id] })),
              { id: "canvas", label: "eCourses", section: "Canvas", icon: Layers },
            ]}
          />
        }
      >
        <section className="@container flex flex-col min-h-0 min-w-0 flex-1 gap-3">
          {canvas ? (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 pr-2">
              <h1 className="text-lg font-semibold">Canvas discussions</h1>
              <Canvas scope={scope} discussions initialView={canvasView} onViewChange={setCanvasView} />
            </div>
          ) : (
            <>
              {id ? (
                <div className="flex items-center justify-between gap-2">
                  <Button variant="ghost" disabled={!!busy} onClick={back}>
                    <ArrowLeft className="size-4" />
                    Discussions
                  </Button>
                  {refresh}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="mr-auto font-semibold text-lg">{folders.find((f) => f.id === folder)?.label}</h1>
                  <div className="@min-[43rem]:order-last">{refresh}</div>
                  <div className="order-last @min-[43rem]:order-none flex w-full @min-[43rem]:w-auto flex-wrap gap-2">
                    <label className="flex items-center min-w-[8rem] flex-1 @min-[43rem]:w-60 gap-2 rounded-full px-3 bg-[var(--cc-accent-soft)] h-10 focus-within:ring-2 ring-[var(--cc-accent)]">
                      <Search className="size-4 shrink-0" />
                      <input
                        aria-label="Search discussions"
                        type="text"
                        maxLength={150}
                        placeholder="Search discussions"
                        value={search}
                        onChange={(e) => {
                          position.current = 0
                          setSearch(e.target.value)
                        }}
                        className="text-sm min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--cc-text-muted)]"
                      />
                      {search && (
                        <button type="button" aria-label="Clear search" onClick={() => setSearch("")}>
                          <X className="size-4" />
                        </button>
                      )}
                    </label>
                    <Select
                      value={sort}
                      onValueChange={(v) => {
                        position.current = 0
                        setSort(v)
                        setPage(1)
                      }}
                    >
                      <SelectTrigger
                        className="h-10 w-[6.75rem] @min-[22rem]:w-32 rounded-xl"
                        aria-label="Sort discussions"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="recent">Recent</SelectItem>
                        <SelectItem value="popular">Popular</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
              {notice && (
                <p role="status" className="rounded-xl bg-[var(--muted)] px-3 py-2 text-sm">
                  {notice}
                </p>
              )}
              {current.isError && (
                <div
                  role="alert"
                  className="flex flex-wrap justify-between items-center gap-2 rounded-xl border border-rose-500/30 p-3 text-sm"
                >
                  {current.error.message}
                  <Button variant="outline" onClick={() => void current.refetch()}>
                    Retry
                  </Button>
                </div>
              )}
              <div
                ref={scroll}
                key={id ?? folder}
                tabIndex={-1}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 outline-none motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 duration-200"
              >
                {current.isLoading ? (
                  <ModuleListSkeleton rows={5} />
                ) : id && item ? (
                  <article className="space-y-4 text-sm [overflow-wrap:anywhere]">
                    <header className="space-y-3">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <Status item={item} />
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void change("pin")}>
                            {item.is_pinned ? <PinOff /> : <Pin />}
                            {item.is_pinned ? "Unpin" : "Pin"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!!busy}
                            onClick={() => void change("resolve")}
                          >
                            {item.is_resolved ? "Reopen" : "Mark resolved"}
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-rose-600 dark:text-rose-400 h-9 w-9"
                                aria-label="Delete discussion"
                                disabled={!!busy}
                              >
                                <Trash2 />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogTitle>Delete discussion?</AlertDialogTitle>
                              <AlertDialogDescription className="break-words">
                                “{item.title}” and its replies will be permanently deleted.
                              </AlertDialogDescription>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-rose-700 text-white hover:bg-rose-800"
                                  onClick={() => void change("delete")}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                      <h1 className="text-xl font-semibold">{item.title}</h1>
                      <p className={muted}>
                        {author(item)} · {formatWhen(item.created_at)}
                      </p>
                    </header>
                    <p className="whitespace-pre-wrap leading-6">{item.description}</p>
                    {item.code_snippet && (
                      <pre className="max-w-full overflow-x-auto rounded-xl p-4 bg-slate-950 text-slate-100">
                        <code>{item.code_snippet}</code>
                      </pre>
                    )}
                    <div className="flex flex-wrap gap-2 items-center text-xs">
                      {item.tags?.map((tag) => (
                        <span key={tag} className="rounded-full px-2 py-1 bg-[var(--muted)]">
                          {tag}
                        </span>
                      ))}
                      <ThumbsUp className="size-4" />
                      {item.upvotes}
                      <ThumbsDown className="size-4" />
                      {item.downvotes}
                    </div>
                    <form
                      className="space-y-2 rounded-2xl border border-[var(--border)] p-3"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (draft.trim()) void change("reply")
                      }}
                    >
                      <label htmlFor="official-reply" className="font-medium">
                        Faculty reply
                      </label>
                      <Textarea
                        id="official-reply"
                        value={draft}
                        maxLength={10000}
                        disabled={!!busy}
                        placeholder="Share guidance with this section…"
                        onChange={(e) => setDrafts({ ...drafts, [id]: e.target.value })}
                      />
                      <div className="flex justify-between items-center flex-wrap gap-2">
                        <span className={"text-xs " + muted}>
                          {item.is_resolved ? "Posting reopens this discussion." : "Visible to this section."}
                        </span>
                        <Button type="submit" className={actionClass} disabled={!!busy || !draft.trim()}>
                          {busy === "reply" ? <Loader2 className="animate-spin" /> : <Send />}Post reply
                        </Button>
                      </div>
                    </form>
                    <h2 className="font-semibold">Replies · {detail.data?.replies.length}</h2>
                    {detail.data?.replies.map((r) => (
                      <div key={r.id} className="border-t border-[var(--border)] pt-3">
                        <div className="flex flex-wrap gap-2 items-center">
                          <strong>{r.author_name}</strong>
                          {r.author_type === "instructor" && (
                            <span className="rounded-full px-2 py-1 text-xs bg-[var(--cc-accent-soft)]">
                              Faculty
                            </span>
                          )}
                          <span className={"text-xs ml-auto " + muted}>{formatWhen(r.created_at)}</span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap leading-6">{r.reply_text}</p>
                      </div>
                    ))}
                  </article>
                ) : !id && feed ? (
                  feed.threads.length ? (
                    <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] overflow-hidden">
                      {feed.threads.map((t) => (
                        <li key={t.id}>
                          <button
                            onClick={() => {
                              position.current = scroll.current?.scrollTop ?? 0
                              setNotice("")
                              setId(t.id)
                            }}
                            className="group flex w-full items-center gap-3 p-3 text-left hover:bg-[var(--muted)] focus-visible:outline-offset-[-3px] motion-safe:transition-colors"
                          >
                            <span className="hidden @min-[33rem]:grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]">
                              <MessagesSquare className="size-5" />
                            </span>
                            <span className="flex-1 min-w-0 space-y-1">
                              <span className="flex flex-wrap gap-2 items-center">
                                <strong className="flex-1 min-w-[7rem] truncate text-sm">{t.title}</strong>
                                <Status item={t} />
                              </span>
                              <span className={"line-clamp-2 text-sm break-words " + muted}>{t.description}</span>
                              <span className={"flex flex-wrap gap-x-3 gap-y-1 items-center text-xs " + muted}>
                                <span className="truncate">{author(t)}</span>
                                {formatWhen(t.updated_at)}
                                <span className="inline-flex items-center gap-1">
                                  <MessageCircle className="size-3.5" />
                                  {t.reply_count} {t.reply_count === 1 ? "reply" : "replies"}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <ThumbsUp className="size-3.5" />
                                  {t.upvotes - t.downvotes}
                                </span>
                              </span>
                            </span>
                            <ChevronRight className="size-4 shrink-0" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="grid min-h-64 h-full place-content-center justify-items-center gap-3 text-center px-3">
                      <div className="grid size-14 place-items-center rounded-2xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]">
                        <MessagesSquare className="size-7" />
                      </div>
                      <h2 className="font-semibold">
                        {term
                          ? "No matching discussions"
                          : folder === "all"
                            ? "No discussions yet"
                            : folder === "unanswered"
                              ? "No unanswered discussions"
                              : "No " + folder + " discussions"}
                      </h2>
                      <p className={"text-sm max-w-xs " + muted}>
                        {term
                          ? "Try a different title, author or tag."
                          : folder === "all"
                            ? "Questions students post in Forum Hub will appear here."
                            : "Check all discussions or refresh for new posts."}
                      </p>
                      {term || folder !== "all" ? (
                        <Button variant="outline" onClick={() => navigate("all")}>
                          Show all discussions
                        </Button>
                      ) : (
                        <Button variant="outline" onClick={() => navigate("canvas")}>
                          <Layers className="size-4" />
                          Browse eCourses
                        </Button>
                      )}
                    </div>
                  )
                ) : null}
              </div>
              {!id && feed && pages > 1 && (
                <div className="flex items-center justify-between gap-1 border-t border-[var(--border)] pt-2 text-xs">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Previous page"
                    disabled={page <= 1}
                    onClick={() => {
                      position.current = 0
                      setPage(page - 1)
                    }}
                  >
                    <ChevronLeft />
                  </Button>
                  {page} / {pages} · {feed.total} discussions
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Next page"
                    disabled={page >= pages}
                    onClick={() => {
                      position.current = 0
                      setPage(page + 1)
                    }}
                  >
                    <ChevronRight />
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </FacultyModuleSplitLayout>
    </div>
  )
}
