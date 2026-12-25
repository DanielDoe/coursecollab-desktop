"use client"
import { StudentModuleMenu } from "@/components/student/dashboard-v2/StudentModuleMenu"
import { LiveClassroomHandoffDialog } from "@/components/codebench/LiveClassroomHandoffDialog"
import { rememberLiveClaim } from "@/lib/codebench-live-client"
import "@/components/codebench/student-studio.css"
import { Presentation, SquareTerminal, ArrowUpRight } from "lucide-react"

import { readCodebenchStats } from "@/lib/codebench-student-stats"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Award,
  BarChart3,
  ClipboardPaste,
  Code2,
  Flame,
  Sparkles,
  Target,
  Trophy,
  Zap,
  ChevronRight,
  LayoutDashboard,
} from "lucide-react"
import { StudentCodebenchClipboardPanel } from "@/components/student/dashboard-v2/StudentCodebenchClipboardPanel"
import { resolveStudentDatabaseId, studentApiFetch } from "@/lib/auth"
import { getCurrentXP } from "@/lib/codebench-xp"
import { cn } from "@/lib/utils"
import { getActiveFile, getActiveProject, loadIdeWorkspace } from "@/lib/codebench-ide-workspace"
import type { MembershipTier } from "@/lib/membership-constants"
import { studentTierHasCodeBenchCoraAccess } from "@/lib/codebench-entitlement-client"
import { CodebenchCoraUpgradeModal } from "@/components/codebench/CodebenchCoraUpgradeModal"
import { useCodebenchCoraGate } from "@/hooks/use-codebench-cora-gate"
import { DailyChallengeCard } from "@/components/codebench/DailyChallengeCard"
import { StudentLiveClassroomBanner } from "@/components/codebench/StudentLiveClassroomBanner"
import { StudentPlaygroundLobbyNotice } from "@/components/playground/StudentPlaygroundLobbyNotice"
import { StudentCodebenchClassroomList } from "@/components/codebench/StudentCodebenchClassroomList"
import { useStudentLiveClassroomSessions } from "@/hooks/use-student-live-classroom-sessions"
import {
  LIVE_JOIN_GRACE_MS,
  assignmentHasOpenLiveSession,
  liveJoinShouldBindEditor,
  replacementLiveSession,
  shouldTreatLiveSessionAsEnded,
  studentEditorAssignmentId,
} from "@/lib/codebench-live-student-ui"
import { forgetLiveJoin, readRememberedLiveJoin, rememberLiveJoin } from "@/lib/codebench-live-join-memory"
import { sendLiveEditorLeave } from "@/hooks/use-codebench-live-snapshot"
import type { StudentLiveClassroomSession } from "@/lib/codebench-live-classroom-types"
import { CodebenchChallengeCoraDrawer } from "@/components/codebench/CodebenchChallengeCoraDrawer"
import {
  CODEBENCH_CORA_TOOLS,
  CodebenchCoraToolsStudio,
} from "@/components/codebench/CodebenchCoraToolsStudio"
import {
  setCodebenchChallengeHandoff,
  type CodebenchChallengeHandoff,
} from "@/lib/codebench-challenge-handoff"
import {
  CodebenchAnalyticsSkeleton,
  CodebenchBadgesSkeleton,
  CodebenchEditorSkeleton,
  CodebenchLeaderboardSkeleton,
  CodebenchStreakSkeleton,
} from "@/components/codebench/CodebenchSkeletons"

const BadgesTab = dynamic(
  () => import("@/components/codebench/MoreMenu/BadgesTab").then((m) => ({ default: m.BadgesTab })),
  { loading: () => <CodebenchBadgesSkeleton /> },
)
const LeaderboardTab = dynamic(
  () => import("@/components/codebench/MoreMenu/LeaderboardTab").then((m) => ({ default: m.LeaderboardTab })),
  { loading: () => <CodebenchLeaderboardSkeleton /> },
)
const StreakTab = dynamic(
  () => import("@/components/codebench/MoreMenu/StreakTab").then((m) => ({ default: m.StreakTab })),
  { loading: () => <CodebenchStreakSkeleton /> },
)
const AnalyticsTab = dynamic(
  () => import("@/components/codebench/MoreMenu/AnalyticsTab").then((m) => ({ default: m.AnalyticsTab })),
  { loading: () => <CodebenchAnalyticsSkeleton /> },
)
const CodebenchInlineEditor = dynamic(
  () =>
    import("@/components/codebench/CodebenchInlineEditor").then((m) => ({
      default: m.CodebenchInlineEditor,
    })),
  { ssr: false, loading: () => <CodebenchEditorSkeleton className="min-h-[320px] flex-1" /> },
)

import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"
function centralDay() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Chicago" }).format(new Date())
}
function hubKey(student: string) {
  return [HUB_STATS_CACHE_KEY, student, centralDay(), appendStudentCatalogScopeToUrl("/codebench")].join(":")
}

type HubStats = {
  streakDays: number
  badgeCount: number
  xp: number
  rank: number | null
  challenge: CodebenchChallengeHandoff | null
  topBadges: Array<{ id: string; name: string; icon: string }>
  leaderboardPreview: Array<{ rank: number; student_name: string; xp: number }>
}

const views = ["overview", "editor", "classroom", "clipboard", "challenge", "tools", "badges", "leaderboard", "streak", "analytics"] as const
type BrowseView = (typeof views)[number]

const HUB_STATS_CACHE_KEY = "codebench_hub_stats_cache_v1"

const EMPTY_STATS: HubStats = {
  streakDays: 0,
  badgeCount: 0,
  xp: 0,
  rank: null,
  challenge: null,
  topBadges: [],
  leaderboardPreview: [],
}

function readCachedHubStats(student: string | null): HubStats | null {
  if (typeof window === "undefined") return null
  try {
    const raw = student && sessionStorage.getItem(hubKey(student))
    if (!raw) return null
    const saved = JSON.parse(raw)
    return Date.now() - saved.at < 300000 ? saved.stats : null
  } catch {
    return null
  }
}

function writeCachedHubStats(stats: HubStats, student: string) {
  try {
    sessionStorage.setItem(hubKey(student), JSON.stringify({ stats, at: Date.now() }))
  } catch {
    // ignore
  }
}

export function CodeBenchHubDashboardV2() {
  const router = useRouter()
  const [studentId, setStudentId] = useState<string | null>(() =>
    typeof window !== "undefined" ? resolveStudentDatabaseId() : null,
  )
  const [statsLoading, setStatsLoading] = useState(() => !readCachedHubStats(studentId))
  const [challengeLoading, setChallengeLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [stats, setStats] = useState<HubStats>(() => readCachedHubStats(studentId) ?? EMPTY_STATS)
  const [tier, setTier] = useState<MembershipTier | null>(null)
  const coraGate = useCodebenchCoraGate(tier)
  const hasCora = studentTierHasCodeBenchCoraAccess(tier)
  const requestedTab = useSearchParams().get("tab")
  const browseView = views.find(id => id === requestedTab) ?? "overview"
  const setBrowseView = useCallback((view: BrowseView, replace = false) => {
    const url = new URL(window.location.href)
    if (view === "overview") url.searchParams.delete("tab")
    else url.searchParams.set("tab", view)
    if (url.href === window.location.href) return
    const target = url.pathname + url.search + url.hash
    if (replace) router.replace(target, { scroll: false })
    else router.push(target, { scroll: false })
  }, [router])
  const [editorTool, setEditorTool] = useState<string | null>(null)
  const [liveJoin, setLiveJoin] = useState<{ assignmentId: string; nonce: number } | null>(null)
  const [practiceAssignmentId, setPracticeAssignmentId] = useState<string | null>(null)
  const [editorInstanceKey, setEditorInstanceKey] = useState("editor")
  const [coraDrawerOpen, setCoraDrawerOpen] = useState(false)
  const pullStartY = useRef<number | null>(null)
  const {
    sessions: liveSessions,
    editorHold,
    savedAssignmentIds,
    listSupported,
    loading: liveSessionsLoading,
    error: liveSessionsError,
  } = useStudentLiveClassroomSessions(studentId)
  const [dismissedHoldKey, setDismissedHoldKey] = useState<string | null>(null)
  const foreignHold = editorHold && !editorHold.yours ? editorHold : null
  const foreignHoldKey = foreignHold ? `${foreignHold.assignmentId}:${foreignHold.clientId ?? "other"}` : null
  const roomAvailable = liveSessions.length > 0
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || !roomAvailable) return
    const timer = window.setTimeout(() => {
      void fetch("/api/codebench/live-snapshot", { method: "HEAD", cache: "no-store" }).catch(() => {})
    }, 250)
    return () => window.clearTimeout(timer)
  }, [roomAvailable])
  const liveJoinGraceUntilRef = useRef(0)
  const liveMissCountRef = useRef(0)
  const markLiveJoinGrace = useCallback(() => {
    liveJoinGraceUntilRef.current = Date.now() + LIVE_JOIN_GRACE_MS
    liveMissCountRef.current = 0
  }, [])

  const prepareEditor = () => {
    void import("@/components/codebench/CodebenchInlineEditor")
    void import("@/app/student/codebench/route-content")
  }

  useEffect(() => {
    try {
      // One-shot handoffs from other modules never override an explicit destination.
      const saved = sessionStorage.getItem("codebench_hub_browse")
      const browse = views.find(id => id === saved)
      if (saved) sessionStorage.removeItem("codebench_hub_browse")
      if (!browse || requestedTab) return
      if (browse === "editor") setEditorTool(sessionStorage.getItem("codebench_hub_tool"))
      setBrowseView(browse, true)
    } catch {
      // The URL still works if storage is disabled.
    }
  }, [requestedTab, setBrowseView])

  useEffect(() => {
    const openHub = (event: Event) => {
      event.preventDefault()
      setEditorTool(null)
      setBrowseView("overview")
    }
    window.addEventListener("codebench-open-hub", openHub)
    return () => window.removeEventListener("codebench-open-hub", openHub)
  }, [])

  useEffect(() => {
    const onJoin = (event: Event) => {
      const assignmentId = String(
        (event as CustomEvent<{ assignmentId?: string | number }>).detail?.assignmentId ?? "",
      ).trim()
      if (!assignmentId) return
      markLiveJoinGrace()
      setPracticeAssignmentId(assignmentId)
      setLiveJoin((current) =>
        current?.assignmentId === assignmentId ? current : { assignmentId, nonce: Date.now() },
      )
    }
    const onLeave = (event: Event) => {
      setLiveJoin(null)
      const assignmentId = (event as CustomEvent<{ assignmentId?: string | number }>).detail?.assignmentId
      forgetLiveJoin(assignmentId != null ? String(assignmentId) : null)
    }
    window.addEventListener("codebench-join-live-session", onJoin)
    window.addEventListener("codebench-leave-live-session", onLeave)
    return () => {
      window.removeEventListener("codebench-join-live-session", onJoin)
      window.removeEventListener("codebench-leave-live-session", onLeave)
    }
  }, [markLiveJoinGrace])

  useEffect(() => {
    const result = shouldTreatLiveSessionAsEnded({
      isJoined: Boolean(liveJoin),
      listSupported,
      loading: liveSessionsLoading,
      joinGraceUntilMs: liveJoinGraceUntilRef.current,
      assignmentId: liveJoin?.assignmentId,
      sessions: liveSessions,
      missCount: liveMissCountRef.current,
    })
    liveMissCountRef.current = result.nextMissCount
    if (!result.ended || !liveJoin) return
    const replacement = replacementLiveSession(liveSessions, liveJoin.assignmentId)
    if (replacement) {
      const nextId = String(replacement.assignmentId)
      markLiveJoinGrace()
      setPracticeAssignmentId(nextId)
      setLiveJoin((current) =>
        current?.assignmentId === nextId ? current : { assignmentId: nextId, nonce: Date.now() },
      )
      setEditorInstanceKey(`live-${nextId}`)
      return
    }
    const assignmentId = liveJoin.assignmentId
    setLiveJoin(null)
    window.dispatchEvent(new CustomEvent("codebench-leave-live-session", { detail: { assignmentId } }))
  }, [liveJoin, liveSessions, liveSessionsLoading, listSupported, markLiveJoinGrace])

  // Reload: resume the join remembered for this window once the session list can
  // confirm it is still open. The editor page records the join once the server accepts it.
  const resumeCheckedRef = useRef(false)
  useEffect(() => {
    if (resumeCheckedRef.current || !studentId) return
    if (requestedTab && requestedTab !== "editor") {
      resumeCheckedRef.current = true
      return
    }
    const remembered = readRememberedLiveJoin(studentId)
    if (!remembered) {
      resumeCheckedRef.current = true
      return
    }
    if (listSupported === null && !liveSessionsError) return
    resumeCheckedRef.current = true
    if (listSupported === true && !assignmentHasOpenLiveSession(liveSessions, remembered)) {
      // The session closed while this window was reloading. pagehide doesn't always
      // deliver the leave, so send it now.
      forgetLiveJoin(remembered)
      void sendLiveEditorLeave(studentId, remembered)
      return
    }
    markLiveJoinGrace()
    setPracticeAssignmentId(remembered)
    setLiveJoin({ assignmentId: remembered, nonce: Date.now() })
    setEditorInstanceKey(`live-${remembered}`)
    setEditorTool(null)
    setBrowseView("editor", true)
  }, [requestedTab, setBrowseView, liveSessions, liveSessionsError, listSupported, markLiveJoinGrace, studentId])

  const loadDailyChallenge = useCallback(async (studentIdValue: string) => {
    setChallengeLoading(true)
    const today = centralDay()
    const savedChallenge = localStorage.getItem(`codebench_challenge_${studentIdValue}_${today}`)
    let challengeCompleted = false
    if (savedChallenge) {
      try {
        challengeCompleted = Boolean(JSON.parse(savedChallenge).completed)
      } catch {
        challengeCompleted = false
      }
    }

    try {
      const challengeRes = await studentApiFetch("/api/codebench/daily-challenge", {
        signal: AbortSignal.timeout(45000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentIdValue,
          code: getActiveFile(getActiveProject(loadIdeWorkspace(studentIdValue)))?.content ?? "",
          learningMode: localStorage.getItem("codebench_learning_mode") || "intermediate",
        }),
      })
      if (!challengeRes.ok) return

      const data = await challengeRes.json()
      const title = String(data.title || data.challenge?.title || "").trim()
      const description = String(data.description || data.challenge?.description || "").trim()
      let challenge: CodebenchChallengeHandoff | null = null
      if (title && description) {
        challenge = {
          id: String(data.id || data.challenge?.id || `challenge_${today}`),
          title,
          description,
          difficulty: String(data.difficulty || "Medium"),
          xpReward: Number(data.xpReward ?? 10) || 10,
          completed: challengeCompleted,
          date: String(data.date || today),
        }
      } else if (title) {
        challenge = {
          id: String(data.id || `challenge_${today}`),
          title,
          description: `## Problem\n\n${title}\n\nOpen the workspace to load the full prompt from Cora.`,
          difficulty: String(data.difficulty || "Medium"),
          xpReward: Number(data.xpReward ?? 10) || 10,
          completed: challengeCompleted,
          date: String(data.date || today),
        }
      }
      if (challenge) {
        setStats((prev) => {
          const next = { ...prev, challenge }
          writeCachedHubStats(next, studentIdValue)
          return next
        })
      }
    } catch {
      // optional enrichment
    } finally {
      setChallengeLoading(false)
    }
  }, [])

  const loadHub = useCallback(async (studentIdValue: string) => {
    const read = (url: string) => readCodebenchStats(url).catch(() => null)
    try {
      const xp = getCurrentXP()
      const [streakRes, badgesRes, leaderboardRes] = await Promise.all([
        read(`/api/codebench/streak?studentId=${studentIdValue}`),
        read(`/api/codebench/badges?studentId=${studentIdValue}`),
        read(`/api/codebench/leaderboard?studentId=${studentIdValue}`),
      ])

      let streakDays = 0
      if (streakRes?.ok) {
        const data = await streakRes.json()
        streakDays = data.streakDays || 0
      }

      let badgeCount = 0
      let topBadges: HubStats["topBadges"] = []
      if (badgesRes?.ok) {
        const data = await badgesRes.json()
        const details = data.badgeDetails || {}
        topBadges = Object.entries(details)
          .slice(0, 6)
          .map(([id, detail]) => {
            const d = detail as { name: string; icon: string }
            return { id, name: d.name, icon: d.icon || "🏅" }
          })
        badgeCount = Object.keys(details).length
      }

      let rank: number | null = null
      let leaderboardPreview: HubStats["leaderboardPreview"] = []
      if (leaderboardRes?.ok) {
        const data = await leaderboardRes.json()
        const rows = (data.leaderboard || []) as Array<{
          rank: number
          student_name: string
          xp: number
          student_code?: string
        }>
        leaderboardPreview = rows.slice(0, 5).map((row) => ({
          rank: row.rank,
          student_name: row.student_name,
          xp: row.xp,
        }))
        const selfRow = rows.find(
          (row) =>
            row.student_code === sessionStorage.getItem("studentId") ||
            String(row.rank) === String(data.currentRank),
        )
        rank = selfRow?.rank ?? data.currentRank ?? null
      }

      const nextStats: HubStats = {
        streakDays,
        badgeCount,
        xp,
        rank,
        challenge: null,
        topBadges,
        leaderboardPreview,
      }
      setStats((prev) => {
        const merged = {
          ...nextStats,
          challenge: prev.challenge,
          ...(!streakRes?.ok && { streakDays: prev.streakDays }),
          ...(!badgesRes?.ok && { badgeCount: prev.badgeCount, topBadges: prev.topBadges }),
          ...(!leaderboardRes?.ok && { rank: prev.rank, leaderboardPreview: prev.leaderboardPreview }),
        }
        writeCachedHubStats(merged, studentIdValue)
        return merged
      })
    } catch {
      // Keep the last usable stats on invalid responses.
    } finally {
      setStatsLoading(false)
    }
  }, [])

  const prepareReport = useCallback(() => {
    if (!studentId || document.hidden) return
    void import("@/components/codebench/MoreMenu/AnalyticsTab")
      .then((m) => m.warmAnalytics(studentId))
      .catch(() => {})
  }, [studentId])
  useEffect(() => {
    if (browseView !== "overview" || statsLoading || !studentId) return
    const timer = window.setTimeout(prepareReport, 850)
    return () => window.clearTimeout(timer)
  }, [browseView, statsLoading, studentId, prepareReport])
  const challengeFor = useRef<string | null>(null)
  useEffect(() => {
    if (!studentId || browseView !== "challenge" || stats.challenge || challengeFor.current === studentId)
      return
    challengeFor.current = studentId
    void loadDailyChallenge(studentId).finally(() => {
      challengeFor.current = null
    })
  }, [browseView, studentId, stats.challenge, loadDailyChallenge])

  useEffect(() => {
    const id = studentId ?? resolveStudentDatabaseId()
    if (!id) {
      router.push("/student/login")
      return
    }
    if (!studentId) setStudentId(id)

    void loadHub(id)
    void (async () => {
      try {
        const membershipRes = await studentApiFetch(`/api/student/membership?studentId=${id}`)
        if (membershipRes.ok) {
          const data = await membershipRes.json()
          setTier((data.membership?.tier || "Scholar") as MembershipTier)
        }
      } catch {
        // non-blocking
      }
    })()

    const onXp = (event: Event) => {
      const detail = (event as CustomEvent<{ xp: number }>).detail
      if (detail?.xp != null) {
        setStats((prev) => ({ ...prev, xp: detail.xp }))
      }
    }
    window.addEventListener("codebench-xp-updated", onXp)
    return () => window.removeEventListener("codebench-xp-updated", onXp)
  }, [loadHub, router, studentId])

  const handleRefresh = async () => {
    if (!studentId) return
    setRefreshing(true)
    setStatsLoading(true)
    try {
      if (browseView === "challenge") await loadDailyChallenge(studentId)
      await loadHub(studentId)
    } finally {
      setRefreshing(false)
    }
  }

  const browseItems = useMemo(
    () => [
      { id: "overview", label: "Overview", icon: LayoutDashboard },
      { id: "editor", label: "Editor", icon: SquareTerminal, badge: liveSessions.length || undefined },
      { id: "classroom", label: "Classroom", icon: Presentation },
      { id: "clipboard", label: "Clipboard", icon: ClipboardPaste },
      { id: "challenge", label: "Daily challenge", icon: Target },
      { id: "tools", label: "Cora tools", icon: Sparkles, badge: CODEBENCH_CORA_TOOLS.length },
      { id: "badges", label: "Badges", icon: Award, badge: stats.badgeCount || undefined },
      { id: "leaderboard", label: "Leaderboard", icon: Trophy },
      { id: "streak", label: "Streak", icon: Flame, badge: stats.streakDays || undefined },
      { id: "analytics", label: "Analytics", icon: BarChart3 },
    ],
    [liveSessions.length, stats.badgeCount, stats.streakDays],
  )

  const isEditorView = browseView === "editor"
  const isFillView = isEditorView || browseView === "clipboard"
  const hubOuterClass = isFillView
    ? "flex h-full min-h-0 flex-1 flex-col overflow-hidden p-2 sm:p-3"
    : "flex min-h-0 flex-1 flex-col overflow-hidden min-w-0"
  const hubScrollClass = "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain min-w-0"
  const hubContentClass = "min-w-0 space-y-4 p-4 sm:space-y-5 sm:p-5"
  const kpiStats = [
    {
      label: "Streak",
      value: stats.streakDays,
      icon: Flame,
      thumbIndex: 0,
      footer: stats.streakDays === 1 ? "Day active" : "Days active",
    },
    {
      label: "Badges",
      value: stats.badgeCount,
      icon: Award,
      thumbIndex: 1,
      footer: stats.badgeCount === 1 ? "Badge earned" : "Badges earned",
    },
    {
      label: "XP",
      value: stats.xp.toLocaleString(),
      icon: Zap,
      thumbIndex: 2,
      footer: "CodeBench XP",
    },
    {
      label: "Rank",
      value: stats.rank != null ? `#${stats.rank}` : "—",
      icon: Trophy,
      thumbIndex: 3,
      footer: stats.rank != null ? "Class rank" : "Not ranked yet",
    },
  ]

  const leaveLiveSession = (session: { assignmentId: string | number }) => {
    setLiveJoin(null)
    window.dispatchEvent(
      new CustomEvent("codebench-leave-live-session", {
        detail: { assignmentId: String(session.assignmentId) },
      }),
    )
  }

  const openInlineEditor = (tool?: string | null) => {
    setEditorTool(tool ?? null)
    setEditorInstanceKey(
      tool ||
        (practiceAssignmentId
          ? `classroom-${practiceAssignmentId}`
          : liveJoin
            ? `live-${liveJoin.assignmentId}`
            : "editor"),
    )
    setBrowseView("editor")
  }

  const openClassroomAssignment = (assignmentId: string) => {
    if (liveJoin && liveJoin.assignmentId !== assignmentId) {
      leaveLiveSession({ assignmentId: liveJoin.assignmentId })
    }
    setPracticeAssignmentId(assignmentId)
    setEditorTool(null)
    setEditorInstanceKey(`classroom-${assignmentId}`)
    setBrowseView("editor")
  }

  const joinLiveSession = (session: StudentLiveClassroomSession) => {
    const assignmentId = String(session.assignmentId)
    if (studentId) rememberLiveJoin(studentId, assignmentId)
    markLiveJoinGrace()
    setPracticeAssignmentId(assignmentId)
    setLiveJoin((current) =>
      current?.assignmentId === assignmentId ? current : { assignmentId, nonce: Date.now() },
    )
    // Joining from the editor must preserve unsaved Monaco buffers and undo history.
    if (browseView !== "editor") setEditorInstanceKey("live-" + assignmentId)
    setEditorTool(null)
    setBrowseView("editor")
    window.dispatchEvent(new CustomEvent("codebench-join-live-session", { detail: { assignmentId } }))
  }

  const editorPane = (
    <CodebenchInlineEditor
      key={editorInstanceKey}
      initialTool={editorTool}
      initialAssignmentId={studentEditorAssignmentId(practiceAssignmentId, liveJoin?.assignmentId)}
      onLiveJoin={joinLiveSession}
      joinLive={liveJoinShouldBindEditor(practiceAssignmentId, liveJoin?.assignmentId)}
      className="h-full min-h-0 flex-1"
    />
  )

  const openFromReport = useCallback(() => {
    setEditorTool(null)
    setBrowseView("editor")
  }, [])
  const editorHero = (
    <section className="cb-welcome grid items-center gap-5 rounded-2xl bg-[#171932] p-5 text-white md:grid-cols-[1.2fr_1fr] sm:p-7">
      <div>
        <div className="flex items-center gap-2 text-xs font-medium text-indigo-200">
          <Code2 className="size-4" />
          Programming workspace
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">CodeBench</h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Continue your project or pick a classroom problem. Run C++ in the desktop app.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onPointerEnter={prepareEditor}
            onFocus={prepareEditor}
            onClick={() => openInlineEditor()}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--cc-accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--cc-accent-hover)]"
          >
            Open editor <ChevronRight className="size-4" />
          </button>
          <button
            onClick={() => setBrowseView("classroom")}
            className="h-11 rounded-xl border border-white/25 px-4 text-sm font-medium text-white hover:bg-white/10"
          >
            Classroom
          </button>
        </div>
      </div>
      <div
        aria-hidden
        className="hidden overflow-hidden rounded-xl border border-white/15 bg-[#101226] font-mono text-xs leading-6 shadow-lg md:block"
      >
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2 text-slate-300">
          <span className="size-2 rounded-full bg-rose-400" />
          <span className="size-2 rounded-full bg-amber-300" />
          <span className="mr-3 size-2 rounded-full bg-teal-300" />
          main.cpp
        </div>
        <div className="p-4 text-indigo-100">
          <span className="text-violet-300">int</span> main() {"{"}
          <br />　<span className="text-violet-300">int</span> score ={" "}
          <span className="text-amber-300">42</span>;<br />
          　std::cout &lt;&lt; score * 2;
          <br />
          {"}"}
        </div>
        <div className="flex gap-3 border-t border-white/10 px-4 py-2 text-emerald-300">
          <span className="text-slate-400">Output</span>84
        </div>
      </div>
    </section>
  )

  const openChallengeSolve = () => {
    if (stats.challenge) {
      setCodebenchChallengeHandoff({ ...stats.challenge, intent: "solve" })
    }
    openInlineEditor()
  }

  const openChallengeCora = () => {
    if (!hasCora) {
      coraGate.requestCoraAction("Ask Cora", () => {})
      return
    }
    setCoraDrawerOpen(true)
  }

  const challengePanel = (
    <DailyChallengeCard
      challenge={stats.challenge}
      loading={challengeLoading && !stats.challenge}
      onSolve={openChallengeSolve}
      onAskCora={openChallengeCora}
    />
  )

  const toolsPanel = (
    <CodebenchCoraToolsStudio
      studentId={studentId}
      coraAccess={hasCora}
      onLockedCora={coraGate.requestCoraAction}
    />
  )

  const badgesPanel = <BadgesTab embedInDashboard />
  const leaderboardPanel = <LeaderboardTab embedInDashboard />
  const streakPanel = <StreakTab embedInDashboard />
  const analyticsPanel = studentId ? (
    <AnalyticsTab studentId={studentId} embedInDashboard onOpenEditor={openFromReport} />
  ) : null

  const liveNotice = (
    <>
          <LiveClassroomHandoffDialog
            hold={foreignHold}
            open={Boolean(foreignHold) && foreignHoldKey !== dismissedHoldKey}
            onKeepThere={() => {
              if (foreignHoldKey) setDismissedHoldKey(foreignHoldKey)
            }}
            onMoveHere={() => {
              if (!foreignHold || !foreignHoldKey) return
              rememberLiveClaim(String(foreignHold.assignmentId))
              setDismissedHoldKey(foreignHoldKey)
              const session = liveSessions.find((row) => row.assignmentId === foreignHold.assignmentId)
              if (session) joinLiveSession(session)
            }}
          />
          <StudentLiveClassroomBanner
            savedAssignmentIds={savedAssignmentIds}
            sessions={liveSessions}
            activeAssignmentId={liveJoin?.assignmentId ?? null}
            // Overview never mounts the editor, and leaving the Editor tab sends a leave.
            // "Open editor" remounts it with the same assignment and rejoins.
            connection="paused"
            onJoin={joinLiveSession}
            onLeave={leaveLiveSession}
          />
          {liveSessionsError && (
            <div role="status" className="rounded-xl bg-[var(--muted)] p-3 text-sm">
              Live classroom unavailable. Retrying…
            </div>
          )}
    </>
  )

  let detail: ReactNode
  switch (browseView) {
    case "editor":
      detail = editorPane
      break
    case "classroom":
      detail = (
        <div className="space-y-4">
          {liveNotice}
          <StudentCodebenchClassroomList studentId={studentId} onOpen={openClassroomAssignment} />
        </div>
      )
      break
    case "clipboard":
      detail = <StudentCodebenchClipboardPanel studentId={studentId} />
      break
    case "challenge":
      detail = challengePanel
      break
    case "tools":
      detail = toolsPanel
      break
    case "badges":
      detail = badgesPanel
      break
    case "leaderboard":
      detail = leaderboardPanel
      break
    case "streak":
      detail = streakPanel
      break
    case "analytics":
      detail = analyticsPanel
      break
    default:
      detail = (
        <div className="space-y-5">
          <StudentPlaygroundLobbyNotice />
          {liveNotice}
          {editorHero}
          <div className="cb-metrics" aria-label="Your progress" aria-busy={statsLoading}>
            {kpiStats.map(({ label, value, icon: Icon, footer }, i) => (
              <button
                key={label}
                type="button"
                className="cb-metric"
                data-tone={i}
                onClick={() => setBrowseView((["streak", "badges", "analytics", "leaderboard"] as const)[i])}
              >
                <span className="cb-glyph">
                  <Icon size={20} />
                </span>
                <span>
                  <small>{label}</small>
                  {statsLoading ? (
                    <span className="block my-1 h-7 w-14 rounded-lg bg-muted animate-pulse" />
                  ) : (
                    <strong>{value}</strong>
                  )}
                  <span className="cb-caption">{statsLoading ? "Loading…" : footer}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="cb-head">
            <div>
              <h2>Pick up here</h2>
            </div>
          </div>
          <div className="cb-actions">
            {(
              [
                [
                  "challenge",
                  Target,
                  "Daily challenge",
                  stats.challenge?.title || "Solve today’s coding problem",
                  "Start practice",
                ],
                ["tools", Sparkles, "Cora tools", "Trace a program or find a bug", "Explore tools"],
                [
                  "analytics",
                  BarChart3,
                  "My progress",
                  "Review scores and coding activity",
                  "View analytics",
                ],
              ] as const
            ).map(([id, Icon, title, hint, cta], i) => (
              <button
                type="button"
                key={id}
                onClick={() => setBrowseView(id)}
                className="cb-choice"
                data-tone={i}
              >
                <span className="cb-glyph">
                  <Icon size={21} />
                </span>
                <svg
                  className="cb-sketch"
                  viewBox="0 0 100 55"
                  aria-hidden="true"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  {i === 0 ? (
                    <>
                      <circle cx="60" cy="32" r="22" />
                      <circle cx="60" cy="32" r="14" />
                      <circle cx="60" cy="32" r="6" />
                      <path d="M60 32 84 8V2M84 8h7" />
                    </>
                  ) : i === 1 ? (
                    <>
                      <path d="M36 16 19 30l17 14m30-28 17 14-17 14M56 9 46 50" />
                      <path d="M80 1v10M75 6h10" />
                    </>
                  ) : (
                    <>
                      <path d="M16 47V37m16 10V27m16 20V32m16 15V20m16 27V11" strokeWidth="8" />
                      <path d="M13 26 31 15l17 6L77 3" />
                    </>
                  )}
                </svg>
                <strong>{title}</strong>
                <span className="cb-caption">{hint}</span>
                <span className="cb-link">
                  {cta}
                  <ArrowUpRight size={15} />
                </span>
              </button>
            ))}
          </div>
        </div>
      )
  }

  const hubSplit = (
    <StudentModuleMenu
      moduleId="codebench"
      title="CodeBench"
      fill={isFillView}
      activeId={browseView}
      items={browseItems.map(({ id, label, icon }) => ({
        id, label, icon,
        onIntent: id === "editor" ? prepareEditor : id === "analytics" ? prepareReport : undefined,
      }))}
      onSelect={id => {
        if (id === "editor") setEditorTool(null)
        setBrowseView(id as BrowseView)
      }}
    >
      {detail}
    </StudentModuleMenu>
  )

  return (
    <div className={cn("cb-space", hubOuterClass)} data-page={browseView}>
      {isFillView ? (
        hubSplit
      ) : (
        <div
          className={hubScrollClass}
          onTouchStart={(event) => {
            if (typeof window !== "undefined" && window.scrollY <= 4) {
              pullStartY.current = event.touches[0]?.clientY ?? null
            } else {
              pullStartY.current = null
            }
          }}
          onTouchEnd={(event) => {
            const start = pullStartY.current
            pullStartY.current = null
            if (start == null || refreshing) return
            const end = event.changedTouches[0]?.clientY ?? start
            if (end - start > 70) void handleRefresh()
          }}
        >
          <div className={hubContentClass}>{hubSplit}</div>
        </div>
      )}

      {stats.challenge ? (
        <CodebenchChallengeCoraDrawer
          open={coraDrawerOpen}
          onClose={() => setCoraDrawerOpen(false)}
          challenge={stats.challenge}
          studentId={studentId}
          mode="challenge"
          coraAccess={hasCora}
          onLockedCora={(label) => coraGate.requestCoraAction(label, () => {})}
        />
      ) : null}

      <CodebenchCoraUpgradeModal
        open={coraGate.upgradeOpen}
        onClose={coraGate.closeUpgrade}
        actionLabel={coraGate.actionLabel}
      />
    </div>
  )
}
