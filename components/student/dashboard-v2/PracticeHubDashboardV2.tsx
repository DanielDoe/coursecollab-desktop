"use client"

import { useQuery } from "@tanstack/react-query"
import { useClientScope } from "@/lib/data/scope"
import { PracticeHero, PracticeLoading } from "./PracticeHero"
import { Braces, ChartSpline, Network, Workflow, Terminal, BookOpen, Check, Flag } from "lucide-react"
import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Zap, AlertCircle, Search, Lock, Award, Grid3X3, List } from "lucide-react"
import { usePersistedState } from "@/hooks/use-persisted-state"
import { useToast } from "@/hooks/use-toast"
import { studentPracticeOptions } from "@/lib/data/resources/student-practice"
import { studentApiFetch } from "@/lib/auth"
import { getStudentCourseIdFromSession } from "@/lib/student-session-ids"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { cn } from "@/lib/utils"
import {
  isPracticeTopicLocked,
  practiceTopicProgressLabel,
  practiceTopicUnlockedCount,
  resolvePracticeSessionQuestionCount,
  type PracticeAccessClient,
} from "@/lib/practice-session-count"
import { usePracticeChrome } from "@/hooks/use-practice-chrome"
import { PracticeHubBrowseShell } from "@/components/student/dashboard-v2/PracticeHubBrowseShell"

interface TopicProgress {
  name: string
  questionCount: number
  unlockedCount?: number
  lockedCount?: number
  completed: number
  correct: number
  accuracy: number
  lastPracticed: string | null
}

interface PracticeConfig {
  numQuestions: number
  membershipTier?: string | null
  access?: PracticeAccessClient | null
  limits?: {
    fullTopicAccess?: boolean
  }
}

const DIFFICULTIES = ["easy", "medium", "hard", "very_hard", "mixed"] as const
const TOPICS_PER_PAGE_LIST = 8
const TOPICS_PER_PAGE_CARD = 6

export function PracticeHubDashboardV2() {
  const router = useRouter()
  const { toast } = useToast()
  const { roles, accent } = usePracticeChrome()
  const scope = useClientScope()
  const { studentId, topics: topicsOptions, config } = studentPracticeOptions(scope)
  const topicsQuery = useQuery(topicsOptions)
  const configQuery = useQuery(config)
  const [length, setLength] = useState(5)
  const [generating, setGenerating] = useState(false)
  const [startError, setStartError] = useState("")
  const topics: TopicProgress[] = useMemo(() => topicsQuery.data?.topics ?? [], [topicsQuery.data])
  const practiceConfig: PracticeConfig = configQuery.data ?? { numQuestions: 10 }
  const practiceAccess = topicsQuery.data?.access ?? practiceConfig.access
  const membershipTier = topicsQuery.data?.membershipTier ?? practiceConfig.membershipTier
  const allowFull = membershipTier === "Explorer" || membershipTier === "Trailblazer"
  const [selectedTopic, setSelectedTopic] = usePersistedState<string | null>("student-practice-topic", null)
  const [difficulty, setDifficulty] = usePersistedState<(typeof DIFFICULTIES)[number]>(
    "student-practice-difficulty",
    "mixed",
  )
  const [topicSearch, setTopicSearch] = useState("")
  const [topicPage, setTopicPage] = useState(1)
  const [viewMode, setViewMode] = usePersistedState<"card" | "list">("student-practice-topic-view", "card")

  const [filter, setFilter] = useState("All")
  useEffect(() => setStartError(""), [selectedTopic, difficulty, length])
  const filteredTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase()
    return topics.filter(
      (t) =>
        t.name.toLowerCase().includes(q) &&
        (filter === "All" ||
          (filter === "New"
            ? t.completed === 0
            : filter === "In progress"
              ? t.completed > 0 && t.completed < practiceTopicUnlockedCount(t)
              : t.completed > 0 && t.accuracy < 80)),
    )
  }, [topics, topicSearch, filter])

  const topicsPerPage = viewMode === "card" ? TOPICS_PER_PAGE_CARD : TOPICS_PER_PAGE_LIST
  const totalTopicPages = Math.max(1, Math.ceil(filteredTopics.length / topicsPerPage))
  const safeTopicPage = Math.min(topicPage, totalTopicPages)

  const paginatedTopics = useMemo(() => {
    const start = (safeTopicPage - 1) * topicsPerPage
    return filteredTopics.slice(start, start + topicsPerPage)
  }, [filteredTopics, safeTopicPage, topicsPerPage])

  useEffect(() => {
    setTopicPage(1)
  }, [topicSearch, viewMode, filter])

  useEffect(() => {
    if (topicPage > totalTopicPages) setTopicPage(totalTopicPages)
  }, [topicPage, totalTopicPages])

  const canStartPractice = practiceAccess?.canStartPractice !== false
  const membershipHref = "/student/dashboard-v2/membership"

  const handleStartPractice = async () => {
    if (!selectedTopic) {
      toast({
        title: "No topic selected",
        description: "Please select a topic to practice.",
        variant: "destructive",
      })
      return
    }

    if (!canStartPractice) {
      toast({
        title: "Practice locked",
        description: "Upgrade to Explorer or Trailblazer to start practice sessions.",
        variant: "destructive",
      })
      router.push(membershipHref)
      return
    }

    const selectedTopicData = topics.find((t) => t.name === selectedTopic)
    if (!selectedTopicData) return

    if (isPracticeTopicLocked(selectedTopicData, canStartPractice)) {
      toast({
        title: "Topic locked",
        description: "Upgrade your membership to unlock questions in this topic.",
        variant: "destructive",
      })
      router.push(membershipHref)
      return
    }

    const fullTopic = allowFull && (length === 0 || selectedPoolComplete)
    const sessionCount = selectedSessionCount
    setStartError("")
    setGenerating(true)
    try {
      const response = await studentApiFetch("/api/practice/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          topics: [selectedTopic],
          count: sessionCount,
          difficulty: selectedPoolComplete || difficulty === "mixed" ? undefined : difficulty,
          courseId: getStudentCourseIdFromSession(),
          fullTopic,
        }),
      })

      const data = await response.json()
      if (!response.ok) setStartError(data.error || "Unable to start. Please retry.")
      if (response.ok) {
        if (data.reviewOnly) {
          toast({
            title: "Reviewing completed topic",
            description:
              "These questions are locked. Your previous answers and the correct answers are shown.",
          })
        } else if (fullTopic && Array.isArray(data.questions) && data.questions.length < sessionCount) {
          toast({
            title: "Fewer questions available",
            description: `Loaded ${data.questions.length} of ${sessionCount} requested — the unlocked pool may be nearly exhausted.`,
          })
        }
        sessionStorage.setItem("practiceReviewOnly", data.reviewOnly ? "1" : "0")
        sessionStorage.setItem("practiceAttemptId", data.attemptId != null ? String(data.attemptId) : "0")
        sessionStorage.setItem("practiceQuestions", JSON.stringify(data.questions))
        router.push("/student/dashboard-v2/practice/quiz")
      } else {
        toast({
          title: "Failed to generate practice",
          description: data.error || "Please try again.",
          variant: "destructive",
        })
      }
    } catch {
      setStartError("Unable to start. Check your connection and retry.")
      toast({ title: "Error", description: "Failed to generate practice quiz.", variant: "destructive" })
    } finally {
      setGenerating(false)
    }
  }

  if (topicsQuery.isError || configQuery.isError)
    return (
      <button
        className="rounded-xl border p-4"
        onClick={() => {
          void topicsQuery.refetch()
          void configQuery.refetch()
        }}
      >
        Practice could not load. Retry
      </button>
    )
  if (!studentId || topicsQuery.isLoading || configQuery.isLoading) return <PracticeLoading />
  const practiced = topics.reduce((sum, t) => sum + Number(t.completed), 0)
  const correct = topics.reduce((sum, t) => sum + Number(t.correct), 0)
  const accuracy = practiced ? Math.round((100 * correct) / practiced) : 0
  const selectedTopicData = topics.find((t) => t.name === selectedTopic)
  const selectedUnlocked = selectedTopicData ? practiceTopicUnlockedCount(selectedTopicData) : 0
  const selectedSessionCount = selectedTopicData
    ? length === 0 && allowFull
      ? selectedUnlocked
      : resolvePracticeSessionQuestionCount(
          selectedTopicData,
          allowFull ? length : practiceConfig.numQuestions,
        )
    : practiceConfig.numQuestions
  const selectedTopicLocked = selectedTopicData
    ? isPracticeTopicLocked(selectedTopicData, canStartPractice)
    : !canStartPractice
  const selectedPoolComplete =
    selectedTopicData != null && selectedUnlocked > 0 && selectedTopicData.completed >= selectedUnlocked

  return (
    <PracticeHubBrowseShell counts={{ topics: topics.length }}>
      <div className="flex min-w-0 flex-col gap-4">
        <PracticeHero
          title={practiced ? "Keep building your skills" : "Choose your first challenge"}
          detail={
            practiced
              ? correct +
                " correct out of " +
                practiced +
                " practiced · " +
                topics.filter((t) => t.completed > 0).length +
                (topics.filter((t) => t.completed > 0).length === 1 ? " topic explored" : " topics explored")
              : "Choose a topic and get feedback after each answer."
          }
          value={practiced ? accuracy + "%" : "0"}
          label={practiced ? "Accuracy" : "Practiced"}
          percent={accuracy}
        />
        <details className="rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 text-sm">
          <summary className="cursor-pointer py-3 font-semibold">How scoring works</summary>
          <p className="pb-3 leading-relaxed">
            Accuracy uses the latest saved answer for each question, including unfinished rounds. Only fully
            correct answers count. Correct answers earn practice XP based on difficulty, speed and first
            attempts. XP tracks practice progress. Check Grades for your course score. “Needs review” shows
            topics below 80% accuracy.
          </p>
        </details>
        <div className="flex flex-wrap gap-2">
          {["All", "New", "In progress", "Needs review"].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-semibold sm:text-sm",
                filter === name
                  ? "border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                  : "border-[var(--border)] bg-[var(--card)]",
              )}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 sm:p-4">
          <div className="flex min-w-0 items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cc-text-muted)]">
                Topics
              </p>
              <p className="mt-0.5 truncate text-sm text-[var(--cc-text)]">
                {filteredTopics.length} topic{filteredTopics.length === 1 ? "" : "s"}
                {totalTopicPages > 1 ? (
                  <span className="text-[var(--cc-text-muted)]">
                    {" "}
                    · page {safeTopicPage} of {totalTopicPages}
                  </span>
                ) : null}
                <span className="text-[var(--cc-text-muted)]">
                  {selectedTopic ? ` · ${selectedTopic}` : " · pick a topic"}
                  {selectedTopicData ? ` · ${selectedSessionCount} questions` : ""}
                </span>
              </p>
            </div>
            <div className="inline-flex h-9 shrink-0 items-stretch rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 p-0.5">
              <button
                type="button"
                aria-label="Card view"
                onClick={() => setViewMode("card")}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg",
                  viewMode === "card" ? "bg-[var(--cc-accent)] text-white" : "text-[var(--cc-text-muted)]",
                )}
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode("list")}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg",
                  viewMode === "list" ? "bg-[var(--cc-accent)] text-white" : "text-[var(--cc-text-muted)]",
                )}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative h-10 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
            <input
              type="search"
              value={topicSearch}
              onChange={(event) => setTopicSearch(event.target.value)}
              placeholder="Search topics…"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 pl-10 pr-3 text-sm text-[var(--cc-text)] placeholder:text-[var(--cc-text-muted)] outline-none focus:border-[var(--cc-accent)]/40"
            />
          </div>
        </div>

        {!canStartPractice ? (
          <Alert className="border-0 bg-[var(--muted)]/30">
            <Lock className="h-4 w-4" style={{ color: accent }} />
            <AlertTitle>Practice requires Explorer+</AlertTitle>
            <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <span>Upgrade to unlock Practice Hub topics and sessions.</span>
              <Button
                size="sm"
                className="w-fit rounded-xl border-0 shadow-none hover:opacity-90"
                style={{ backgroundColor: roles.cta.fill, color: roles.cta.icon }}
                onClick={() => router.push(membershipHref)}
              >
                View plans
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {topics.length === 0 ? (
          <Alert className="border-0 bg-[var(--muted)]/30">
            <AlertCircle className="h-4 w-4" style={{ color: accent }} />
            <AlertTitle>No topics available</AlertTitle>
            <AlertDescription>Check back when your instructor publishes practice topics.</AlertDescription>
          </Alert>
        ) : null}

        {filteredTopics.length === 0 && topics.length > 0 ? (
          <p className="py-6 text-center text-sm text-[var(--cc-text-muted)]">
            No matching topics.{" "}
            <button
              className="underline"
              onClick={() => {
                setTopicSearch("")
                setFilter("All")
              }}
            >
              Clear filters
            </button>
          </p>
        ) : (
          <>
            <div
              className={cn(
                "min-h-0",
                viewMode === "card"
                  ? "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
                  : "flex flex-col gap-2",
              )}
            >
              {paginatedTopics.map((topic, index) => {
                const globalIndex = (safeTopicPage - 1) * topicsPerPage + index
                const unlocked = practiceTopicUnlockedCount(topic)
                const topicLocked = isPracticeTopicLocked(topic, canStartPractice)
                const poolComplete = unlocked > 0 && topic.completed >= unlocked
                const progressDenom = Math.max(1, unlocked)
                const isSelected = selectedTopic === topic.name && !topicLocked
                const Icon = topicLocked
                  ? Lock
                  : poolComplete
                    ? Award
                    : /array|pointer/i.test(topic.name)
                      ? Braces
                      : /matlab/i.test(topic.name)
                        ? ChartSpline
                        : /loop/i.test(topic.name)
                          ? Workflow
                          : /function/i.test(topic.name)
                            ? Network
                            : /c\+\+/i.test(topic.name)
                              ? Terminal
                              : BookOpen
                const [bg, ink] = [
                  ["#ede8ff", "#523ab1"],
                  ["#d2f5ec", "#056656"],
                  ["#ffedd1", "#943b12"],
                  ["#dfedff", "#23509e"],
                  ["#ffe1ef", "#952e62"],
                  ["#eef4c5", "#51660e"],
                ][globalIndex % 6]
                return (
                  <button
                    key={topic.name}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={topicLocked || generating}
                    onClick={() => setSelectedTopic(topic.name)}
                    className={cn(
                      "group flex min-w-0 gap-3 rounded-2xl border bg-[var(--card)] p-4 text-left shadow-sm motion-safe:transition enabled:hover:border-indigo-400 enabled:hover:shadow-md disabled:opacity-70",
                      viewMode === "card" ? "flex-col" : "items-center",
                      isSelected ? "border-indigo-500 ring-2 ring-indigo-500/30" : "border-[var(--border)]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex items-center justify-between gap-2",
                        viewMode === "card" && "w-full",
                      )}
                    >
                      <span
                        style={{ background: bg, color: ink }}
                        className="grid size-11 shrink-0 place-items-center rounded-xl motion-safe:transition motion-safe:group-hover:-rotate-6"
                      >
                        <Icon size={23} />
                      </span>
                      {viewMode === "card" && (
                        <span className="flex items-center gap-2 text-xs font-semibold">
                          {topicLocked
                            ? "Locked"
                            : poolComplete
                              ? "Completed"
                              : topic.completed
                                ? Math.round(topic.accuracy) + "% accuracy"
                                : "New"}
                          <span
                            className={cn(
                              "grid size-6 place-items-center rounded-full border",
                              isSelected
                                ? "border-[var(--cc-accent)] bg-[var(--cc-accent)] text-white"
                                : "border-[var(--border)]",
                            )}
                          >
                            {isSelected && <Check size={15} />}
                          </span>
                        </span>
                      )}
                    </span>
                    <span className="flex w-full min-w-0 flex-1 flex-col justify-between gap-3">
                      <strong className="text-base font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]">
                        {topic.name}
                      </strong>
                      <span className="grid gap-2 text-xs opacity-80">
                        <span className="flex justify-between gap-2">
                          {practiceTopicProgressLabel(topic)}{" "}
                          {viewMode === "list" && isSelected && <Check size={16} />}
                        </span>
                        <span className="h-1.5 overflow-hidden rounded-full bg-[var(--muted)]">
                          <span
                            className="block h-full rounded-full bg-teal-500"
                            style={{ width: Math.min(100, (100 * topic.completed) / progressDenom) + "%" }}
                          />
                        </span>
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            {filteredTopics.length > topicsPerPage ? (
              <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                <p className="text-center text-xs text-[var(--cc-text-muted)] sm:text-left">
                  Showing {(safeTopicPage - 1) * topicsPerPage + 1}–
                  {Math.min(safeTopicPage * topicsPerPage, filteredTopics.length)} of {filteredTopics.length}
                </p>
                <Pagination className="mx-0 w-auto justify-center sm:justify-end">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        onClick={(event) => {
                          event.preventDefault()
                          if (safeTopicPage > 1) setTopicPage(safeTopicPage - 1)
                        }}
                        className={safeTopicPage <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                        aria-disabled={safeTopicPage <= 1}
                      />
                    </PaginationItem>
                    {Array.from({ length: totalTopicPages }, (_, i) => i + 1).map((page) => (
                      <PaginationItem
                        key={page}
                        className={Math.abs(safeTopicPage - page) <= 2 ? "hidden sm:list-item" : "hidden"}
                      >
                        <PaginationLink
                          href="#"
                          onClick={(event) => {
                            event.preventDefault()
                            setTopicPage(page)
                          }}
                          isActive={safeTopicPage === page}
                          className="cursor-pointer"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    ))}
                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        onClick={(event) => {
                          event.preventDefault()
                          if (safeTopicPage < totalTopicPages) setTopicPage(safeTopicPage + 1)
                        }}
                        className={
                          safeTopicPage >= totalTopicPages
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                        aria-disabled={safeTopicPage >= totalTopicPages}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            ) : null}
          </>
        )}

        {startError && (
          <p role="alert" className="rounded-xl border border-rose-400/50 p-3 text-sm">
            {startError}
          </p>
        )}
        <section
          hidden={!filteredTopics.length}
          className="[&[hidden]]:hidden sticky bottom-1 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-lg sm:gap-4"
        >
          <div className="min-w-0 flex-[1_1_10rem]">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Flag className="shrink-0 text-indigo-500" size={16} />
              <span className="truncate">{selectedTopicData?.name || "Select a topic"}</span>
            </p>
            <p className="mt-1 text-xs opacity-75">
              {selectedPoolComplete
                ? "Review saved answers"
                : selectedTopicData
                  ? "Up to " + selectedSessionCount + " questions"
                  : "Choose a card to begin"}
            </p>
          </div>
          {selectedTopicData && !selectedPoolComplete && (
            <div className="order-last flex w-full flex-wrap gap-2 sm:order-none sm:w-auto">
              {allowFull && (
                <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
                  Session
                  <select
                    aria-label="Session length"
                    disabled={generating}
                    value={length}
                    onChange={(e) => setLength(Number(e.target.value))}
                    className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 pr-9 text-sm"
                  >
                    {[2, 5, 10, 0].map((n) => (
                      <option key={n} value={n}>
                        {n ? n + " questions" : "Full topic"}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
                Difficulty
                <select
                  aria-label="Difficulty"
                  disabled={generating}
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 pr-9 text-sm capitalize"
                >
                  {DIFFICULTIES.map((level) => (
                    <option key={level} value={level}>
                      {level.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {selectedTopicLocked ? (
            <Button
              onClick={() => router.push(membershipHref)}
              className="h-10 shrink-0 rounded-xl border-0 shadow-none hover:opacity-90"
              style={{ backgroundColor: roles.cta.fill, color: roles.cta.icon }}
            >
              <Lock className="mr-1.5 h-4 w-4" />
              Upgrade
            </Button>
          ) : (
            <Button
              onClick={() => void handleStartPractice()}
              disabled={generating || !selectedTopicData}
              className="h-10 shrink-0 rounded-xl border-0 shadow-none hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: roles.cta.fill, color: roles.cta.icon }}
            >
              {generating ? (
                <Zap className="mr-1.5 h-4 w-4 animate-pulse" />
              ) : (
                <Zap className="mr-1.5 h-4 w-4" />
              )}
              {generating ? "Generating…" : selectedPoolComplete ? "Review" : "Start"}
            </Button>
          )}
        </section>
      </div>
    </PracticeHubBrowseShell>
  )
}
