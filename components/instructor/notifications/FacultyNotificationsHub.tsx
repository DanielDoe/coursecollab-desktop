"use client"
import { useState, useEffect } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import { formatDistanceToNow } from "date-fns"
import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Megaphone,
  MessageSquare,
  TrendingUp,
  Users,
  Archive,
  ArchiveRestore,
  Inbox,
  Mail,
  MailOpen,
  RefreshCw,
  Search,
  Layers,
  ChevronRight,
  ChevronLeft,
  X,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { useInbox, useNotice, safeInboxLink, inboxSize } from "@/hooks/data/use-faculty-inbox"
import { announcementScope } from "@/hooks/data/use-faculty-announcements-query"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { cn } from "@/lib/utils"
const Canvas = dynamic(() => import("@/components/instructor/AnnouncementCanvas"), {
  loading: () => <ModuleListSkeleton rows={3} />,
})
const folders = [
  { id: "all", label: "Inbox", icon: Inbox },
  { id: "unread", label: "Unread", icon: Mail },
  { id: "read", label: "Read", icon: MailOpen },
  { id: "archive", label: "Archived", icon: Archive },
  { id: "canvas", label: "eCourses Canvas", icon: Layers },
]
const secondary = "text-slate-600 dark:text-slate-300"
const label = (t: string) => t.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())
type NotificationVisual = {
  icon: LucideIcon
  tone: string
}

const TYPE_VISUALS: Record<string, NotificationVisual> = {
  quiz_submission: { icon: CheckCircle2, tone: "text-[var(--cc-sem-info)]" },
  student_question: { icon: MessageSquare, tone: "text-[var(--cc-accent-dark)]" },
  low_completion: { icon: TrendingUp, tone: "text-[var(--cc-sem-warning)]" },
  deadline_reminder: { icon: Clock, tone: "text-[var(--cc-sem-danger)]" },
  analytics: { icon: TrendingUp, tone: "text-[var(--cc-sem-success)]" },
  student_registration: { icon: Users, tone: "text-[var(--cc-sem-info)]" },
  lecture: { icon: BookOpen, tone: "text-[var(--cc-accent-dark)]" },
  project: { icon: FileText, tone: "text-[var(--cc-sem-warning)]" },
  group: { icon: Users, tone: "text-[var(--cc-sem-success)]" },
  exam: { icon: AlertCircle, tone: "text-[var(--cc-sem-danger)]" },
  homework: { icon: FileText, tone: "text-[var(--cc-accent-dark)]" },
  announcement: { icon: Megaphone, tone: "text-[var(--cc-accent-dark)]" },
  default: { icon: Bell, tone: "text-[var(--cc-text-muted)]" },
}

export function FacultyNotificationsHub() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const notice = useSearchParams()?.get("notice")
  return <Mailbox key={courseScopeVersion + ":" + notice} initialId={Number(notice) || null} />
}
function Mailbox({ initialId }: { initialId: number | null }) {
  const [mode, setMode] = useState("all"),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [q, setQ] = useState(""),
    [type, setType] = useState("")
  const [id, setId] = useState(initialId)
  const { feed, change, markAll, enabled } = useInbox(mode, type, q, page)
  const detail = useNotice(id),
    item = detail.data?.notification
  const data = feed.data,
    archive = mode === "archive",
    canvas = mode === "canvas"
  const pages = Math.max(1, Math.ceil((data?.matched ?? 0) / inboxSize))
  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== search.trim()) {
        setQ(search.trim())
        setPage(1)
      }
    }, 220)
    return () => clearTimeout(t)
  }, [search, q])
  useEffect(() => {
    if (data && page > pages) setPage(pages)
  }, [page, pages, data])
  function reset() {
    setSearch("")
    setQ("")
    setType("")
    setPage(1)
  }
  function select(v: string) {
    setMode(v)
    reset()
  }
  const related = safeInboxLink(item?.link ?? null)
  return (
    <div className="flex h-[calc(100dvh-11rem)] min-h-[22rem] min-w-0 flex-col overflow-hidden p-3 lg:p-4 text-[var(--foreground)]">
      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        className="lg:gap-4"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            mobileHorizontal
            moduleId="notifications"
            title="Notifications"
            activeId={mode}
            onSelect={select}
            items={[
              ...folders.map((f) => ({
                ...f,
                section: f.id === "canvas" ? "Course" : "Notifications",
                badge: f.id === "unread" ? data?.unread_count : undefined,
              })),
              {
                id: "posts",
                label: "Announcements",
                section: "Course",
                icon: Megaphone,
                href: FACULTY_DASHBOARD_BASE + "/communication/announcements",
              },
            ]}
          />
        }
      >
        <section className="@container flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          {canvas ? (
            <div className="overflow-y-auto overscroll-contain pr-2 space-y-4">
              <h1 className="text-lg font-semibold">Canvas announcements</h1>
              <Canvas scope={announcementScope()} />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold mr-auto">
                  {folders.find((f) => f.id === mode)?.label}{" "}
                  {data && (
                    <span className={cn("ml-1 text-xs font-medium tabular-nums", secondary)}>
                      {data.matched.toLocaleString()}
                    </span>
                  )}
                </h1>
                {!archive && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!data?.unread_count || change.isPending}
                    onClick={markAll}
                  >
                    <CheckCircle2 className="size-4" />
                    Mark all read
                  </Button>
                )}
                <Button
                  size="icon"
                  className="size-9"
                  aria-label="Refresh notifications"
                  title="Refresh notifications"
                  variant="outline"
                  disabled={!enabled || feed.isFetching}
                  onClick={() => void feed.refetch()}
                >
                  <RefreshCw className={cn("size-4", feed.isFetching && "animate-spin")} />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className={cn("absolute left-3 top-2.5 size-4", secondary)} />
                  <input
                    aria-label="Search notifications"
                    type="text"
                    maxLength={180}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search inbox"
                    className="w-full rounded-full h-9 pl-9 pr-8 bg-[var(--cc-accent-soft)] text-sm placeholder:text-slate-600 dark:placeholder:text-slate-300 focus-visible:outline-[var(--cc-accent)]"
                  />
                  {search && (
                    <button
                      aria-label="Clear search"
                      className="absolute right-1 top-0 p-2.5"
                      onClick={() => {
                        setSearch("")
                        setQ("")
                        setPage(1)
                      }}
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>
                <Select
                  value={type || "*"}
                  onValueChange={(v) => {
                    setType(v === "*" ? "" : v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger
                    aria-label="Notification type"
                    className="w-28 @min-[30rem]:w-48 h-9 [&>span]:truncate"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-72">
                    <SelectItem value="*">All types</SelectItem>
                    {(data?.types ?? (type ? [type] : [])).filter(Boolean).map((t) => (
                      <SelectItem key={t} value={t}>
                        {label(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {feed.isError && (
                <div role="alert" className="text-sm">
                  Couldn’t refresh notifications.{" "}
                  <Button variant="outline" size="sm" onClick={() => void feed.refetch()}>
                    Retry
                  </Button>
                </div>
              )}
              <div key={mode + page + q + type} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
                {!enabled ? (
                  <p>Select a course to view notifications.</p>
                ) : feed.isLoading ? (
                  <ModuleListSkeleton rows={5} />
                ) : data?.notifications.length ? (
                  <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] overflow-hidden">
                    {data.notifications.map((n) => {
                      const { icon: Icon, tone } = TYPE_VISUALS[n.type] ?? TYPE_VISUALS.default
                      return (
                        <li
                          key={n.id}
                          className={cn(
                            "flex items-center gap-1 px-2 hover:bg-[var(--muted)] @min-[32rem]:px-3",
                            !n.is_read && "bg-[color-mix(in_srgb,var(--cc-accent)_5%,transparent)]",
                          )}
                        >
                          <button
                            className="flex flex-1 min-w-0 py-3 text-left gap-3 items-start focus-visible:outline-offset-[-2px]"
                            onClick={() => setId(n.id)}
                          >
                            <span
                              className={cn(
                                "relative hidden @min-[29rem]:grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--cc-accent-soft)]",
                                tone,
                              )}
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1 space-y-1">
                              <span className={cn("flex flex-wrap items-center gap-x-2 text-xs", secondary)}>
                                {!n.is_read && (
                                  <span
                                    aria-label="Unread"
                                    className="size-2 rounded-full bg-[var(--cc-accent)]"
                                  />
                                )}
                                {label(n.type)}
                                <span>·</span>
                                <time title={new Date(n.created_at).toLocaleString()}>
                                  {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                                </time>
                              </span>
                              <span
                                className={cn(
                                  "block text-sm break-words line-clamp-2",
                                  n.is_read ? "font-medium" : "font-semibold",
                                )}
                              >
                                {n.title}
                              </span>
                              <span
                                className={cn(
                                  "line-clamp-2 @min-[34rem]:line-clamp-1 text-xs leading-5 break-words",
                                  secondary,
                                )}
                              >
                                {n.ai_summary || n.message}
                              </span>
                            </span>
                          </button>
                          <div className="flex flex-col @min-[26rem]:flex-row">
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={change.isPending}
                              title={n.is_read ? "Mark unread" : "Mark read"}
                              aria-label={n.is_read ? "Mark unread" : "Mark read"}
                              onClick={() => change.mutate({ id: n.id, action: n.is_read ? "unread" : "read" })}
                            >
                              {n.is_read ? <Mail /> : <MailOpen />}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={change.isPending}
                              title={archive ? "Restore" : "Archive"}
                              aria-label={archive ? "Restore" : "Archive"}
                              onClick={() => change.mutate({ id: n.id, action: archive ? "restore" : "archive" })}
                            >
                              {archive ? <ArchiveRestore /> : <Archive />}
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : data ? (
                  <div className="flex flex-col items-center gap-3 py-12 text-center text-sm">
                    <Inbox className="size-8 text-[var(--cc-accent)]" />
                    {q || type ? (
                      <>
                        <p>No matching notifications</p>
                        <Button variant="outline" onClick={reset}>
                          Clear filters
                        </Button>
                      </>
                    ) : (
                      <p>
                        {mode === "unread"
                          ? "You’re caught up."
                          : archive
                            ? "No archived notifications."
                            : "No notifications here yet."}
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
              {pages > 1 && (
                <div className="flex items-center justify-between border-t border-[var(--border)] pt-2 text-xs">
                  <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                    <ChevronLeft />
                    Previous
                  </Button>
                  {page} / {pages}
                  <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                    Next
                    <ChevronRight />
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </FacultyModuleSplitLayout>
      <Dialog
        open={id !== null}
        onOpenChange={(v) => {
          if (!v) setId(null)
        }}
      >
        <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
          <DialogTitle className="pr-6 break-words">{item?.title ?? "Notification"}</DialogTitle>
          <DialogDescription>
            {item ? label(item.type) + " · " + new Date(item.created_at).toLocaleString() : "Notification details"}
          </DialogDescription>
          {item ? (
            <>
              {item.ai_summary && item.ai_summary !== item.message && (
                <p className="rounded-xl p-3 bg-[var(--cc-accent-soft)] text-sm break-words">{item.ai_summary}</p>
              )}
              <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
                {item.message}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() => change.mutate({ id: item.id, action: item.is_read ? "unread" : "read" })}
                >
                  {item.is_read ? "Mark unread" : "Mark read"}
                </Button>
                {related && (
                  <Button asChild>
                    <Link href={related}>
                      Open related item
                      <ChevronRight />
                    </Link>
                  </Button>
                )}
              </div>
            </>
          ) : detail.isError ? (
            <Button onClick={() => void detail.refetch()}>Retry details</Button>
          ) : (
            <ModuleListSkeleton rows={2} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
