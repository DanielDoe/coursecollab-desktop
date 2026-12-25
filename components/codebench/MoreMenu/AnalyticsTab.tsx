"use client"
import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"
import { readCodebenchStats } from "@/lib/codebench-student-stats"

import type { ReactNode } from "react"
import { memo, useEffect, useMemo, useState } from "react"
import { BarChart3, Sparkles, Activity, TrendingUp, ListTree, CalendarDays } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { EMBED_MATERIAL_PANEL } from "@/components/student/dashboard-v2/embed-module-ui"
import { SolidListThumbTile } from "@/components/student/dashboard-v2/SignatureListCard"
import { useCodebenchChrome } from "@/hooks/use-codebench-chrome"
import { codebenchChromeKpi } from "@/lib/codebench-chrome-theme"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { parseCodebenchCoraJson } from "@/lib/codebench-cora-client"
import { CodebenchAnalyticsSkeleton } from "@/components/codebench/CodebenchSkeletons"
import { CodebenchStudioCoach } from "@/components/codebench/CodebenchStudioCoach"
import { buildCodebenchCoraRead, type CodebenchCoraRead } from "@/lib/codebench-analytics-read"
import { CodebenchStudentInsight } from "@/components/codebench/CodebenchStudentInsight"
import { getStudioSnapshot } from "@/lib/codebench-studio-analytics"
import { useStudioSnapshot } from "@/hooks/use-studio-snapshot"
import {
  ActivityWeekChart,
  ScoreTrendChart,
  StatusMixChart,
  WorkshopMixChart,
} from "./CodebenchAnalyticsCharts"

interface AnalyticsTabProps {
  code?: string
  studentId: string | null
  embedInDashboard?: boolean
  refreshKey?: number
  onOpenEditor?: () => void
}

type AnalyticsPayload = {
  performance: {
    submissionCount: number
    avgScore: number
    approvedCount: number
    xpEarned: number
    streakDays: number
    scoreTrend: Array<{ date: string; score: number }>
    activityByDay: Array<{ day: string; count: number }>
    statusMix: Array<{ name: string; value: number }>
    sourceCounts: { codebench: number; practice: number; challenge: number }
    recent: Array<{
      id: number
      source: string
      score: number | null
      status: string | null
      points: number | null
      submittedAt: string
      title: string
    }>
  }
}

function normalizePerformance(
  raw: AnalyticsPayload["performance"] | undefined,
): AnalyticsPayload["performance"] {
  return {
    submissionCount: raw?.submissionCount ?? 0,
    avgScore: raw?.avgScore ?? 0,
    approvedCount: raw?.approvedCount ?? 0,
    xpEarned: raw?.xpEarned ?? 0,
    streakDays: raw?.streakDays ?? 0,
    scoreTrend: raw?.scoreTrend ?? [],
    activityByDay: raw?.activityByDay ?? [],
    statusMix: raw?.statusMix ?? [],
    sourceCounts: raw?.sourceCounts ?? { codebench: 0, practice: 0, challenge: 0 },
    recent: raw?.recent ?? [],
  }
}

const Section = ({
  title,
  icon: Icon,
  thumbIndex = 0,
  children,
}: {
  title: string
  icon: typeof BarChart3
  thumbIndex?: number
  children: ReactNode
}) => {
  const { roles } = useCodebenchChrome()
  return (
    <section className={cn(EMBED_MATERIAL_PANEL, "p-4 sm:p-5")}>
      <div className="mb-4 flex items-center gap-2.5">
        <SolidListThumbTile thumb={codebenchChromeKpi(thumbIndex, roles)} icon={Icon} size="compact" />
        <h2 className={cn("text-lg font-semibold", PORTAL_TEXT)}>{title}</h2>
      </div>
      {children}
    </section>
  )
}
let analyticsCache: { key: string; at: number; data: AnalyticsPayload } | null = null
const requests = new Map<string, Promise<{ key: string; at: number; data: AnalyticsPayload }>>()
export function warmAnalytics(studentId: string, force = false) {
  const path = `/api/codebench/analytics?summary=1&studentId=${encodeURIComponent(studentId)}`
  const key = appendStudentCatalogScopeToUrl(path)
  if (!force && analyticsCache?.key === key && Date.now() - analyticsCache.at < 30000)
    return Promise.resolve(analyticsCache)
  const running = requests.get(key)
  if (running) return running
  const request = readCodebenchStats(path)
    .then((res) =>
      parseCodebenchCoraJson<{ performance?: AnalyticsPayload["performance"] }>(
        res,
        "Could not load analytics",
      ),
    )
    .then((payload) => {
      if (!payload.performance) throw Error("Missing performance data")
      const report = { key, at: Date.now(), data: { performance: normalizePerformance(payload.performance) } }
      analyticsCache = report
      return report
    })
    .finally(() => requests.delete(key))
  requests.set(key, request)
  return request
}
const SteadyTrend = memo(ScoreTrendChart)
const SteadyWeek = memo(ActivityWeekChart)
const SteadyMix = memo(StatusMixChart)
const SteadyWorkshop = memo(WorkshopMixChart)
export const AnalyticsTab = memo(function AnalyticsTab({
  studentId,
  embedInDashboard,
  refreshKey = 0,
  onOpenEditor,
}: AnalyticsTabProps) {
  const { roles } = useCodebenchChrome()
  const path = studentId
    ? `/api/codebench/analytics?summary=1&studentId=${encodeURIComponent(studentId)}`
    : ""
  const key = path ? appendStudentCatalogScopeToUrl(path) : ""
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<{ key: string; data: AnalyticsPayload } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const studio = useStudioSnapshot(studentId)
  const cached = analyticsCache?.key === key && Date.now() - analyticsCache.at < 60000 ? analyticsCache : null
  const data = result?.key === key ? result.data : cached?.data
  const loading = !data && !error && !!path
  useEffect(() => {
    let active = true
    if (!path) return
    setError(null)
    if (!attempt && !refreshKey && analyticsCache?.key === key && Date.now() - analyticsCache.at < 30000) {
      setResult(analyticsCache)
      return
    }
    setBusy(true)
    void warmAnalytics(studentId!, Boolean(attempt || refreshKey))
      .then((report) => {
        if (active && report.key === key) setResult(report)
      })
      .catch(() => {
        if (active) setError("Could not refresh your progress.")
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [key, path, studentId, attempt, refreshKey])

  const studioSnapshot = studio ?? getStudioSnapshot(studentId ?? "local")
  const cora = useMemo<CodebenchCoraRead | null>(() => {
    if (!data?.performance) return null
    return buildCodebenchCoraRead(data.performance, studioSnapshot)
  }, [data, studioSnapshot])

  const coach = studentId ? (
    <CodebenchStudioCoach studentId={studentId} variant="full" onOpenEditor={onOpenEditor} />
  ) : null

  if (loading) {
    return <CodebenchAnalyticsSkeleton />
  }

  if (!data || !cora) {
    return (
      <div className="space-y-5">
        {coach}
        <div className={cn("flex flex-col items-center gap-4 py-12 text-center", EMBED_MATERIAL_PANEL)}>
          <SolidListThumbTile thumb={roles.tool} icon={Sparkles} />
          <div>
            <p className={cn("font-semibold", PORTAL_TEXT)}>Analytics unavailable</p>
            <Button variant="outline" onClick={() => retry((n) => n + 1)}>
              Retry
            </Button>
            <p className={cn("mt-1 text-sm", PORTAL_TEXT_MUTED)}>{error || "Try again in a moment."}</p>
          </div>
        </div>
      </div>
    )
  }

  const { performance } = data
  const workshopBars = cora.workshopBars ?? []
  const hasScoreTrend = (performance.scoreTrend ?? []).length > 0
  const hasActivity = (performance.activityByDay ?? []).some((d) => d.count > 0)
  const hasStatus = (performance.statusMix ?? []).some((d) => d.value > 0)
  const hasWorkshop = workshopBars.some((d) => d.value > 0)

  return (
    <div className="space-y-5">
      <div className="cb-head">
        <div>
          <h2>Progress report</h2>
          <p>Recent submissions, practice and daily challenges</p>
        </div>
        <Button variant="outline" disabled={busy} onClick={() => retry((n) => n + 1)}>
          {busy ? "Refreshing…" : "Refresh"}
        </Button>
      </div>
      {error && <p role="alert">{error} Showing your last report.</p>}
      {!hasWorkshop && performance.submissionCount === 0 && onOpenEditor ? (
        <Button
          className="h-11 w-full rounded-xl border-0 shadow-sm hover:opacity-90 sm:w-auto"
          style={{ backgroundColor: roles.cta.fill, color: roles.cta.icon }}
          onClick={onOpenEditor}
        >
          Open editor to start
        </Button>
      ) : null}

      <div className="cb-metrics">
        {(
          [
            ["Submissions", performance.submissionCount, ListTree],
            ["Average score", hasScoreTrend ? `${performance.avgScore}%` : "—", TrendingUp],
            ["Approved", performance.approvedCount, BarChart3],
            ["Submission streak", performance.streakDays || 0, CalendarDays],
          ] as const
        ).map(([label, value, Icon], i) => (
          <div key={label} className="cb-metric" data-tone={i}>
            <span className="cb-glyph">
              <Icon size={19} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          </div>
        ))}
      </div>
      {(hasWorkshop || hasScoreTrend || hasActivity || hasStatus) && (
        <div className="grid gap-4 lg:grid-cols-2 [&>section:only-child]:col-span-full">
          {hasWorkshop ? (
            <Section title="Workshop mix" icon={BarChart3} thumbIndex={3}>
              <SteadyWorkshop data={workshopBars} />
            </Section>
          ) : null}
          {hasScoreTrend ? (
            <Section title="Score trend" icon={TrendingUp} thumbIndex={0}>
              <SteadyTrend data={performance.scoreTrend} />
            </Section>
          ) : null}
          {hasActivity ? (
            <Section title="Weekly activity" icon={CalendarDays} thumbIndex={1}>
              <SteadyWeek data={performance.activityByDay} />
            </Section>
          ) : null}
          {hasStatus ? (
            <Section title="Submission status" icon={Activity} thumbIndex={4}>
              <SteadyMix data={performance.statusMix} />
              <div className={cn("mt-3 grid grid-cols-3 gap-2 text-center text-xs", PORTAL_TEXT_MUTED)}>
                <div className="rounded-lg bg-[var(--muted)]/30 px-2 py-2">
                  <div className={cn("text-base font-bold tabular-nums", PORTAL_TEXT)}>
                    {performance.sourceCounts.codebench}
                  </div>
                  Editor
                </div>
                <div className="rounded-lg bg-[var(--muted)]/30 px-2 py-2">
                  <div className={cn("text-base font-bold tabular-nums", PORTAL_TEXT)}>
                    {performance.sourceCounts.practice}
                  </div>
                  Practice
                </div>
                <div className="rounded-lg bg-[var(--muted)]/30 px-2 py-2">
                  <div className={cn("text-base font-bold tabular-nums", PORTAL_TEXT)}>
                    {performance.sourceCounts.challenge}
                  </div>
                  Challenge
                </div>
              </div>
            </Section>
          ) : null}
        </div>
      )}

      <CodebenchStudentInsight
        rows={studioSnapshot.runRows}
        errorCount={studioSnapshot.compileErrors}
        cleanCount={studioSnapshot.compileSuccesses}
      />
      {performance.recent.length > 0 ? (
        <Section title="Recent submissions" icon={ListTree} thumbIndex={0}>
          <ul className="space-y-2">
            {performance.recent.map((row) => (
              <li
                key={`${row.source}-${row.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/20 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className={cn("truncate text-sm font-medium", PORTAL_TEXT)}>{row.title}</div>
                  <div className={cn("text-xs capitalize", PORTAL_TEXT_MUTED)}>
                    {row.source} · {row.status || "pending"}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={cn("text-base font-bold tabular-nums", PORTAL_TEXT)}>
                    {row.score != null ? `${row.score}%` : "—"}
                  </div>
                  <div className={cn("text-[10px]", PORTAL_TEXT_MUTED)}>
                    {row.points != null ? `+${row.points} XP` : ""}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  )
})
