"use client"
import { formatCentralDate } from "@/lib/timezone"

import { Check, Lock } from "lucide-react"
import { cn } from "@/lib/utils"
import { usePracticeChrome } from "@/hooks/use-practice-chrome"
import { practiceChromeKpi } from "@/lib/practice-chrome-theme"
import type { PracticeBadgeView } from "@/lib/practice-badge-catalog"

const BADGE_CARD =
  "relative flex w-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm motion-safe:transition-shadow hover:shadow-md"

type PracticeBadgeCardProps = {
  badge: PracticeBadgeView
  colorIndex?: number
}

/** Material-style floating crest badge card (CodeBench pattern, Practice chrome). */
export function PracticeBadgeCard({ badge, colorIndex = 0 }: PracticeBadgeCardProps) {
  const { roles } = usePracticeChrome()
  const thumb = practiceChromeKpi(colorIndex, roles)
  // Locked stays themed — soft tint of chrome fill, not gray mute.
  const fill = badge.unlocked ? thumb.fill : `color-mix(in srgb, ${thumb.fill} 12%, var(--card))`
  const onFill = badge.unlocked ? thumb.icon : "var(--cc-text-secondary)"
  const Icon = badge.icon
  const title = badge.earnedName || badge.name
  const description = badge.earnedDescription || badge.description

  return (
    <div className={BADGE_CARD}>
      <div
        className="relative mx-4 -mt-5 flex h-36 items-center justify-center overflow-hidden rounded-xl shadow-lg sm:h-40"
        style={{
          backgroundColor: fill,
          color: onFill,
          boxShadow: `0 10px 24px -8px ${thumb.fill}${badge.unlocked ? "36" : "18"}`,
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.35), transparent 45%), radial-gradient(circle at 80% 80%, rgba(0,0,0,0.18), transparent 40%)",
          }}
        />
        <div
          className="pointer-events-none absolute -right-6 -top-6 size-28 rounded-full opacity-20"
          style={{ backgroundColor: onFill }}
        />
        <Icon
          className={cn("relative z-10 size-16 sm:size-20", !badge.unlocked && "opacity-80")}
          strokeWidth={1.75}
        />
        <div
          className={cn(
            "absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full shadow-md",
            badge.unlocked ? "bg-white/90 text-emerald-700 dark:text-emerald-300" : "bg-white/85",
          )}
          style={!badge.unlocked ? { color: onFill } : undefined}
        >
          {badge.unlocked ? <Check className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--cc-accent-dark)]">
          {badge.category}
        </p>
        <h5 className="mb-2 text-lg font-semibold leading-snug tracking-tight text-[var(--cc-text)]">
          {title}
        </h5>
        <p className="text-sm leading-relaxed text-[var(--cc-text-secondary)]">
          {description}
        </p>
        {badge.unlocked && badge.unlockedAt ? (
          <p className="mt-3 text-xs font-medium text-[var(--cc-accent-dark)]">
            Unlocked {formatCentralDate(badge.unlockedAt)}
          </p>
        ) : (
          <p className="mt-3 text-xs font-medium text-[var(--cc-text-secondary)]">
            Locked — keep practicing to earn this
          </p>
        )}
      </div>
    </div>
  )
}
