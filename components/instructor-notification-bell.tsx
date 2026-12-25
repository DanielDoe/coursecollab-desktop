"use client"

import { useEffect, useId, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import {
  ArrowRight,
  Bell,
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  TrendingUp,
  Users,
  X,
} from "lucide-react"
import { formatDistanceToNowStrict, isValid } from "date-fns"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { useInbox, safeInboxLink } from "@/hooks/data/use-faculty-inbox"
import { PORTAL_NOTIFICATION_BADGE } from "@/lib/appearance/portal-nav-classes"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { INSTRUCTOR_NOTIFICATIONS_INVALIDATE_EVENT } from "@/lib/instructor-notification-events"
import { cn } from "@/lib/utils"

const inboxUrl = FACULTY_DASHBOARD_BASE + "/communication/notifications"

function noticeStyle(type: string): [typeof Bell, string] {
  if (/message|question|comment|discussion/.test(type))
    return [MessageSquare, "bg-violet-500/15 text-violet-700 dark:text-violet-300"]
  if (/office_hour|schedule|appointment/.test(type))
    return [CalendarClock, "bg-teal-500/15 text-teal-700 dark:text-teal-300"]
  if (/deadline|reminder/.test(type)) return [Clock, "bg-rose-500/15 text-rose-700 dark:text-rose-300"]
  if (/quiz|submission|exam/.test(type)) return [CheckCircle2, "bg-blue-500/15 text-blue-700 dark:text-blue-300"]
  if (/group|registration/.test(type)) return [Users, "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"]
  if (/project|homework/.test(type)) return [FileText, "bg-amber-500/15 text-amber-800 dark:text-amber-300"]
  if (/lecture/.test(type)) return [BookOpen, "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"]
  if (/analytics|completion/.test(type))
    return [TrendingUp, "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"]
  return [Bell, "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]"]
}

type Inbox = ReturnType<typeof useInbox>
type ListProps = { inbox: Inbox; close: () => void; unread: boolean }

function NoticeList({ inbox: { feed, change }, close, unread }: ListProps) {
  const reduced = useReducedMotion()
  const notices = feed.data?.notifications ?? []
  if (feed.isLoading)
    return (
      <div role="status" className="space-y-6 p-5 motion-safe:animate-pulse">
        <span className="sr-only">Loading notifications</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-3">
            <div className="size-9 rounded-xl bg-[var(--muted)]" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-2/3 rounded bg-[var(--muted)]" />
              <div className="h-3 rounded bg-[var(--muted)]" />
            </div>
          </div>
        ))}
      </div>
    )
  return (
    <>
      {feed.isError && (
        <div role="alert" className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
          {feed.data ? "Couldn’t refresh notifications" : "Couldn’t load notifications"}
          <Button size="sm" variant="outline" onClick={() => void feed.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {!notices.length && !feed.isError && (
        <motion.div
          role="status"
          initial={reduced ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-3 py-10 text-sm font-medium"
        >
          <span className="rounded-full bg-[var(--cc-accent-soft)] p-3 text-[var(--cc-accent-dark)]">
            <CheckCheck className="size-5" />
          </span>
          {unread ? "You’re all caught up" : "No notifications yet"}
        </motion.div>
      )}
      <ul className="space-y-0.5 px-2 py-1">
        {notices.map((notice, i) => {
          const [Icon, tone] = noticeStyle(notice.type)
          const target = safeInboxLink(notice.link)
          const date = new Date(notice.created_at)
          return (
            <motion.li
              key={notice.id}
              initial={reduced ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, delay: Math.min(i, 4) * 0.025 }}
            >
              <Link
                prefetch={false}
                href={target || inboxUrl + "?notice=" + notice.id}
                onClick={() => {
                  if (!notice.is_read && target) change.mutate({ action: "read", id: notice.id })
                  close()
                }}
                className={cn(
                  "group flex items-start gap-3 rounded-xl px-3 py-3 text-[var(--cc-text)] hover:bg-[var(--muted)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cc-accent)] motion-safe:transition-colors",
                  !notice.is_read && "bg-[var(--cc-accent-soft)]",
                )}
              >
                <span
                  className={cn(
                    "relative grid size-9 shrink-0 place-items-center rounded-xl motion-safe:transition-transform motion-safe:group-hover:scale-105",
                    tone,
                  )}
                >
                  <Icon aria-hidden className="size-[18px]" />
                  {!notice.is_read && (
                    <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-[var(--cc-accent)] ring-2 ring-[var(--card)]">
                      <span className="sr-only">Unread</span>
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="line-clamp-2 text-sm font-semibold leading-5">{notice.title}</span>
                  <span className="mt-0.5 line-clamp-2 text-[13px] leading-5 text-[var(--cc-text-secondary)]">
                    {notice.message}
                  </span>
                  <span className="mt-1 flex items-center gap-2 text-xs text-[var(--cc-text-secondary)]">
                    {notice.source_name && !notice.title.includes(notice.source_name) && (
                      <span className="truncate">{notice.source_name}</span>
                    )}
                    {isValid(date) && (
                      <time className="shrink-0" dateTime={date.toISOString()} title={date.toLocaleString()}>
                        {formatDistanceToNowStrict(date, { addSuffix: true })}
                      </time>
                    )}
                  </span>
                </span>
              </Link>
            </motion.li>
          )
        })}
      </ul>
    </>
  )
}

function UnreadList({ close }: Pick<ListProps, "close">) {
  const inbox = useInbox("unread")
  return <NoticeList inbox={inbox} unread close={close} />
}

export function InstructorNotificationBell({ variant = "default" }: { variant?: "default" | "app-bar" }) {
  useInstructorDashboardV2()
  const inbox = useInbox("all", "", "", 1, true)
  const { feed, change, markAll } = inbox
  const count = feed.data?.unread_count ?? 0
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(false)
  const id = useId()
  const reduced = useReducedMotion()
  const refresh = feed.refetch
  useEffect(() => {
    const update = () => {
      if (feed.isEnabled) void refresh()
    }
    window.addEventListener(INSTRUCTOR_NOTIFICATIONS_INVALIDATE_EVENT, update)
    return () => window.removeEventListener(INSTRUCTOR_NOTIFICATIONS_INVALIDATE_EVENT, update)
  }, [refresh, feed.isEnabled])
  const close = () => setOpen(false)
  const TriggerIcon = count ? BellRing : Bell

  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        if (value) setUnread(false)
        setOpen(value)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
          className={cn(
            "relative shrink-0 overflow-visible rounded-xl text-[var(--cc-text-secondary)] hover:bg-[var(--sidebar-accent)] motion-safe:transition-colors",
            variant === "app-bar" ? "size-9" : "size-10 md:size-11",
            open && "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]",
          )}
        >
          <motion.span
            className="origin-top"
            animate={{ rotate: open && !reduced ? [0, -14, 12, -6, 0] : 0 }}
            transition={{ duration: 0.38 }}
          >
            <TriggerIcon className="size-5" aria-hidden />
          </motion.span>
          {count > 0 && (
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums",
                PORTAL_NOTIFICATION_BADGE,
              )}
            >
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        collisionPadding={10}
        aria-labelledby={id}
        className="z-[110] flex max-h-[min(34rem,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-20px))] flex-col overflow-hidden rounded-2xl bg-[var(--card)] p-0 shadow-xl motion-reduce:!animate-none data-[state=open]:slide-in-from-top-2 data-[state=closed]:slide-out-to-top-1"
      >
        <div className="shrink-0 border-b border-[var(--border)] px-4 pb-3 pt-3">
          <div className="flex items-center justify-between">
            <h2 id={id} className="text-lg font-semibold tracking-tight">
              Notifications
            </h2>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full"
              aria-label="Close notifications"
              onClick={close}
            >
              <X className="size-4" />
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filter notifications"
              className="inline-flex rounded-full bg-[var(--muted)] p-1 text-[13px] font-medium"
            >
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={unread === value}
                  onClick={() => setUnread(value)}
                  className="relative rounded-full px-3 py-1.5 focus-visible:ring-2 focus-visible:ring-[var(--cc-accent)]"
                >
                  {value === unread && (
                    <motion.span
                      layoutId={reduced ? undefined : id + "-filter"}
                      className="absolute inset-0 rounded-full bg-[var(--card)] shadow-sm"
                      transition={{ type: "spring", stiffness: 490, damping: 37 }}
                    />
                  )}
                  <span
                    className={cn(
                      "relative flex items-center gap-1.5",
                      value === unread ? "text-[var(--cc-text)]" : "text-[var(--cc-text-secondary)]",
                    )}
                  >
                    {value ? "Unread" : "All"}
                    {value && count > 0 && (
                      <span className="rounded-full bg-[var(--cc-accent-soft)] px-1.5 text-xs font-semibold text-[var(--cc-accent-dark)]">
                        {count}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
            {count > 0 && (
              <button
                type="button"
                disabled={change.isPending}
                onClick={markAll}
                className="flex min-h-9 items-center gap-1 text-xs font-medium text-[var(--cc-accent-dark)] hover:underline disabled:opacity-60"
              >
                <CheckCheck className="size-4" />
                Mark all as read
              </button>
            )}
          </div>
        </div>
        <div key={String(unread)} className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          {unread ? <UnreadList close={close} /> : <NoticeList inbox={inbox} unread={false} close={close} />}
        </div>
        <Link
          href={inboxUrl}
          onClick={close}
          prefetch={false}
          className="group flex shrink-0 items-center justify-center gap-2 border-t border-[var(--border)] py-3.5 text-sm font-semibold text-[var(--cc-accent-dark)] hover:bg-[var(--cc-accent-soft)] motion-safe:transition-colors"
        >
          View all notifications{" "}
          <ArrowRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
        </Link>
      </PopoverContent>
    </Popover>
  )
}
