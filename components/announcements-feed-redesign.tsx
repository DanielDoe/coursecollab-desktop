"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDownWideNarrow,
  Check,
  ChevronRight,
  Inbox,
  LayoutGrid,
  List,
  Lock,
  MailOpen,
  Megaphone,
  MessageSquare,
  Paperclip,
  Pin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react"
import { studentApiFetch } from "@/lib/auth"
import { announcementPlainText } from "@/lib/announcement-content"
import { formatCentralDateTime } from "@/lib/timezone"
import { useStudentAnnouncementsQuery } from "@/hooks/data/use-student-announcements-query"
import {
  normalizeStudentAnnouncement,
  type StudentAnnouncement as Announcement,
} from "@/lib/data/resources/student-reads"
import { ModuleListSkeleton, StaleRefreshHint } from "@/components/data/module-list-skeleton"
import { DirectoryPager, useDirectoryPage } from "@/components/student/dashboard-v2/DirectoryPager"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

const Detail = dynamic(() => import("./announcement-detail-modal").then((m) => m.AnnouncementDetailModal), {
  loading: () => (
    <p role="status" className="p-3">
      Opening announcement…
    </p>
  ),
})
interface Props {
  studentId: string
  onViewDetails?: (id: number) => void
  embedInDashboard?: boolean
  initialOpenId?: number | null
}

function withReaction(a: Announcement, next: string | null) {
  const counts = { ...a.reactions_breakdown }
  if (a.my_reaction) counts[a.my_reaction] = Math.max(0, Number(counts[a.my_reaction] ?? 0) - 1)
  if (next) counts[next] = Number(counts[next] ?? 0) + 1
  return {
    ...a,
    my_reaction: next,
    reactions_count: Math.max(0, a.reactions_count + Number(!!next) - Number(!!a.my_reaction)),
    reactions_breakdown: counts,
  }
}
const control =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl text-sm font-medium hover:bg-[var(--muted)] focus-visible:ring-2 focus-visible:ring-indigo-500"
const subtle = "text-[var(--cc-text-secondary)]"
export function AnnouncementsFeedRedesign({ studentId, onViewDetails, initialOpenId }: Props) {
  const { announcements, isLoading, isRefreshing, refreshFailed, error, refetch, setAnnouncements } =
    useStudentAnnouncementsQuery(studentId)
  const [search, setSearch] = useState("")
  const [tab, setTab] = useState("All")
  const [grid, setGrid] = useState(false)
  const [sort, setSort] = useState("Newest")
  const [filters, setFilters] = useState<string[]>([])
  const [selected, setSelected] = useState<Announcement | null>(null)
  const [opening, setOpening] = useState(false)
  const [issue, setIssue] = useState("")
  const [busy, setBusy] = useState<number | null>(null)
  const active = useRef<AbortController | null>(null)
  function clear() {
    setTab("All")
    setSearch("")
    setFilters([])
  }
  const refresh = () => void refetch({ cancelRefetch: false })
  const categories = [...new Set(announcements.map((a) => a.category || "General"))]
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return announcements
      .filter(
        (a) =>
          (tab === "All" || (tab === "Unread" ? !a.is_read : a.pinned)) &&
          (!filters.length || filters.includes(a.category || "General")) &&
          (!q ||
            [
              a.title,
              a.author_name,
              a.category,
              ...(a.student_content_locked ? [] : [a.content, a.ai_summary]),
            ].some((field) => field?.toLowerCase().includes(q))),
      )
      .sort(
        (a, b) =>
          Number(!!b.pinned) - Number(!!a.pinned) ||
          (sort === "Most viewed"
            ? b.views_count - a.views_count
            : (Date.parse(b.created_at) - Date.parse(a.created_at)) * (sort === "Newest" ? 1 : -1)),
      )
  }, [announcements, tab, filters, sort, search])
  const page = useDirectoryPage(filtered, 8, JSON.stringify([studentId, tab, filters, search, sort]))
  const readDetail = useCallback(
    async (id: number) => {
      active.current?.abort()
      const controller = new AbortController()
      active.current = controller
      setIssue("")
      setOpening(true)
      try {
        void import("./announcement-detail-modal").catch(()=>{})
        const res = await studentApiFetch(
          "/api/announcements/" + id + "?studentId=" + encodeURIComponent(studentId),
          { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]) },
        )
        const data = await res.json()
        if (controller.signal.aborted) return
        if (!res.ok || Number(data.announcement?.id) !== id) throw new Error()
        const detail = normalizeStudentAnnouncement(data.announcement)
        setSelected(detail)
        onViewDetails?.(id)
      } catch {
        if (!controller.signal.aborted)
          setIssue("Couldn’t open that announcement. Refresh the feed and try again.")
      } finally {
        if (!controller.signal.aborted) setOpening(false)
      }
    },
    [studentId, onViewDetails],
  )
  const deepLink = useRef<number | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => {
    if (!initialOpenId) {
      deepLink.current = null
      return
    }
    if (deepLink.current === initialOpenId && !active.current?.signal.aborted) return
    deepLink.current = initialOpenId
    void readDetail(initialOpenId)
  }, [initialOpenId, readDetail])
  function close() {
    setSelected(null)
    if (initialOpenId) {
      const url = new URL(window.location.href)
      url.searchParams.delete("open")
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash)
    }
  }
  async function react(a: Announcement, reactionType: string) {
    if (busy !== null || a.student_content_locked || !a.allow_reactions) return
    setBusy(a.id)
    setIssue("")
    try {
      const res = await studentApiFetch("/api/announcements/" + a.id + "/react", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, reactionType }),
        signal: AbortSignal.timeout(15000),
      })
      const data = await res.json()
      if (!res.ok) throw new Error()
      setAnnouncements((old) =>
        old.map((row) =>
          row.id === a.id ? withReaction(row, data.action === "removed" ? null : reactionType) : row,
        ),
      )
    } catch {
      setIssue("Couldn’t confirm your reaction. Refresh before trying again.")
      refresh()
    } finally {
      setBusy(null)
    }
  }
  const counts = [
    ["All", announcements.length],
    ["Unread", announcements.filter((a) => !a.is_read).length],
    ["Pinned", announcements.filter((a) => a.pinned).length],
  ] as const
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 text-[var(--cc-text)] sm:p-5">
      <header className="flex items-center gap-3 rounded-2xl bg-[#171b38] p-4 text-white sm:gap-4 sm:p-6">
        <div className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-indigo-400/20 text-indigo-100 min-[370px]:grid">
          <Megaphone size={23} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Announcements</h1>
          <p aria-live="polite" className="mt-1 text-xs text-indigo-100 sm:text-sm">
            {isRefreshing
              ? "Checking for updates…"
              : error
                ? "Updates unavailable"
                : announcements.length
                  ? counts[1][1] + " unread · " + counts[2][1] + " pinned"
                  : "Course news and reminders"}
          </p>
        </div>
        <button
          type="button"
          aria-label="Refresh announcements"
          title="Refresh announcements"
          disabled={isRefreshing}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-medium hover:bg-white/20"
          onClick={refresh}
        >
          <RefreshCw size={17} className={isRefreshing ? "motion-safe:animate-spin" : ""} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </header>
      <StaleRefreshHint visible={refreshFailed} onRetry={refresh} />
      {issue && (
        <p role="alert" className="rounded-xl bg-amber-500/10 p-3 text-sm">
          {issue}
        </p>
      )}
      {opening && (
        <p role="status" className="text-sm">
          Opening announcement…
        </p>
      )}
      {isLoading ? (
        <ModuleListSkeleton rows={4} />
      ) : error ? (
        <div className="py-10 text-center" role="alert">
          Couldn’t load announcements.{" "}
          <button className={control + " px-3 underline"} onClick={refresh}>
            Try again
          </button>
        </div>
      ) : !announcements.length ? (
        <div className="grid justify-items-center rounded-2xl bg-[var(--muted)]/45 px-4 py-12 text-center sm:py-16">
          <div
            aria-hidden
            className="relative mb-5 grid size-24 place-items-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300"
          >
            <MailOpen size={46} strokeWidth={1.6} />
            <span className="absolute bottom-1 right-0 grid size-8 place-items-center rounded-full bg-teal-600 text-white ring-4 ring-[var(--card)]">
              <Check size={18} />
            </span>
          </div>
          <h2 className="text-xl font-semibold">No announcements yet</h2>
          <p className={"mt-2 max-w-sm text-sm leading-6 " + subtle}>
            Your instructor’s updates will appear here. Pinned announcements stay at the top.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Announcement views"
              className="flex w-full rounded-2xl bg-[var(--muted)] p-1 sm:w-auto"
            >
              {counts.map(([name, count]) => (
                <button
                  key={name}
                  aria-pressed={tab === name}
                  className={
                    control +
                    " flex-1 gap-1 px-1 text-xs sm:px-4 sm:text-sm " +
                    (tab === name
                      ? "bg-[var(--card)] text-[var(--cc-accent)] shadow-sm hover:bg-[var(--card)]"
                      : "")
                  }
                  onClick={() => setTab(name)}
                >
                  {name} <span className="tabular-nums">{count}</span>
                </button>
              ))}
            </div>
            <div className="flex min-w-0 flex-1 flex-wrap gap-2">
              <label className="flex h-11 min-w-0 flex-[1_1_10rem] items-center gap-2 rounded-xl border border-[var(--border)] px-3 focus-within:ring-2 focus-within:ring-indigo-500">
                <Search className="size-4 shrink-0" />
                <input
                  type="search"
                  aria-label="Search announcements"
                  placeholder="Search updates"
                  className="min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={control + " border border-[var(--border)] px-3"}
                    aria-label="Filter and sort announcements"
                  >
                    <SlidersHorizontal size={16} />
                    {filters.length || null}
                    <span className="hidden sm:inline">Filters</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-h-[70dvh] w-56 overflow-y-auto">
                  <DropdownMenuLabel>Sort by</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
                    {["Newest", "Oldest", "Most viewed"].map((name) => (
                      <DropdownMenuRadioItem key={name} value={name} className="min-h-11">
                        {name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Categories</DropdownMenuLabel>
                  {categories.map((name) => (
                    <DropdownMenuCheckboxItem
                      className="min-h-11 [overflow-wrap:anywhere]"
                      key={name}
                      checked={filters.includes(name)}
                      onCheckedChange={(checked) =>
                        setFilters((old) => (checked ? [...old, name] : old.filter((x) => x !== name)))
                      }
                    >
                      {name}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                className={control + " border border-[var(--border)]"}
                onClick={() => setGrid(!grid)}
                aria-label={grid ? "List view" : "Grid view"}
              >
                {grid ? <List size={17} /> : <LayoutGrid size={17} />}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={"inline-flex items-center gap-2 " + subtle}>
              <ArrowDownWideNarrow size={14} />
              {sort}
            </span>
            {filters.map((f) => (
              <button
                className={control + " px-2"}
                key={f}
                onClick={() => setFilters((old) => old.filter((x) => x !== f))}
              >
                {f}
                <X size={14} />
              </button>
            ))}
            {(filters.length > 0 || search || tab !== "All") && (
              <button className={control + " ml-auto px-2 text-[var(--cc-accent)]"} onClick={clear}>
                Clear filters
              </button>
            )}
          </div>
          <DirectoryPager label="announcements" data={page} />
          {!page.count && (
            <div role="status" className="py-10 text-center">
              <Inbox className="mx-auto mb-3" />
              {tab === "Unread" && !search && !filters.length
                ? "You’re all caught up."
                : "No matching announcements."}
            </div>
          )}
          <div className={grid ? "grid gap-3 md:grid-cols-2" : "space-y-3"}>
            {page.rows.map((a) => {
              const locked = a.student_content_locked
              const files = Number(a.attachment_count ?? a.attachments?.length ?? 0)
              return (
                <article
                  key={a.id}
                  className="flex min-w-0 flex-col rounded-2xl border border-[var(--border)] p-4 transition-colors [overflow-wrap:anywhere] hover:border-indigo-400"
                >
                  <button
                    className="flex flex-1 flex-col gap-2 text-left"
                    disabled={opening || busy === a.id}
                    onClick={() => void readDetail(Number(a.id))}
                  >
                    <span className={"flex flex-wrap items-center gap-2 text-xs " + subtle}>
                      {a.pinned && (
                        <span className="inline-flex items-center gap-1 text-[var(--cc-accent)]">
                          <Pin size={14} />
                          Pinned
                        </span>
                      )}
                      {!a.is_read && (
                        <strong className="rounded-full bg-indigo-500/10 px-2 py-1 text-[var(--cc-accent)]">
                          Unread
                        </strong>
                      )}
                      {a.priority && a.priority !== "normal" && (
                        <strong className="capitalize text-orange-700 dark:text-orange-300">
                          {a.priority}
                        </strong>
                      )}
                      {a.category} · {formatCentralDateTime(a.created_at)}
                    </span>
                    <span className="flex w-full items-center justify-between gap-3 text-lg font-semibold leading-snug">
                      {a.title}
                      <ChevronRight className="size-4 shrink-0" />
                    </span>
                    {a.author_name && <span className={"text-xs " + subtle}>{a.author_name}</span>}
                    <span className={"text-sm leading-6 " + subtle}>
                      {locked ? (
                        <span className="inline-flex items-center gap-2">
                          <Lock size={15} />
                          Locked by your instructor
                        </span>
                      ) : (
                        announcementPlainText(a.ai_summary || a.content, 190)
                      )}
                    </span>
                  </button>
                  <div
                    className={
                      "mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-xs " +
                      subtle
                    }
                  >
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {a.views_count} {a.views_count===1?"view":"views"}{" "}
                      {files > 0 && (
                        <>
                          <Paperclip size={14} /><span className="sr-only">Files</span>
                          {files}
                        </>
                      )}
                      {!!a.allow_comments && !locked && (
                        <>
                          <MessageSquare size={14} /><span className="sr-only">Comments</span>
                          {a.comments_count}
                        </>
                      )}
                    </span>
                    {a.allow_reactions && !locked && (
                      <div className="flex flex-wrap items-center">
                        {[
                          ["like", "👍"],
                          ["love", "❤️"],
                          ["laugh", "😂"],
                          ["fire", "🔥"],
                          ["wow", "😮"],
                        ].map(([key, emoji]) => (
                          <button
                            className={control + " aria-pressed:bg-indigo-500/15"}
                            aria-label={"React with " + key}
                            aria-pressed={a.my_reaction === key}
                            disabled={busy !== null}
                            key={key}
                            onClick={() => void react(a, key)}
                          >
                            {emoji}
                            {a.reactions_breakdown?.[key] || null}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
      {selected && (
        <Detail
          detailsLoaded
          announcement={{
            ...selected,
            allow_comments: !!selected.allow_comments,
            allow_reactions: !!selected.allow_reactions,
          }}
          studentId={studentId}
          isOpen
          onClose={close}
          onCommentCountChange={count=>setAnnouncements(old=>old.map(a=>a.id===selected.id?{...a,comments_count:count}:a))}
          onReactionChange={(reaction) => {
            setSelected(prev=>prev?.id===selected.id?withReaction(prev, reaction):prev)
            setAnnouncements((old) => old.map((a) => (a.id === selected.id ? withReaction(a, reaction) : a)))
          }}
          onViewCountChange={(id, views) => {
            const patch = (a: Announcement) =>
              a.id === id ? { ...a, views_count: views, is_read: true, viewed_by_me: true } : a
            setAnnouncements((old) => old.map(patch))
            setSelected((prev) => prev && patch(prev))
          }}
        />
      )}
    </section>
  )
}
