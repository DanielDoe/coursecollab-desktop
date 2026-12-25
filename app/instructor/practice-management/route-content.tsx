"use client"

import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { practiceKey, practiceQuery, validLimit, topicChange } from "@/lib/data/faculty-practice"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { PracticePagination } from "@/components/instructor/practice/practice-pagination"
import { useClientScope } from "@/lib/data/scope"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import {
  Brain,
  BookOpen,
  ArrowLeft,
  Users,
  Download,
  BarChart3,
  RotateCcw,
  Settings,
  Clock,
  AlertCircle,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useToast } from "@/hooks/use-toast"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import {
  FacultyIntegratedToolbar,
  facultyToolbarFilterButtonClass,
} from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { portalListStripe } from "@/lib/portal-module-themes"
import { PORTAL_CTA, PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { PracticeTopicCard } from "@/components/instructor/practice/practice-topic-card"
import { PracticeStudentCard } from "@/components/instructor/practice/practice-student-card"
import { PracticeActivityCard } from "@/components/instructor/practice/practice-activity-card"
const PracticeAnalyticsCharts = dynamic(
  () =>
    import("@/components/instructor/practice/practice-analytics-charts").then((m) => m.PracticeAnalyticsCharts),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const PracticeCanvas = dynamic(
  () => import("@/components/instructor/practice/practice-canvas").then((m) => m.PracticeCanvas),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
import { cn } from "@/lib/utils"
import {
  InstructorPracticeHubPoliciesPanel,
  useInstructorPracticeHubPolicy,
} from "@/components/instructor/InstructorPracticeHubPoliciesPanel"

type MenuTab = "canvas" | "topics" | "students" | "analytics" | "activity"

type ClassSessionOption = { id: number; code: string }

interface TopicAvailability {
  [key: string]: { is_available: boolean; daily_limit: number; updated_at: string }
}

interface Topic {
  name: string
  question_count: number
  availability: TopicAvailability
}

interface StudentProgress {
  student_id: number
  student_name: string
  session: string
  student_section: string
  total_attempts: number
  avg_score: number
  total_questions: number
  total_correct: number
  last_practiced: string
  topics_practiced: string[]
}

interface PracticeAnalytics {
  overview: {
    totalAttempts: number
    totalStudents: number
    avgScore: number
    totalTopics: number
    availableTopics: number
  }
  topicPerformance: Array<{
    topic: string
    attempts: number
    avgScore: number
    uniqueStudents: number
  }>
  recentActivity: Array<{
    student_name: string
    score: number
    totalQuestions: number
    correctAnswers: number
    timestamp: string
    topics: string[]
  }>
  dailyTrends: Array<{
    date: string
    attempts: number
    avgScore: number
  }>
  practiceBankAvailable?: boolean
  courseCode?: string
}

type TopicPayload = { session: string; sessions: ClassSessionOption[]; topics: Topic[]; canManage: boolean }
type StudentReport = {
  overallStats: { totalAttempts: number; totalQuestions: number; avgScore: number; accuracy: number }
  leaderboard: null | { rank: number; level: number; xp: number }
  topicPerformance: Array<{ topic: string; correct_answers: number; total_questions: number; accuracy: number }>
  attempts: Array<{
    id: number
    topics: string[]
    started_at: string
    difficulty: string
    score_percentage: number
    correct_answers: number
    total_questions: number
  }>
}
export default function InstructorPracticeManagementPage({
  embedInDashboard,
}: { embedInDashboard?: boolean } = {}) {
  useClientScope()
  const { courseScopeVersion } = useInstructorDashboardV2()
  return (
    <PracticeWorkspace
      key={JSON.stringify([courseScopeVersion, ...practiceKey()])}
      embedInDashboard={embedInDashboard}
    />
  )
}
function PracticeWorkspace({ embedInDashboard }: { embedInDashboard?: boolean }) {
  const chrome = facultyEmbedChrome("practice")
  const fp = chrome.p
  const cardBase = chrome.card
  const router = useRouter()
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<MenuTab>("topics")
  const [searchQuery, setSearchQuery] = useState("")
  const [topicSearchQuery, setTopicSearchQuery] = useState("")
  const [ruleSection, setRuleSection] = useState("")
  const [selection, setSelectedSession] = useState("")
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState("All")
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [editedLimit, setNewQuestionLimit] = useState<number | null>(null)
  const [configDialogOpen, setConfigDialogOpen] = useState(false)
  const practiceHubPolicyState = useInstructorPracticeHubPolicy(configDialogOpen)
  const [viewMode, setViewMode] = useState<"list" | "card">("card")
  const [topicConfigDialogOpen, setTopicConfigDialogOpen] = useState(false)
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null)
  const [topicDailyLimit, setTopicDailyLimit] = useState(10)
  const [studentViewMode, setStudentViewMode] = useState<"list" | "card">("card")
  const [selectedStudentSession, setSelectedStudentSession] = useState("ALL")
  const [selectedStudentTopic, setSelectedStudentTopic] = useState("ALL")
  const [studentReportDialogOpen, setStudentReportDialogOpen] = useState(false)
  const [selectedStudentForReport, setSelectedStudentForReport] = useState<StudentProgress | null>(null)
  const qc = useQueryClient()
  const scope = practiceKey()
  const topicOptions = practiceQuery<TopicPayload>("topics")
  const bank = useQuery(topicOptions)
  const topics = bank.data?.topics ?? [],
    sessions = bank.data?.sessions ?? []
  const selectedSession =
    selection === "ALL" || sessions.some((r) => r.code === selection) ? selection : (bank.data?.session ?? "ALL")
  const canManage = bank.data?.canManage === true
  const loadingSessions = bank.isPending
  const progress = useQuery(
    practiceQuery<{ students: StudentProgress[] }>("student-progress", "", activeTab === "students"),
  )
  const studentProgress = progress.data?.students ?? []
  const insights = useQuery(
    practiceQuery<PracticeAnalytics>("analytics", "", activeTab === "analytics" || activeTab === "activity"),
  )
  const analytics = insights.data
  const report = useQuery(
    practiceQuery<StudentReport>(
      "student-report",
      "studentId=" + selectedStudentForReport?.student_id,
      studentReportDialogOpen && !!selectedStudentForReport,
    ),
  )
  const studentReportData = report.data
  const ruleSession = ruleSection || selectedSession
  const config = useQuery(
    practiceQuery<{ config: { daily_limit: number } | null }>(
      "config",
      "session=" + encodeURIComponent(ruleSession),
      configDialogOpen,
    ),
  )
  const newQuestionLimit = editedLimit ?? config.data?.config?.daily_limit ?? 10
  const current = activeTab === "students" ? progress : activeTab === "topics" ? bank : insights
  const limitOK = validLimit(newQuestionLimit)
  const fetchTopics = () => void bank.refetch()
  const fetchStudentProgress = () => void progress.refetch()
  const viewStudentReport = (student: StudentProgress) => {
    setSelectedStudentForReport(student)
    setStudentReportDialogOpen(true)
  }
  const changeTab = (tab: MenuTab) => {
    setActiveTab(tab)
    setPage(1)
  }
  useEffect(() => {
    try {
      for (const [key, setter] of [
        ["topics", setViewMode],
        ["students", setStudentViewMode],
      ] as const) {
        if (localStorage.getItem("practice.layout." + key) === "list") setter("list")
      }
    } catch {}
  }, [])
  function layout(mode: "grid" | "list", students = false) {
    const next = mode === "list" ? "list" : "card"
    if (students) setStudentViewMode(next)
    else setViewMode(next)
    try {
      localStorage.setItem("practice.layout." + (students ? "students" : "topics"), next)
    } catch {}
  }
  async function write(path: string, body: object) {
    if (JSON.stringify(scope) !== JSON.stringify(practiceKey())) throw Error("Course changed")
    const res = await instructorApiFetch("/api/instructor/practice/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw Error((await res.json().catch(() => ({}))).error || "Could not save changes")
  }
  const savePracticeRules = async () => {
    if (busy || !canManage || !limitOK || config.isPending || config.isError || practiceHubPolicyState.failed)
      return
    setBusy(true)
    let savedLimit = false
    try {
      if (editedLimit !== null) {
        await write("config", { session: ruleSession, dailyLimit: newQuestionLimit })
        savedLimit = true
        await qc.invalidateQueries({ queryKey: [...scope, "config"] })
      }
      if (JSON.stringify(scope) !== JSON.stringify(practiceKey()))
        throw Error("The selected course changed. Reopen Practice.")
      if (!(await practiceHubPolicyState.save()))
        throw Error(savedLimit ? "Session limit saved. Retry the course policy." : "Could not save course policy.")
      setConfigDialogOpen(false)
    } catch (e) {
      toast({
        title: "Practice rules",
        description: e instanceof Error ? e.message : "Please retry.",
        variant: "destructive",
      })
    } finally {
      setBusy(false)
    }
  }
  const changeTopic = async (topic: Topic, toggle: boolean) => {
    if (busy || !canManage || bank.isFetching) return
    const settings = topic.availability[selectedSession]
    if (!settings || (!toggle && !validLimit(topicDailyLimit))) return
    setBusy(true)
    const previous = bank.data
    const updated = toggle
      ? { ...settings, is_available: !settings.is_available }
      : { ...settings, daily_limit: topicDailyLimit }
    try {
      await qc.cancelQueries({ queryKey: topicOptions.queryKey })
      qc.setQueryData(
        topicOptions.queryKey,
        previous && {
          ...previous,
          topics: previous.topics.map((t) => {
            if (t.name !== topic.name) return t
            const availability = { ...t.availability, [selectedSession]: updated }
            if (selectedSession === "ALL") {
              for (const row of sessions) {
                const values = availability[row.code] ?? updated
                availability[row.code] = toggle ? { ...values, is_available: updated.is_available } : updated
              }
            } else if (availability.ALL)
              availability.ALL = {
                ...availability.ALL,
                is_available: sessions.every((row) => availability[row.code]?.is_available),
              }
            return { ...t, availability }
          }),
        },
      )
      await write(
        toggle ? "topics/toggle" : "topics/configure",
        toggle
          ? topicChange(topic.name, selectedSession, settings)
          : {
              topic: topic.name,
              session: selectedSession,
              daily_limit: topicDailyLimit,
              is_available: settings.is_available,
            },
      )
      if (!toggle) setTopicConfigDialogOpen(false)
      toast({ title: "Topic updated", description: topic.name })
    } catch (e) {
      qc.setQueryData(topicOptions.queryKey, previous)
      toast({
        title: "Could not update topic",
        description: e instanceof Error ? e.message : "Try again.",
        variant: "destructive",
      })
    } finally {
      void qc.invalidateQueries({
        queryKey: [...scope, "topics"],
        refetchType: sessions.length > 1 ? "active" : "none",
      })
      setBusy(false)
    }
  }
  const configureTopic = (topic: Topic) => {
    const sessionAvailability = topic.availability[selectedSession]
    setSelectedTopic(topic)
    setTopicDailyLimit(sessionAvailability?.daily_limit || 10)
    setTopicConfigDialogOpen(true)
  }

  const exportData = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const [bankData, progressData, analyticsData] = await Promise.all([
        qc.fetchQuery(topicOptions),
        qc.fetchQuery(practiceQuery<{ students: StudentProgress[] }>("student-progress")),
        qc.fetchQuery(practiceQuery<PracticeAnalytics>("analytics")),
      ])
      if (JSON.stringify(scope) !== JSON.stringify(practiceKey())) return
      const blob = new Blob(
        [
          JSON.stringify(
            {
              topics: bankData.topics,
              studentProgress: progressData.students,
              analytics: analyticsData,
              exportedAt: new Date().toISOString(),
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      )
      const url = URL.createObjectURL(blob),
        a = document.createElement("a")
      a.href = url
      a.download = "practice-management-" + new Date().toISOString().slice(0, 10) + ".json"
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      toast({ title: "Could not export the full practice report", variant: "destructive" })
    } finally {
      setExporting(false)
    }
  }
  const allTopicsFromQuestionBank = Array.from(new Set(topics.map((t) => t.name))).sort()

  // Also get topics that students have practiced (for reference)
  const studentTopics =
    allTopicsFromQuestionBank.length > 0
      ? allTopicsFromQuestionBank
      : Array.from(new Set(studentProgress.flatMap((s) => s.topics_practiced || []))).sort()

  // Filter students by search, session, and topic
  const filteredStudents = studentProgress.filter((student) => {
    const matchesSearch =
      student.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.student_id.toString().includes(searchQuery)
    const matchesSession =
      selectedStudentSession === "ALL" || (student.session || student.student_section) === selectedStudentSession
    const matchesTopic =
      selectedStudentTopic === "ALL" ||
      (student.topics_practiced && student.topics_practiced.includes(selectedStudentTopic))

    return matchesSearch && matchesSession && matchesTopic
  })

  const filteredTopics = topics.filter(
    (topic) =>
      topic.name.toLowerCase().includes(topicSearchQuery.trim().toLowerCase()) &&
      (status === "All" ||
        (topic.availability[selectedSession]?.is_available ? "Enabled" : "Disabled") === status),
  )

  const count =
    activeTab === "topics"
      ? filteredTopics.length
      : activeTab === "students"
        ? filteredStudents.length
        : activeTab === "activity"
          ? (analytics?.recentActivity.length ?? 0)
          : 0
  const currentPage = Math.min(page, Math.max(1, Math.ceil(count / 8))),
    offset = (currentPage - 1) * 8
  const menuItems = [
    {
      id: "topics" as const,
      section: "Practice",
      label: "Topics",
      icon: Brain,
      badge: topics.length || undefined,
    },
    { id: "canvas" as const, label: "eCourses", section: "Practice", icon: BookOpen },
    {
      id: "students" as const,
      section: "Engagement",
      label: "Students",
      icon: Users,
      badge: studentProgress.length || undefined,
    },
    { id: "analytics" as const, section: "Engagement", label: "Analytics", icon: BarChart3 },
    { id: "activity" as const, section: "Engagement", label: "Activity", icon: Clock },
  ]

  const sessionFilterSelect = (
    <Select
      value={selectedSession}
      onValueChange={(value) => {
        setSelectedSession(value)
        setNewQuestionLimit(null)
        setPage(1)
      }}
      disabled={loadingSessions || busy}
    >
      <SelectTrigger
        aria-label="Topic session"
        className={cn(facultyToolbarFilterButtonClass(selectedSession !== "ALL"), "h-9 w-[164px] shadow-none")}
      >
        <SelectValue placeholder={loadingSessions ? "Loading…" : "Session"} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem key="session-all" value="ALL">
          All sessions
        </SelectItem>
        {sessions.map((session) => (
          <SelectItem key={`session-${session.id}`} value={session.code}>
            {session.code}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  const toolbarTrailing = (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label="Export"
        title="Export practice data"
        disabled={exporting || busy || !bank.data}
        onClick={exportData}
        className={cn("h-9 rounded-lg", chrome.outline)}
      >
        <Download className="h-4 w-4" />
        <span className="hidden @[380px]/practice:inline">{exporting ? "Exporting…" : "Export"}</span>
      </Button>
      <Button
        size="sm"
        disabled={!canManage || busy}
        onClick={() => {
          setNewQuestionLimit(null)
          setRuleSection(selectedSession === "ALL" ? (sessions[0]?.code ?? "") : selectedSession)
          setConfigDialogOpen(true)
        }}
        className={cn("h-9 rounded-lg", PORTAL_CTA)}
      >
        <Settings className="h-4 w-4 mr-1.5" />
        Practice Rules
      </Button>
    </>
  )

  if (!topicOptions.enabled) return <p>Select a course to manage practice.</p>
  const heading = {
    topics: "Practice topics",
    students: "Student progress",
    analytics: "Practice analytics",
    activity: "Recent activity",
    canvas: "eCourses quizzes",
  }[activeTab]
  const subtitle = {
    topics: "Manage topic availability and daily question limits.",
    students: "Review completed sessions and individual reports.",
    analytics: "Compare topic performance and recent trends.",
    activity: "The 20 most recent completed practice sessions.",
    canvas: "Review Canvas quizzes and open them in eCourses. Scores and questions stay in Canvas.",
  }[activeTab]
  return (
    <div
      className={
        embedInDashboard
          ? "flex min-h-0 min-w-0 flex-1 flex-col"
          : "w-full max-w-[min(100%,72rem)] mx-auto px-3 sm:px-4 md:px-5 py-3 sm:py-4 min-w-0"
      }
    >
      {!embedInDashboard && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            onClick={() => router.push("/instructor/dashboard")}
            className="border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all rounded-xl"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      )}

      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        scrollMode={embedInDashboard ? "panel" : "page"}
        className="lg:gap-4"
        menu={
          <FacultyModuleSideMenu
            moduleId="practice"
            title="Practice"
            {...facultyInnerMenuProps}
            activeId={activeTab}
            onSelect={(id) => changeTab(id as MenuTab)}
            items={menuItems}
          />
        }
      >
        <section
          key={activeTab}
          data-practice-pane
          aria-label={heading}
          className={cn(
            "@container/practice min-w-0 space-y-4 pb-1",
            embedInDashboard && "min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 sm:pr-2",
          )}
        >
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[22px] font-semibold tracking-tight">{heading}</h1>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{subtitle}</p>
            </div>
            {activeTab !== "canvas" && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="icon"
                  variant="outline"
                  title="Refresh"
                  aria-label="Refresh practice"
                  disabled={busy || current.isFetching}
                  onClick={() => void current.refetch()}
                >
                  <RotateCcw className={cn("size-4", current.isFetching && "animate-spin")} />
                </Button>
                {toolbarTrailing}
              </div>
            )}
          </header>
          {activeTab === "canvas" ? (
            <PracticeCanvas />
          ) : current.isPending ? (
            <ModuleListSkeleton rows={5} />
          ) : current.isError && !current.data ? (
            <div role="alert" className="rounded-2xl border p-6 text-center text-sm">
              Could not load {heading.toLowerCase()}.{" "}
              <Button variant="outline" onClick={() => void current.refetch()}>
                Retry
              </Button>
            </div>
          ) : (
            <>
              {current.isError && <p role="alert">Refresh failed. Showing the last loaded data.</p>}

              {activeTab === "topics" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Topic availability">
                    {["All", "Enabled", "Disabled"].map((name) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={status === name}
                        onClick={() => {
                          setStatus(name)
                          setPage(1)
                        }}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium",
                          status === name
                            ? "bg-[var(--cc-accent-soft)] border-transparent text-[var(--cc-accent-dark)] dark:text-violet-200"
                            : "border-[var(--border)] hover:bg-black/5 dark:hover:bg-white/10",
                        )}
                      >
                        {name}{" "}
                        {name === "All"
                          ? topics.length
                          : topics.filter(
                              (t) => !!t.availability[selectedSession]?.is_available === (name === "Enabled"),
                            ).length}
                      </button>
                    ))}
                  </div>
                  <FacultyIntegratedToolbar
                    wrapControls
                    embedded
                    moduleId="practice"
                    search={topicSearchQuery}
                    onSearchChange={(value) => {
                      setTopicSearchQuery(value)
                      setPage(1)
                    }}
                    onSearchClear={() => setTopicSearchQuery("")}
                    searchPlaceholder="Search topics…"
                    filters={sessionFilterSelect}
                    viewMode={viewMode === "list" ? "list" : "grid"}
                    onViewModeChange={(mode) => layout(mode)}
                    meta={
                      <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                        {filteredTopics.length === topics.length
                          ? `${topics.length} topics`
                          : `${filteredTopics.length} of ${topics.length} topics`}
                        {" · "}session {selectedSession === "ALL" ? "all" : selectedSession}
                      </p>
                    }
                  />

                  {filteredTopics.length === 0 ? (
                    <div className={cn(cardBase, "p-8 text-center sm:p-10")}>
                      <div className={cn("mx-auto mb-3", chrome.iconBadge())}>
                        <Brain className="h-5 w-5 !text-white" />
                      </div>
                      <h4 className={cn("mb-1 font-semibold", PORTAL_TEXT)}>
                        {topics.length === 0 ? "No topics available" : "No matching topics"}
                      </h4>
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                        {topics.length === 0
                          ? "Add questions to the question bank first."
                          : "Try a different search term"}
                      </p>
                      {topics.length === 0 ? (
                        <Button onClick={fetchTopics} variant="outline" className="mt-4 rounded-xl">
                          <RotateCcw className="mr-2 h-4 w-4" />
                          Refresh
                        </Button>
                      ) : null}
                    </div>
                  ) : (
                    <div
                      className={
                        viewMode === "card"
                          ? "grid grid-cols-1 gap-3 @[475px]/practice:grid-cols-2 @[850px]/practice:grid-cols-3"
                          : cn(cardBase, "divide-y divide-[var(--border)] overflow-hidden")
                      }
                    >
                      {filteredTopics.slice(offset, offset + 8).map((topic) => {
                        const sessionAvailability = topic.availability[selectedSession]

                        return (
                          <PracticeTopicCard
                            key={topic.name}
                            disabled={busy || !canManage || bank.isFetching}
                            layout={viewMode === "card" ? "card" : "list"}
                            name={topic.name}
                            questionCount={topic.question_count}
                            dailyLimit={sessionAvailability?.daily_limit || 10}
                            isAvailable={sessionAvailability?.is_available ?? true}
                            sessionLabel={selectedSession === "ALL" ? "All sessions" : selectedSession}
                            onToggle={() => void changeTopic(topic, true)}
                            onSelect={() => configureTopic(topic)}
                          />
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "students" && (
                <div className="space-y-4">
                  <FacultyIntegratedToolbar
                    wrapControls
                    embedded
                    moduleId="practice"
                    search={searchQuery}
                    onSearchChange={(value) => {
                      setSearchQuery(value)
                      setPage(1)
                    }}
                    onSearchClear={() => setSearchQuery("")}
                    searchPlaceholder="Search students…"
                    filters={
                      <>
                        <Select
                          value={selectedStudentSession}
                          onValueChange={(value) => {
                            setSelectedStudentSession(value)
                            setPage(1)
                          }}
                          disabled={loadingSessions || busy}
                        >
                          <SelectTrigger
                            aria-label="Student Session"
                            className={cn(
                              facultyToolbarFilterButtonClass(selectedStudentSession !== "ALL"),
                              "h-9 w-[154px] shadow-none",
                            )}
                          >
                            <SelectValue placeholder={loadingSessions ? "Loading…" : "Session"} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem key="session-all" value="ALL">
                              All sessions
                            </SelectItem>
                            {sessions.map((session) => (
                              <SelectItem key={`session-${session.id}`} value={session.code}>
                                {session.code}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select
                          value={selectedStudentTopic}
                          onValueChange={(value) => {
                            setSelectedStudentTopic(value)
                            setPage(1)
                          }}
                        >
                          <SelectTrigger
                            aria-label="Student Topic"
                            className={cn(
                              facultyToolbarFilterButtonClass(selectedStudentTopic !== "ALL"),
                              "h-9 w-[154px] shadow-none",
                            )}
                          >
                            <SelectValue placeholder="Topic" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ALL">All topics</SelectItem>
                            {studentTopics.map((topic) => (
                              <SelectItem key={topic} value={topic}>
                                {topic}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </>
                    }
                    viewMode={studentViewMode === "list" ? "list" : "grid"}
                    onViewModeChange={(mode) => layout(mode, true)}
                    meta={
                      <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                        {filteredStudents.length} of {studentProgress.length} students
                      </p>
                    }
                  />

                  {filteredStudents.length === 0 ? (
                    <div className={cn(cardBase, "p-8 text-center sm:p-10")}>
                      <div className={cn("mx-auto mb-3", chrome.iconBadge())}>
                        <Users className="h-5 w-5 !text-white" />
                      </div>
                      <h4 className={cn("mb-1 font-semibold", PORTAL_TEXT)}>No student data yet</h4>
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                        Progress appears here after students complete practice sessions.
                      </p>
                      <Button onClick={fetchStudentProgress} variant="outline" className="mt-4 rounded-xl">
                        <RotateCcw className="mr-2 h-4 w-4" />
                        Refresh
                      </Button>
                    </div>
                  ) : (
                    <div
                      className={
                        studentViewMode === "card"
                          ? "grid grid-cols-1 gap-3 @[475px]/practice:grid-cols-2 @[850px]/practice:grid-cols-3"
                          : cn(cardBase, "divide-y divide-[var(--border)] overflow-hidden")
                      }
                    >
                      {filteredStudents.slice(offset, offset + 8).map((student, index) => (
                        <PracticeStudentCard
                          key={student.student_id}
                          index={index}
                          layout={studentViewMode === "card" ? "card" : "list"}
                          name={student.student_name}
                          section={student.student_section}
                          attempts={student.total_attempts}
                          avgScore={student.avg_score}
                          correct={student.total_correct}
                          total={student.total_questions}
                          lastPracticed={student.last_practiced}
                          onSelect={() => viewStudentReport(student)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "analytics" && (
                <div className="space-y-4">
                  <FacultyIntegratedToolbar
                    wrapControls
                    embedded
                    moduleId="practice"
                    meta={
                      analytics ? (
                        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                          {analytics.overview.totalAttempts} attempts · {analytics.overview.totalStudents} students
                          · {analytics.overview.avgScore.toFixed(1)}% avg
                        </p>
                      ) : null
                    }
                  />

                  {analytics && analytics.overview.totalAttempts > 0 ? (
                    <div className="space-y-4">
                      <PracticeAnalyticsCharts
                        topicPerformance={analytics.topicPerformance}
                        dailyTrends={analytics.dailyTrends}
                      />

                      <div className="grid grid-cols-1 gap-3 @[650px]/practice:grid-cols-2">
                        <section className="space-y-3">
                          <h3 className={cn("px-1 text-sm font-semibold", PORTAL_TEXT)}>Top topics</h3>
                          {analytics.topicPerformance
                            .filter((t) => t.attempts > 0)
                            .sort((a, b) => b.avgScore - a.avgScore)
                            .slice(0, 5)
                            .map((topic, index) => {
                              const stripe = portalListStripe(index, chrome.theme.family)
                              return (
                                <article
                                  key={topic.topic}
                                  className={cn(
                                    "flex items-center gap-3 rounded-2xl border p-3",
                                    stripe.row,
                                    stripe.border,
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold",
                                      stripe.iconBg,
                                      stripe.iconText,
                                    )}
                                  >
                                    {index + 1}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className={cn("truncate text-sm font-medium", PORTAL_TEXT)}>
                                      {topic.topic}
                                    </p>
                                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                                      {topic.attempts} attempts · {topic.uniqueStudents} students
                                    </p>
                                  </div>
                                  <p className={cn("text-sm font-semibold tabular-nums", PORTAL_TEXT)}>
                                    {topic.avgScore.toFixed(0)}%
                                  </p>
                                </article>
                              )
                            })}
                        </section>
                        <section className="space-y-3">
                          <h3 className={cn("px-1 text-sm font-semibold", PORTAL_TEXT)}>Needs attention</h3>
                          {analytics.topicPerformance
                            .filter((t) => t.attempts > 0)
                            .sort((a, b) => a.avgScore - b.avgScore)
                            .slice(0, 5)
                            .map((topic, index) => {
                              const stripe = portalListStripe(index, chrome.theme.family)
                              return (
                                <article
                                  key={topic.topic}
                                  className={cn(
                                    "flex items-center gap-3 rounded-2xl border p-3",
                                    stripe.row,
                                    stripe.border,
                                  )}
                                >
                                  <div
                                    className={cn(
                                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                                      stripe.iconBg,
                                    )}
                                  >
                                    <AlertCircle className={cn("h-4 w-4", stripe.iconText)} />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className={cn("truncate text-sm font-medium", PORTAL_TEXT)}>
                                      {topic.topic}
                                    </p>
                                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                                      {topic.attempts} attempts · {topic.uniqueStudents} students
                                    </p>
                                  </div>
                                  <p className={cn("text-sm font-semibold tabular-nums", PORTAL_TEXT)}>
                                    {topic.avgScore.toFixed(0)}%
                                  </p>
                                </article>
                              )
                            })}
                        </section>
                      </div>
                    </div>
                  ) : (
                    <div className={cn(cardBase, "p-8 text-center sm:p-10")}>
                      <div className={cn("mx-auto mb-3", chrome.iconBadge())}>
                        <BarChart3 className="h-5 w-5 !text-white" />
                      </div>
                      <h4 className={cn("mb-1 font-semibold", PORTAL_TEXT)}>No analytics yet</h4>
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                        Charts appear after students start practice sessions.
                      </p>
                      <Button onClick={() => changeTab("topics")} className={cn("mt-4 rounded-xl", chrome.cta)}>
                        <Brain className="mr-2 h-4 w-4" />
                        Configure topics
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "activity" && (
                <div className="space-y-4">
                  <FacultyIntegratedToolbar
                    wrapControls
                    embedded
                    moduleId="practice"
                    meta={
                      analytics?.recentActivity?.length ? (
                        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                          {analytics.recentActivity.length} recent sessions ·{" "}
                          {new Set(analytics.recentActivity.map((a) => a.student_name)).size} students
                        </p>
                      ) : (
                        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>No recent activity yet</p>
                      )
                    }
                  />

                  {analytics?.recentActivity && analytics.recentActivity.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 @[520px]/practice:grid-cols-2">
                      {analytics.recentActivity.slice(offset, offset + 8).map((activity, index) => (
                        <PracticeActivityCard
                          key={`${activity.student_name}-${activity.timestamp}-${index}`}
                          index={index}
                          studentName={activity.student_name}
                          topics={activity.topics}
                          timestamp={activity.timestamp}
                          score={activity.score}
                          correct={activity.correctAnswers}
                          total={activity.totalQuestions}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className={cn(cardBase, "p-8 text-center sm:p-10")}>
                      <div className={cn("mx-auto mb-3", chrome.iconBadge())}>
                        <Clock className="h-5 w-5 !text-white" />
                      </div>
                      <h4 className={cn("mb-1 font-semibold", PORTAL_TEXT)}>No recent activity</h4>
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                        Sessions appear here after students start practicing.
                      </p>
                      <Button onClick={() => changeTab("topics")} className={cn("mt-4 rounded-xl", chrome.cta)}>
                        <Brain className="mr-2 h-4 w-4" />
                        Configure topics
                      </Button>
                    </div>
                  )}
                </div>
              )}
              <PracticePagination label={heading} page={currentPage} count={count} size={8} change={setPage} />
            </>
          )}
        </section>
      </FacultyModuleSplitLayout>
      {/* Configure Dialog */}
      <Dialog
        open={configDialogOpen}
        onOpenChange={(open) => {
          if (!busy) setConfigDialogOpen(open)
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Settings className="h-5 w-5 text-blue-500" />
              Practice Hub Rules
            </DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-300">
              Course-wide practice settings plus session topic defaults
            </DialogDescription>
          </DialogHeader>
          {config.isError || practiceHubPolicyState.failed ? (
            <div role="alert">
              Could not load practice rules.{" "}
              <Button
                variant="outline"
                onClick={() => {
                  void config.refetch()
                  void practiceHubPolicyState.reload()
                }}
              >
                Retry
              </Button>
            </div>
          ) : config.isPending ? (
            <ModuleListSkeleton rows={3} />
          ) : (
            <InstructorPracticeHubPoliciesPanel
              bare
              showSaveButton={false}
              policyState={practiceHubPolicyState}
              headerSlot={
                <div className="space-y-4 pb-2">
                  <div className="space-y-2">
                    <Label>Session for daily limit</Label>
                    <Select
                      value={ruleSession}
                      onValueChange={(value) => {
                        setRuleSection(value)
                        setNewQuestionLimit(null)
                      }}
                      disabled={loadingSessions || busy}
                    >
                      <SelectTrigger aria-label="Rules session">
                        <SelectValue placeholder={loadingSessions ? "Loading..." : "Select"} />
                      </SelectTrigger>
                      <SelectContent>
                        {sessions.map((session) => (
                          <SelectItem key={`session-${session.id}`} value={session.code}>
                            {session.code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="practice-default-limit">Daily question limit (this session)</Label>
                    <Input
                      type="number"
                      id="practice-default-limit"
                      value={newQuestionLimit}
                      onChange={(e) => setNewQuestionLimit(Number(e.target.value))}
                      min={1}
                      max={50}
                    />
                    <p className="text-sm text-muted-foreground">Enter 1 to 50. Membership limits still apply.</p>
                  </div>
                </div>
              }
            />
          )}
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setConfigDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => void savePracticeRules()}
              disabled={
                !canManage ||
                busy ||
                !limitOK ||
                config.isPending ||
                config.isError ||
                practiceHubPolicyState.loading ||
                practiceHubPolicyState.failed ||
                practiceHubPolicyState.saving
              }
            >
              <Settings className="h-4 w-4 mr-2" />
              Save rules
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Topic Configuration Dialog */}
      <Dialog
        open={topicConfigDialogOpen}
        onOpenChange={(open) => {
          if (!busy) setTopicConfigDialogOpen(open)
        }}
      >
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Settings className="h-5 w-5 text-blue-500" />
              Configure Topic
            </DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-300">
              {selectedTopic?.name} · {selectedSession === "ALL" ? "All selected sections" : selectedSession}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="topic-name">Topic Name</Label>
              <Input
                id="topic-name"
                value={selectedTopic?.name || ""}
                disabled
                className="rounded-xl bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="topic-session">Session</Label>
              <Input
                id="topic-session"
                value={selectedSession}
                disabled
                className="rounded-xl bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="daily-limit">Daily Question Limit</Label>
              <Input
                id="daily-limit"
                type="number"
                value={topicDailyLimit}
                onChange={(e) => setTopicDailyLimit(Number(e.target.value))}
                min="1"
                max="50"
                className="rounded-xl bg-white/85 dark:bg-slate-800/85 backdrop-blur-sm border border-slate-200/60 dark:border-slate-700/60"
              />
              <p className="text-sm text-slate-600 dark:text-slate-400">Enter a whole number from 1 to 50.</p>
            </div>
            <div className="space-y-2">
              <Label>Availability Status</Label>
              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <Switch
                  aria-label="Topic available to students"
                  checked={selectedTopic?.availability[selectedSession]?.is_available ?? true}
                  onCheckedChange={(checked) => {
                    if (selectedTopic) {
                      setSelectedTopic({
                        ...selectedTopic,
                        availability: {
                          ...selectedTopic.availability,
                          [selectedSession]: {
                            ...selectedTopic.availability[selectedSession],
                            is_available: checked,
                          },
                        },
                      })
                    }
                  }}
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  {selectedTopic?.availability[selectedSession]?.is_available
                    ? "Available for students"
                    : "Not available for students"}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setTopicConfigDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || bank.isFetching || !validLimit(topicDailyLimit)}
              onClick={() => selectedTopic && void changeTopic(selectedTopic, false)}
            >
              <Settings className="h-4 w-4 mr-2" />
              Update Configuration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Student Report Dialog */}
      <Dialog open={studentReportDialogOpen} onOpenChange={setStudentReportDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <Users className="h-5 w-5 text-blue-500" />
              Student Practice Report
            </DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-400">
              Detailed practice report for {selectedStudentForReport?.student_name}
            </DialogDescription>
          </DialogHeader>

          {report.isError ? (
            <div role="alert">
              Could not load report. <Button onClick={() => void report.refetch()}>Retry</Button>
            </div>
          ) : studentReportData ? (
            studentReportData.overallStats.totalAttempts === 0 ? (
              <div className="text-center py-12">
                <Users className="h-16 w-16 text-slate-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-slate-800 dark:text-slate-200 mb-2">No Practice Data</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  This student hasn&apos;t completed any practice sessions yet.
                </p>
              </div>
            ) : (
              <div className="space-y-6 py-4">
                {/* Overall Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Card className="p-4 rounded-xl shadow-none border-[var(--border)]">
                    <div className="text-sm text-blue-600 dark:text-blue-400 font-medium">Total Attempts</div>
                    <div className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-1">
                      {studentReportData.overallStats.totalAttempts}
                    </div>
                  </Card>
                  <Card className="p-4 rounded-xl shadow-none border-[var(--border)]">
                    <div className="text-sm text-green-600 dark:text-green-400 font-medium">Total Questions</div>
                    <div className="text-2xl font-bold text-green-700 dark:text-green-300 mt-1">
                      {studentReportData.overallStats.totalQuestions}
                    </div>
                  </Card>
                  <Card className="p-4 rounded-xl shadow-none border-[var(--border)]">
                    <div className="text-sm text-purple-600 dark:text-purple-400 font-medium">Accuracy</div>
                    <div className="text-2xl font-bold text-purple-700 dark:text-purple-300 mt-1">
                      {studentReportData.overallStats.accuracy}%
                    </div>
                  </Card>
                  <Card className="p-4 rounded-xl shadow-none border-[var(--border)]">
                    <div className="text-sm text-orange-600 dark:text-orange-400 font-medium">Average Score</div>
                    <div className="text-2xl font-bold text-orange-700 dark:text-orange-300 mt-1">
                      {studentReportData.overallStats.avgScore}%
                    </div>
                  </Card>
                </div>

                {/* Leaderboard Position */}
                {studentReportData.leaderboard && (
                  <Card className="p-4">
                    <h3 className="font-semibold text-lg mb-3 text-slate-900 dark:text-slate-100">
                      Leaderboard Position
                    </h3>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Rank</div>
                        <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                          #{studentReportData.leaderboard.rank}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">XP</div>
                        <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                          {studentReportData.leaderboard.xp}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Level</div>
                        <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                          {studentReportData.leaderboard.level}
                        </div>
                      </div>
                    </div>
                  </Card>
                )}

                {/* Topic Performance */}
                {studentReportData.topicPerformance.length > 0 && (
                  <Card className="p-4">
                    <h3 className="font-semibold text-lg mb-3 text-slate-900 dark:text-slate-100">
                      Topic-wise Performance
                    </h3>
                    <div className="space-y-3">
                      {studentReportData.topicPerformance.map((topic) => (
                        <div
                          key={topic.topic}
                          className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg"
                        >
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{topic.topic}</div>
                            <div className="text-sm text-slate-600 dark:text-slate-400">
                              {topic.correct_answers}/{topic.total_questions} correct
                            </div>
                          </div>
                          <Badge
                            className={`${
                              topic.accuracy >= 80
                                ? "bg-green-500"
                                : topic.accuracy >= 60
                                  ? "bg-yellow-500"
                                  : "bg-red-500"
                            } text-white rounded-full`}
                          >
                            {topic.accuracy}%
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                {/* Recent Attempts */}
                <Card className="p-4">
                  <h3 className="font-semibold text-lg mb-3 text-slate-900 dark:text-slate-100">
                    Recent Practice Attempts
                  </h3>
                  <div className="space-y-2">
                    {studentReportData.attempts.slice(0, 5).map((attempt) => (
                      <div
                        key={attempt.id}
                        className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg"
                      >
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {attempt.topics.join(", ")}
                          </div>
                          <div className="text-sm text-slate-600 dark:text-slate-400">
                            {new Date(attempt.started_at).toLocaleString("en-US", { timeZone: "America/Chicago" })}{" "}
                            • {attempt.difficulty}
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge
                            className={`${
                              attempt.score_percentage >= 80
                                ? "bg-green-500"
                                : attempt.score_percentage >= 60
                                  ? "bg-yellow-500"
                                  : "bg-red-500"
                            } text-white rounded-full`}
                          >
                            {attempt.score_percentage}%
                          </Badge>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                            {attempt.correct_answers}/{attempt.total_questions} correct
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )
          ) : (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div
                  className={cn(
                    "animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4",
                    fp.spinner.replace("border-t-", "border-b-"),
                  )}
                />
                <p className="text-slate-600 dark:text-slate-400">Loading report...</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setStudentReportDialogOpen(false)
                setSelectedStudentForReport(null)
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
