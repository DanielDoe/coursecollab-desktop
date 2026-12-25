"use client"

import { useQuery } from "@tanstack/react-query"
import { lectureKey } from "@/lib/data/faculty-lectures"
import { readJson } from "@/lib/data/fetch-json"
import { useId, useState, type ReactNode } from "react"
import { CardContent } from "@/components/ui/card"
import { motion, useReducedMotion } from "framer-motion"
import * as TabsPrimitive from "@radix-ui/react-tabs"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts"
import {
  BookOpen,
  Eye,
  MessageSquare,
  TrendingUp,
  Users,
  Star,
  Activity,
  Calendar,
  BarChart3,
  Loader2,
  Award,
  type LucideIcon,
} from "lucide-react"
import { getSectionColumnHeading } from "@/lib/instructor-section-presets"
import { useSessionCatalog } from "@/components/session-catalog-provider"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { Button } from "@/components/ui/button"

interface LectureStats {
  total_lectures: number
  total_slides: number
  total_comments: number
  total_views: number
  avg_engagement: number
  weekly_activity: {
    week: number
    lectures: number
    views: number
    comments: number
  }[]
  session_stats: {
    session: string | null
    lectures: number
    slides: number
    comments: number
    views: number
  }[]
  engagement_trends: {
    week_start: string
    views?: number
    comments: number
    avg_rating: number
  }[]
  top_lectures: {
    id: number
    title: string
    week: number
    session: string | null
    views: number
    comments: number
    avg_rating: number
  }[]
}

const analyticsTabs = [
  ["overview", "Overview", BarChart3],
  ["weekly", "Weekly", Calendar],
  ["sessions", "Sessions", Users],
  ["trends", "Trends", TrendingUp],
  ["top", "Top lectures", Award],
] as const
function AnalyticsTabs({ active }: { active: string }) {
  const id = useId(),
    reduced = useReducedMotion()
  return (
    <div className="min-w-0 overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--muted)] p-1">
      <TabsPrimitive.List aria-label="Lecture analytics" className="flex min-w-max gap-1">
        {analyticsTabs.map(([key, title, Icon]) => (
          <TabsPrimitive.Trigger
            key={key}
            value={key}
            onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })}
            className="relative isolate flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-slate-600 dark:!text-slate-300 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] data-[state=active]:!text-white dark:data-[state=active]:!text-white"
          >
            {key === active && (
              <motion.span
                aria-hidden
                layoutId={id}
                initial={false}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-full bg-[#5847d7]"
              />
            )}
            <Icon size={15} />
            {title}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </div>
  )
}
type Point = { label: string; views: number; comments: number }
function ActivityChart({ data, line = false }: { data: Point[]; line?: boolean }) {
  if (!data.some((p) => p.views || p.comments))
    return (
      <div className="grid min-h-36 place-content-center gap-2 text-center text-sm text-muted-foreground">
        <Activity className="mx-auto size-6" />
        {line ? "No views or comments in the last 12 weeks." : "No views or comments recorded."}
      </div>
    )
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={false}
        minTickGap={10}
        tickMargin={9}
        tick={{ fontSize: 11, fill: "var(--tick)" }}
      />
      <YAxis
        width={40}
        tickLine={false}
        axisLine={false}
        allowDecimals={false}
        tick={{ fontSize: 11, fill: "var(--tick)" }}
      />
      <Tooltip
        cursor={{ fill: "var(--muted)", opacity: 0.55 }}
        contentStyle={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          fontSize: 12,
          color: "var(--foreground)",
        }}
      />
      <Legend
        iconType="circle"
        iconSize={8}
        wrapperStyle={{ fontSize: 12, paddingTop: 14 }}
      />
    </>
  )
  return (
    <div className="min-w-0 h-60 [&_.recharts-legend-item-text]:!text-slate-700 dark:[&_.recharts-legend-item-text]:!text-slate-200 [--tick:#475569] dark:[--tick:#cbd5e1]">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 240 }}>
        {line ? (
          <LineChart data={data} margin={{ right: 18, left: 0, top: 10 }}>
            {axes}
            <Line
              name="Views"
              dataKey="views"
              stroke="#0d9488"
              strokeWidth={2.5}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
            <Line
              name="Comments"
              dataKey="comments"
              stroke="#8873ed"
              strokeWidth={2}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
          </LineChart>
        ) : (
          <BarChart data={data} margin={{ right: 6, top: 10 }}>
            {axes}
            <Bar
              name="Views"
              dataKey="views"
              fill="#0d9488"
              maxBarSize={30}
              radius={[5, 5, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              name="Comments"
              dataKey="comments"
              fill="#8873ed"
              maxBarSize={30}
              radius={[5, 5, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}

function normalizeLectureStats(raw: Partial<LectureStats> | null | undefined): LectureStats {
  return {
    total_lectures: Number(raw?.total_lectures) || 0,
    total_slides: Number(raw?.total_slides) || 0,
    total_comments: Number(raw?.total_comments) || 0,
    total_views: Number(raw?.total_views) || 0,
    avg_engagement: Number(raw?.avg_engagement) || 0,
    weekly_activity: Array.isArray(raw?.weekly_activity) ? raw.weekly_activity : [],
    session_stats: Array.isArray(raw?.session_stats) ? raw.session_stats : [],
    engagement_trends: Array.isArray(raw?.engagement_trends) ? raw.engagement_trends : [],
    top_lectures: Array.isArray(raw?.top_lectures) ? raw.top_lectures : [],
  }
}

const PANEL =
  "min-w-0 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] overflow-hidden"
const PANEL_HEADER = "px-4 py-3 border-b border-slate-200/60 dark:border-white/[0.08]"

function StatKpi({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string
  value: string | number
  sub: string
  icon: LucideIcon
  tone: "blue" | "amber" | "violet" | "emerald"
}) {
  const toneClass = {
    blue: {
      card: "from-blue-50/80 to-white dark:from-blue-950/20 dark:to-white/[0.02]",
      icon: "bg-blue-500/15 dark:bg-blue-500/25 text-blue-600 dark:text-blue-400",
    },
    amber: {
      card: "from-amber-50/80 to-white dark:from-amber-950/20 dark:to-white/[0.02]",
      icon: "bg-amber-500/15 dark:bg-amber-500/25 text-amber-600 dark:text-amber-400",
    },
    violet: {
      card: "from-violet-50/80 to-white dark:from-violet-950/20 dark:to-white/[0.02]",
      icon: "bg-violet-500/15 dark:bg-violet-500/25 text-violet-600 dark:text-violet-400",
    },
    emerald: {
      card: "from-emerald-50/80 to-white dark:from-emerald-950/20 dark:to-white/[0.02]",
      icon: "bg-emerald-500/15 dark:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400",
    },
  }[tone]

  return (
    <div
      className={`rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-[var(--card)] p-3 @[420px]/stats:p-4`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</p>
          <p className="text-xl @[410px]/stats:text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums break-all">
            {value}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">{sub}</p>
        </div>
        <div
          className={`hidden @[415px]/stats:flex size-9 items-center justify-center rounded-lg shrink-0 ${toneClass.icon}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  )
}

function ChartPanel({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string
  description?: string
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <div className={PANEL}>
      <div className={PANEL_HEADER}>
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="h-4 w-4 text-[var(--cc-accent-dark)] dark:text-violet-300 shrink-0" />
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{title}</h4>
            {description ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
            ) : null}
          </div>
        </div>
      </div>
      <div className="p-4">{children}</div>
    </div>
  )
}

export function LectureStatisticsTab({
  initialStats,
  lectureCountFallback = 0,
}: {
  initialStats?: LectureStats | null
  lectureCountFallback?: number
} = {}) {
  const [active, setActive] = useState("overview")
  const { labelByCode } = useSessionCatalog()
  const { courseScopeVersion } = useInstructorDashboardV2()
  const query = useQuery({
    queryKey: [...lectureKey(), "stats", courseScopeVersion],
    initialData: initialStats ?? undefined,
    staleTime: 90000,
    gcTime: 300000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await instructorApiFetch("/api/instructor/lecture-stats", {
        headers: buildInstructorAuthorizedApiHeaders(),
        cache: "no-store",
      })
      const data = await readJson<{ stats: LectureStats }>(res)
      if (!data.stats) throw Error("Statistics unavailable.")
      return data.stats
    },
  })
  const stats = query.data ? normalizeLectureStats(query.data) : null,
    loading = query.isPending,
    fetchError = query.error?.message
  const fetchStats = () => query.refetch()
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-indigo-600 mx-auto" />
          <p className="text-slate-600">Loading analytics...</p>
        </div>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className={`${PANEL} border-dashed`}>
        <CardContent className="py-12 text-center space-y-4">
          <TrendingUp className="h-10 w-10 text-slate-400 mx-auto" />
          {fetchError ? (
            <>
              <p className="text-slate-700 font-medium">Could not load lecture analytics</p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">{fetchError}</p>
              <Button variant="outline" onClick={() => void fetchStats()}>
                Retry
              </Button>
            </>
          ) : lectureCountFallback > 0 ? (
            <>
              <p className="text-slate-700 font-medium">Analytics are still loading</p>
              <p className="text-sm text-slate-500">
                You have {lectureCountFallback} lecture{lectureCountFallback === 1 ? "" : "s"} in this course.
                Engagement charts will appear once analytics finish loading.
              </p>
            </>
          ) : (
            <>
              <p className="text-slate-600">No statistics available</p>
              <p className="text-sm text-slate-500 mt-2">Create some lectures to see analytics</p>
            </>
          )}
        </CardContent>
      </div>
    )
  }

  if (stats.total_lectures === 0) {
    return (
      <div className={`${PANEL} border-dashed`}>
        <CardContent className="py-12 text-center space-y-3">
          <BookOpen className="h-10 w-10 text-slate-400 mx-auto" />
          <p className="text-slate-700 font-medium">No lectures in this course yet</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Upload slide decks or create lectures on the Lectures tab. Views, comments, and weekly trends will show
            up here as students engage.
          </p>
        </CardContent>
      </div>
    )
  }
  const sessionStatsRows = stats.session_stats || []
  const topLectureRows = stats.top_lectures || []

  const avgViewsPerLecture = stats.total_lectures > 0 ? Math.round(stats.total_views / stats.total_lectures) : 0
  const avgCommentsPerLecture =
    stats.total_lectures > 0 ? Math.round(stats.total_comments / stats.total_lectures) : 0
  const avgSlidesPerLecture = stats.total_lectures > 0 ? Math.round(stats.total_slides / stats.total_lectures) : 0

  // Prepare chart data with safe fallbacks
  const weeklyChartData = stats.weekly_activity.map((w) => ({
    label: w.week ? "W" + w.week : "Other",
    views: w.views,
    comments: w.comments,
  }))
  const engagementTrendData = Array.from({ length: 12 }, (_, i) => {
    const date = new Date()
    date.setUTCHours(0, 0, 0, 0)
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7) - 7 * (11 - i))
    const row = stats.engagement_trends.find(
      (t) => String(t.week_start).slice(0, 10) === date.toISOString().slice(0, 10),
    )
    return {
      label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      views: row?.views ?? 0,
      comments: row?.comments ?? 0,
    }
  })
  const sectionRows = sessionStatsRows.map((row) => ({
    ...row,
    name:
      row.session && row.session !== "Unassigned"
        ? getSectionColumnHeading(row.session, labelByCode)
        : "No matching course section",
    percent: stats.total_views ? (100 * row.views) / stats.total_views : 0,
  }))
  // Heat map data for weekly activity
  const heatMapData = Array.from({ length: 16 }, (_, i) => {
    const week = i + 1
    const weekData = (stats.weekly_activity || []).find((w) => w.week === week)
    return {
      week,
      value: weekData ? (Number(weekData.views) || 0) + (Number(weekData.comments) || 0) : 0,
      lectures: Number(weekData?.lectures) || 0,
    }
  })

  const maxActivity = Math.max(...heatMapData.map((d) => d.value), 1)

  return (
    <div className="@container/stats space-y-4">
      <header>
        <h2 className="text-[22px] font-semibold tracking-tight">Lecture analytics</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Views, comments and engagement for published lectures.
        </p>
      </header>
      <div className="grid grid-cols-2 @[640px]/stats:grid-cols-4 gap-3">
        <StatKpi
          label="Lectures"
          value={stats.total_lectures}
          sub={`${avgSlidesPerLecture} slides avg`}
          icon={BookOpen}
          tone="blue"
        />
        <StatKpi
          label="Views"
          value={stats.total_views.toLocaleString()}
          sub={`${avgViewsPerLecture} per lecture`}
          icon={Eye}
          tone="amber"
        />
        <StatKpi
          label="Comments"
          value={stats.total_comments.toLocaleString()}
          sub={`${avgCommentsPerLecture} per lecture`}
          icon={MessageSquare}
          tone="violet"
        />
        <StatKpi
          label="Avg. likes"
          value={stats.total_comments ? stats.avg_engagement.toFixed(1) : "—"}
          sub="Per comment"
          icon={Star}
          tone="emerald"
        />
      </div>

      <Tabs value={active} onValueChange={setActive} className="min-w-0 gap-4">
        <AnalyticsTabs active={active} />
        <TabsContent value="overview" className="min-w-0 space-y-4">
          <div className="grid gap-4 @[720px]/stats:grid-cols-[1.25fr_1fr]">
            <ChartPanel title="Weekly activity" description="Views and comments by lecture week" icon={BarChart3}>
              <ActivityChart data={weeklyChartData} />
            </ChartPanel>
            <ChartPanel
              title="Views by section"
              description="Published lecture views by current enrollment"
              icon={Users}
            >
              <div className="space-y-4 max-h-60 overflow-y-auto pr-1">
                {!stats.total_views ? (
                  <p className="text-sm text-muted-foreground">No lecture views recorded.</p>
                ) : (
                  sectionRows.map((row) => (
                    <div key={row.session}>
                      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                        <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{row.name}</span>
                        <span className="tabular-nums">
                          {row.views.toLocaleString()}{" "}
                          <span className="ml-1 text-xs text-muted-foreground">{row.percent.toFixed(1)}%</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--muted)]">
                        <div className="h-full rounded-full bg-[#8873ed]" style={{ width: row.percent + "%" }} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ChartPanel>
          </div>
          <ChartPanel
            title="Semester heat map"
            description="Views and comments combined by lecture week"
            icon={Activity}
          >
            <div className="grid grid-cols-4 @[540px]/stats:grid-cols-8 gap-2">
              {heatMapData.map(({ week, value, lectures }) => (
                <div
                  key={week}
                  title={lectures + (lectures === 1 ? " lecture · " : " lectures · ") + value + " interactions"}
                  className="rounded-xl py-2 text-center text-xs tabular-nums"
                  style={{
                    background: value
                      ? "color-mix(in srgb, #0d9488 " + (12 + (42 * value) / maxActivity) + "%, var(--card))"
                      : "var(--muted)",
                  }}
                >
                  W{week}
                  <div className="mt-0.5 text-sm font-semibold">{lectures ? value.toLocaleString() : "—"}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-xs text-muted-foreground">
              <span>— No published lectures</span>
              <span className="flex items-center gap-1.5">
                Less{" "}
                <span className="inline-block w-20 h-2 rounded-full bg-gradient-to-r from-teal-500/10 to-teal-600/60" />{" "}
                More
              </span>
            </div>
          </ChartPanel>
        </TabsContent>
        <TabsContent value="weekly" className="min-w-0">
          <ChartPanel
            title="Weekly engagement"
            description="Totals grouped by assigned lecture week"
            icon={Calendar}
          >
            <ActivityChart data={weeklyChartData} />
            {stats.weekly_activity.map((w) => (
              <div
                key={w.week}
                className="flex flex-wrap justify-between gap-2 border-t py-3 text-sm tabular-nums"
              >
                <strong>{w.week ? "Week " + w.week : "Other"}</strong>
                <span>
                  {w.views.toLocaleString()} views · {w.comments.toLocaleString()} comments
                </span>
              </div>
            ))}
          </ChartPanel>
        </TabsContent>
        <TabsContent value="sessions" className="space-y-3">
          {!sectionRows.length && (
            <p className="text-sm text-muted-foreground">No section activity recorded yet.</p>
          )}
          {sectionRows.map((row) => (
            <div className={PANEL} key={row.session}>
              <div className="flex flex-wrap items-center gap-3 p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300">
                  <Users size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold [overflow-wrap:anywhere]">{row.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {row.lectures} lectures · {row.slides} slides
                  </p>
                </div>
                <div className="flex gap-6 tabular-nums">
                  {[
                    ["Views", row.views],
                    ["Comments", row.comments],
                  ].map(([name, n]) => (
                    <div key={name}>
                      <div className="text-xs text-muted-foreground">{name}</div>
                      <strong>{n.toLocaleString()}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </TabsContent>
        <TabsContent value="trends" className="min-w-0">
          <ChartPanel
            title="Engagement trends"
            description="Views and comments by date over the last 12 weeks"
            icon={TrendingUp}
          >
            <ActivityChart data={engagementTrendData} line />
          </ChartPanel>
        </TabsContent>
        <TabsContent value="top" className="mt-0">
          <div className={PANEL}>
            <div className={PANEL_HEADER}>
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[var(--cc-accent-dark)] dark:text-violet-300" />
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Top lectures</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Most viewed content</p>
                </div>
              </div>
            </div>
            <div className="divide-y divide-slate-200/60 dark:divide-white/[0.08]">
              {topLectureRows.slice(0, 10).map((lecture, index) => (
                <div
                  key={lecture.id}
                  className="flex flex-col @[550px]/stats:flex-row @[550px]/stats:items-center @[550px]/stats:justify-between gap-3 px-4 py-3 hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {lecture.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-xs text-slate-500 dark:text-slate-400">Week {lecture.week}</span>
                        {lecture.session ? (
                          <span className="text-xs text-slate-500 dark:text-slate-400">· {lecture.session}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 sm:gap-5 pl-10 @[550px]/stats:pl-0 text-xs shrink-0 flex-wrap">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 tabular-nums">
                      <Eye className="h-3.5 w-3.5 text-slate-400" />
                      {lecture.views}
                    </span>
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 tabular-nums">
                      <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                      {lecture.comments}
                    </span>
                    {lecture.avg_rating > 0 ? (
                      <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 tabular-nums">
                        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                        {lecture.avg_rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
