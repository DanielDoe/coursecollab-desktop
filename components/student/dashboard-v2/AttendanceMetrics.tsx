import { CalendarDays, CalendarCheck, CalendarX, Flame, Trophy, Award, MapPin, TrendingUp } from "lucide-react"
import { cn } from "@/lib/utils"

const styles = {
  present: [CalendarCheck, "bg-teal-100 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300"],
  missed: [CalendarX, "bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-300"],
  total: [CalendarDays, "bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300"],
  streak: [Flame, "bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300"],
  rank: [Trophy, "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"],
  rate: [TrendingUp, "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300"],
  points: [Award, "bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-300"],
  verified: [MapPin, "bg-cyan-100 text-cyan-800 dark:bg-cyan-400/15 dark:text-cyan-300"],
} as const

type Metric = { kind: keyof typeof styles; label: string; value: string | number; hint?: string; percent?: number }

export function AttendanceMetrics({ items }: { items: Metric[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      {items.map(({ kind, label, value, hint, percent }) => {
        const [Icon, color] = styles[kind]
        return (
          <div
            key={kind}
            className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-sm sm:p-4"
          >
            <dt className="flex flex-col items-start gap-2 min-[420px]:flex-row min-[420px]:items-center text-xs font-medium text-[var(--cc-text)] sm:text-sm">
              <span className={cn("grid size-8 place-items-center rounded-xl sm:size-9", color)}>
                <Icon aria-hidden size={18} strokeWidth={2.2} />
              </span>
              {label}
            </dt>
            <dd className="mt-2 flex min-h-8 items-center justify-between gap-1 text-2xl font-semibold tabular-nums tracking-tight text-[var(--cc-text)] sm:text-3xl">
              {value}
              {percent != null && (
                <svg
                  aria-hidden
                  viewBox="0 0 40 40"
                  className={cn("size-7 rounded-full !bg-transparent sm:size-10", color)}
                >
                  <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" opacity=".13" strokeWidth="5" />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    transform="rotate(-90 20 20)"
                    pathLength="100"
                    strokeDasharray={Math.min(100, Math.max(0, percent)) + " 100"}
                  />
                </svg>
              )}
            </dd>
            {hint && <dd className="mt-1 text-xs leading-relaxed text-[var(--cc-text-muted)]">{hint}</dd>}
          </div>
        )
      })}
    </dl>
  )
}
