"use client"
import { Settings2, BookOpen } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
export function PracticeTopicCard({
  layout,
  name,
  questionCount,
  dailyLimit,
  isAvailable,
  sessionLabel,
  disabled,
  onToggle,
  onSelect,
}: {
  layout: "card" | "list"
  name: string
  questionCount: number
  dailyLimit: number
  isAvailable: boolean
  sessionLabel: string
  disabled: boolean
  onToggle: () => void
  onSelect: () => void
}) {
  const grid = layout === "card"
  if (!grid)
    return (
      <article className="flex items-center gap-3 px-3 py-3 hover:bg-[var(--cc-accent-soft)]/30">
        <button
          type="button"
          aria-label={"Configure " + name}
          disabled={disabled}
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
        >
          <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] dark:text-violet-200 @[420px]/practice:flex">
            <BookOpen size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm font-semibold">{name}</span>
            <span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">
              {questionCount} questions · {dailyLimit} per day
              <span className="hidden @[560px]/practice:inline"> · {sessionLabel}</span>
            </span>
          </span>
          <span className="hidden items-center gap-1 text-xs font-medium text-[var(--cc-accent-dark)] dark:text-violet-200 @[400px]/practice:inline-flex">
            <Settings2 size={14} />
            Configure
          </span>
        </button>
        <Switch
          disabled={disabled}
          aria-label={"Toggle " + name}
          checked={isAvailable}
          onCheckedChange={onToggle}
          className="shrink-0 data-[state=checked]:bg-[var(--cc-accent)]"
        />
      </article>
    )
  return (
    <article
      className={cn(
        "relative min-w-0 transition-colors hover:bg-[var(--cc-accent-soft)]/30",
        grid ? "rounded-2xl border border-[var(--border)]" : "",
      )}
    >
      <button
        type="button"
        aria-label={"Configure " + name}
        onClick={onSelect}
        disabled={disabled}
        className="flex h-full w-full min-w-0 flex-col gap-3 rounded-xl p-4 text-left focus-visible:outline-offset-[-3px]"
      >
        <span className="flex w-full items-center gap-2 pr-12 text-xs">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] dark:text-violet-200">
            <BookOpen size={16} />
          </span>
          <span
            className={cn(
              "rounded-full px-2 py-1 text-[11px] font-medium",
              isAvailable
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300",
            )}
          >
            {isAvailable ? "Enabled" : "Disabled"}
          </span>
        </span>
        <span className="break-words w-full text-[15px] font-semibold leading-snug">{name}</span>
        <span className="mt-auto flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
          {questionCount} questions · {dailyLimit} per day
          <span className="ml-auto inline-flex items-center gap-1 font-medium text-[var(--cc-accent-dark)] dark:text-violet-200">
            <Settings2 size={14} />
            Configure
          </span>
        </span>
      </button>
      <Switch
        className="absolute right-4 top-5 data-[state=checked]:bg-[var(--cc-accent)]"
        disabled={disabled}
        aria-label={"Toggle " + name}
        checked={isAvailable}
        onCheckedChange={onToggle}
      />
    </article>
  )
}
