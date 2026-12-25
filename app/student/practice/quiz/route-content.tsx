"use client"

import { readClientScope } from "@/lib/data/scope"
import type { PracticeTask } from "@/lib/practice-task"
import { PracticeTaskInput } from "@/components/student/dashboard-v2/PracticeTaskInput"
import { PracticeFeedback } from "@/components/student/dashboard-v2/PracticeFeedback"
import { useQueryClient } from "@tanstack/react-query"
import { useRef, useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

import { ChevronLeft, ChevronRight, Lightbulb, ArrowLeft, Zap, Sparkles } from "lucide-react"
import { StudentHeader } from "@/components/student-header"
import { useToast } from "@/hooks/use-toast"
import { getStudentData, studentApiFetch } from "@/lib/auth"
import { getPracticePath } from "@/lib/student-dashboard-paths"
import { cn } from "@/lib/utils"
import dynamic from "next/dynamic"
const QuestionRenderer = dynamic(
  () => import("@/components/question-renderer").then((m) => m.QuestionRenderer),
  {
    loading: () => (
      <div
        role="status"
        aria-label="Preparing answer controls"
        className="h-32 animate-pulse rounded-xl bg-[var(--muted)]"
      />
    ),
  },
)
import { QuestionTextRenderer } from "@/components/question-text-renderer"
import { QuestionStemWithMedia } from "@/components/question-media-display"
const CoraAskDrawer = dynamic(() => import("@/components/cora/CoraAskDrawer").then((m) => m.CoraAskDrawer), {
  ssr: false,
})
import { canStudentAskCora } from "@/lib/cora/ask-cora-eligibility"
import { coraContextFromQuestion } from "@/lib/cora/question-context"
import { CORA_NAME } from "@/lib/cora/constants"
import { type PracticeAnswerReview } from "@/lib/practice-answer-review"
import { getStudentCourseIdFromSession } from "@/lib/student-session-ids"
import { getPracticeCompactLayoutPreference } from "@/lib/practice-hub-preferences"
import {
  DEFAULT_PRACTICE_HUB_POLICY,
  parsePracticeHubPolicy,
  type PracticeHubPolicy,
} from "@/lib/practice-hub-policy-settings"
import { circuitSubmissionHasRequiredUpload, parseCircuitSubmissionConfig } from "@/lib/circuit-submission"
import { allGuidedPartsVerified, parseGuidedMultiPartConfig } from "@/lib/guided-multi-part"
import {
  parseMultiPartStudentAnswer,
  getGradableSubquestions,
  parseSubquestions,
} from "@/lib/multi-part-question"
import { PracticeLoading } from "@/components/student/dashboard-v2/PracticeHero"
import { PracticeChoices } from "@/components/student/dashboard-v2/PracticeChoices"
import { questionSolutionUploadEnabled } from "@/lib/solution-upload"

import { readCoaching, restoredCoaching, rememberCoaching } from "@/lib/practice-coaching-cache"
import type { PracticeCoaching } from "@/lib/practice-coaching"

type Outcome = {
  coaching?: PracticeCoaching
  isCorrect: boolean
  xpEarned?: number
  feedback?: string
  score?: number
  pointsEarned?: number
  explanation?: string
  aiGraded?: boolean
  requiresManualReview?: boolean
  answeredAt?: string
  answerReview?: PracticeAnswerReview
}
interface Question {
  practiceTask?: PracticeTask
  id: number
  question_text: string
  question_type: string
  hint: string | null
  difficulty: string
  topic: string
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  option_e?: string
  option_f?: string
  correct_answer: string
  question_media?: unknown
  subquestions?: unknown
  solution_upload_config?: unknown
  alreadyAttempted?: boolean
  priorAnswer?: string | string[]
  priorIsCorrect?: boolean
  answerReview?: PracticeAnswerReview
}

const PRACTICE_CODE_QUESTION_TYPES = new Set([
  "code_write",
  "code_write_plot",
  "code_problem",
  "debug_code",
  "code_debug",
])

function isCodeQuestionType(type: string): boolean {
  return PRACTICE_CODE_QUESTION_TYPES.has(type.toLowerCase())
}

function isSelfContainedQuestionType(type: string): boolean {
  const t = type.toLowerCase()
  return t === "circuit_submission" || t === "multi_part" || isCodeQuestionType(t)
}

function questionTypeHint(type: string): string {
  const t = type.toLowerCase()
  if (t === "debug_code") return "Describe the bug and how to fix it"
  if (t === "select_all" || t === "multi_output") return "Select all that apply"
  if (t === "circuit_submission") return "Upload your worked solution"
  if (t === "multi_part") return "Answer each part below"
  if (isCodeQuestionType(t)) return "Write your solution in the editor, then submit"
  if (t === "code_reorder") return "Move the lines into the correct order"
  if (t === "scenario_match") return "Choose the best match"
  if (t === "trace_output" || t === "code_output") return "Enter the exact output"
  if (t === "code_explain") return "Explain your reasoning"
  if (t === "trace_logic" || t.startsWith("fill_")) return "Type your answer"
  return "Select one answer"
}

function unwrapPracticeCodeAnswer(raw: unknown): { code: string; plotImage: string | null } {
  if (typeof raw !== "string" || !raw.trim()) return { code: "", plotImage: null }
  const trimmed = raw.trim()
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as { code?: unknown; plotImage?: unknown }
      return {
        code: typeof parsed.code === "string" ? parsed.code : trimmed,
        plotImage: typeof parsed.plotImage === "string" ? parsed.plotImage : null,
      }
    } catch {
      /* not JSON */
    }
  }
  return { code: raw, plotImage: null }
}

export default function PracticeQuizPage({ embedded = false }: { embedded?: boolean }) {
  const practiceHref = embedded ? getPracticePath() : "/student/practice"
  const router = useRouter()
  const { toast } = useToast()

  const [studentId, setStudentId] = useState<number | null>(null)
  const [attemptId, setAttemptId] = useState<number | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string | string[]>>({})
  const [showHint, setShowHint] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Additional state for QuestionRenderer compatibility
  const [selectedAnswer, setSelectedAnswer] = useState<string>("")
  const [selectedMultiAnswers, setSelectedMultiAnswers] = useState<string[]>([])
  const [code, setCode] = useState("")
  const [uploadedPlot, setUploadedPlot] = useState<string | null>(null)
  const [showFeedback, setShowFeedback] = useState(false)
  const [isCorrect, setIsCorrect] = useState(false)
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false)
  const [partialCreditPoints, setPartialCreditPoints] = useState<number | null>(null)
  const [aiFeedback, setAiFeedback] = useState<Record<string, unknown> | null>(null)
  const [attemptCount, setAttemptCount] = useState<Record<number, number>>({})
  const [questionStartTime, setQuestionStartTime] = useState<Record<number, number>>({})
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<number>>(new Set())
  const [lockedQuestions, setLockedQuestions] = useState<Set<number>>(new Set())
  const [answerReviews, setAnswerReviews] = useState<Record<number, PracticeAnswerReview>>({})
  const [compactLayout] = useState(() =>
    typeof window !== "undefined" ? getPracticeCompactLayoutPreference() : true,
  )
  const [hubPolicy, setHubPolicy] = useState<PracticeHubPolicy>(DEFAULT_PRACTICE_HUB_POLICY)
  const [hydrating, setHydrating] = useState(true)
  const [coraDrawerOpen, setCoraDrawerOpen] = useState(false)
  const cache = useQueryClient()
  const [replay, setReplay] = useState("")
  const [recall, setRecall] = useState(false)
  const [replayError, setReplayError] = useState(false)
  const heading = useRef<HTMLElement>(null)
  useEffect(() => {
    setRecall(false)
    heading.current?.scrollIntoView({ block: "start" })
  }, [currentIndex])
  const notice = useRef<HTMLElement>(null)
  const [results, setResults] = useState<Record<number, Outcome>>({})
  const [restoreIssue, setRestoreIssue] = useState(false)
  const [submissionError, setSubmissionError] = useState("")
  const [reviewOnly, setReviewOnly] = useState(false)

  useEffect(() => {
    const studentData = getStudentData()
    if (!studentData || !studentData.databaseId) {
      router.push("/student/login")
      return
    }

    const dbId = Number.parseInt(studentData.databaseId)
    setStudentId(dbId)

    const courseId = getStudentCourseIdFromSession()
    let active = true
    const scope = readClientScope()
    const id = new URLSearchParams(location.search).get("review")
    if (id && /^\d+$/.test(id)) {
      setReplay(id)
      setReviewOnly(true)
      void cache
        .fetchQuery({
          queryKey: ["practice-replay", scope, id],
          staleTime: 30000,
          gcTime: 60000,
          retry: false,
          queryFn: async () => {
            const res = await studentApiFetch("/api/student/practice/results/" + id + "?review=1", {
              signal: AbortSignal.timeout(15000),
            })
            if (!res.ok) throw Error()
            return res.json()
          },
        })
        .then((data) => {
          if (!active) return
          if (!data.result?.completed_at || !data.answers?.length) throw Error()
          const rows: Question[] = []
          const grades: Record<number, Outcome> = {}
          const reviews: Record<number, PracticeAnswerReview> = {}
          const saved: Record<number, string | string[]> = {}
          const cached = readCoaching(id)
          for (const row of data.answers) {
            const key = Number(row.question_id)
            rows.push({ ...row, id: key, alreadyAttempted: true, priorIsCorrect: row.is_correct })
            grades[key] = {
              ...row,
              isCorrect: row.is_correct,
              coaching: restoredCoaching(cached[key], row.question_type, row.selected_answer),
            }
            if (row.answerReview) reviews[key] = row.answerReview
            saved[key] =
              typeof row.selected_answer === "string"
                ? row.selected_answer
                : Array.isArray(row.selected_answer)
                  ? row.selected_answer.join(" · ")
                  : row.selected_answer?.code || "Submitted work"
          }
          setQuestions(rows)
          setResults(grades)
          setAnswers(saved)
          setAnswerReviews(reviews)
          setAnsweredQuestions(new Set(rows.map((x) => x.id)))
          setLockedQuestions(new Set(rows.map((x) => x.id)))
          setHydrating(false)
        })
        .catch(() => {
          if (active) setReplayError(true)
        })
      return () => {
        active = false
      }
    }
    const address =
      "?studentId=" +
      dbId +
      "&session=" +
      encodeURIComponent(studentData.section || "") +
      (courseId ? "&courseId=" + courseId : "")
    void cache
      .fetchQuery({
        queryKey: ["practice-config", scope, address],
        staleTime: 60000,
        retry: 1,
        queryFn: async () => {
          const r = await studentApiFetch("/api/practice/config" + address, {
            signal: AbortSignal.timeout(12000),
          })
          if (!r.ok) throw Error()
          return r.json()
        },
      })
      .then((data) => {
        if (!active) return
        const s = data.policy?.scoring
        const ux = data.policy?.ux
        if (s) {
          setHubPolicy(
            parsePracticeHubPolicy({
              ...DEFAULT_PRACTICE_HUB_POLICY,
              points_easy: s.pointsEasy,
              points_medium: s.pointsMedium,
              points_hard: s.pointsHard,
              speed_bonus_max: s.speedBonusMax,
              speed_bonus_window_ms: s.speedBonusWindowMs,
              first_attempt_bonus: s.firstAttemptBonus,
              xp_multiplier: s.xpMultiplier,
              allow_hints: ux?.allowHints ?? DEFAULT_PRACTICE_HUB_POLICY.allow_hints,
              max_attempts_per_question:
                ux?.maxAttemptsPerQuestion ?? DEFAULT_PRACTICE_HUB_POLICY.max_attempts_per_question,
              show_explanations_after_wrong:
                ux?.showExplanationsAfterWrong ?? DEFAULT_PRACTICE_HUB_POLICY.show_explanations_after_wrong,
            }),
          )
        }
      })
      .catch(() => {})

    const storedAttemptId = sessionStorage.getItem("practiceAttemptId")
    const storedReviewOnly = sessionStorage.getItem("practiceReviewOnly") === "1"
    const storedQuestions =
      sessionStorage.getItem("practiceQuestions") ??
      (storedAttemptId ? sessionStorage.getItem(`practiceQuestions:${storedAttemptId}`) : null)

    if (!storedQuestions || (!storedAttemptId && !storedReviewOnly)) {
      setHydrating(false)
      toast({
        title: "No practice session found",
        description: "Please start a new practice session",
        variant: "destructive",
      })
      router.push(practiceHref)
      return
    }

    if (storedAttemptId && storedAttemptId !== "0") {
      setAttemptId(Number.parseInt(storedAttemptId))
    }
    setReviewOnly(storedReviewOnly)
    try {
      const parsedQuestions = JSON.parse(storedQuestions) as Question[]
      for (const question of parsedQuestions) {
        if (
          Array.isArray(question.priorAnswer) &&
          (question.practiceTask || (question.question_type === "multi_output" && !question.option_a))
        )
          question.priorAnswer = question.practiceTask
            ? JSON.stringify(question.priorAnswer)
            : question.priorAnswer.join("\n")
      }
      if (!parsedQuestions.length) throw Error()
      setQuestions(parsedQuestions)
      const restoredAnswers: Record<number, string | string[]> = {}
      const restoredAnswered = new Set<number>()
      const restoredLocked = new Set<number>()
      const restoredReviews: Record<number, PracticeAnswerReview> = {}
      for (const q of parsedQuestions) {
        if (!q.alreadyAttempted && !q.answerReview) continue
        restoredAnswered.add(q.id)
        restoredLocked.add(q.id)
        if (q.priorAnswer != null) restoredAnswers[q.id] = q.priorAnswer
        if (q.answerReview) restoredReviews[q.id] = q.answerReview
      }
      if (restoredAnswered.size > 0) {
        setAnswers(restoredAnswers)
        setAnsweredQuestions(restoredAnswered)
        setLockedQuestions(restoredLocked)
        setAnswerReviews(restoredReviews)
      }

      if (storedReviewOnly || !storedAttemptId || storedAttemptId === "0") {
        setHydrating(false)
        return
      }

      void cache
        .fetchQuery({
          queryKey: ["practice-state", scope, storedAttemptId],
          staleTime: 3000,
          gcTime: 15000,
          retry: false,
          queryFn: async () => {
            const response = await studentApiFetch(`/api/practice/attempt/${storedAttemptId}/state`, {
              signal: AbortSignal.timeout(15000),
            })
            if (!response.ok) throw Error()
            return response.json()
          },
        })
        .then((data) => {
          if (!active) return
          if (data.completedAt) {
            router.replace("/student/practice/results/" + storedAttemptId)
            return
          }
          const outcomes: Record<number, Outcome> = {}
          const cached = readCoaching(storedAttemptId)
          for (const row of data.answers) {
            restoredAnswers[row.questionId] =
              typeof row.studentAnswer === "object" &&
              (!Array.isArray(row.studentAnswer) ||
                ["scenario_match", "code_reorder"].includes(row.questionType))
                ? JSON.stringify(row.studentAnswer)
                : row.studentAnswer
            restoredAnswered.add(row.questionId)
            restoredLocked.add(row.questionId)
            if (
              row.questionType === "multi_output" &&
              Array.isArray(row.studentAnswer) &&
              !parsedQuestions.find((q) => q.id === row.questionId)?.option_a
            )
              restoredAnswers[row.questionId] = row.studentAnswer.join("\n")
            if (row.answerReview) restoredReviews[row.questionId] = row.answerReview
            outcomes[row.questionId] = {
              ...row,
              coaching: restoredCoaching(cached[row.questionId], row.questionType, row.studentAnswer),
            }
          }
          setAnswers({ ...restoredAnswers })
          setAnsweredQuestions(new Set(restoredAnswered))
          setLockedQuestions(new Set(restoredLocked))
          setAnswerReviews({ ...restoredReviews })
          setResults(outcomes)
        })
        .catch(() => {
          if (active) setRestoreIssue(true)
        })
        .finally(() => {
          if (active) setHydrating(false)
        })
      return () => {
        active = false
      }
    } catch {
      toast({
        title: "Could not load practice session",
        description: "Please start a new practice session",
        variant: "destructive",
      })
      router.push(practiceHref)
    }
  }, [router, toast, practiceHref, cache])

  // Draft edits must not reset the code editor on every keystroke.
  const drafts = useRef(answers)
  useEffect(() => {
    drafts.current = answers
  }, [answers])
  // Sync QuestionRenderer state when currentIndex changes
  useEffect(() => {
    if (questions.length > 0 && currentIndex < questions.length) {
      const currentQuestion = questions[currentIndex]
      const savedAnswer = drafts.current[currentQuestion.id]

      // Track question start time (once per visit)
      setQuestionStartTime((prev) => ({
        ...prev,
        [currentQuestion.id]: prev[currentQuestion.id] ?? Date.now(),
      }))

      if (typeof savedAnswer === "string") {
        setSelectedAnswer(savedAnswer)
        setSelectedMultiAnswers([])
        if (isCodeQuestionType(currentQuestion.question_type)) {
          const unwrapped = unwrapPracticeCodeAnswer(savedAnswer)
          setCode(unwrapped.code)
          setUploadedPlot(unwrapped.plotImage)
        } else {
          setCode("")
          setUploadedPlot(null)
        }
      } else if (Array.isArray(savedAnswer)) {
        setSelectedMultiAnswers(savedAnswer)
        setSelectedAnswer("")
        setCode("")
        setUploadedPlot(null)
      } else {
        setSelectedAnswer("")
        setSelectedMultiAnswers([])
        setCode("")
        setUploadedPlot(null)
      }

      const review = answerReviews[currentQuestion.id],
        saved = results[currentQuestion.id]
      setShowFeedback(!!review || !!saved || !!currentQuestion.alreadyAttempted)
      setIsCorrect(saved?.isCorrect ?? review?.isCorrect ?? currentQuestion.priorIsCorrect ?? false)
      setPartialCreditPoints(saved?.pointsEarned ?? review?.pointsEarned ?? null)
      setAiFeedback(saved?.aiGraded ? saved : null)
    }
  }, [currentIndex, questions, answerReviews, results])
  useEffect(() => {
    setSubmissionError("")
    setShowHint(false)
  }, [currentIndex])
  const busy = isSubmittingAnswer || submitting || hydrating
  const missing = questions.findIndex((item) => !answeredQuestions.has(item.id))
  const outcome = results[questions[currentIndex]?.id]
  const explanation = outcome?.explanation || answerReviews[questions[currentIndex]?.id]?.explanation

  const sessionXP = Object.values(results).reduce((sum, row) => sum + Number(row.xpEarned || 0), 0)
  const currentQuestion = questions[currentIndex]
  const review = answerReviews[currentQuestion?.id]
  const canAskCoraOnCurrentQuestion = canStudentAskCora(currentQuestion?.question_type, {
    subquestionTypes: parseSubquestions(currentQuestion?.subquestions).map((sq) => sq.type),
  })

  useEffect(() => {
    if (!canAskCoraOnCurrentQuestion) setCoraDrawerOpen(false)
  }, [canAskCoraOnCurrentQuestion, currentQuestion?.id])

  const coraStudentWork = useMemo(() => {
    if (!currentQuestion) return ""
    const qType = currentQuestion.question_type.toLowerCase()
    if (qType === "code_write" || qType === "code_write_plot") return code
    if (qType === "select_all" || qType === "multi_output") {
      return selectedMultiAnswers.length > 0 ? selectedMultiAnswers.join(", ") : ""
    }
    const saved = answers[currentQuestion.id]
    if (Array.isArray(saved)) return saved.join(", ")
    return selectedAnswer || (typeof saved === "string" ? saved : "")
  }, [answers, code, currentQuestion, selectedAnswer, selectedMultiAnswers])

  const handleAnswer = (value: string | string[]) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: value,
    }))

    if (typeof value === "string") {
      setSelectedAnswer(value)
      setSelectedMultiAnswers([])
    } else {
      setSelectedMultiAnswers(value)
      setSelectedAnswer("")
    }
  }

  const handleAnswerSelect = (answer: string) => {
    handleAnswer(answer)
  }

  const handleMultiAnswerToggle = (option: string) => {
    const current = Array.isArray(answers[currentQuestion.id])
      ? (answers[currentQuestion.id] as string[])
      : []

    const newAnswers = current.includes(option) ? current.filter((a) => a !== option) : [...current, option]

    handleAnswer(newAnswers)
  }

  const handleCodeChange = (value: string | undefined) => {
    if (value === undefined || !currentQuestion) return
    setCode(value)
    const next =
      currentQuestion.question_type.toLowerCase() === "code_write_plot"
        ? JSON.stringify({ code: value, plotImage: uploadedPlot || undefined })
        : value
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: next }))
  }

  const submitAnswer = async () => {
    if (!currentQuestion || isSubmittingAnswer) return
    if (reviewOnly || currentQuestion.alreadyAttempted || lockedQuestions.has(currentQuestion.id)) {
      toast({
        title: "Already attempted",
        description: "This question is locked. Review your previous answer below.",
      })
      return
    }

    const qType = currentQuestion.question_type.toLowerCase()
    let answerToSubmit: string | string[] =
      qType === "select_all" || qType === "multi_output" ? selectedMultiAnswers : selectedAnswer || code

    if (qType === "multi_output" && !currentQuestion.option_a)
      answerToSubmit = selectedAnswer
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
    if (qType === "debug_code" || qType === "code_explain") answerToSubmit = selectedAnswer.trim()
    else if (isCodeQuestionType(qType)) {
      const written = (code || unwrapPracticeCodeAnswer(answers[currentQuestion.id]).code).trim()
      if (!written) {
        toast({
          title: "No code entered",
          description: "Write your solution in the editor before submitting.",
          variant: "destructive",
        })
        return
      }
      answerToSubmit =
        qType === "code_write_plot"
          ? JSON.stringify({ code: written, plotImage: uploadedPlot || undefined })
          : written
    } else if (qType === "circuit_submission") {
      const raw = selectedAnswer || String(answers[currentQuestion.id] ?? "")
      const cfg = parseCircuitSubmissionConfig(currentQuestion.solution_upload_config)
      if (!circuitSubmissionHasRequiredUpload(raw, cfg)) {
        toast({
          title: "No solution uploaded",
          description: "Attach at least one file before submitting.",
          variant: "destructive",
        })
        return
      }
      answerToSubmit = raw
    } else if (qType === "multi_part") {
      const raw = selectedAnswer || String(answers[currentQuestion.id] ?? "")
      if (!raw || raw === "{}") {
        toast({
          title: "Incomplete answer",
          description: "Answer the parts below before submitting.",
          variant: "destructive",
        })
        return
      }
      const guided = parseGuidedMultiPartConfig(currentQuestion.solution_upload_config)
      if (guided.enabled) {
        const subs = getGradableSubquestions(currentQuestion.subquestions)
        const parsed = parseMultiPartStudentAnswer(raw, subs)
        if (!allGuidedPartsVerified(currentQuestion.subquestions, parsed.guided_verified, guided)) {
          toast({
            title: "Finish the guided steps",
            description: "Check each step in order before submitting the full question.",
            variant: "destructive",
          })
          return
        }
      }
      answerToSubmit = raw
    } else if (!answerToSubmit || (Array.isArray(answerToSubmit) && answerToSubmit.length === 0)) {
      toast({
        title: "No answer selected",
        description: "Please select an answer before submitting.",
        variant: "destructive",
      })
      return
    }

    // The verifier accepts stable choice letters. Text like "A loop" is ambiguous.
    setSubmissionError("")
    setIsSubmittingAnswer(true)
    const newAttemptCount = (attemptCount[currentQuestion.id] || 0) + 1

    if (hubPolicy.max_attempts_per_question > 0 && newAttemptCount > hubPolicy.max_attempts_per_question) {
      toast({
        title: "Attempt limit reached",
        description: `You can try this question up to ${hubPolicy.max_attempts_per_question} time(s) per session.`,
        variant: "destructive",
      })
      setIsSubmittingAnswer(false)
      return
    }

    // Calculate response time
    const startTime = questionStartTime[currentQuestion.id] || Date.now()
    const responseTime = Date.now() - startTime

    try {
      const isLongEvalType =
        currentQuestion.question_type === "circuit_submission" ||
        currentQuestion.question_type === "multi_part" ||
        currentQuestion.question_type === "code_explain" ||
        isCodeQuestionType(currentQuestion.question_type)

      const response = await studentApiFetch("/api/practice/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          questionId: currentQuestion.id,
          answer: answerToSubmit,
          questionType: currentQuestion.question_type,
          attemptId,
          responseTimeMs: Math.round(responseTime),

          difficulty: currentQuestion.difficulty,
          plotImage: qType === "code_write_plot" ? uploadedPlot : undefined,
        }),
        signal: AbortSignal.timeout(isLongEvalType ? 180000 : 30000),
      })

      const evalData = await response.json()
      if (!response.ok && !evalData.alreadyAttempted)
        throw Error(evalData.error || "Your answer could not be checked. Please retry.")
      if (typeof evalData.isCorrect !== "boolean") throw Error("No grade returned. Please retry.")
      const id = currentQuestion.id
      if (evalData.priorAnswer != null) {
        const restored =
          Array.isArray(evalData.priorAnswer) && currentQuestion.practiceTask
            ? JSON.stringify(evalData.priorAnswer)
            : evalData.priorAnswer
        setAnswers((prev) => ({ ...prev, [id]: restored }))
      }
      setAttemptCount((prev) => ({ ...prev, [id]: newAttemptCount }))
      setAnsweredQuestions((prev) => new Set(prev).add(id))
      setLockedQuestions((prev) => new Set(prev).add(id))
      const coaching =
        evalData.aiGraded || evalData.requiresManualReview || evalData.multiPartMcqGraded
          ? rememberCoaching(attemptId, id, evalData)
          : undefined
      setResults((prev) => ({ ...prev, [id]: { ...evalData, coaching } }))
      if (evalData.answerReview) setAnswerReviews((prev) => ({ ...prev, [id]: evalData.answerReview }))
      setShowFeedback(true)
      setIsCorrect(evalData.isCorrect)
      cache.removeQueries({ queryKey: ["practice-replay", readClientScope(), String(attemptId)] })
      cache.removeQueries({ queryKey: ["practice-state", readClientScope(), String(attemptId)] })
      void cache.invalidateQueries({ queryKey: ["practice-topics"] })
      requestAnimationFrame(() => {
        notice.current?.focus({ preventScroll: true })
        notice.current?.scrollIntoView({ block: "nearest" })
      })
    } catch (error) {
      setSubmissionError(
        error instanceof Error && error.name === "Error"
          ? error.message
          : "Couldn’t confirm your answer. Check your connection and retry.",
      )
    } finally {
      setIsSubmittingAnswer(false)
    }
  }

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1)
      setShowHint(false)
      setShowFeedback(false)
      setIsCorrect(false)
      setIsSubmittingAnswer(false)
      setAiFeedback(null)
      // Sync QuestionRenderer state
      const nextQuestion = questions[currentIndex + 1]
      if (nextQuestion) {
        const savedAnswer = answers[nextQuestion.id]
        if (typeof savedAnswer === "string") {
          setSelectedAnswer(savedAnswer)
          setSelectedMultiAnswers([])
        } else if (Array.isArray(savedAnswer)) {
          setSelectedMultiAnswers(savedAnswer)
          setSelectedAnswer("")
        } else {
          setSelectedAnswer("")
          setSelectedMultiAnswers([])
        }
      }
    }
  }

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1)
      setShowHint(false)
      setShowFeedback(false)
      setIsCorrect(false)
      setIsSubmittingAnswer(false)
      setAiFeedback(null)
      // Sync QuestionRenderer state
      const prevQuestion = questions[currentIndex - 1]
      if (prevQuestion) {
        const savedAnswer = answers[prevQuestion.id]
        if (typeof savedAnswer === "string") {
          setSelectedAnswer(savedAnswer)
          setSelectedMultiAnswers([])
        } else if (Array.isArray(savedAnswer)) {
          setSelectedMultiAnswers(savedAnswer)
          setSelectedAnswer("")
        } else {
          setSelectedAnswer("")
          setSelectedMultiAnswers([])
        }
      }
    }
  }

  const handleSubmit = async () => {
    if (replay) {
      router.push("/student/practice/results/" + replay)
      return
    }
    if (reviewOnly || !attemptId) {
      sessionStorage.removeItem("practiceAttemptId")
      sessionStorage.removeItem("practiceQuestions")
      sessionStorage.removeItem("practiceReviewOnly")
      router.push(practiceHref)
      return
    }
    if (answeredQuestions.size === 0) {
      toast({
        title: "No answers submitted",
        description: "Submit at least one answer before completing practice.",
        variant: "destructive",
      })
      return
    }

    setSubmitting(true)

    try {
      const response = await studentApiFetch("/api/student/practice/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-student-id": studentId?.toString() || "",
        },
        body: JSON.stringify({
          attemptId,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to submit practice")
      }

      const result = await response.json()

      toast({
        title: "🎯 Practice Complete!",
        description: Object.values(results).some((x) => x.coaching?.pending)
          ? "Your work was saved. Some answers are awaiting instructor review."
          : `You scored ${result.score}% (${result.correctCount}/${result.totalQuestions})`,
      })

      cache.removeQueries({ queryKey: ["practice-replay", readClientScope(), String(attemptId)] })
      cache.removeQueries({ queryKey: ["practice-state", readClientScope(), String(attemptId)] })
      void cache.invalidateQueries({ queryKey: ["practice-topics"] })
      // Clear session storage
      sessionStorage.removeItem("practiceAttemptId")
      sessionStorage.removeItem("practiceQuestions")
      sessionStorage.removeItem("practiceReviewOnly")

      // Redirect to practice hub with success message
      router.push(`/student/practice/results/${attemptId}`)
    } catch (error) {
      console.error("Failed to submit practice:", error)
      toast({
        title: "Submission failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (replayError)
    return (
      <div role="alert" className="p-6">
        This round could not be loaded.{" "}
        <button className="underline" onClick={() => location.reload()}>
          Retry
        </button>{" "}
        · <button onClick={() => router.push(practiceHref)}>Back to Hub</button>
      </div>
    )
  if (!currentQuestion || hydrating) return <PracticeLoading />
  const multi = ["multi_output", "select_all"].includes(currentQuestion.question_type)
  const freeOutputs = currentQuestion.question_type === "multi_output" && !currentQuestion.option_a && !replay
  const objective = multi || ["mcq", "true_false", "multiple_choice"].includes(currentQuestion.question_type)
  const choices = review?.options.length
    ? review.options.map((o) => o.text)
    : [
        currentQuestion.option_a || (currentQuestion.question_type === "true_false" ? "True" : ""),
        currentQuestion.option_b || (currentQuestion.question_type === "true_false" ? "False" : ""),
        currentQuestion.option_c,
        currentQuestion.option_d,
        currentQuestion.option_e || "",
        currentQuestion.option_f || "",
      ]
  const selfContained = isSelfContainedQuestionType(currentQuestion.question_type)
  /** circuit_submission renders its diagram inside submission fields (same as quiz taker). */
  const showStemWithMedia = currentQuestion.question_type.toLowerCase() !== "circuit_submission"

  return (
    <div
      className={cn(
        embedded || compactLayout
          ? "text-slate-900 dark:text-slate-100"
          : "min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100",
      )}
    >
      {/* Glass Header */}
      {!embedded && <StudentHeader />}

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row md:items-stretch",
          coraDrawerOpen && canAskCoraOnCurrentQuestion && "md:max-w-none",
        )}
      >
        <main
          className={cn(
            "relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-4",
            coraDrawerOpen && canAskCoraOnCurrentQuestion
              ? "container mx-auto max-w-4xl md:max-w-none md:px-5"
              : "container mx-auto max-w-4xl",
            embedded ? "py-4 sm:py-6 min-h-[420px]" : "py-6 sm:py-8",
          )}
        >
          <div className="mb-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                className="inline-flex min-h-10 items-center gap-2 text-sm font-medium"
                disabled={isSubmittingAnswer || submitting}
                onClick={() => router.push(practiceHref)}
              >
                <ArrowLeft size={16} />
                Back to Hub
              </button>
              <span className="text-sm font-medium">
                {reviewOnly
                  ? "Review mode"
                  : answeredQuestions.size + " of " + questions.length + " answered"}
              </span>
            </div>
            <section
              ref={heading}
              className="scroll-mt-24 rounded-2xl bg-[#191938] p-4 text-white shadow-sm sm:p-6 [background-image:radial-gradient(#ffffff10_1px,transparent_1px)] [background-size:16px_16px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#91ebd6]">
                    Question {currentIndex + 1} of {questions.length}
                  </p>
                  <h1 className="mt-1 text-xl font-bold tracking-tight [overflow-wrap:anywhere]">
                    {currentQuestion.topic}
                  </h1>
                </div>
                {!reviewOnly && (
                  <span className="flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-[#ffda87]">
                    <Zap size={16} />
                    {sessionXP} XP
                  </span>
                )}
              </div>
              <div
                className="mt-4 flex max-h-24 flex-wrap gap-2 overflow-y-auto p-0.5"
                aria-label="Questions"
              >
                {questions.map((question, index) => {
                  const done = answeredQuestions.has(question.id),
                    pending = results[question.id]?.coaching?.pending,
                    correct = results[question.id]?.isCorrect ?? question.priorIsCorrect
                  return (
                    <button
                      key={question.id}
                      type="button"
                      disabled={isSubmittingAnswer || submitting}
                      aria-current={index === currentIndex ? "step" : undefined}
                      aria-label={
                        "Question " +
                        (index + 1) +
                        (done
                          ? pending
                            ? ", awaiting review"
                            : correct
                              ? ", correct"
                              : ", review"
                          : ", unanswered")
                      }
                      onClick={() => {
                        setCurrentIndex(index)
                        setShowHint(false)
                      }}
                      className={cn(
                        "relative grid size-10 place-items-center rounded-xl border text-sm font-bold",
                        index === currentIndex
                          ? "border-[#dcd8ff] bg-[#edeaff] text-[#201b54]"
                          : done
                            ? correct
                              ? "border-teal-300/40 bg-teal-300/15 text-[#94ebdb]"
                              : "border-amber-300/40 bg-amber-300/15 text-[#ffde97]"
                            : "border-white/15 bg-white/5 hover:bg-white/15",
                      )}
                    >
                      {index + 1}
                      {done && (
                        <span aria-hidden className="absolute right-0.5 top-0.5 text-[10px]">
                          {pending ? "…" : correct ? "✓" : "!"}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#77dfca] motion-safe:transition-all"
                  style={{ width: (100 * answeredQuestions.size) / questions.length + "%" }}
                />
              </div>
            </section>
          </div>
          {restoreIssue && (
            <div role="alert" className="mb-3 rounded-xl border border-amber-400 p-3 text-sm">
              Couldn’t restore saved answers.{" "}
              <button className="underline" onClick={() => location.reload()}>
                Retry
              </button>
            </div>
          )}
          {/* Question Card */}
          <Card className="rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--cc-text)] shadow-sm max-sm:[&>div]:px-3">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-[1_1_15rem] [overflow-wrap:anywhere]">
                  <div className="mb-4">
                    {showStemWithMedia ? (
                      <QuestionStemWithMedia question={currentQuestion}>
                        <QuestionTextRenderer
                          text={currentQuestion.question_text}
                          className="text-lg font-semibold leading-relaxed tracking-tight sm:text-[22px] sm:leading-8"
                        />
                      </QuestionStemWithMedia>
                    ) : (
                      <CardTitle className="text-lg sm:text-xl text-slate-900 dark:text-slate-100">
                        {currentQuestion.hint?.trim() || currentQuestion.topic}
                      </CardTitle>
                    )}
                  </div>
                  <CardDescription className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                    <span className="rounded-lg bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold capitalize text-indigo-800 dark:text-indigo-200">
                      {currentQuestion.difficulty?.replaceAll("_", " ")}
                    </span>
                    {replay
                      ? "Saved response"
                      : freeOutputs
                        ? "Enter one possible output per line"
                        : questionTypeHint(currentQuestion.question_type)}
                  </CardDescription>
                </div>
                {hubPolicy.allow_hints && currentQuestion.hint && !selfContained && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-expanded={showHint}
                    onClick={() => setShowHint(!showHint)}
                    className={cn(
                      "ml-4 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800",
                      showHint && "bg-yellow-100/60 dark:bg-amber-950/50",
                    )}
                  >
                    <Lightbulb className={cn("h-4 w-4", showHint && "text-yellow-500")} />
                    {showHint ? "Hide hint" : "Hint"}
                  </Button>
                )}
              </div>

              {hubPolicy.allow_hints && showHint && currentQuestion.hint && !selfContained && (
                <div className="mt-4 p-3 border border-yellow-200 dark:border-amber-700/50 bg-yellow-50 dark:bg-amber-950/30 rounded-lg">
                  <p className="text-sm text-yellow-900 dark:text-amber-100">
                    💡 <strong>Hint:</strong> {currentQuestion.hint}
                  </p>
                </div>
              )}

              {canAskCoraOnCurrentQuestion ? (
                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    variant={coraDrawerOpen ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCoraDrawerOpen((open) => !open)}
                    className={cn(
                      "gap-1.5 rounded-full",
                      coraDrawerOpen
                        ? "border-0 bg-[var(--cc-accent)] text-white hover:opacity-90"
                        : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700",
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {coraDrawerOpen ? `Hide ${CORA_NAME}` : `Ask ${CORA_NAME}`}
                  </Button>
                </div>
              ) : null}
            </CardHeader>

            <CardContent className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
              {recall ? (
                <div className="space-y-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-5 text-center">
                  <h2 className="text-lg font-bold">Can you explain it from memory?</h2>
                  <p className="text-sm">
                    Say the answer and the reason aloud. This check won’t change your score.
                  </p>
                  <button
                    onClick={() => setRecall(false)}
                    className="min-h-11 rounded-xl bg-indigo-600 px-5 font-semibold text-white"
                  >
                    Reveal answer
                  </button>
                </div>
              ) : freeOutputs ? (
                <textarea
                  value={selectedAnswer}
                  disabled={busy || lockedQuestions.has(currentQuestion.id)}
                  onChange={(e) => handleAnswerSelect(e.target.value)}
                  aria-label="Possible outputs"
                  rows={4}
                  placeholder="One output per line"
                  className="w-full rounded-xl border bg-[var(--card)] p-4 font-mono text-base"
                />
              ) : objective &&
                (!replay || review?.options.length) &&
                !questionSolutionUploadEnabled(currentQuestion) ? (
                <PracticeChoices
                  key={currentQuestion.id}
                  choices={choices}
                  multi={multi}
                  selected={multi ? selectedMultiAnswers : [selectedAnswer]}
                  disabled={busy || reviewOnly || lockedQuestions.has(currentQuestion.id)}
                  review={review}
                  onPick={multi ? handleMultiAnswerToggle : handleAnswerSelect}
                />
              ) : replay ? (
                <p className="rounded-xl bg-[var(--muted)] p-4 whitespace-pre-wrap">
                  {String(answers[currentQuestion.id] ?? "").startsWith("{")
                    ? "Submitted work"
                    : answers[currentQuestion.id]}
                </p>
              ) : currentQuestion.practiceTask ? (
                <PracticeTaskInput
                  key={currentQuestion.id}
                  task={currentQuestion.practiceTask}
                  disabled={busy || lockedQuestions.has(currentQuestion.id)}
                  answer={selectedAnswer}
                  change={handleAnswerSelect}
                />
              ) : (
                <QuestionRenderer
                  key={currentQuestion.id}
                  practiceInlineFeedback
                  requireFullscreen={false}
                  question={{
                    ...currentQuestion,
                    hint: currentQuestion.hint || undefined,
                  }}
                  selectedAnswer={selectedAnswer}
                  selectedMultiAnswers={selectedMultiAnswers}
                  code={code}
                  showFeedback={showFeedback}
                  isSubmittingAnswer={isSubmittingAnswer}
                  isCorrect={isCorrect}
                  partialCreditPoints={partialCreditPoints}
                  aiFeedback={outcome?.coaching ? undefined : (aiFeedback ?? undefined)}
                  onAnswerChange={handleAnswerSelect}
                  onMultiAnswerToggle={handleMultiAnswerToggle}
                  onCodeChange={handleCodeChange}
                  uploadedPlot={uploadedPlot}
                  onPlotUpload={(_file, base64) => {
                    setUploadedPlot(base64)
                    if (currentQuestion) {
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: JSON.stringify({
                          code: code || unwrapPracticeCodeAnswer(prev[currentQuestion.id]).code,
                          plotImage: base64,
                        }),
                      }))
                    }
                  }}
                  onPlotRemove={() => {
                    setUploadedPlot(null)
                    if (currentQuestion) {
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: code || unwrapPracticeCodeAnswer(prev[currentQuestion.id]).code,
                      }))
                    }
                  }}
                  isPreviewMode={false}
                  isLocked={lockedQuestions.has(currentQuestion.id)}
                  attemptId={attemptId}
                  studentDatabaseId={studentId}
                  answerReview={answerReviews[currentQuestion.id] ?? null}
                />
              )}
              {submissionError && (
                <p role="alert" className="rounded-xl border border-red-400 p-3 text-sm">
                  {submissionError}
                </p>
              )}
              {isSubmittingAnswer && (
                <p
                  role="status"
                  className="rounded-xl bg-[var(--muted)] p-4 text-sm motion-safe:animate-pulse"
                >
                  Checking your answer…
                </p>
              )}
              {!recall && showFeedback && lockedQuestions.has(currentQuestion.id) && (
                <section
                  ref={notice}
                  role="status"
                  tabIndex={-1}
                  className="scroll-m-16 outline-none [overflow-wrap:anywhere]"
                >
                  <PracticeFeedback
                    correct={isCorrect}
                    review={review}
                    explanation={explanation}
                    feedback={outcome?.aiGraded || review ? undefined : outcome?.feedback}
                    response={
                      review?.solution && !currentQuestion.practiceTask && !replay
                        ? selectedAnswer
                        : undefined
                    }
                    xp={outcome?.xpEarned}
                    score={outcome?.score ?? review?.score}
                    coaching={outcome?.coaching}
                    pending={outcome?.coaching?.pending ?? outcome?.requiresManualReview}
                    time={outcome?.answeredAt}
                    onRecall={() => {
                      setRecall(true)
                      setShowHint(false)
                      heading.current?.scrollIntoView({ block: "start" })
                    }}
                  />
                </section>
              )}
            </CardContent>
            <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] p-3">
              <button
                aria-label="Previous question"
                disabled={busy || currentIndex === 0}
                className="grid size-11 place-items-center rounded-xl border border-[var(--border)] disabled:opacity-40"
                onClick={handlePrevious}
              >
                <ChevronLeft size={18} />
              </button>
              {!lockedQuestions.has(currentQuestion.id) && !reviewOnly && (
                <button
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  onClick={submitAnswer}
                  disabled={busy || restoreIssue || (!answers[currentQuestion.id]?.length && !selfContained)}
                >
                  {isSubmittingAnswer ? "Checking…" : "Check answer"}
                </button>
              )}
              {currentIndex < questions.length - 1 ? (
                <button
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-3 text-sm font-semibold",
                    lockedQuestions.has(currentQuestion.id)
                      ? "bg-indigo-600 text-white"
                      : "border border-[var(--border)]",
                  )}
                  disabled={busy}
                  onClick={handleNext}
                >
                  {lockedQuestions.has(currentQuestion.id) ? "Next question" : "Skip"}
                  <ChevronRight size={16} />
                </button>
              ) : null}
              {currentIndex === questions.length - 1 &&
                (!reviewOnly && missing >= 0 ? (
                  missing === currentIndex ? null : (
                    <button
                      className="min-h-11 rounded-xl border px-3 text-sm font-medium"
                      disabled={busy}
                      onClick={() => {
                        setCurrentIndex(missing)
                        setShowHint(false)
                      }}
                    >
                      {missing === currentIndex ? "Answer to finish" : "Go to unanswered"}
                    </button>
                  )
                ) : (
                  <button
                    className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white"
                    onClick={handleSubmit}
                    disabled={busy || restoreIssue}
                  >
                    {submitting
                      ? "Saving…"
                      : replay
                        ? "Back to results"
                        : reviewOnly
                          ? "Back to Practice Hub"
                          : "Finish & see results"}
                  </button>
                ))}
            </CardFooter>
          </Card>
        </main>

        {coraDrawerOpen && currentQuestion && studentId && canAskCoraOnCurrentQuestion ? (
          <CoraAskDrawer
            variant="panel"
            open={coraDrawerOpen}
            onClose={() => setCoraDrawerOpen(false)}
            studentId={String(studentId)}
            title={`Ask ${CORA_NAME}`}
            subtitle={`Practice · ${currentQuestion.topic || currentQuestion.question_type}`}
            problem={coraContextFromQuestion({
              source: "practice_hub",
              questionText: currentQuestion.question_text,
              title: currentQuestion.topic || "Practice question",
              questionType: currentQuestion.question_type,
              hint: currentQuestion.hint,
              studentAnswer: coraStudentWork || null,
              questionId: currentQuestion.id,
              bankQuestionId: currentQuestion.id,
              attemptId: attemptId ?? undefined,
              studentDatabaseId: studentId,
            })}
          />
        ) : null}
      </div>
    </div>
  )
}
