"use client"

import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { drawQuestions, playgroundQuery, playgroundLibrary, playgroundScope } from "@/lib/data/faculty-playground"
import { useInstructorScopeKey } from "@/hooks/use-instructor-scope-key"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { FacultyViewOrganizer } from "@/components/instructor/dashboard-v2/FacultyViewOrganizer"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { useCallback, useState, useEffect, useMemo, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  BookOpenCheck,
  Gamepad2,
  Play,
  Square,
  Trophy,
  BarChart3,
  Settings,
  Search,
  Loader,
  RefreshCw,
  Trash2,
  FileText,
  Plus,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ListOrdered,
  Pencil,
  Copy,
  KeyRound,
  Users,
  Timer,
  RotateCcw,
} from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { stripHtmlToPlain } from "@/lib/direct-messages/html"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { facultyModuleSpinnerClass } from "@/lib/faculty-module-themes"
import { PORTAL_CARD, PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { STUDENT_DATA_DELETE_CONFIRM_PHRASE } from "@/lib/student-data-delete-confirm"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { getInstructorScopeHeaders } from "@/lib/instructor-client-scope-headers"
import { PlaygroundSessionCard } from "@/components/instructor/playground/playground-session-card"
import { PlaygroundQuestionCard } from "@/components/instructor/playground/playground-question-card"
import { PlaygroundPasscodeBanner } from "@/components/instructor/playground/playground-passcode-banner"
import { InstructorAdminQuickLink } from "@/components/instructor/InstructorPolicySurfaceCard"
import { useInstructorPlaygroundPolicy } from "@/components/instructor/useInstructorPlaygroundPolicy"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import type { PlaygroundPolicy } from "@/lib/playground-policy-settings"
import type { PerformanceRecentSession } from "@/components/instructor/playground/InstructorPlaygroundPerformanceTab"
import {
  pickDefaultPlaygroundLeaderboardSessionId,
  playgroundLeaderboardShouldPoll,
} from "@/lib/playground-leaderboard-utils"

const pending = () => <ModuleListSkeleton rows={4} />
const InstructorPlaygroundPerformanceTab = dynamic(
  () =>
    import("@/components/instructor/playground/InstructorPlaygroundPerformanceTab").then(
      (m) => m.InstructorPlaygroundPerformanceTab,
    ),
  { loading: pending },
)
const InstructorPlaygroundLeaderboardTab = dynamic(
  () =>
    import("@/components/instructor/playground/InstructorPlaygroundLeaderboardTab").then(
      (m) => m.InstructorPlaygroundLeaderboardTab,
    ),
  { loading: pending },
)
const InstructorPlaygroundPoliciesPanel = dynamic(
  () =>
    import("@/components/instructor/InstructorPlaygroundPoliciesPanel").then(
      (m) => m.InstructorPlaygroundPoliciesPanel,
    ),
  { loading: pending },
)
const PlaygroundCanvas = dynamic(() => import("@/components/instructor/playground/playground-canvas"), {
  loading: pending,
})
interface Question {
  id: number
  questionText: string
  questionType: string
  difficulty: string
  topic: string
  options: unknown[]
  correctAnswer: unknown
  hint: string | null
  optionCount: number
}

interface Session {
  id: number
  session_code: string
  mode: string
  duration_sec: number
  is_active: boolean
  game_started?: boolean
  join_passcode?: string | null
  selected_topics: string[] | null
  question_count: number
  current_question_index: number
  created_at: string
  ended_at: string | null
  participant_count: number
  waiting_count?: number
  ranked_student_count?: number
  question_count_actual: number
  allowed_sessions: number[] | null
}

interface PerformanceData {
  resultId: number
  studentId: string
  studentName: string
  displayName: string
  score: number
  questionsAnswered: number
  correctAnswers: number
  accuracyPercentage: number
  completedAt: string
  sessionCode: string
}

interface QuestionStat {
  questionOrder: number
  questionText: string
  questionType: string
  totalAnswers: number
  correctAnswers: number
  avgResponseTimeMs: number
  accuracyPercentage: number
}

interface SessionQuestion {
  id: number
  bankQuestionId: number
  questionOrder: number
  questionText: string
  questionType: string
  difficulty: string
  topic: string
  options: string[]
  correctAnswer: unknown
  explanation: string | null
}

function getSessionDisplayLabel(session: Session): string {
  const topics = session.selected_topics ?? []
  const label = topics.find((t) => t.includes("—") || t.toLowerCase().includes("lecture"))
  return label ?? topics[0] ?? session.session_code
}

function formatQuestionType(type: string): string {
  if (type === "mcq") return "MCQ"
  if (type === "true_false") return "True/False"
  return type.replace(/_/g, " ")
}

type MenuTab = "canvas" | "sessions" | "questions" | "performance" | "leaderboard" | "configuration"

interface LeaderboardSessionMeta {
  id: number
  sessionCode: string
  label: string
  questionCount: number
  isActive: boolean
  gameStarted: boolean
  createdAt: string
}

interface LeaderboardEntry {
  rank: number | null
  resultId: number
  studentId: string
  studentName: string
  displayName: string
  nickname: string | null
  score: number
  questionsAnswered: number
  correctAnswers: number
  accuracyPercentage: number
  completedAt: string | null
  sessionCode: string | null
  sessionsPlayed: number
  status: "waiting" | "playing" | "completed"
}

interface LeaderboardStats {
  totalSessions: number
  uniqueStudents: number
  totalAttempts: number
  activeParticipants: number
  waitingParticipants: number
  avgScore: number
  maxScore: number
  avgAccuracy: number
}

const SESSIONS_PER_PAGE = 6

export function InstructorPlaygroundManagement({ embedInDashboard }: { embedInDashboard?: boolean } = {}) {
  const key = useInstructorScopeKey()
  return <Playground key={JSON.stringify([key, ...playgroundScope()])} embedInDashboard={embedInDashboard} />
}
function Playground({ embedInDashboard }: { embedInDashboard?: boolean }) {
  const qc = useQueryClient()
  const pane = useRef<HTMLDivElement>(null)
  const [scope] = useState(playgroundScope)
  const chrome = facultyEmbedChrome("playground")
  const fp = chrome.p
  const cardBase = PORTAL_CARD
  const { toast } = useToast()
  const { setPageBreadcrumbTail } = useInstructorDashboardV2()

  const [activeTab, setActiveTab] = useState<MenuTab>("sessions")
  const [loading, setLoading] = useState(false)

  // Sessions state
  const libraryOptions = playgroundLibrary<Session>()
  const library = useQuery({
    ...libraryOptions,
    refetchInterval: (q) =>
      activeTab === "sessions" && q.state.data?.sessions.some((s) => s.is_active) ? 5000 : false,
  })
  const sessions = useMemo(() => library.data?.sessions ?? [], [library.data])
  const canManage = !!library.data?.canManage,
    canAnalyze = !!library.data?.canAnalyze
  const [status, setStatus] = useState("all")
  const [questionPage, setQuestionPage] = useState(1)
  const [canvasSeed, setCanvasSeed] = useState<{ title: string; count: number } | null>(null)
  const settingsNeeded = activeTab === "questions" || activeTab === "configuration"
  const [editorSession, setEditorSession] = useState<Session | null>(null)
  const policyState = useInstructorPlaygroundPolicy(settingsNeeded || !!editorSession)
  const { policy: playgroundPolicy, loading: playgroundPolicyLoading } = policyState
  const fetchSessions = async () => {
    await qc.invalidateQueries({
      queryKey: scope.slice(0, -3),
      predicate: (q) =>
        String(q.queryKey.at(-1)).startsWith("playground/") &&
        !String(q.queryKey.at(-1)).startsWith("playground/questions"),
    })
  }
  const [selectedPerformanceSessionId, setSelectedPerformanceSessionId] = useState<string>("all")
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [clearConfirmPhrase, setClearConfirmPhrase] = useState("")
  const [clearingSessions, setClearingSessions] = useState(false)
  const [sessionsPage, setSessionsPage] = useState(1)
  const [sessionSearch, setSessionSearch] = useState("")
  const [sessionViewMode, setSessionViewMode] = useState<"grid" | "list">("grid")
  const [openedSessionId, setOpenedSessionId] = useState<number | null>(null)

  const filteredSessions = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase()
    return sessions.filter((session) => {
      if (
        status !== "all" &&
        status !== (session.is_active ? (session.game_started ? "live" : "waiting") : "closed")
      )
        return false
      if (!q) return true
      const label = getSessionDisplayLabel(session).toLowerCase()
      const topics = (session.selected_topics ?? []).join(" ").toLowerCase()
      return session.session_code.toLowerCase().includes(q) || label.includes(q) || topics.includes(q)
    })
  }, [sessions, sessionSearch, status])

  const openedSession = useMemo(
    () => (openedSessionId == null ? null : (sessions.find((session) => session.id === openedSessionId) ?? null)),
    [openedSessionId, sessions],
  )

  useEffect(() => {
    if (!embedInDashboard) return
    setPageBreadcrumbTail(openedSession && activeTab === "sessions" ? getSessionDisplayLabel(openedSession) : null)
    return () => setPageBreadcrumbTail(null)
  }, [embedInDashboard, openedSession, activeTab, setPageBreadcrumbTail])

  useEffect(() => {
    const closeNested = () => setOpenedSessionId(null)
    window.addEventListener("instructor-breadcrumb-module-home", closeNested)
    return () => window.removeEventListener("instructor-breadcrumb-module-home", closeNested)
  }, [])

  const totalSessionsPages = Math.max(1, Math.ceil(filteredSessions.length / SESSIONS_PER_PAGE))
  const paginatedSessions = useMemo(() => {
    const start = (sessionsPage - 1) * SESSIONS_PER_PAGE
    return filteredSessions.slice(start, start + SESSIONS_PER_PAGE)
  }, [filteredSessions, sessionsPage])

  useEffect(() => {
    if (sessionsPage > totalSessionsPages) {
      setSessionsPage(totalSessionsPages)
    }
  }, [sessionsPage, totalSessionsPages])

  useEffect(() => {
    if (openedSessionId != null && !sessions.some((session) => session.id === openedSessionId)) {
      setOpenedSessionId(null)
    }
  }, [openedSessionId, sessions])

  // Session question editor

  const [editorQuestions, setEditorQuestions] = useState<SessionQuestion[]>([])
  const [editorDurationSec, setEditorDurationSec] = useState(10)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSaving, setEditorSaving] = useState(false)
  const [editorPage, setEditorPage] = useState(1)
  const [editorAddSearch, setEditorAddSearch] = useState("")
  const [snapshotEditor, setSnapshotEditor] = useState<SessionQuestion | null>(null)
  const [snapshotDraft, setSnapshotDraft] = useState({
    questionText: "",
    topic: "",
    options: [] as string[],
    correctAnswer: "",
    explanation: "",
  })
  const [snapshotError, setSnapshotError] = useState("")
  const [resetId, setResetId] = useState<number | null>(null)
  const [showDeleteSessionDialog, setShowDeleteSessionDialog] = useState(false)
  const [deleteConfirmPhrase, setDeleteConfirmPhrase] = useState("")
  const [deletingSession, setDeletingSession] = useState(false)

  // Question selection state
  const bank = useQuery(
    playgroundQuery<{ questions: Question[] }>(
      "playground/questions?library=1",
      activeTab === "questions" && canManage,
      120000,
    ),
  )
  const editorBank = useQuery(
    playgroundQuery<{ questions: Question[] }>("playground/questions", !!editorSession && canManage, 60000),
  )
  const questions = useMemo(
    () => (editorSession ? editorBank.data : bank.data)?.questions ?? [],
    [editorSession, editorBank.data, bank.data],
  )
  const topics = useMemo(
    () =>
      Array.from(new Set(questions.map((q) => q.topic).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true }),
      ),
    [questions],
  )
  const [selectedTopics, setSelectedTopics] = useState<string[]>([])
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([])
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<string[]>(["mcq", "true_false"])
  const [questionCount, setQuestionCount] = useState(10)
  const [durationSec, setDurationSec] = useState(10)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("all")

  // Class session access state
  const sections = useQuery(
    playgroundQuery<{ sessions: { id: number; code: string; description?: string }[] }>(
      "sessions",
      settingsNeeded || !!openedSession,
      90000,
    ),
  )
  const availableClassSessions = useMemo(
    () =>
      (sections.data?.sessions ?? [])
        .filter((s) => s.code !== "BETA")
        .map((s) => ({ ...s, description: s.description ?? "" })),
    [sections.data],
  )
  const [selectedClassSessions, setSelectedClassSessions] = useState<number[]>([]) // Array of session IDs

  const performance = useQuery(
    playgroundQuery<{
      performance?: PerformanceData[]
      questionStats?: QuestionStat[]
      overallStats?: import("./instructor/playground/InstructorPlaygroundPerformanceTab").PerformanceOverallStats
      recentSessions?: PerformanceRecentSession[]
      accumulatedScore?: number
      avgScore?: number
      avgResponseTimeMs?: number
    }>(
      "playground/performance" +
        (selectedPerformanceSessionId === "all" ? "" : "?sessionId=" + selectedPerformanceSessionId),
      activeTab === "performance" && canAnalyze,
      30000,
    ),
  )
  const {
    performance: performanceData = [],
    questionStats = [],
    overallStats = null,
    recentSessions: recentPerformanceSessions = [],
    accumulatedScore = 0,
    avgScore = 0,
    avgResponseTimeMs = 0,
  } = performance.data ?? {}
  const [selectedLeaderboardSession, setSelectedLeaderboardSession] = useState("")
  const selectedLeaderboardSessionRow = sessions.find((s) => String(s.id) === selectedLeaderboardSession)
  const scores = useQuery({
    ...playgroundQuery<{
      leaderboard: LeaderboardEntry[]
      stats: LeaderboardStats
      session: LeaderboardSessionMeta
    }>(
      "playground/leaderboard?sessionId=" + selectedLeaderboardSession,
      activeTab === "leaderboard" && !!selectedLeaderboardSessionRow && canAnalyze,
      10000,
    ),
    refetchInterval: (q) =>
      q.state.data &&
      playgroundLeaderboardShouldPoll(q.state.data.leaderboard, q.state.data.stats, q.state.data.session)
        ? 8000
        : false,
  })
  const leaderboardData = scores.data?.leaderboard ?? [],
    leaderboardStats = scores.data?.stats ?? null,
    leaderboardSessionMeta = scores.data?.session ?? null
  const leaderboardSessionIsLive = playgroundLeaderboardShouldPoll(
    leaderboardData,
    leaderboardStats,
    leaderboardSessionMeta,
  )
  const openSessionLeaderboard = (session: Session) => {
    setSelectedLeaderboardSession(session.id.toString())
    setActiveTab("leaderboard")
  }

  const applyPlaygroundPolicyDefaults = useCallback(
    (policy: PlaygroundPolicy) => {
      setQuestionCount(policy.default_question_count)
      setDurationSec(policy.default_duration_sec)

      const valid = policy.default_allowed_session_ids.filter((id) =>
        availableClassSessions.some((s) => s.id === id),
      )
      const current = availableClassSessions.find((s) => String(s.id) === scope.at(-2))
      setSelectedClassSessions(valid.length ? valid : current ? [current.id] : [])
    },
    [availableClassSessions, scope],
  )

  // Clear all sessions
  const handleClearSessions = async (activeOnly: boolean = false) => {
    setClearingSessions(true)
    try {
      const response = await instructorApiFetch("/api/instructor/playground/clear-sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getInstructorScopeHeaders() as Record<string, string>),
        },
        body: JSON.stringify({ clearActiveOnly: activeOnly, confirmPhrase: clearConfirmPhrase }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
        throw new Error(errorData.error || `Failed to clear sessions: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      setOpenedSessionId(null)
      setSelectedLeaderboardSession("")
      setSelectedPerformanceSessionId("all")
      toast({
        title: "Sessions Cleared",
        description: data.message || `Successfully cleared ${data.clearedCount || 0} session(s)`,
      })

      setShowClearDialog(false)
      setClearConfirmPhrase("")

      // Refresh sessions and leaderboard to ensure consistency
      await fetchSessions()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to clear sessions",
        variant: "destructive",
      })
    } finally {
      setClearingSessions(false)
    }
  }

  // Start a new session
  const handleStartSession = async () => {
    if (!selectedQuestionIds.length && !filteredQuestions.length) return
    if (loading || !canManage || playgroundPolicyLoading || policyState.error || !sections.data || bank.isError)
      return
    const count = selectedQuestionIds.length || questionCount
    if (!Number.isInteger(count) || count < 1 || count > playgroundPolicy.max_questions_per_session) {
      toast({
        title: "Invalid Question Count",
        description: `Question count must be between 1 and ${playgroundPolicy.max_questions_per_session}`,
        variant: "destructive",
      })
      return
    }

    if (
      !Number.isInteger(durationSec) ||
      durationSec < playgroundPolicy.min_duration_sec ||
      durationSec > playgroundPolicy.max_duration_sec
    ) {
      toast({
        title: "Invalid Duration",
        description: `Duration must be between ${playgroundPolicy.min_duration_sec} and ${playgroundPolicy.max_duration_sec} seconds`,
        variant: "destructive",
      })
      return
    }

    if (playgroundPolicy.require_session_restriction && selectedClassSessions.length === 0) {
      toast({
        title: "Section Required",
        description: "Select at least one class section for this playground session.",
        variant: "destructive",
      })
      return
    }

    const ids = selectedQuestionIds.length
      ? selectedQuestionIds
      : drawQuestions(
          filteredQuestions.map((q) => q.id),
          questionCount,
        )
    const usedTopics = Array.from(
      new Set(
        questions
          .filter((q) => ids.includes(q.id))
          .map((q) => q.topic)
          .filter(Boolean),
      ),
    )
    setLoading(true)
    try {
      const response = await instructorApiFetch("/api/instructor/playground/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getInstructorScopeHeaders() as Record<string, string>),
        },
        body: JSON.stringify({
          action: "start",
          topics: usedTopics,
          questionIds: ids,
          questionCount: ids.length,
          durationSec,
          allowedSessions: selectedClassSessions.length > 0 ? selectedClassSessions : null, // null means all sessions
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to start session")
      }

      const data = await response.json()
      toast({
        title: "Lobby Opened",
        description: data.joinPasscode
          ? `Passcode: ${data.joinPasscode} — students can join the waiting room`
          : `Session ${data.sessionCode} opened with ${data.questionCount || selectedQuestionIds.length} questions`,
      })

      // Reset form
      setCanvasSeed(null)
      setSessionsPage(1)
      setStatus("all")
      setSessionSearch("")
      setSelectedTopics([])
      setSelectedQuestionIds([])
      applyPlaygroundPolicyDefaults(playgroundPolicy)

      // Refresh sessions
      await fetchSessions()
      setActiveTab("sessions")
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to start session",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleOpenLobby = async (session: Session) => {
    setLoading(true)
    try {
      const response = await instructorApiFetch("/api/instructor/playground/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getInstructorScopeHeaders() as Record<string, string>),
        },
        body: JSON.stringify({ action: "open-lobby", sessionId: session.id }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Failed to open lobby")

      await fetchSessions()
      toast({
        title: "Lobby Opened",
        description: `Share passcode ${data.joinPasscode} with students`,
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to open lobby",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleStartGame = async (sessionId: number) => {
    setLoading(true)
    try {
      const response = await instructorApiFetch("/api/instructor/playground/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getInstructorScopeHeaders() as Record<string, string>),
        },
        body: JSON.stringify({ action: "start-game", sessionId }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Failed to start game")

      await fetchSessions()
      const clearedAttempts = Boolean(data.reset?.clearedAttempts)
      toast({
        title: "Game started",
        description: clearedAttempts
          ? "Previous scores were cleared and questions are now live for students in the lobby."
          : "Questions are now live for all students in the lobby.",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to start game",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const copyPasscode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      toast({ title: "Copied", description: "Passcode copied to clipboard" })
    } catch {
      toast({ title: "Passcode", description: code })
    }
  }

  const handleResetAttempts = async (sessionId: number) => {
    setLoading(true)
    try {
      const response = await instructorApiFetch("/api/instructor/playground/reset-attempts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getInstructorScopeHeaders() as Record<string, string>),
        },
        body: JSON.stringify({ sessionId }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Failed to reset session")

      toast({
        title: "Session reset",
        description: "Scores, attempts, and the leaderboard were cleared.",
      })
      await fetchSessions()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to reset session",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Stop a session
  const handleStopSession = async (sessionId: number) => {
    setLoading(true)
    try {
      const response = await instructorApiFetch("/api/instructor/playground/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getInstructorScopeHeaders() as Record<string, string>),
        },
        body: JSON.stringify({
          action: "stop",
          sessionId,
        }),
      })

      if (!response.ok) throw new Error("Failed to stop session")

      await fetchSessions()
      toast({
        title: "Session Stopped",
        description: "The playground session has been stopped",
      })
    } catch {
      toast({
        title: "Error",
        description: "Failed to stop session",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const editorRequest = useRef(0)
  const openSessionEditor = async (session: Session) => {
    const ticket = ++editorRequest.current
    setEditorQuestions([])
    setEditorSession(session)
    setEditorDurationSec(session.duration_sec)
    setEditorPage(1)
    setEditorAddSearch("")
    setEditorLoading(true)
    try {
      const response = await instructorApiFetch(`/api/instructor/playground/sessions/${session.id}/questions`, {
        headers: getInstructorScopeHeaders(),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        throw new Error(error.error || "Failed to load session questions")
      }
      const data = await response.json()
      if (ticket !== editorRequest.current) return
      setEditorQuestions(data.questions || [])
      if (data.session?.durationSec) {
        setEditorDurationSec(data.session.durationSec)
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load session questions",
        variant: "destructive",
      })
      if (ticket === editorRequest.current) setEditorSession(null)
    } finally {
      if (ticket === editorRequest.current) setEditorLoading(false)
    }
  }

  const closeSessionEditor = () => {
    editorRequest.current++
    setEditorSession(null)
    setEditorQuestions([])
    setEditorPage(1)
    setEditorAddSearch("")
    setShowDeleteSessionDialog(false)
    setSnapshotEditor(null)
    setSnapshotError("")
  }

  function openSnapshotEditor(question: SessionQuestion) {
    const options = Array.isArray(question.options)
      ? question.options.map((item) => (typeof item === "string" ? item : String(item ?? "")))
      : []
    setSnapshotEditor(question)
    setSnapshotDraft({
      questionText: question.questionText ?? "",
      topic: question.topic ?? "",
      options,
      correctAnswer: question.correctAnswer == null ? "" : String(question.correctAnswer),
      explanation: question.explanation ?? "",
    })
    setSnapshotError("")
  }

  function applySnapshotEditor() {
    if (!snapshotEditor) return
    const questionText = snapshotDraft.questionText.trim()
    if (!questionText) {
      setSnapshotError("Question text is required.")
      return
    }
    const options = snapshotDraft.options.map((item) => item.trim()).filter(Boolean)
    const usesOptions =
      !snapshotEditor.questionType ||
      snapshotEditor.questionType === "mcq" ||
      snapshotEditor.questionType === "true_false"
    if (usesOptions && options.length < 2) {
      setSnapshotError("Add at least two answer choices.")
      return
    }
    const correctAnswer = snapshotDraft.correctAnswer.trim()
    if (usesOptions && !options.includes(correctAnswer)) {
      setSnapshotError("The correct answer must match one of the choices.")
      return
    }
    setEditorQuestions((prev) =>
      prev.map((item) =>
        item.bankQuestionId === snapshotEditor.bankQuestionId
          ? {
              ...item,
              questionText,
              topic: snapshotDraft.topic.trim() || item.topic,
              options: usesOptions ? options : item.options,
              correctAnswer,
              explanation: snapshotDraft.explanation.trim() || null,
            }
          : item,
      ),
    )
    setSnapshotEditor(null)
    setSnapshotError("")
  }

  const moveEditorQuestion = (index: number, direction: -1 | 1) => {
    setEditorQuestions((prev) => {
      const next = [...prev]
      const target = index + direction
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return next.map((q, i) => ({ ...q, questionOrder: i + 1 }))
    })
  }

  const removeEditorQuestion = (bankQuestionId: number) => {
    setEditorQuestions((prev) =>
      prev.filter((q) => q.bankQuestionId !== bankQuestionId).map((q, i) => ({ ...q, questionOrder: i + 1 })),
    )
  }

  const addEditorQuestions = (bankQuestionIds: number[]) => {
    const existing = new Set(editorQuestions.map((q) => q.bankQuestionId))
    const toAdd = bankQuestionIds.filter((id) => !existing.has(id))
    if (toAdd.length === 0) return

    const newItems: SessionQuestion[] = toAdd.map((id) => {
      const bank = questions.find((q) => q.id === id)
      return {
        id: 0,
        bankQuestionId: id,
        questionOrder: 0,
        questionText: bank?.questionText ?? `Question #${id}`,
        questionType: bank?.questionType ?? "mcq",
        difficulty: bank?.difficulty ?? "medium",
        topic: bank?.topic ?? "",
        options: Array.isArray(bank?.options) ? bank.options.map(String) : [],
        correctAnswer: bank?.correctAnswer ?? null,
        explanation: null,
      }
    })

    setEditorQuestions((prev) => [...prev, ...newItems].map((q, i) => ({ ...q, questionOrder: i + 1 })))
  }

  const saveSessionEditor = async () => {
    if (!editorSession) return
    if (editorQuestions.length === 0) {
      toast({
        title: "No questions",
        description: "Add at least one question before saving",
        variant: "destructive",
      })
      return
    }

    setEditorSaving(true)
    try {
      const response = await instructorApiFetch(
        `/api/instructor/playground/sessions/${editorSession.id}/questions`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(getInstructorScopeHeaders() as Record<string, string>),
          },
          body: JSON.stringify({
            questionIds: editorQuestions.map((q) => q.bankQuestionId),
            durationSec: editorDurationSec,
            questions: editorQuestions.map((q) => ({
              id: q.id,
              bankQuestionId: q.bankQuestionId,
              questionOrder: q.questionOrder,
              questionText: q.questionText,
              questionType: q.questionType,
              difficulty: q.difficulty,
              topic: q.topic,
              options: q.options,
              correctAnswer: q.correctAnswer,
              explanation: q.explanation,
            })),
          }),
        },
      )
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || "Failed to save session questions")
      }

      toast({
        title: "Session updated",
        description: `Saved ${data.questionCount} questions (${data.durationSec}s per question)`,
      })

      closeSessionEditor()
      await fetchSessions()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save session",
        variant: "destructive",
      })
    } finally {
      setEditorSaving(false)
    }
  }

  const handleDeleteSession = async () => {
    if (!editorSession) return
    setDeletingSession(true)
    try {
      const response = await instructorApiFetch("/api/instructor/playground/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getInstructorScopeHeaders() as Record<string, string>),
        },
        body: JSON.stringify({
          action: "delete",
          sessionId: editorSession.id,
          confirmPhrase: deleteConfirmPhrase,
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || "Failed to delete session")
      }

      toast({
        title: "Session deleted",
        description: `${editorSession.session_code} has been removed`,
      })

      closeSessionEditor()
      await fetchSessions()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete session",
        variant: "destructive",
      })
    } finally {
      setDeletingSession(false)
      setShowDeleteSessionDialog(false)
      setDeleteConfirmPhrase("")
    }
  }

  // Toggle topic selection
  const toggleTopic = (topic: string) => {
    setSelectedTopics((prev) => (prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]))
  }

  // Toggle question selection
  const toggleQuestion = (questionId: number) => {
    if (
      !selectedQuestionIds.includes(questionId) &&
      selectedQuestionIds.length >= playgroundPolicy.max_questions_per_session
    ) {
      toast({ title: "Question limit reached", description: "Clear a selection before adding another question." })
      return
    }
    setSelectedQuestionIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId],
    )
  }

  const filteredQuestions = useMemo(
    () =>
      questions.filter(
        (q) =>
          (selectedDifficulty === "all" || q.difficulty === selectedDifficulty) &&
          selectedQuestionTypes.includes(q.questionType) &&
          (!selectedTopics.length || selectedTopics.includes(q.topic)) &&
          (!searchTerm.trim() ||
            [q.questionText, q.topic].some((t) => t?.toLowerCase().includes(searchTerm.trim().toLowerCase()))),
      ),
    [questions, selectedDifficulty, selectedQuestionTypes, selectedTopics, searchTerm],
  )
  const currentQuestions = Math.max(1, Math.min(questionPage, Math.ceil(filteredQuestions.length / 10)))
  const scrollTop = () => pane.current?.scrollTo({ top: 0 })
  useEffect(() => {
    setQuestionPage(1)
  }, [selectedDifficulty, selectedQuestionTypes, selectedTopics, searchTerm])
  useEffect(() => {
    setSessionsPage(1)
    pane.current?.querySelector("[data-playground-list]")?.scrollTo({ top: 0 })
  }, [sessionSearch, status])
  useEffect(() => {
    scrollTop()
  }, [activeTab, openedSessionId])
  const editorBankQuestions = questions.filter((q) => {
    if (!editorAddSearch.trim()) return true
    const term = editorAddSearch.toLowerCase()
    return (
      q.questionText.toLowerCase().includes(term) ||
      q.topic?.toLowerCase().includes(term) ||
      formatQuestionType(q.questionType).toLowerCase().includes(term)
    )
  })

  const editorExistingBankIds = new Set(editorQuestions.map((q) => q.bankQuestionId))

  const menuItems = [
    {
      id: "sessions",
      label: "Sessions",
      section: "Classroom",
      icon: Gamepad2,
      badge: library.data ? sessions.length : undefined,
    },
    ...(canManage
      ? [
          { id: "questions", label: "Questions", section: "Classroom", icon: FileText },
          { id: "canvas", label: "eCourses", section: "Classroom", icon: BookOpenCheck },
        ]
      : []),
    ...(canAnalyze
      ? [
          { id: "performance", label: "Performance", section: "Insights", icon: BarChart3 },
          { id: "leaderboard", label: "Leaderboard", section: "Insights", icon: Trophy },
        ]
      : []),
    ...(canManage
      ? [{ id: "configuration", label: "Policies & setup", section: "Settings", icon: Settings }]
      : []),
  ]
  const initialized = useRef(false)
  useEffect(() => {
    if (!settingsNeeded || playgroundPolicyLoading || policyState.error || !sections.data || initialized.current)
      return
    initialized.current = true
    applyPlaygroundPolicyDefaults(playgroundPolicy)
  }, [
    settingsNeeded,
    playgroundPolicyLoading,
    policyState.error,
    sections.data,
    playgroundPolicy,
    applyPlaygroundPolicyDefaults,
  ])
  useEffect(() => {
    const nextId = pickDefaultPlaygroundLeaderboardSessionId(sessions, selectedLeaderboardSession)
    if (nextId && nextId !== selectedLeaderboardSession) setSelectedLeaderboardSession(nextId)
  }, [sessions, selectedLeaderboardSession])
  const activePasscodeSessions = canManage ? sessions.filter((s) => s.is_active && s.join_passcode) : []
  const setupBlocked = policyState.error || sections.isError || playgroundPolicyLoading || sections.isPending
  return (
    <div
      className={
        embedInDashboard
          ? "flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden"
          : "w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6"
      }
    >
      {!embedInDashboard && (
        <div className="flex justify-end mb-4">
          <Link href="/instructor/dashboard">
            <Button variant="outline" className="gap-2 rounded-xl">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      )}

      <FacultyModuleSplitLayout
        scrollMode={embedInDashboard ? "panel" : "page"}
        className="min-h-0 lg:gap-4"
        menuWidthClass="lg:w-48 xl:w-52"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            moduleId="playground"
            title="Playground"
            activeId={activeTab}
            onSelect={(id) => {
              setOpenedSessionId(null)
              setActiveTab(id as MenuTab)
            }}
            items={menuItems}
          />
        }
      >
        {/* Main Content */}
        <div
          ref={pane}
          data-playground-pane
          className="dark:[--cc-sem-primary:#6040ca] dark:[--cc-sem-primary-hover:#5033ad] dark:[--muted:#23242c] scrollbar-themed min-w-0 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-2 pb-2 @container/game [--cc-text-muted:#475569] dark:[--cc-text-muted:#cbd5e1]"
        >
          {!libraryOptions.enabled ? (
            <p>Select a course to manage Playground.</p>
          ) : library.isPending ? (
            pending()
          ) : !library.data ? (
            <p role="alert">
              Couldn’t load sessions. <Button onClick={() => void library.refetch()}>Retry</Button>
            </p>
          ) : (
            <>
              {library.isError && <p role="alert">Refresh failed. Showing previous sessions.</p>}
              {settingsNeeded &&
                setupBlocked &&
                (policyState.error || sections.isError ? (
                  <p role="alert">
                    Session settings unavailable.{" "}
                    <Button
                      onClick={() => {
                        void policyState.reload()
                        void sections.refetch()
                      }}
                    >
                      Retry
                    </Button>
                  </p>
                ) : (
                  pending()
                ))}
              {activeTab === "canvas" && canManage && (
                <PlaygroundCanvas
                  onUseCount={(seed) => {
                    setCanvasSeed(seed)
                    setActiveTab("questions")
                  }}
                />
              )}
              {activeTab === "performance" && performance.isError && (
                <p role="alert">
                  Unable to load performance. <Button onClick={() => void performance.refetch()}>Retry</Button>
                </p>
              )}
              {activeTab === "leaderboard" && scores.isError && (
                <p role="alert">
                  Unable to load leaderboard. <Button onClick={() => void scores.refetch()}>Retry</Button>
                </p>
              )}
              {activePasscodeSessions.length > 0 && !openedSession && activeTab === "sessions" && (
                <div className="space-y-2">
                  {activePasscodeSessions.map((session) => (
                    <PlaygroundPasscodeBanner
                      key={session.id}
                      sessionCode={session.session_code}
                      label={getSessionDisplayLabel(session)}
                      passcode={session.join_passcode!}
                      gameStarted={session.game_started}
                      onCopy={() => copyPasscode(session.join_passcode!)}
                      onOpen={() => {
                        setActiveTab("sessions")
                        setOpenedSessionId(session.id)
                      }}
                    />
                  ))}
                </div>
              )}
              {activeTab === "sessions" && openedSession ? (
                <div className="space-y-4">
                  <Button size="sm" variant="ghost" onClick={() => setOpenedSessionId(null)}>
                    <ArrowLeft />
                    All sessions
                  </Button>
                  <section
                    aria-label="Session details"
                    className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]"
                  >
                    <header className="space-y-3 p-4 @[580px]/game:p-5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[var(--cc-accent)]">
                          {openedSession.session_code}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-medium",
                            openedSession.is_active
                              ? openedSession.game_started
                                ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                                : "bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : "bg-slate-500/10 text-slate-700 dark:text-slate-300",
                          )}
                        >
                          <span className="size-1.5 rounded-full bg-current" />
                          {openedSession.is_active
                            ? openedSession.game_started
                              ? "Live"
                              : "Waiting for students"
                            : "Closed"}
                        </span>
                      </div>
                      <h2 className="text-lg font-semibold leading-snug tracking-tight [overflow-wrap:anywhere] text-[var(--cc-text)]">
                        {getSessionDisplayLabel(openedSession)}
                      </h2>
                      <dl className="grid grid-cols-3 gap-2 pt-1">
                        {[
                          { label: "Questions", value: openedSession.question_count_actual, icon: ListOrdered },
                          { label: "Per question", value: openedSession.duration_sec + "s", icon: Timer },
                          {
                            label: openedSession.is_active && !openedSession.game_started ? "Waiting" : "Attempts",
                            value:
                              openedSession.is_active && !openedSession.game_started
                                ? openedSession.waiting_count
                                : openedSession.participant_count,
                            icon: Users,
                          },
                        ].map(({ label, value, icon: Icon }) => (
                          <div
                            key={label}
                            className="flex flex-col-reverse justify-end rounded-xl bg-slate-500/[.07] p-2 @[480px]/game:p-3"
                          >
                            <dt className="text-xs text-slate-600 dark:text-slate-300">{label}</dt>
                            <dd className="flex items-center gap-2 text-lg font-semibold tabular-nums">
                              <Icon className="hidden size-4 text-[var(--cc-accent)] @[440px]/game:block" />
                              {value ?? 0}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </header>
                    <div className="space-y-4 px-4 pb-4 @[580px]/game:px-5">
                      {openedSession.is_active && openedSession.join_passcode ? (
                        <div
                          className={cn(
                            "flex flex-wrap items-center gap-2 rounded-xl border p-3",
                            openedSession.game_started
                              ? "border-[var(--cc-sem-success-border)] bg-[var(--cc-sem-success-soft)]"
                              : "border-[var(--cc-sem-warning-border)] bg-[var(--cc-sem-warning-soft)]",
                          )}
                        >
                          <KeyRound
                            className={cn(
                              "h-4 w-4 shrink-0",
                              openedSession.game_started
                                ? "text-[var(--cc-sem-success-text)]"
                                : "text-[var(--cc-sem-warning-text)]",
                            )}
                          />
                          <span className={cn("text-xs font-medium", PORTAL_TEXT_MUTED)}>Student passcode</span>
                          <span className="font-mono text-lg font-bold tracking-widest text-[var(--cc-text)]">
                            {openedSession.join_passcode}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="ml-auto h-7"
                            onClick={() => copyPasscode(openedSession.join_passcode!)}
                          >
                            <Copy className="mr-1 h-3.5 w-3.5" />
                            Copy
                          </Button>
                        </div>
                      ) : null}

                      {openedSession.selected_topics?.some((t) => t !== getSessionDisplayLabel(openedSession)) ? (
                        <div className="flex flex-wrap gap-2">
                          {openedSession.selected_topics
                            .filter((t) => t !== getSessionDisplayLabel(openedSession))
                            .map((topic) => (
                              <Badge
                                key={topic}
                                variant="outline"
                                className="max-w-full whitespace-normal text-left"
                              >
                                {topic}
                              </Badge>
                            ))}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("text-xs font-medium", PORTAL_TEXT_MUTED)}>Class access</span>
                        {openedSession.allowed_sessions != null &&
                        Array.isArray(openedSession.allowed_sessions) &&
                        openedSession.allowed_sessions.length > 0 ? (
                          openedSession.allowed_sessions.map((sessionId) => {
                            const classSession = availableClassSessions.find((s) => s.id === sessionId)
                            return classSession ? (
                              <Badge key={sessionId} variant="secondary" className={cn("text-xs", fp.badge)}>
                                {classSession.code}
                              </Badge>
                            ) : (
                              <span key={sessionId}>Section {sessionId}</span>
                            )
                          })
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            All sessions
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-slate-500/[.035] p-4 [&>button]:grow @[650px]/game:[&>button]:grow-0">
                      {[
                        {
                          label: "Leaderboard",
                          icon: Trophy,
                          onClick: () => openSessionLeaderboard(openedSession),
                        },
                        {
                          label: "Performance",
                          icon: BarChart3,
                          onClick: () => {
                            setSelectedPerformanceSessionId(String(openedSession.id))
                            setOpenedSessionId(null)
                            setActiveTab("performance")
                          },
                        },
                        {
                          label: "Manage questions",
                          icon: ListOrdered,
                          onClick: () => void openSessionEditor(openedSession),
                        },
                      ]
                        .filter((a) => (a.label === "Manage questions" ? canManage : canAnalyze))
                        .map((action) => {
                          const ActionIcon = action.icon
                          return (
                            <Button
                              key={action.label}
                              type="button"
                              variant="outline"
                              className="h-10 justify-start gap-2 rounded-xl"
                              disabled={loading}
                              onClick={action.onClick}
                            >
                              <ActionIcon className={cn("h-4 w-4", fp.iconText)} />
                              {action.label}
                            </Button>
                          )
                        })}
                      {!canManage ? null : openedSession.is_active && !openedSession.game_started ? (
                        <>
                          <Button
                            type="button"
                            className={cn("h-10 justify-start gap-2 rounded-xl", chrome.cta)}
                            disabled={loading || (openedSession.waiting_count ?? 0) === 0}
                            onClick={() => handleStartGame(openedSession.id)}
                          >
                            <Play className="h-4 w-4" />
                            Start game
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            className="h-10 justify-start gap-2 rounded-xl"
                            disabled={loading}
                            onClick={() => handleStopSession(openedSession.id)}
                          >
                            <Square className="h-4 w-4" />
                            Close lobby
                          </Button>
                          {(openedSession.waiting_count ?? 0) > 0 || (openedSession.participant_count ?? 0) > 0 ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 justify-start gap-2 rounded-xl"
                              disabled={loading}
                              onClick={() => setResetId(openedSession.id)}
                            >
                              <RotateCcw className={cn("h-4 w-4", fp.iconText)} />
                              Reset lobby
                            </Button>
                          ) : null}
                        </>
                      ) : openedSession.is_active && openedSession.game_started ? (
                        <>
                          {(openedSession.waiting_count ?? 0) > 0 || (openedSession.participant_count ?? 0) > 0 ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 justify-start gap-2 rounded-xl"
                              disabled={loading}
                              onClick={() => setResetId(openedSession.id)}
                            >
                              <RotateCcw className={cn("h-4 w-4", fp.iconText)} />
                              Reset session
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="destructive"
                            className="h-10 justify-start gap-2 rounded-xl"
                            disabled={loading}
                            onClick={() => handleStopSession(openedSession.id)}
                          >
                            <Square className="h-4 w-4" />
                            Stop session
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          className="ml-auto h-10 gap-2 rounded-xl border-transparent !bg-violet-700 !text-white hover:!bg-violet-800"
                          disabled={loading}
                          onClick={() => handleOpenLobby(openedSession)}
                        >
                          <KeyRound className="size-4" />
                          Open lobby
                        </Button>
                      )}
                    </div>
                  </section>
                </div>
              ) : activeTab === "sessions" ? (
                <div className={embedInDashboard ? "flex h-full min-h-[310px] flex-col gap-3" : "space-y-4"}>
                  <header className="flex flex-wrap items-center gap-2">
                    <div className="mr-auto">
                      <h2 className="text-[22px] font-semibold tracking-tight">Playground sessions</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {sessions.length} sessions ·{" "}
                        {sessions.filter((s) => s.is_active && !s.game_started).length} waiting ·{" "}
                        {sessions.filter((s) => s.is_active && s.game_started).length} live
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="outline"
                      aria-label="Refresh sessions"
                      disabled={library.isFetching}
                      onClick={() => void library.refetch()}
                    >
                      <RefreshCw className={library.isFetching ? "animate-spin" : ""} />
                    </Button>
                    {canManage && (
                      <Button onClick={() => setActiveTab("questions")}>
                        <Plus />
                        New session
                      </Button>
                    )}
                  </header>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex h-10 min-w-0 flex-1 basis-44 items-center gap-2 rounded-xl border px-3 focus-within:border-violet-500">
                      <Search className="size-4 shrink-0 opacity-60" />
                      <input
                        type="search"
                        aria-label="Search sessions"
                        placeholder="Search sessions"
                        value={sessionSearch}
                        onChange={(e) => setSessionSearch(e.target.value)}
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                      />
                    </label>
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger aria-label="Session status" className="h-10! w-36 rounded-xl shadow-none">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["all", "waiting", "live", "closed"].map((s) => (
                          <SelectItem key={s} value={s}>
                            {s === "all" ? "All statuses" : s[0].toUpperCase() + s.slice(1)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FacultyViewOrganizer
                      moduleId="playground"
                      viewMode={sessionViewMode}
                      onViewModeChange={setSessionViewMode}
                    />
                  </div>
                  <div
                    className="scrollbar-themed min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1"
                    data-playground-list
                  >
                    {filteredSessions.length === 0 ? (
                      <div className={cn(cardBase, "p-8 text-center sm:p-10")}>
                        <Gamepad2 className="mx-auto mb-3 h-12 w-12 text-muted-foreground dark:text-slate-300/50" />
                        <h4 className={cn("mb-1 font-semibold", PORTAL_TEXT)}>
                          {sessionSearch.trim() || status !== "all"
                            ? "No sessions found"
                            : "No playground sessions"}
                        </h4>
                        <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                          {sessionSearch.trim() || status !== "all"
                            ? "Try a different search"
                            : "Start a new session from Questions"}
                        </p>
                        {sessionSearch.trim() || status !== "all" ? (
                          <Button
                            variant="outline"
                            onClick={() => {
                              setSessionSearch("")
                              setStatus("all")
                            }}
                          >
                            Clear filters
                          </Button>
                        ) : canManage ? (
                          <Button
                            size="sm"
                            className={cn("mt-4 gap-1.5", chrome.cta)}
                            onClick={() => setActiveTab("questions")}
                          >
                            <Plus className="h-4 w-4" />
                            New session
                          </Button>
                        ) : null}
                      </div>
                    ) : (
                      <div
                        className={
                          sessionViewMode === "grid"
                            ? "grid grid-cols-1 gap-3 @[550px]/game:grid-cols-2 @[900px]/game:grid-cols-3"
                            : "space-y-3"
                        }
                      >
                        {paginatedSessions.map((session) => (
                          <PlaygroundSessionCard
                            key={session.id}
                            id={session.id}
                            sessionCode={session.session_code}
                            label={getSessionDisplayLabel(session)}
                            isActive={session.is_active}
                            gameStarted={session.game_started}
                            questionCount={session.question_count_actual}
                            durationSec={session.duration_sec}
                            lobbyCount={
                              session.is_active && !session.game_started
                                ? (session.waiting_count ?? 0)
                                : session.participant_count
                            }
                            createdAt={session.created_at}
                            topics={session.selected_topics}
                            onSelect={() => setOpenedSessionId(session.id)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0">
                    <LecturePagination
                      label="Session"
                      count={filteredSessions.length}
                      size={SESSIONS_PER_PAGE}
                      page={sessionsPage}
                      change={(v) => {
                        setSessionsPage(v)
                        pane.current?.querySelector("[data-playground-list]")?.scrollTo({ top: 0 })
                      }}
                    />
                  </div>
                </div>
              ) : null}
              {activeTab === "questions" && canManage && (
                <div className="space-y-4">
                  <header className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-tight">Session builder</h2>
                      <p className={PORTAL_TEXT_MUTED + " text-sm"}>
                        Choose questions or draw a random set from your filters.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={bank.isFetching}
                      onClick={() => void bank.refetch()}
                    >
                      <RefreshCw />
                      Refresh bank
                    </Button>
                  </header>
                  {bank.isPending ? (
                    pending()
                  ) : bank.isError ? (
                    <p role="alert">
                      Couldn’t load the question bank. <Button onClick={() => void bank.refetch()}>Retry</Button>
                    </p>
                  ) : (
                    <>
                      {canvasSeed && (
                        <div className="rounded-xl border border-violet-400/40 bg-violet-500/5 p-3 text-sm [overflow-wrap:anywhere]">
                          Canvas reference · {canvasSeed.title} ({canvasSeed.count} questions)
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={setupBlocked}
                              onClick={() => {
                                setSelectedQuestionIds([])
                                setQuestionCount(
                                  Math.min(canvasSeed.count, playgroundPolicy.max_questions_per_session),
                                )
                                setCanvasSeed(null)
                              }}
                            >
                              Use {Math.min(canvasSeed.count, playgroundPolicy.max_questions_per_session)} random
                              questions
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setCanvasSeed(null)}>
                              Dismiss
                            </Button>
                          </div>
                        </div>
                      )}
                      <div className="grid gap-2 @[540px]/game:grid-cols-[1fr_150px_160px]">
                        <Input
                          type="search"
                          placeholder="Search questions or topics"
                          aria-label="Search questions"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="h-10 min-w-0 rounded-xl shadow-none"
                        />
                        <Select value={selectedDifficulty} onValueChange={setSelectedDifficulty}>
                          <SelectTrigger aria-label="Difficulty" className="h-10! w-full rounded-xl shadow-none">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {["all", "easy", "medium", "hard"].map((d) => (
                              <SelectItem key={d} value={d}>
                                {d === "all" ? "All difficulties" : d[0].toUpperCase() + d.slice(1)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select
                          value={selectedQuestionTypes.length === 2 ? "all" : selectedQuestionTypes[0]}
                          onValueChange={(v) =>
                            setSelectedQuestionTypes(v === "all" ? ["mcq", "true_false"] : [v])
                          }
                        >
                          <SelectTrigger
                            aria-label="Question type"
                            className="h-10! w-full rounded-xl shadow-none"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All types</SelectItem>
                            <SelectItem value="mcq">Multiple choice</SelectItem>
                            <SelectItem value="true_false">True / False</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {topics.length > 0 && (
                        <details className="rounded-xl border p-3 text-sm">
                          <summary className="cursor-pointer font-medium">
                            Topics ·{" "}
                            {selectedTopics.length ? selectedTopics.length + " selected" : "All " + topics.length}
                          </summary>
                          <div className="mt-3 flex max-h-52 flex-wrap gap-2 overflow-y-auto">
                            <Button variant="outline" size="sm" onClick={() => setSelectedTopics(topics)}>
                              Select all topics
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setSelectedTopics([])}>
                              Clear topics
                            </Button>
                            {topics.map((t) => (
                              <button
                                key={t}
                                aria-pressed={selectedTopics.includes(t)}
                                className="max-w-full rounded-full border px-3 py-1 text-left text-xs [overflow-wrap:anywhere] aria-pressed:border-violet-500 aria-pressed:bg-violet-500/10"
                                onClick={() => toggleTopic(t)}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                      <div className="rounded-2xl border border-[var(--border)] p-4 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="mr-auto text-sm">
                            {filteredQuestions.length} matches · {selectedQuestionIds.length} selected
                          </strong>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!filteredQuestions.length}
                            onClick={() =>
                              setSelectedQuestionIds(
                                filteredQuestions
                                  .slice(0, playgroundPolicy.max_questions_per_session)
                                  .map((q) => q.id),
                              )
                            }
                          >
                            {filteredQuestions.length > playgroundPolicy.max_questions_per_session
                              ? "Select first " + playgroundPolicy.max_questions_per_session
                              : "Select all"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={!selectedQuestionIds.length}
                            onClick={() => setSelectedQuestionIds([])}
                          >
                            Clear selection
                          </Button>
                        </div>
                        {!setupBlocked && (
                          <>
                            <div className="flex flex-wrap items-end gap-3">
                              <label className="space-y-1 text-xs font-medium">
                                Questions
                                <Input
                                  className="w-24"
                                  type="number"
                                  disabled={!!selectedQuestionIds.length}
                                  min={1}
                                  max={playgroundPolicy.max_questions_per_session}
                                  value={selectedQuestionIds.length || questionCount || ""}
                                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                                />
                              </label>
                              <label className="space-y-1 text-xs font-medium">
                                Seconds per question
                                <Input
                                  type="number"
                                  className="w-28"
                                  min={playgroundPolicy.min_duration_sec}
                                  max={playgroundPolicy.max_duration_sec}
                                  value={durationSec || ""}
                                  onChange={(e) => setDurationSec(Number(e.target.value))}
                                />
                              </label>
                              <Button
                                disabled={
                                  loading ||
                                  bank.isFetching ||
                                  (!selectedQuestionIds.length && !filteredQuestions.length) ||
                                  !availableClassSessions.length
                                }
                                className="ml-auto dark:!bg-violet-700 dark:!text-white"
                                onClick={() => void handleStartSession()}
                              >
                                <Play />
                                {loading ? "Opening…" : "Open lobby"}
                              </Button>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              {selectedQuestionIds.length
                                ? "Uses your selected questions across pages and filters."
                                : "Random draw · " +
                                  Math.min(questionCount, filteredQuestions.length) +
                                  " matching questions"}{" "}
                              · {playgroundPolicy.min_duration_sec}–{playgroundPolicy.max_duration_sec} seconds
                              each
                            </p>
                            <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                              <span className="text-xs font-medium">Class access</span>
                              {availableClassSessions.map((s) => (
                                <button
                                  key={s.id}
                                  aria-pressed={selectedClassSessions.includes(s.id)}
                                  className="rounded-full border px-3 py-1.5 text-xs aria-pressed:border-violet-500 aria-pressed:bg-violet-500/10"
                                  onClick={() =>
                                    setSelectedClassSessions((prev) =>
                                      prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id],
                                    )
                                  }
                                >
                                  {s.code}
                                </button>
                              ))}
                              {!selectedClassSessions.length && (
                                <span className="text-xs">
                                  {playgroundPolicy.require_session_restriction
                                    ? "Select a section"
                                    : scope.at(-2)
                                      ? "Current section"
                                      : "All sections"}
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                      {!filteredQuestions.length ? (
                        <div className="rounded-xl border border-dashed p-6 text-center text-sm">
                          No matching questions.{" "}
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setSearchTerm("")
                              setSelectedTopics([])
                              setSelectedDifficulty("all")
                              setSelectedQuestionTypes(["mcq", "true_false"])
                            }}
                          >
                            Clear filters
                          </Button>
                        </div>
                      ) : (
                        <div className="grid gap-2 @[590px]/game:grid-cols-2">
                          {filteredQuestions.slice((currentQuestions - 1) * 10, currentQuestions * 10).map((q) => (
                            <PlaygroundQuestionCard
                              key={q.id}
                              questionText={q.questionText}
                              questionType={q.questionType}
                              topic={q.topic}
                              difficulty={q.difficulty}
                              selected={selectedQuestionIds.includes(q.id)}
                              onToggle={() => toggleQuestion(q.id)}
                            />
                          ))}
                        </div>
                      )}
                      <LecturePagination
                        label="Question"
                        page={currentQuestions}
                        count={filteredQuestions.length}
                        size={10}
                        change={(v) => {
                          setQuestionPage(v)
                          scrollTop()
                        }}
                      />
                    </>
                  )}
                </div>
              )}

              {activeTab === "performance" && canAnalyze && (
                <InstructorPlaygroundPerformanceTab
                  key={selectedPerformanceSessionId}
                  sessions={sessions}
                  selectedSessionId={selectedPerformanceSessionId}
                  onSelectSession={setSelectedPerformanceSessionId}
                  loading={performance.isLoading}
                  performanceData={performanceData}
                  questionStats={questionStats}
                  overallStats={overallStats}
                  recentSessions={recentPerformanceSessions}
                  accumulatedScore={accumulatedScore}
                  avgScore={avgScore}
                  avgResponseTimeMs={avgResponseTimeMs}
                  onRefresh={() => void performance.refetch()}
                  getSessionDisplayLabel={(session) => getSessionDisplayLabel(session as Session)}
                />
              )}

              {/* Leaderboard Tab */}
              {activeTab === "leaderboard" && canAnalyze && (
                <InstructorPlaygroundLeaderboardTab
                  key={selectedLeaderboardSession}
                  sessions={sessions}
                  selectedLeaderboardSession={selectedLeaderboardSession}
                  onSelectSession={setSelectedLeaderboardSession}
                  loadingLeaderboard={scores.isLoading}
                  refreshingLeaderboard={scores.isRefetching}
                  leaderboardData={leaderboardData}
                  leaderboardStats={leaderboardStats}
                  leaderboardSessionMeta={leaderboardSessionMeta}
                  selectedLeaderboardSessionRow={selectedLeaderboardSessionRow}
                  leaderboardSessionIsLive={leaderboardSessionIsLive}
                  onRefresh={() => void scores.refetch()}
                  getSessionDisplayLabel={(session) => getSessionDisplayLabel(session as Session)}
                />
              )}

              {/* Configuration Tab */}
              {activeTab === "configuration" && canManage && !setupBlocked && (
                <div className="space-y-6">
                  <InstructorAdminQuickLink
                    href={`${FACULTY_DASHBOARD_BASE}/administration/playground-rules`}
                    label="Playground rules in Administration"
                    description="Same course rules live here too — grouped with grading, attendance, and classroom points policies"
                  />

                  <InstructorPlaygroundPoliciesPanel
                    policyState={policyState}
                    availableClassSessions={availableClassSessions}
                    onPolicyApplied={applyPlaygroundPolicyDefaults}
                  />

                  {sessions.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm">
                      <span>Remove classroom sessions in the current scope</span>
                      <Button
                        variant="outline"
                        className="text-red-600 dark:text-red-300"
                        onClick={() => setShowClearDialog(true)}
                        disabled={clearingSessions}
                      >
                        <Trash2 />
                        Clear all sessions
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </FacultyModuleSplitLayout>

      {/* Session Questions Editor */}
      <Dialog open={!!editorSession} onOpenChange={(open) => !open && closeSessionEditor()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <Pencil className={cn("h-5 w-5", fp.iconText)} />
              {editorSession
                ? `${editorSession.session_code} — ${getSessionDisplayLabel(editorSession)}`
                : "Session Questions"}
            </DialogTitle>
            <DialogDescription>
              Reorder, add, remove, or edit this session’s copy. Wording changes do not update the Question Bank.
              Stop the session before saving.
            </DialogDescription>
          </DialogHeader>

          {editorLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader className={cn("h-8 w-8 animate-spin", facultyModuleSpinnerClass("playground"))} />
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto scrollbar-themed space-y-4 pr-1">
              <div className="flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-slate-500/10 p-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Label htmlFor="editor-duration">Seconds per question</Label>
                  <Input
                    id="editor-duration"
                    type="number"
                    min={playgroundPolicy.min_duration_sec}
                    max={playgroundPolicy.max_duration_sec}
                    value={editorDurationSec}
                    onChange={(e) => setEditorDurationSec(Number(e.target.value))}
                    disabled={editorSession?.is_active}
                    className="mt-1 max-w-[140px]"
                  />
                </div>
                <div className="text-sm text-muted-foreground dark:text-slate-300">
                  {editorQuestions.length} question{editorQuestions.length === 1 ? "" : "s"} in session
                  {editorSession?.is_active && (
                    <span className="mt-1 block text-[var(--cc-sem-warning-text)]">
                      Stop this session to edit questions.
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-lg border overflow-hidden">
                <div className="border-b border-[var(--border)] bg-slate-500/10 px-3 py-2 text-sm font-medium text-[var(--cc-text)]">
                  Session question order
                </div>
                {editorQuestions.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted-foreground dark:text-slate-300">
                    No questions in this session yet. Add questions from the bank below.
                  </div>
                ) : (
                  <div className="divide-y max-h-64 overflow-y-auto">
                    {editorQuestions.map((q, index) => (
                      <div key={`${q.bankQuestionId}-${index}`} className="p-3 flex gap-3 items-start">
                        <div className="flex flex-col gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={index === 0 || editorSession?.is_active}
                            aria-label={`Move question ${index + 1} up`}
                            onClick={() => moveEditorQuestion(index, -1)}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={index === editorQuestions.length - 1 || editorSession?.is_active}
                            aria-label={`Move question ${index + 1} down`}
                            onClick={() => moveEditorQuestion(index, 1)}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <Badge variant="outline" className="text-xs">
                              Q{index + 1}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {formatQuestionType(q.questionType)}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {q.difficulty}
                            </Badge>
                          </div>
                          <p className="line-clamp-2 text-sm text-[var(--cc-text)]">
                            {stripHtmlToPlain(q.questionText) || q.questionText}
                          </p>
                          {q.topic && (
                            <p className="text-xs text-muted-foreground dark:text-slate-300 mt-1 truncate">
                              {q.topic}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={editorSession?.is_active}
                            onClick={() => openSnapshotEditor(q)}
                            aria-label={`Edit session question ${index + 1}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                            disabled={editorSession?.is_active}
                            onClick={() => removeEditorQuestion(q.bankQuestionId)}
                            aria-label={`Remove session question ${index + 1}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!editorSession?.is_active && (
                <div className="rounded-lg border overflow-hidden">
                  <div className="px-3 py-2 border-b bg-teal-50/80 dark:bg-teal-950/30 text-sm font-medium">
                    Add from question bank
                  </div>
                  <div className="p-3 space-y-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground dark:text-slate-300" />
                      <Input
                        placeholder="Search bank questions..."
                        value={editorAddSearch}
                        onChange={(e) => {
                          setEditorPage(1)
                          setEditorAddSearch(e.target.value)
                        }}
                        className="pl-10"
                      />
                    </div>
                    <div key={editorPage} className="max-h-48 overflow-y-auto divide-y rounded-md border">
                      {editorBank.isPending ? (
                        pending()
                      ) : editorBank.isError ? (
                        <Button onClick={() => void editorBank.refetch()}>Retry question bank</Button>
                      ) : editorBankQuestions.length === 0 ? (
                        <p className="p-4 text-sm text-muted-foreground dark:text-slate-300 text-center">
                          No matching questions
                        </p>
                      ) : (
                        editorBankQuestions.slice((editorPage - 1) * 10, editorPage * 10).map((q) => {
                          const alreadyAdded = editorExistingBankIds.has(q.id)
                          return (
                            <div key={q.id} className="p-2.5 flex items-start gap-2 text-sm">
                              <Checkbox
                                checked={alreadyAdded}
                                aria-label={"Add " + stripHtmlToPlain(q.questionText)}
                                disabled={
                                  alreadyAdded ||
                                  playgroundPolicyLoading ||
                                  editorQuestions.length >= playgroundPolicy.max_questions_per_session
                                }
                                onCheckedChange={() => addEditorQuestions([q.id])}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap gap-1 mb-0.5">
                                  <Badge variant="secondary" className="text-[10px]">
                                    {formatQuestionType(q.questionType)}
                                  </Badge>
                                  <Badge variant="outline" className="text-[10px]">
                                    {q.topic}
                                  </Badge>
                                </div>
                                <p className="line-clamp-2">
                                  {stripHtmlToPlain(q.questionText) || q.questionText}
                                </p>
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                    <LecturePagination
                      page={editorPage}
                      size={10}
                      count={editorBankQuestions.length}
                      label="Bank question"
                      change={setEditorPage}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-between">
            <Button
              type="button"
              variant="destructive"
              onClick={() => setShowDeleteSessionDialog(true)}
              disabled={editorSession?.is_active || editorSaving || deletingSession}
              className="sm:mr-auto"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Session
            </Button>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button type="button" variant="outline" onClick={closeSessionEditor}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={saveSessionEditor}
                disabled={
                  editorLoading ||
                  playgroundPolicyLoading ||
                  policyState.error ||
                  editorSaving ||
                  editorSession?.is_active ||
                  editorQuestions.length === 0
                }
              >
                {editorSaving ? (
                  <>
                    <Loader className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={snapshotEditor != null} onOpenChange={(open) => !open && setSnapshotEditor(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit session question</DialogTitle>
            <DialogDescription>
              Changes apply to this playground session only. The source Question Bank question is left unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {snapshotError ? <p className="text-sm text-destructive">{snapshotError}</p> : null}
            <div className="space-y-1.5">
              <Label htmlFor="session-question-text">Question</Label>
              <Textarea
                id="session-question-text"
                value={snapshotDraft.questionText}
                onChange={(e) => setSnapshotDraft((prev) => ({ ...prev, questionText: e.target.value }))}
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session-question-topic">Topic</Label>
              <Input
                id="session-question-topic"
                value={snapshotDraft.topic}
                onChange={(e) => setSnapshotDraft((prev) => ({ ...prev, topic: e.target.value }))}
              />
            </div>
            {snapshotDraft.options.length > 0 ||
            snapshotEditor?.questionType === "mcq" ||
            snapshotEditor?.questionType === "true_false" ? (
              <div className="space-y-2">
                <Label>Answer choices</Label>
                {snapshotDraft.options.map((option, index) => (
                  <div key={`session-opt-${index}`} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="session-correct"
                      checked={snapshotDraft.correctAnswer.trim() === option.trim() && option.trim().length > 0}
                      onChange={() =>
                        setSnapshotDraft((prev) => ({ ...prev, correctAnswer: prev.options[index] ?? "" }))
                      }
                      aria-label={`Mark option ${index + 1} correct`}
                    />
                    <Input
                      value={option}
                      onChange={(e) =>
                        setSnapshotDraft((prev) => {
                          const options = [...prev.options]
                          options[index] = e.target.value
                          const correctAnswer =
                            prev.correctAnswer === prev.options[index] ? e.target.value : prev.correctAnswer
                          return { ...prev, options, correctAnswer }
                        })
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-600"
                      onClick={() =>
                        setSnapshotDraft((prev) => ({
                          ...prev,
                          options: prev.options.filter((_, i) => i !== index),
                          correctAnswer: prev.correctAnswer === option ? "" : prev.correctAnswer,
                        }))
                      }
                      aria-label={`Remove session option ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSnapshotDraft((prev) => ({ ...prev, options: [...prev.options, ""] }))}
                >
                  Add option
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="session-expected-answer">Expected answer</Label>
                <Input
                  id="session-expected-answer"
                  value={snapshotDraft.correctAnswer}
                  onChange={(e) => setSnapshotDraft((prev) => ({ ...prev, correctAnswer: e.target.value }))}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="session-explanation">Explanation</Label>
              <Textarea
                id="session-explanation"
                value={snapshotDraft.explanation}
                onChange={(e) => setSnapshotDraft((prev) => ({ ...prev, explanation: e.target.value }))}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSnapshotEditor(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={applySnapshotEditor}>
              Save for this session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={resetId != null}
        onOpenChange={(open) => {
          if (!open) setResetId(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset all attempts for this session?</AlertDialogTitle>
            <AlertDialogDescription>
              Students can rejoin. This permanently removes their answers and results for this session.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={loading || !canManage}
              onClick={() => {
                if (resetId != null) void handleResetAttempts(resetId)
              }}
            >
              Reset attempts
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={showDeleteSessionDialog}
        onOpenChange={(open) => {
          setShowDeleteSessionDialog(open)
          if (!open) setDeleteConfirmPhrase("")
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {editorSession?.session_code} and all participant data for it.
              {(editorSession?.participant_count ?? 0) > 0 && (
                <span className="block mt-2 font-medium text-destructive">
                  Type <code className="text-xs">{STUDENT_DATA_DELETE_CONFIRM_PHRASE}</code> below to confirm.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {(editorSession?.participant_count ?? 0) > 0 && (
            <Input
              value={deleteConfirmPhrase}
              onChange={(e) => setDeleteConfirmPhrase(e.target.value)}
              placeholder={STUDENT_DATA_DELETE_CONFIRM_PHRASE}
              className="font-mono text-sm"
            />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingSession}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSession}
              disabled={
                deletingSession ||
                ((editorSession?.participant_count ?? 0) > 0 &&
                  deleteConfirmPhrase !== STUDENT_DATA_DELETE_CONFIRM_PHRASE)
              }
              className="bg-destructive"
            >
              {deletingSession ? "Deleting..." : "Delete Session"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Clear Sessions Dialog */}
      <AlertDialog
        open={showClearDialog}
        onOpenChange={(open) => {
          setShowClearDialog(open)
          if (!open) setClearConfirmPhrase("")
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear All Sessions?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all playground sessions and their data. This action cannot be undone. On
              production, this is blocked unless ops enables maintenance mode.
              <span className="block mt-2 font-medium text-destructive">
                Type <code className="text-xs">{STUDENT_DATA_DELETE_CONFIRM_PHRASE}</code> below to confirm.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            value={clearConfirmPhrase}
            onChange={(e) => setClearConfirmPhrase(e.target.value)}
            placeholder={STUDENT_DATA_DELETE_CONFIRM_PHRASE}
            className="font-mono text-sm"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleClearSessions(false)}
              disabled={clearingSessions || clearConfirmPhrase !== STUDENT_DATA_DELETE_CONFIRM_PHRASE}
              className="bg-destructive"
            >
              {clearingSessions ? (
                <>
                  <Loader className="h-4 w-4 mr-2 animate-spin" />
                  Clearing...
                </>
              ) : (
                "Clear All Sessions"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
