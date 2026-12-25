"use client"
import { useState, useEffect, useMemo, useRef } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  Paperclip,
  Plus,
  RefreshCw,
  Pin,
  Lock,
  LockOpen,
  Search,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Trash2,
  PinOff,
  Megaphone,
  Layers,
  X,
} from "lucide-react"
import {
  announcementScope,
  useFacultyAnnouncementsQuery,
  type Scope,
} from "@/hooks/data/use-faculty-announcements-query"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { useToast } from "@/hooks/use-toast"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { cn } from "@/lib/utils"
import type { FacultyAnnouncement as Post } from "@/lib/data/resources/faculty-reads"
import { announcementPlainText } from "@/lib/announcement-content"
import { useQuery } from "@tanstack/react-query"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { useClientScope } from "@/lib/data/scope"

const loading = () => (
  <p role="status" className="p-5 text-sm">
    Loading…
  </p>
)
const Editor = dynamic(() => import("@/components/announcement-form").then((m) => m.AnnouncementForm), {
  ssr: false,
  loading,
})
const Reader = dynamic(
  () => import("@/components/announcement-detail-modal").then((m) => m.AnnouncementDetailModal),
  { ssr: false, loading },
)
const Canvas = dynamic(() => import("@/components/instructor/AnnouncementCanvas"), { ssr: false, loading })
const chrome = facultyEmbedChrome("announcements")
const muted = "text-slate-600 dark:text-slate-300"
const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/Chicago",
})
const pageSize = 10
type Mode = "create" | "edit" | "read" | "delete" | "canvas"
type Draft = { title: string; content: string }
const category = (row: Post) =>
  !row.category || row.category === "info" ? "General" : row.category.replace(/_/g, " ")
export function InstructorAnnouncementsContent({ embedInDashboard = false }: { embedInDashboard?: boolean } = {}) {
  useClientScope()
  // On a cold login the topbar resolves the offering after the dashboard mounts.
  // Subscribe to that same request before treating a missing section as course-wide.
  const options = facultyOfferingsQuery()
  const scope = announcementScope()
  const offerings = useQuery({ ...options, enabled: !!scope.userId && !scope.section })
  if (scope.userId && !scope.section && !offerings.data && offerings.isPending)
    return <ModuleListSkeleton rows={4} />
  if (scope.userId && !scope.section && !offerings.data && offerings.isError)
    return <Button variant="outline" onClick={() => void offerings.refetch()}>Retry loading courses</Button>
  return <Workspace scope={scope} key={JSON.stringify(scope.key)} embedded={embedInDashboard} />
}
function Workspace({ scope, embedded }: { scope: Scope; embedded: boolean }) {
  const { toast } = useToast()
  const [mode, setMode] = useState<Mode | null>(null)
  const [selected, setSelected] = useState<Post>()
  const [draft, setDraft] = useState<Draft>()
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState("")
  const [filters, setFilters] = useState<string[]>([])
  const [sort, setSort] = useState("Newest")
  const [tab, setTab] = useState("All")
  const [grid, setGrid] = useState(false)
  const [page, setPage] = useState(1)
  const { list, change, detail, invalidate } = useFacultyAnnouncementsQuery(
    scope,
    mode === "edit" || mode === "read" ? selected : undefined,
  )
  useEffect(() => {
    if (list.dataUpdatedAt && JSON.stringify(scope.key) !== JSON.stringify(announcementScope().key))
      window.dispatchEvent(new Event("instructor-session-updated"))
  }, [scope.key, list.dataUpdatedAt])
  const posts = useMemo(() => list.data ?? [], [list.data])
  const key = "cc.faculty.announcements.view." + scope.userId
  const top = useRef<HTMLElement>(null)
  function move(n: number) {
    setPage(n)
    top.current?.scrollIntoView({ block: "start" })
  }
  const focus = useRef<HTMLElement | null>(null)
  const handled = useRef(false)
  const busy = useRef(false)
  useEffect(() => {
    try {
      setGrid(localStorage.getItem(key) === "grid")
    } catch {}
  }, [key])
  function open(next: Mode, post?: Post) {
    focus.current = document.activeElement as HTMLElement
    setDraft(undefined)
    if (next === "read") void import("@/components/announcement-detail-modal").catch(() => {})
    if (next === "edit") void import("@/components/announcement-form").catch(() => {})
    setSelected(post)
    setMode(next)
  }
  function close() {
    if (saving) return
    setMode(null)
    setDraft(undefined)
    setSelected(undefined)
    requestAnimationFrame(() => focus.current?.focus())
  }
  useEffect(() => {
    if (handled.current || !list.data) return
    handled.current = true
    const id = Number(new URLSearchParams(location.search).get("open"))
    const row = list.data.find((a) => a.id === id)
    if (row) open("read", row)
  }, [list.data])
  const categories = useMemo(() => Array.from(new Set(posts.map(category))).sort(), [posts])
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return posts
      .filter(
        (a) =>
          (tab === "All" || (tab === "Pinned" ? a.pinned : a.student_content_locked)) &&
          (!filters.length || filters.includes(category(a))) &&
          (!query ||
            [a.title, a.content, a.author_name, a.target_session].join(" ").toLowerCase().includes(query)),
      )
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          (sort === "Most viewed"
            ? b.views_count - a.views_count
            : (sort === "Oldest" ? 1 : -1) * (Date.parse(a.created_at) - Date.parse(b.created_at))),
      )
  }, [posts, search, sort, tab, filters])
  const count = Math.max(1, Math.ceil(visible.length / pageSize)),
    current = Math.min(page, count)
  function reset() {
    setSearch("")
    setFilters([])
    setTab("All")
    setSort("Newest")
    setPage(1)
  }
  async function update(post: Post, action: "delete" | "pin" | "lock") {
    if (busy.current) return
    busy.current = true
    const patch =
      action === "pin"
        ? { pinned: !post.pinned }
        : action === "lock"
          ? { student_content_locked: !post.student_content_locked }
          : undefined
    try {
      await change.mutateAsync({ id: post.id, patch })
      if (action === "delete") close()
      toast({
        title:
          action === "delete"
            ? "Announcement deleted"
            : action === "pin"
              ? post.pinned
                ? "Announcement unpinned"
                : "Announcement pinned"
              : post.student_content_locked
                ? "Content unlocked"
                : "Content locked",
      })
    } catch (e) {
      toast({
        title: "Change not saved",
        description: e instanceof Error ? e.message : "Try again.",
        variant: "destructive",
      })
    } finally {
      busy.current = false
    }
  }
  const detailPost = detail.data
  const initial = mode === "edit" ? detailPost : draft
  const audience = scope.section || "All sections"
  const tabCounts = {
    All: posts.length,
    Pinned: posts.filter((a) => a.pinned).length,
    Locked: posts.filter((a) => a.student_content_locked).length,
  }
  const active = filters.length > 0 || search !== "" || tab !== "All" || sort !== "Newest"
  if (!scope.userId || !scope.courseId)
    return <div className="p-5 text-sm">Select a course to see announcements.</div>
  return (
    <div className={cn("min-w-0 space-y-4 text-[var(--cc-text)]", !embedded && "mx-auto max-w-6xl p-4 sm:p-8")}>
      {!embedded && (
        <Link className="inline-flex items-center gap-2 text-sm" href="/faculty/dashboard">
          <ArrowLeft size={16} />
          Dashboard
        </Link>
      )}
      <header ref={top} className="scroll-mt-24 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              chrome.p.softBg,
              chrome.p.iconText,
            )}
          >
            <Megaphone size={20} />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight">Announcements</h1>
            <p className={cn("text-xs", muted)}>
              {audience}
              {list.data && " · " + posts.reduce((s, a) => s + a.views_count, 0).toLocaleString() + " total views"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className={cn(chrome.outline, "gap-2")}
            disabled={!list.data}
            onClick={() => open("canvas")}
          >
            <Layers size={16} />
            eCourses
          </Button>
          <Button
            size="sm"
            className={cn(chrome.solid, "gap-1 !text-white")}
            disabled={!list.data}
            onPointerEnter={() => void import("@/components/announcement-form")}
            onFocus={() => void import("@/components/announcement-form")}
            onClick={() => open("create")}
          >
            <Plus size={16} />
            New post
          </Button>
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b">
        <div className="flex flex-wrap gap-3 sm:gap-5">
          {Object.entries(tabCounts).map(([name, n]) => (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => {
                setTab(name)
                setPage(1)
              }}
              className={cn(
                "flex items-center gap-1.5 border-b-2 pb-2.5 pt-2 text-sm font-medium",
                tab === name ? "border-current text-[var(--cc-accent-dark)]" : "border-transparent " + muted,
              )}
            >
              {name}
              <span
                className={cn(
                  "rounded-md px-1.5 text-xs tabular-nums",
                  tab === name ? chrome.p.softBg : "bg-muted",
                )}
              >
                {list.data ? n : "–"}
              </span>
            </button>
          ))}
        </div>
        <div className="mb-1 flex items-center gap-1">
          {["List", "Grid"].map((name, i) => (
            <Button
              key={name}
              size="icon"
              variant="ghost"
              aria-label={name + " view"}
              aria-pressed={grid === !!i}
              className={cn(
                "size-8 rounded-lg",
                grid === !!i && chrome.p.softBg,
                grid === !!i && chrome.p.iconText,
              )}
              onClick={() => {
                setGrid(!!i)
                try {
                  localStorage.setItem(key, i ? "grid" : "list")
                } catch {}
              }}
            >
              {i ? <LayoutGrid /> : <List />}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Refresh"
            disabled={list.isFetching || change.isPending}
            onClick={() => void list.refetch()}
          >
            <RefreshCw className={cn(list.isFetching && "animate-spin")} />
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-10 min-w-0 flex-[1_1_15rem] items-center gap-2 rounded-xl border px-3 focus-within:border-[var(--cc-accent)]">
          <Search size={16} className={muted} />
          <input
            type="search"
            aria-label="Search announcements"
            className="w-full min-w-0 bg-transparent text-sm outline-none"
            placeholder="Search titles, previews or authors"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 rounded-xl px-3 text-sm">
              Category{filters.length ? " (" + filters.length + ")" : ""}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {categories.map((c) => (
              <DropdownMenuCheckboxItem
                key={c}
                className="capitalize"
                checked={filters.includes(c)}
                onCheckedChange={(on) => {
                  setFilters(on ? [...filters, c] : filters.filter((v) => v !== c))
                  setPage(1)
                }}
              >
                {c}
              </DropdownMenuCheckboxItem>
            ))}
            {!categories.length && <DropdownMenuItem disabled>No categories</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
        <select
          aria-label="Sort announcements"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value)
            setPage(1)
          }}
          className="h-10 max-w-full rounded-xl border !bg-white px-2 text-sm dark:!bg-zinc-900 dark:[color-scheme:dark]"
        >
          {["Newest", "Oldest", "Most viewed"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {active && (
          <Button variant="ghost" size="sm" onClick={reset}>
            <X />
            Reset
          </Button>
        )}
      </div>
      {list.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"
        >
          {list.data ? "Showing saved posts. Refresh failed." : "Couldn’t load announcements."}
          <Button variant="outline" onClick={() => void list.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {list.isLoading ? (
        <ModuleListSkeleton rows={5} />
      ) : list.data && !visible.length ? (
        <div className="space-y-3 rounded-2xl border border-dashed p-8 text-center text-sm">
          <p>{posts.length ? "No matching announcements." : "No announcements yet."}</p>
          <Button variant="outline" onClick={posts.length ? reset : () => open("create")}>
            {posts.length ? "Clear filters" : "Create announcement"}
          </Button>
        </div>
      ) : (
        visible.length > 0 && (
          <>
            <div
              className={
                grid
                  ? "grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3"
                  : "divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)]"
              }
            >
              {visible.slice((current - 1) * pageSize, current * pageSize).map((row) => (
                <article
                  key={row.id}
                  className={cn(
                    "relative flex min-w-0 flex-col gap-2 p-3.5 transition-colors hover:bg-muted/40 sm:p-4",
                    grid && "rounded-2xl border border-[var(--border)]",
                    row.pinned && "bg-[var(--cc-accent-soft)]/50",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2 pr-9 text-xs">
                    {row.pinned && (
                      <span className={cn("inline-flex items-center gap-1 font-semibold", chrome.p.iconText)}>
                        <Pin size={13} />
                        Pinned
                      </span>
                    )}
                    {row.student_content_locked && (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
                        <Lock size={13} />
                        Locked
                      </span>
                    )}
                    <span className={cn("capitalize", muted)}>{category(row)}</span>
                    <span className={muted}>· {date.format(new Date(row.created_at))}</span>
                  </div>
                  <h2 className="pr-7 text-[15px] font-semibold leading-snug">
                    <button
                      className="line-clamp-2 break-words text-left after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2"
                      onClick={() => open("read", row)}
                    >
                      {row.title}
                    </button>
                  </h2>
                  <p
                    className={cn(
                      "min-w-0 break-words text-sm leading-5",
                      grid ? "line-clamp-3" : "line-clamp-2",
                      muted,
                    )}
                  >
                    {announcementPlainText(row.content)}
                  </p>
                  <div
                    className={cn("mt-auto flex flex-wrap items-center justify-between gap-2 pt-1 text-xs", muted)}
                  >
                    <span className="min-w-0 truncate">
                      {row.author_name || "Faculty"} ·{" "}
                      {row.target_session && row.target_session !== "all" ? row.target_session : "All sections"}
                    </span>
                    <div className="flex items-center gap-3 tabular-nums">
                      {row.has_files && <Paperclip size={14} aria-label="Attachments" />}
                      {(
                        [
                          [Eye, row.views_count, "views"],
                          [Heart, row.reactions_count, "reactions"],
                          [MessageCircle, row.comments_count ?? 0, "comments"],
                        ] as const
                      ).map(([Icon, n, label]) => (
                        <span key={label} className="inline-flex items-center gap-1" title={n + " " + label}>
                          <Icon size={14} />
                          {n}
                          <span className="sr-only">{label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        aria-label={"Actions for " + row.title}
                        variant="ghost"
                        size="icon"
                        disabled={change.isPending}
                        className="absolute right-2 top-2 size-9"
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => open("edit", row)}>
                        <Pencil />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => void update(row, "pin")}>
                        {row.pinned ? <PinOff /> : <Pin />}
                        {row.pinned ? "Unpin" : "Pin"}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => void update(row, "lock")}>
                        {row.student_content_locked ? <LockOpen /> : <Lock />}
                        {row.student_content_locked ? "Unlock content" : "Lock content"}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onSelect={() => open("delete", row)}>
                        <Trash2 />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </article>
              ))}
            </div>
            <nav
              aria-label="Announcement pages"
              className="flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className={muted}>
                {(current - 1) * pageSize + 1}–{Math.min(current * pageSize, visible.length)} of {visible.length}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  aria-label="Previous page"
                  variant="outline"
                  size="icon"
                  disabled={current <= 1}
                  onClick={() => move(current - 1)}
                >
                  <ChevronLeft />
                </Button>
                <span>
                  Page {current} of {count}
                </span>
                <Button
                  aria-label="Next page"
                  variant="outline"
                  size="icon"
                  disabled={current >= count}
                  onClick={() => move(current + 1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </nav>
          </>
        )
      )}
      {mode === "read" && detailPost ? (
        <Reader
          detailsLoaded
          isOpen
          viewerMode="instructor"
          instructorId={scope.userId}
          announcement={{
            ...detailPost,
            allow_comments: detailPost.allow_comments ?? true,
            allow_reactions: detailPost.allow_reactions ?? true,
          }}
          onClose={close}
        />
      ) : (
        <Dialog
          open={!!mode}
          onOpenChange={(v) => {
            if (!v && !saving && !change.isPending) close()
          }}
        >
          <DialogContent
            showCloseButton={!saving && !change.isPending}
            className={cn(
              "max-h-[92dvh] w-[calc(100vw-1rem)] overflow-y-auto p-4 sm:p-6",
              mode !== "delete" && "sm:!max-w-3xl [&>*]:min-w-0",
            )}
          >
            <DialogHeader className="pr-6">
              <DialogTitle>
                {mode === "canvas"
                  ? "eCourses announcements"
                  : mode === "create"
                    ? "New announcement"
                    : mode === "delete"
                      ? "Delete announcement?"
                      : mode === "edit"
                        ? "Edit announcement"
                        : "Announcement"}
              </DialogTitle>
              <DialogDescription>
                {mode === "canvas"
                  ? "Preview Canvas posts or copy their text into a CourseCollab draft."
                  : mode === "delete"
                    ? "This permanently removes the CourseCollab post."
                    : draft
                      ? "Review this copy before publishing. Canvas links and files stay in eCourses."
                      : "CourseCollab · " + audience}
              </DialogDescription>
            </DialogHeader>
            {mode === "canvas" && (
              <Canvas
                scope={scope}
                existing={posts.map((p) => p.title)}
                onCopy={(item) => {
                  setDraft(item)
                  setMode("create")
                }}
              />
            )}
            {mode === "delete" && selected && (
              <>
                <p className="break-words text-sm">{selected.title}</p>
                <DialogFooter>
                  <Button variant="outline" disabled={change.isPending} onClick={close}>
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={change.isPending}
                    onClick={() => void update(selected, "delete")}
                  >
                    Delete
                  </Button>
                </DialogFooter>
              </>
            )}
            {(mode === "read" || mode === "edit") &&
              !detailPost &&
              (detail.isError ? (
                <Button onClick={() => void detail.refetch()}>Retry loading post</Button>
              ) : (
                <ModuleListSkeleton rows={2} />
              ))}
            {(mode === "create" || (mode === "edit" && detailPost)) && (
              <Editor
                onBusy={setSaving}
                scopeKey={JSON.stringify(scope.key)}
                section={scope.section}
                instructorId={scope.userId}
                courseId={scope.courseId}
                initialData={
                  initial
                    ? {
                        ...initial,
                        pinned: detailPost?.pinned ?? false,
                        attachments: detailPost?.attachments ?? [],
                      }
                    : undefined
                }
                onCancel={close}
                onSuccess={() => {
                  setMode(null)
                  setSelected(undefined)
                  setDraft(undefined)
                  setSaving(false)
                  reset()
                  void invalidate()
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
export default function InstructorAnnouncementsPage() {
  return <InstructorAnnouncementsContent />
}
