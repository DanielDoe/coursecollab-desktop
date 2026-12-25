"use client"

import type { StudentDashboardStats } from "@/lib/dashboard-v2/types"
import { Flame, Award, Sparkles, ChevronRight } from "lucide-react"
import { CardWrapper } from "./CardWrapper"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { ENGAGEMENT_POINTS } from "@/lib/engagement-points-system"
import { KPI_ACCENT } from "@/lib/appearance/dashboard-kpi-accents"
import { formatKpiCount, formatKpiDecimal, formatKpiNumber } from "@/lib/dashboard-v2/format-kpi-value"

export function EngagementStats({ stats }: { stats: StudentDashboardStats }) {
  const creditMax = ENGAGEMENT_POINTS.gradebookTotalMax
  const credits = stats.engagementCredits
  const creditPct = Math.min(100, Math.round((credits / creditMax) * 100))

  const items = [
    {
      label: "Attendance streak",
      detail: "Consecutive classes attended",
      value: formatKpiCount(stats.attendanceStreak),
      unit: stats.attendanceStreak === 1 ? "day" : "days",
      icon: Flame,
      accent: KPI_ACCENT.orange,
      href: "/student/dashboard-v2/attendance",
    },
    {
      label: "Classroom points",
      detail: "Earned in class this term",
      value: formatKpiDecimal(stats.classroomPoints),
      unit: "pts",
      icon: Award,
      accent: KPI_ACCENT.lime,
      href: "/student/dashboard-v2/classroom-points",
    },
    {
      label: "Engagement credits",
      detail: `${credits} of ${creditMax} toward the gradebook`,
      value: formatKpiNumber(credits),
      unit: `/ ${creditMax}`,
      icon: Sparkles,
      accent: KPI_ACCENT.violet,
      href: "/student/dashboard-v2/trade-center",
      progress: creditPct,
    },
  ]

  return (
    <CardWrapper hover={false} className="h-full sm:rounded-2xl shadow-sm" contentClassName="h-full">
      <div className="flex h-full flex-col p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold tracking-tight text-[var(--cc-text)]">
            Academic engagement
          </h3>
          <Link
            href="/student/dashboard-v2/classroom-points"
            className="flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--cc-accent-dark)] hover:underline"
          >
            View all <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="flex flex-1 flex-col gap-2">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.label}
                href={item.href}
                className="group flex flex-1 items-center gap-2 sm:gap-3 rounded-xl bg-[var(--muted)]/40 px-2 sm:px-3 py-2 transition-colors hover:bg-[var(--cc-accent-soft)]"
              >
                <div
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    item.accent.iconWell,
                  )}
                >
                  <Icon className={cn("h-5 w-5", item.accent.icon)} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--cc-text)]">{item.label}</p>
                  <p className="mt-0.5 text-xs text-[var(--cc-text-muted)]">{item.detail}</p>
                  {"progress" in item && item.progress != null ? (
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--border)]">
                      <div
                        className="h-full rounded-full bg-[var(--cc-accent)]"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  ) : null}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xl font-semibold tabular-nums leading-none text-[var(--cc-text)]">
                    {item.value}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--cc-text-muted)]">{item.unit}</p>
                </div>
                <ChevronRight className="hidden sm:block size-4 shrink-0 text-[var(--cc-text-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            )
          })}
        </div>
      </div>
    </CardWrapper>
  )
}
