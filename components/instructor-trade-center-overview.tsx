"use client"
import { useQuery } from "@tanstack/react-query"
import { tradeOverview } from "@/lib/data/faculty-trades"
import { RefreshCw, Users, Coins, ArrowLeftRight, Award } from "lucide-react"
import { Button } from "@/components/ui/button"
const fmt = (n: unknown) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
const date = (d: string) =>
  new Date(d.slice(0, 10) + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })
const panel = "rounded-2xl border border-[var(--border)] p-4 min-w-0 space-y-3"
const secondary = "text-xs text-[var(--cc-text-secondary)]"
export function InstructorTradeCenterOverview(props: { instructorId?: number }) {
  void props // Legacy routes pass this prop. Authentication comes from the scoped request headers.
  const q = useQuery(tradeOverview()),
    d = q.data
  if (!d)
    return q.isError ? (
      <Button variant="outline" onClick={() => q.refetch()}>
        Retry overview
      </Button>
    ) : (
      <p role="status">Loading activity…</p>
    )
  const stats = d.stats
  const tiles = [
    ["Active", stats.total_students, Users],
    ["Points", stats.total_points_earned, Coins],
    ["Avg. credits", stats.avg_ec_per_student, ArrowLeftRight],
    ["At cap", stats.students_at_cap, Award],
  ] as const
  const max = Math.max(1, ...d.tradesOverTime.map((t) => Number(t.total_points)))
  const total = d.transactions.reduce((n, t) => n + Number(t.count), 0)
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">Trading overview</h1>
          <p className={secondary}>
            All sections · {d.usedFallbackWeek ? "Latest week" : "Week starting"}{" "}
            {new Date(d.weekStartDate.slice(0, 10) + "T00:00:00").toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={q.isFetching} onClick={() => q.refetch()}>
          <RefreshCw className={q.isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </header>
      {q.isError && <p role="alert">Refresh failed. Showing the last loaded report.</p>}
      <div className="grid grid-cols-2 @[550px]:grid-cols-4 gap-2">
        {tiles.map(([label, value, Icon]) => (
          <div key={label} className="rounded-xl border border-[var(--border)] p-3">
            <div className="flex gap-1.5 items-center text-xs text-[var(--cc-text-secondary)]">
              <Icon className="size-6 p-1 rounded-lg bg-[var(--cc-accent)]/10 shrink-0 text-[var(--cc-accent-dark)] dark:text-[var(--cc-accent)]" />
              {label}
            </div>
            <p className="mt-2 text-xl font-semibold tabular-nums break-all">{fmt(value)}</p>
          </div>
        ))}
      </div>
      <div className="grid @[580px]:grid-cols-[1.5fr_1fr] gap-3">
        <section className={panel}>
          <h2 className="font-semibold">Points exchanged</h2>
          <p className={secondary}>Last six weeks</p>
          {!d.tradesOverTime.length && <p className="py-6 text-center">No recent transactions</p>}
          {d.tradesOverTime.map((t) => (
            <div key={t.week_start} className="flex items-center gap-3 text-xs tabular-nums">
              <span className="w-14">{date(t.week_start)}</span>
              <div className="flex-1 bg-[var(--sidebar-accent)] rounded-full h-2">
                <div
                  className="h-full rounded-full bg-[var(--cc-accent)]"
                  style={{ width: (Number(t.total_points) / max) * 100 + "%" }}
                />
              </div>
              <strong className="w-16 text-right">{fmt(t.total_points)}</strong>
            </div>
          ))}
        </section>
        <section className={panel}>
          <h2 className="font-semibold">Weekly transactions</h2>
          <p className="font-semibold text-2xl">{fmt(total)}</p>
          {!total && <p className={secondary}>No trades or donations recorded.</p>}
          {d.transactions.map((t) => (
            <div className="space-y-2" key={t.transaction_type}>
              <div className="flex justify-between text-sm">
                <span>
                  {t.transaction_type === "TRADE"
                    ? "Trades"
                    : t.transaction_type === "DONATION"
                      ? "Donations"
                      : t.transaction_type}
                </span>
                <strong>{fmt(t.count)}</strong>
              </div>
              <div className="h-2 rounded-full bg-[var(--sidebar-accent)]">
                <div
                  className={
                    t.transaction_type === "TRADE"
                      ? "bg-[var(--cc-accent)] h-full rounded-full"
                      : "bg-teal-500 h-full rounded-full"
                  }
                  style={{ width: (Number(t.count) / Math.max(total, 1)) * 100 + "%" }}
                />
              </div>
            </div>
          ))}
        </section>
      </div>
      <section className={panel}>
        <h2 className="font-semibold">Section averages</h2>
        {!d.sessionBreakdown.length && <p>No weekly activity yet.</p>}
        {d.sessionBreakdown.map((r) => (
          <div key={r.session} className="flex flex-wrap items-center gap-2 text-xs">
            <strong className="text-sm">{r.session}</strong>
            <span className={secondary}>{fmt(r.student_count)} students</span>
            <span className="ml-auto">{fmt(r.avg_points)} points</span>
            <strong className="text-[var(--cc-accent-dark)] dark:text-[var(--cc-accent)]">
              {fmt(r.avg_ec)} credits
            </strong>
          </div>
        ))}
      </section>
      <div className="grid gap-3 @[580px]:grid-cols-2">
        {[d.topTraders, d.lowEngagement].map((rows, i) => (
          <section className={panel} key={i}>
            <h2 className="font-semibold">{i ? "Engagement review" : "Top traders"}</h2>
            <p className={secondary}>
              {i
                ? "Up to 20 students with no recent activity or three weeks without credits"
                : "Ranked by weekly credits, then points"}
            </p>
            {!rows.length && <p>No students to show.</p>}
            {rows.map((r, k) => (
              <div key={r.id + "-" + k} className="flex items-center gap-3 border-t border-[var(--border)] pt-3">
                <span className="flex-1 min-w-0 break-words">
                  {r.full_name}
                  <small className={"block " + secondary}>
                    {r.student_number} · {r.section}
                  </small>
                </span>
                <span className="text-xs font-medium">
                  {i
                    ? Number(r.weeks_with_zero_ec)
                      ? fmt(r.weeks_with_zero_ec) + " weeks"
                      : "No activity"
                    : fmt(r.engagement_credits) + " credits"}
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
