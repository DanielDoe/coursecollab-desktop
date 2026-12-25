"use client"

import { Bell, Bookmark, CheckCircle2, Lock, Play } from "lucide-react"
import { formatLectureIndexLabel } from "@/lib/lecture-index-label"
import { clampLectureProgress, resolveLectureCardKind, type LectureListItem } from "@/lib/lecture-list-utils"
import { lectureStatusLabel } from "@/lib/lecture-list-theme"
import { cn } from "@/lib/utils"

type Props = {
  lecture: LectureListItem & { id: number; week: number; title: string; created_at?: string }
  courseLabel?: string
  onPress: () => void
  disabled?: boolean
  trailing?: React.ReactNode
  viewMode?: "list" | "grid"
}

export function StudentLectureListCard({ lecture, courseLabel, onPress, disabled, trailing, viewMode }: Props) {
  const kind = resolveLectureCardKind(lecture)
  const locked = kind === "locked" || disabled
  const grid = viewMode === "grid"
  const progress = clampLectureProgress(lecture.progress_percentage)
  const Icon = locked ? Lock : kind === "completed" ? CheckCircle2 : Play
  return (
    <article className={cn(
      "group relative min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] text-card-foreground shadow-sm transition-colors",
      !locked && "hover:border-[var(--cc-accent-border)] focus-within:border-[var(--cc-accent)]",
    )}>
      <button type="button" disabled={locked} onClick={onPress}
        className={cn("flex h-full w-full min-w-0 gap-3 rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-70",
          grid ? "flex-col items-start p-5" : "items-center p-4 sm:gap-4 sm:px-5 sm:py-4")}>
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl",
          !grid && "max-sm:hidden",
          kind === "completed" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" :
          kind === "in_progress" ? "bg-[var(--cc-accent-soft)] text-[var(--cc-accent)] dark:text-violet-300" : "bg-[var(--muted)] text-slate-600 dark:text-slate-300")}>
          <Icon className="size-5" aria-hidden />
        </span>
        <span className={cn("flex w-full min-w-0 flex-1 flex-col", !grid && "sm:pr-24")}>
          <span className={cn("text-[11px] font-bold uppercase tracking-widest text-[var(--cc-accent)] dark:text-violet-300", !grid && "max-sm:pr-20 max-sm:leading-6")}>
            {courseLabel ?? formatLectureIndexLabel(lecture.week, { title: lecture.title })}
          </span>
          <span className="mt-1 text-[15px] font-semibold leading-snug tracking-tight [overflow-wrap:anywhere] sm:text-base">{lecture.title}</span>
          <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span>{lectureStatusLabel(kind)}</span>
            {!locked && (
              <>
                <span className={cn("h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-[var(--muted)]", !grid && "sm:max-w-32")}>
                  <span className="block h-full rounded-full bg-[var(--cc-accent)]" style={{ width: `${progress}%` }} />
                </span>
                <span className="tabular-nums">{progress}% viewed</span>
              </>
            )}
          </span>
        </span>
      </button>
      <div className={cn("absolute right-2 top-1.5", grid ? "right-3 top-4" : "sm:right-4 sm:top-1/2 sm:-translate-y-1/2")}>
        {trailing}
      </div>
    </article>
  )
}

export function StudentLectureListCardActions({
  isBookmarked,
  bookmarkDisabled,
  reminderDisabled,
  title,
  hasReminder,
  onToggleBookmark,
  onSetReminder,
}: {
  title: string
  bookmarkDisabled: boolean
  reminderDisabled: boolean
  isBookmarked: boolean
  hasReminder: boolean
  onToggleBookmark: () => void
  onSetReminder: () => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 pl-1">
      <button
        type="button"
        disabled={bookmarkDisabled}
        aria-pressed={isBookmarked}
        onClick={onToggleBookmark}
        className={cn(
          "flex size-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 transition-colors hover:bg-[var(--muted)]",
          isBookmarked && "text-[var(--cc-accent)] dark:text-violet-300",
        )}
        aria-label={`${isBookmarked ? "Remove bookmark from" : "Bookmark"} ${title}`}
        title={isBookmarked ? "Remove bookmark" : "Bookmark"}
      >
        <Bookmark className={cn("size-[18px]", isBookmarked && "fill-current")} />
      </button>
      <button
        type="button"
        onClick={onSetReminder}
        disabled={hasReminder || reminderDisabled}
        className={cn(
          "flex size-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 transition-colors hover:bg-[var(--muted)] disabled:opacity-40",
          hasReminder && "text-[var(--cc-accent)] dark:text-violet-300",
        )}
        aria-label={`${hasReminder ? "Reminder set for" : "Remind me tomorrow about"} ${title}`}
        title={hasReminder ? "Reminder set" : "Remind me tomorrow"}
      >
        <Bell className="size-[18px]" />
      </button>
    </div>
  )
}
