"use client"
import { useQuery } from "@tanstack/react-query"
import { evaluationOverview } from "@/lib/data/faculty-evaluations"
import { LIKERT_5, PLATFORM_HELPFULNESS_LIKERT } from "@/lib/course-evaluation-survey"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { RefreshCw, ChevronRight, Star, ClipboardList, Clock, ThumbsUp } from "lucide-react"
const card = "rounded-2xl border border-[var(--border)] p-4 min-w-0"
const muted = "text-xs text-[var(--cc-text-secondary)]"
function Bars({
  title,
  items,
  accent = "var(--cc-accent)",
  base,
}: {
  title: string
  items: { label: string; count: number }[]
  accent?: string
  base?: number
}) {
  const max = base || Math.max(1, ...items.map((i) => i.count))
  return (
    <section className={card}>
      <h3 className="mb-4 text-sm font-semibold">{title}</h3>
      {!items.some((i) => i.count) ? (
        <p className={muted}>No responses yet</p>
      ) : (
        <div className="space-y-3">
          {items.map(({ label, count }, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,2fr)_3fr_auto] items-center gap-3 text-xs">
              <span className="break-words">{label}</span>
              <div aria-hidden className="h-2 overflow-hidden rounded-full bg-[var(--sidebar-accent)]/50">
                <div
                  className="h-full rounded-full"
                  style={{ width: (100 * count) / max + "%", background: accent }}
                />
              </div>
              <span className="tabular-nums font-medium">
                {count}
                {base ? " · " + Math.round((count * 100) / base) + "%" : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
export function CourseEvaluationOverviewPanel({
  onOpenPending,
  onOpenEvaluations,
}: {
  onOpenPending?: () => void
  onOpenEvaluations?: () => void
}) {
  const q = useQuery(evaluationOverview())
  const data = q.data?.analytics
  if (!data)
    return q.isLoading ? (
      <Skeleton className="h-64 rounded-2xl" />
    ) : (
      <div role="alert">
        Unable to load responses.{" "}
        <Button variant="outline" onClick={() => void q.refetch()}>
          Retry
        </Button>
      </div>
    )
  const { totals: t, averages: a, nps: n } = data
  const score = (v: number | null) => (v == null ? "—" : v.toFixed(1) + " / 5")
  const dist = (options: readonly { value: number; label: string }[], counts: Record<string, number>) =>
    options.map((o) => ({ label: o.label, count: counts[o.value] ?? 0 })).reverse()
  const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0)
  const stats = [
    {
      label: "Responses",
      value: t.all,
      detail: t.approved + " approved · " + t.rejected + " returned",
      icon: ClipboardList,
      go: onOpenEvaluations,
    },
    {
      label: "Pending review",
      value: t.pending,
      detail: data.approvalRate == null ? "No reviews yet" : data.approvalRate + "% approval rate",
      icon: Clock,
      go: onOpenPending,
    },
    {
      label: "Course rating",
      value: score(a.overallExperience),
      detail: "Clarity " + score(a.instructorClarity),
      icon: Star,
    },
    { label: "Net promoter score", value: n.score ?? "—", detail: n.responses + " responses", icon: ThumbsUp },
  ]
  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-base @[360px]:text-lg font-semibold">Evaluation overview</h2>
        <Button
          variant="outline"
          size="sm"
          disabled={q.isFetching}
          onClick={() => void q.refetch()}
          className="h-9 shadow-none"
        >
          <RefreshCw className={q.isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </header>
      {q.isError && <p role="alert">Refresh failed. Showing the previous results.</p>}
      <div className="grid grid-cols-2 gap-3 @[720px]:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon, go }) => {
          const Tag = go ? "button" : "div"
          return (
            <Tag
              key={label}
              onClick={go}
              className={
                card +
                " text-left flex flex-col justify-start " +
                (go ? "hover:bg-[var(--sidebar-accent)]/30" : "")
              }
            >
              <div className="flex w-full items-center gap-1 @[360px]:gap-2 text-xs font-medium">
                <Icon className="size-4 shrink-0 text-[var(--cc-accent-dark)]" />
                {label}
                {go && <ChevronRight className="ml-auto hidden @[360px]:block size-4 shrink-0" />}
              </div>
              <div className="my-1 text-xl font-semibold tabular-nums">{value}</div>
              <div className={muted}>{detail}</div>
            </Tag>
          )
        })}
      </div>
      {!t.all ? (
        <p className={card}>Survey results will appear here once students submit their evaluations.</p>
      ) : (
        <div className="grid gap-3 @[640px]:grid-cols-2">
          <Bars
            title="Course experience"
            items={dist(LIKERT_5, data.ratingDistribution)}
            base={sum(data.ratingDistribution)}
          />
          <Bars
            title={"Platform helpfulness · " + score(a.platformHelpfulness)}
            items={dist(PLATFORM_HELPFULNESS_LIKERT, data.platformDistribution)}
            base={sum(data.platformDistribution)}
            accent="#0d9488"
          />
          <Bars
            title="Would recommend"
            items={[
              { label: "Promoters", count: n.promoters },
              { label: "Passives", count: n.passives },
              { label: "Detractors", count: n.detractors },
            ]}
            base={n.responses}
          />
          <Bars
            title={"Grade goals · " + data.passGoalMismatchCount + " differ from current grades"}
            items={data.passGoalCounts.map((i) => ({ ...i, label: i.grade }))}
            accent="#0d9488"
          />
          <Bars
            title="Favorite features"
            items={data.favoriteFeatureCounts.map((i) => ({ ...i, label: i.feature }))}
          />
          <Bars
            title="Suggested improvements"
            items={data.improveFeatureCounts.map((i) => ({ ...i, label: i.feature }))}
            accent="#0d9488"
          />
          <Bars title="Workload" items={data.workloadCounts} />
          <Bars title="AI tutor use" items={data.aiTutorUsageCounts} accent="#0d9488" />
        </div>
      )}
    </div>
  )
}
