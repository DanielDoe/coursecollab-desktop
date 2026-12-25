"use client"

import { questionSummary } from "@/lib/assessments/authoring"
import { useEffect, useState, useMemo } from "react"
import { useRouter, usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"
import { ArrowLeft, Eye } from "lucide-react"
import Link from "next/link"
import { QuestionTextRenderer } from "@/components/question-text-renderer"
import { CodeWritePrompt } from "@/components/code-write-prompt"
import { QuestionStemWithMedia } from "@/components/question-media-display"
import dynamic from "next/dynamic"

import {
  groupQuestionsBySections,
  getSectionForQuestionIndex,
  shouldUseAssessmentQuestionSections,
  type QuestionSection,
} from "@/lib/assessment-sections"
import { useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { facultyReadQuery } from "@/lib/data/faculty-read"
import { scheduleLabel } from "@/lib/assessments/authoring"
import { ensureUtcDate } from "@/lib/timezone"
import {
  isUntimedAssessmentType,
  getExamSharedTimerSeconds,
  defaultExamWideTimerSeconds,
  formatTimerMmSs,
} from "@/lib/assessment-timer"
import {
  assessmentPreviewLabel,
  QuizPreviewActionBar,
  QuizPreviewFeedbackPanel,
  QuizPreviewLoading,
  QuizPreviewNavigator,
  QuizPreviewToolbar,
} from "@/components/assessments/quiz-preview-chrome"
import { PORTAL_CARD, PORTAL_TEXT_MUTED } from "@/lib/assessments/assessment-management-surface-classes"
import { cn } from "@/lib/utils"
import { buildLocalVerifyQuestionData } from "@/lib/assessment-verify-payload"
import { canVerifyLocally, verifyAnswerLocally } from "@/lib/local-answer-verification"

function isFacultyQuizPreviewPath(pathname: string): boolean {
  return pathname.includes("/instructor") || pathname.includes("/faculty")
}

interface Question {
  id: number
  question_text: string
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  option_e?: string
  correct_answer: string
  question_type: string
  question_media?: unknown
  circuit_spec?: unknown
  subquestions?: unknown
  time_limit: number | null
  max_points?: number
  points?: number
  sample_answers?: Array<{ approach: string; description: string; code: string }>
  explanation?: string | null
}

interface Quiz {
  available_from?: string | null
  available_until?: string | null
  id: number
  title: string
  description: string
  time_per_question: number
  section_config?: Array<{ title: string; question_types: string[]; weight_percent: number }> | null
}

function gradeLikeStudentExam(q: Question, selected: string | null, multi: string[], maxPts: number) {
  const questionType = q.question_type?.toLowerCase() || "mcq"
  const isMulti = questionType === "select_all" || questionType === "multi_output"
  const result = verifyAnswerLocally(
    questionType,
    isMulti ? multi : (selected ?? ""),
    buildLocalVerifyQuestionData(q),
  )
  const earned = Number(((result.score / 100) * maxPts).toFixed(2))
  return { isCorrect: result.isCorrect, earned, feedback: result.feedback }
}

const loadPreviewRenderer = () => import("@/components/question-renderer").then((m) => m.QuestionRenderer)
const QuestionRenderer = dynamic(loadPreviewRenderer, { loading: () => <p role="status">Loading question…</p> })

export function QuizPreview({
  quizId,
  assessmentType = "quiz",
  embedInDashboard = false,
}: {
  quizId: string
  assessmentType?: string
  embedInDashboard?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  // Removed usePreventBack to allow natural back navigation
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [selectedMultiAnswers, setSelectedMultiAnswers] = useState<string[]>([])
  const [showFeedback, setShowFeedback] = useState(false)
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean
    explanation: string
    earnedPoints: number
    totalPoints: number
  } | null>(null)
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false)
  const [timeLeft, setTimeLeft] = useState(0)
  const [isTimerActive, setIsTimerActive] = useState(false)
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<number>>(new Set())
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set())
  const [showNavigator, setShowNavigator] = useState(false)
  const [code, setCode] = useState(`#include <iostream>
using namespace std;

int main() {
    cout << "Hello, World!" << endl;
    return 0;
}`)

  // Plot upload state for code_write_plot questions
  const [uploadedPlot, setUploadedPlot] = useState<string | null>(null)
  const [plotByQuestion, setPlotByQuestion] = useState<Record<number, string>>({})
  const [codeByQuestion, setCodeByQuestion] = useState<Record<number, string>>({})
  const client = useQueryClient()
  const selections = useRef(
    new Map<number, { single: typeof selectedAnswer; multi: string[]; result: typeof feedback; shown: boolean }>(),
  )
  const [filter, setFilter] = useState("")
  const [showInstructions, setShowInstructions] = useState(true)
  const [starting, setStarting] = useState(false)
  async function startPreview() {
    setStarting(true)
    try {
      await loadPreviewRenderer()
      setShowInstructions(false)
    } catch {
      toast({
        title: "Unable to load preview",
        description: "Check your connection and try again.",
        variant: "destructive",
      })
    } finally {
      setStarting(false)
    }
  }
  const [previewResults, setPreviewResults] = useState(false)
  const untimed = isUntimedAssessmentType(assessmentType)
  const deadline = useRef(0)
  // Track answered results for mock results view: questionId -> { pointsEarned, isCorrect, selected_answer }
  const [previewAnswers, setPreviewAnswers] = useState<
    Record<number, { pointsEarned: number; isCorrect: boolean; selected_answer?: string }>
  >({})

  useEffect(() => {
    // Check for both admin and instructor authentication
    const adminId = sessionStorage.getItem("adminId")
    const instructorSession = localStorage.getItem("instructorSession")

    if (!adminId && !instructorSession) {
      // Determine redirect based on current path
      const isInstructorPath = isFacultyQuizPreviewPath(pathname)
      router.push(isInstructorPath ? "/faculty/login" : "/admin/login")
      return
    }

    let cancelled = false
    const fetchQuiz = async () => {
      try {
        const isInstructorPath = isFacultyQuizPreviewPath(pathname)
        const apiUrl = isInstructorPath ? `/api/instructor/quizzes/${quizId}` : `/api/admin/quizzes/${quizId}`
        const data = isInstructorPath
          ? await client.fetchQuery(
              facultyReadQuery<Awaited<ReturnType<Response["json"]>>>(
                "faculty-assessments",
                apiUrl.slice(5),
                20000,
              ),
            )
          : await fetch(apiUrl).then((r) => {
              if (!r.ok) throw new Error("Preview unavailable")
              return r.json()
            })
        if (cancelled) return
        const quizData = data.quiz || data
        const questionsData = data.questions || quizData?.questions || []
        setQuiz(quizData)
        setQuestions(Array.isArray(questionsData) ? questionsData : [])

        setTimeLeft(
          getExamSharedTimerSeconds(quizData.section_config) ?? defaultExamWideTimerSeconds(assessmentType),
        )
      } catch (error) {
        if (cancelled) return
        console.error("[v0] Failed to fetch quiz:", error)
        toast({
          title: "Failed to load quiz",
          description: "An error occurred while loading the quiz preview.",
          variant: "destructive",
        })
        const isInstructorPath = isFacultyQuizPreviewPath(pathname)
        const backPath = embedInDashboard
          ? "/faculty/dashboard/assessments/quizzes"
          : isInstructorPath
            ? "/faculty/dashboard/assessments/quizzes"
            : "/admin/quizzes"
        router.push(backPath)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void fetchQuiz()
    return () => {
      cancelled = true
    }
  }, [quizId, router, pathname, client, embedInDashboard, toast, assessmentType])

  // Set code template based on question type
  useEffect(() => {
    if (questions.length > 0 && questions[currentQuestionIndex]) {
      const currentQuestion = questions[currentQuestionIndex]
      const questionType = currentQuestion.question_type?.toLowerCase()

      // Restore plot for code_write_plot questions
      const savedPlot = plotByQuestion[currentQuestion.id]
      if (questionType === "code_write_plot") {
        setUploadedPlot(savedPlot || null)

        // Set MATLAB template if no saved code
        setCode((current) =>
          current && !current.includes("#include")
            ? current
            : "% MATLAB Script\n% Start your code here\n\ndisp('Hello, MATLAB!');\n",
        )
      } else {
        setUploadedPlot(null)
      }
    }
  }, [currentQuestionIndex, questions, plotByQuestion])

  useEffect(() => {
    if (!isTimerActive) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0) {
        setIsTimerActive(false)
        toast({ title: "Time is up", description: "You can continue reviewing in preview mode." })
      }
    }
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [isTimerActive, toast])
  const startTimer = () => {
    const seconds =
      timeLeft || getExamSharedTimerSeconds(quiz?.section_config) || defaultExamWideTimerSeconds(assessmentType)
    deadline.current = Date.now() + seconds * 1000
    setTimeLeft(seconds)
    setIsTimerActive(true)
  }

  const handleAnswerSelect = (answer: string) => {
    if (!showFeedback) {
      setSelectedAnswer(answer || "")
    }
  }

  const toggleMultiAnswer = (option: string) => {
    if (showFeedback) return

    setSelectedMultiAnswers((prev) =>
      prev.includes(option) ? prev.filter((a) => a !== option) : [...prev, option],
    )
  }

  const handleCodeChange = (value: string) => {
    setCode(value)
    if (questions[currentQuestionIndex]) {
      setCodeByQuestion((prev) => ({ ...prev, [questions[currentQuestionIndex].id]: value }))
    }
  }

  // Handlers for plot upload (code_write_plot questions)
  const handlePlotUpload = (file: File, base64: string) => {
    if (questions[currentQuestionIndex]) {
      const currentQuestion = questions[currentQuestionIndex]
      setUploadedPlot(base64)
      setPlotByQuestion((prev) => ({
        ...prev,
        [currentQuestion.id]: base64,
      }))
    }
  }

  const handlePlotRemove = () => {
    if (questions[currentQuestionIndex]) {
      const currentQuestion = questions[currentQuestionIndex]
      setUploadedPlot(null)
      setPlotByQuestion((prev) => {
        const updated = { ...prev }
        delete updated[currentQuestion.id]
        return updated
      })
    }
  }

  // AI evaluation function
  const callAIEvaluation = async (question: Question, studentCode: string, plotImage?: string) => {
    setIsSubmittingAnswer(true)

    try {
      const requestBody = {
        questionId: question.id,
        answer: studentCode,
        questionType: question.question_type,
        plotImage: plotImage, // Include plot for code_write_plot questions
      }

      const response = await fetch("/api/quiz/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        throw new Error(`AI evaluation failed: ${response.statusText}`)
      }

      const result = await response.json()

      const earned = result.pointsEarned ?? 0
      const total = result.maxPoints ?? question.points ?? 10
      markQuestionAsAnswered(currentQuestionIndex)
      setFeedback({
        isCorrect: result.isCorrect || false,
        explanation: result.feedback || "No feedback available",
        earnedPoints: earned,
        totalPoints: total,
      })
      setShowFeedback(true)
      setPreviewAnswers((prev) => ({
        ...prev,
        [question.id]: {
          pointsEarned: earned,
          isCorrect: result.isCorrect || false,
          selected_answer: studentCode,
        },
      }))

      toast({
        title: result.isCorrect ? "Correct!" : "Needs Improvement",
        description: `You earned ${result.pointsEarned || 0}/${result.maxPoints || question.points || 10} points`,
        variant: result.isCorrect ? "default" : "destructive",
      })
    } catch (error) {
      console.error("[v0] AI evaluation error:", error)
      toast({
        title: "Evaluation Error",
        description: "Failed to evaluate your code. Please try again.",
        variant: "destructive",
      })

      // Show error feedback
      setFeedback({
        isCorrect: false,
        explanation: "Error during AI evaluation. Please contact your instructor.",
        earnedPoints: 0,
        totalPoints: question.points || 10,
      })
      setShowFeedback(true)
    } finally {
      setIsSubmittingAnswer(false)
    }
  }

  const handleSubmitAnswer = () => {
    const currentQuestion = questions[currentQuestionIndex]
    const questionType = currentQuestion.question_type?.toLowerCase() || "mcq"
    const isMultiSelect = questionType === "multi_output" || questionType === "select_all"
    const isTextInput = ["fill_blank", "code_output", "trace_output", "trace_logic", "scenario_match"].includes(
      questionType,
    )

    const isCodeQuestion = [
      "code_write",
      "code_write_plot",
      "code_explain",
      "code_problem",
      "debug_code",
      "code_debug",
    ].includes(questionType)

    // For AI-graded questions (code_write, code_write_plot, etc), call AI evaluation
    if (isCodeQuestion) {
      // Validate code is present
      if (!code || code.length < 10) {
        toast({
          title: "No code provided",
          description: "Please write your code before submitting.",
          variant: "destructive",
        })
        return
      }

      // For code_write_plot, validate plot is uploaded
      if (questionType === "code_write_plot" && !uploadedPlot) {
        toast({
          title: "⚠️ Plot Required",
          description:
            "For code_write_plot questions, you must upload a plot image before submitting. Please use the 'Upload Plot' section above.",
          variant: "destructive",
        })
        alert("Please upload a plot image before submitting this code_write_plot question!")
        return
      }

      // Call AI evaluation API

      toast({
        title: "Evaluating with AI...",
        description: "Sending your code to AI for grading. This may take a moment.",
      })

      // Call AI evaluation

      callAIEvaluation(currentQuestion, code, uploadedPlot ?? undefined)

      return
    }

    if (!isMultiSelect && !isTextInput && !isCodeQuestion && !selectedAnswer) {
      toast({
        title: "No answer selected",
        description: "Please select an answer before submitting.",
        variant: "destructive",
      })
      return
    }

    if (isMultiSelect && selectedMultiAnswers.length === 0) {
      toast({
        title: "No answers selected",
        description: "Please select at least one answer before submitting.",
        variant: "destructive",
      })
      return
    }

    if (isTextInput && !selectedAnswer) {
      toast({
        title: "No answer provided",
        description: "Please provide an answer before submitting.",
        variant: "destructive",
      })
      return
    }

    setShowFeedback(true)
    markQuestionAsAnswered(currentQuestionIndex)
    const maxPts = Number(currentQuestion.max_points ?? currentQuestion.points ?? 1) || 1
    const graded = canVerifyLocally(questionType)
      ? gradeLikeStudentExam(currentQuestion, selectedAnswer, selectedMultiAnswers, maxPts)
      : { isCorrect: false, earned: 0, feedback: "This question type is not graded in preview." }
    const instructorExplanation = currentQuestion.explanation?.trim()
    setFeedback({
      isCorrect: graded.isCorrect,
      explanation: instructorExplanation || graded.feedback,
      earnedPoints: graded.earned,
      totalPoints: maxPts,
    })
    setPreviewAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        pointsEarned: graded.earned,
        isCorrect: graded.isCorrect,
        selected_answer: isMultiSelect ? JSON.stringify(selectedMultiAnswers) : (selectedAnswer ?? ""),
      },
    }))
  }

  const handleRetry = () => {
    setShowFeedback(false)
    setSelectedAnswer("")
    setSelectedMultiAnswers([])
    setFeedback(null)
    setPreviewAnswers((prev) => {
      const copy = { ...prev }
      delete copy[questions[currentQuestionIndex].id]
      return copy
    })
    setAnsweredQuestions((prev) => {
      const copy = new Set(prev)
      copy.delete(currentQuestionIndex)
      return copy
    })
  }

  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      navigateToQuestion(currentQuestionIndex + 1)
    } else {
      toast({
        title: "Preview complete",
        description: "You've reached the end of the quiz preview.",
      })
    }
  }

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      navigateToQuestion(currentQuestionIndex - 1)
    }
  }

  const navigateToQuestion = (index: number) => {
    if (questions[currentQuestionIndex]) {
      const q = questions[currentQuestionIndex]
      setCodeByQuestion((prev) => ({ ...prev, [q.id]: code }))
    }
    if (isSubmittingAnswer || !questions[index] || index === currentQuestionIndex) return
    selections.current.set(currentQuestionIndex, {
      single: selectedAnswer,
      multi: selectedMultiAnswers,
      result: feedback,
      shown: showFeedback,
    })
    const saved = selections.current.get(index)
    setCurrentQuestionIndex(index)
    setSelectedAnswer(saved?.single ?? null)
    setSelectedMultiAnswers(saved?.multi ?? [])
    setShowFeedback(saved?.shown ?? false)
    setShowNavigator(false)
    setFeedback(saved?.result ?? null)
    const q = questions[index]
    const savedCode = q ? codeByQuestion[q.id] : null
    setCode(
      savedCode ||
        (q?.question_type?.toLowerCase() === "code_write_plot"
          ? `% MATLAB Script\n% Start your code here\n\ndisp('Hello, MATLAB!');\n`
          : `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}`),
    )
  }

  const markQuestionAsAnswered = (index: number) => {
    setAnsweredQuestions((prev) => new Set(prev).add(index))
  }

  const toggleFlag = () => {
    setFlaggedQuestions((prev) => {
      const newFlags = new Set(prev)
      if (newFlags.has(currentQuestionIndex)) {
        newFlags.delete(currentQuestionIndex)
      } else {
        newFlags.add(currentQuestionIndex)
      }
      return newFlags
    })
  }

  const handleCompletePreview = () => {
    setIsTimerActive(false)
    setPreviewResults(true)
  }

  const sections = useMemo((): QuestionSection[] => {
    if (!questions?.length) return []
    if (!shouldUseAssessmentQuestionSections(assessmentType, quiz?.section_config)) return []
    return groupQuestionsBySections(questions, quiz?.section_config ?? null)
  }, [questions, quiz?.section_config, assessmentType])

  const currentSection = getSectionForQuestionIndex(currentQuestionIndex, sections)
  const isFirstInSection = currentSection !== null && currentQuestionIndex === currentSection.startIndex

  if (loading) {
    return <QuizPreviewLoading embedded={embedInDashboard} />
  }

  if (!quiz || questions.length === 0) {
    const isInstructorPath = isFacultyQuizPreviewPath(pathname)
    const backPath = embedInDashboard
      ? "/faculty/dashboard/assessments/quizzes"
      : isInstructorPath
        ? "/faculty/dashboard/assessments/quizzes"
        : "/admin/quizzes"

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center py-12">
          <p className="text-muted-foreground">No questions found in this quiz.</p>
          <Link href={backPath}>
            <Button className="mt-4">Back to Quizzes</Button>
          </Link>
        </div>
      </div>
    )
  }

  const getBackUrl = () => {
    if (embedInDashboard) {
      const pathParts = pathname.split("/")
      const assessmentsIdx = pathParts.indexOf("assessments")
      const assessmentSegment = assessmentsIdx >= 0 ? pathParts[assessmentsIdx + 1] : "quizzes"
      return `/faculty/dashboard/assessments/${assessmentSegment}`
    }
    const pathParts = pathname.split("/")
    const userTypeIndex = pathParts.findIndex((part) => part === "admin" || part === "instructor")
    const userType = pathParts[userTypeIndex] || "admin"
    const assessmentIndex = userTypeIndex + 1
    const assessmentTypeFromPath = pathParts[assessmentIndex]
    return `/${userType}/${assessmentTypeFromPath || "quizzes"}`
  }
  const backUrl = getBackUrl()

  if (previewResults) {
    const checked = Object.values(previewAnswers)
    const earned = checked.reduce((sum, a) => sum + Number(a.pointsEarned), 0)
    const total = questions.reduce((sum, q) => sum + Number(q.max_points ?? q.points ?? 1), 0)
    return (
      <div
        className={
          embedInDashboard
            ? "flex flex-1 min-h-0 flex-col overflow-y-auto bg-[var(--background)]"
            : "min-h-screen bg-gradient-to-br from-slate-50 via-white to-violet-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900"
        }
      >
        <div
          className={cn(
            "border-b px-3 py-2.5 sm:px-5 sm:py-3",
            embedInDashboard
              ? "border-[var(--border)] bg-[var(--card)]"
              : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900",
          )}
        >
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPreviewResults(false)}
              className={cn(
                "shrink-0 px-2",
                embedInDashboard
                  ? "text-[var(--cc-text)] hover:text-[var(--cc-accent)]"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white",
              )}
            >
              <ArrowLeft className="mr-1.5 size-4" />
              Back to questions
            </Button>
            <div
              className={cn(
                "hidden h-6 w-px shrink-0 sm:block",
                embedInDashboard ? "bg-[var(--border)]" : "bg-slate-200 dark:bg-slate-700",
              )}
            />
            <Badge
              variant="outline"
              className={
                embedInDashboard
                  ? "gap-1 border-[var(--cc-accent)]/25 text-[var(--cc-accent)]"
                  : "gap-1 border-[#582c83]/25 text-[#582c83]"
              }
            >
              <Eye className="size-3" />
              Preview results
            </Badge>
          </div>
        </div>
        <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-5">
          <h1 className="text-xl font-semibold">{quiz.title}</h1>
          <p className="my-3 text-sm text-muted-foreground">
            {checked.length} of {questions.length} checked · {checked.filter((a) => a.isCorrect).length} correct ·{" "}
            {Number(earned.toFixed(2))} / {total} raw points
          </p>
          <p className="mb-4 text-xs text-muted-foreground">
            Preview only. Section weighting is excluded and grades are unchanged.
          </p>
          <div className="overflow-hidden rounded-2xl border border-border">
            {questions.map((q, i) => {
              const a = previewAnswers[q.id]
              return (
                <button
                  type="button"
                  key={q.id}
                  onClick={() => {
                    navigateToQuestion(i)
                    setPreviewResults(false)
                  }}
                  className="flex w-full flex-wrap items-center gap-3 border-b border-border p-3 text-left text-sm last:border-0 hover:bg-muted"
                >
                  <span className="font-semibold tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1 basis-40 truncate">{questionSummary(q.question_text)}</span>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      !a
                        ? "text-muted-foreground"
                        : a.isCorrect
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-amber-700 dark:text-amber-300",
                    )}
                  >
                    {!a
                      ? "Unchecked"
                      : (a.isCorrect ? "Correct" : "Review") +
                        " · " +
                        a.pointsEarned +
                        " / " +
                        (q.max_points ?? q.points ?? 1)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  if (showInstructions) {
    const timer = untimed ? "Untimed" : formatTimerMmSs(timeLeft) + " shared"
    const visible = questions
      .map((question, index) => ({ question, index }))
      .filter(({ question, index }) =>
        [String(index + 1), question.question_type?.replaceAll("_", " "), question.question_text]
          .join(" ")
          .toLowerCase()
          .includes(filter.trim().toLowerCase()),
      )
    const date = (value?: string | null) => (value ? ensureUtcDate(value).toISOString() : null)
    return (
      <div className="min-h-0 flex-1 overflow-y-auto bg-background text-foreground">
        <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href={backUrl}
              className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft size={16} /> Back to list
            </Link>
            <Badge variant="secondary">
              <Eye size={14} className="mr-2" />
              Instructor preview
            </Badge>
          </div>
          <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-xs font-medium uppercase tracking-wider text-primary">
                  {assessmentPreviewLabel(assessmentType)}
                </p>
                <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight">{quiz.title}</h1>
              </div>
              <Button
                className="rounded-full"
                onPointerEnter={() => void loadPreviewRenderer().catch(() => {})}
                onFocus={() => void loadPreviewRenderer().catch(() => {})}
                disabled={starting}
                onClick={startPreview}
              >
                {starting ? "Loading preview…" : "Start preview"}
              </Button>
            </div>
            {quiz.description && (
              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{quiz.description}</p>
            )}
            <div className="flex flex-wrap gap-x-5 gap-y-2 border-y border-border py-3 text-sm font-medium">
              <span>{questions.length} questions</span>
              <span>{questions.reduce((a, q) => a + Number(q.max_points ?? q.points ?? 1), 0)} points</span>
              {sections.length > 0 && <span>{sections.length} sections</span>}
              <span className="capitalize">{timer}</span>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Opens</dt>
                <dd>{scheduleLabel(date(quiz.available_from), "open")}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Closes</dt>
                <dd>{scheduleLabel(date(quiz.available_until), "close")}</dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">
              Try questions in any order. Preview scores use raw points and stay out of the gradebook.
            </p>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Question outline</h2>
            <input
              type="search"
              placeholder="Find a question or type"
              aria-label="Search preview questions"
              className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm sm:w-64"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {visible.map(({ question: q, index }) => (
              <button
                key={q.id}
                className="flex w-full items-center gap-3 border-b border-border p-3 text-left text-sm last:border-0 hover:bg-muted focus-visible:bg-muted"
                onClick={() => {
                  navigateToQuestion(index)
                  setShowInstructions(false)
                }}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 font-semibold text-primary">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-xs capitalize text-muted-foreground">
                    {q.question_type?.replaceAll("_", " ")}
                  </span>
                  <span className="line-clamp-2 break-words">{questionSummary(q.question_text)}</span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {q.max_points ?? q.points ?? 1} pts
                </span>
              </button>
            ))}
            {!visible.length && <p className="p-4 text-sm text-muted-foreground">No matching questions.</p>}
          </div>
        </div>
      </div>
    )
  }

  const currentQuestion = questions[currentQuestionIndex]

  let correctAnswerText = currentQuestion.correct_answer

  const questionType = currentQuestion.question_type?.toLowerCase() || "mcq"
  const isMultiSelect = questionType === "multi_output" || questionType === "select_all"
  const isTextInput = ["fill_blank", "code_output", "trace_output", "trace_logic", "scenario_match"].includes(
    questionType,
  )
  const isSingleSelect = questionType === "mcq" || questionType === "true_false"

  if (isSingleSelect && correctAnswerText) {
    try {
      // Try to parse as JSON first (handles ["False"] format from mid-semester)
      const parsed = JSON.parse(correctAnswerText)
      if (Array.isArray(parsed) && parsed.length > 0) {
        // If it's an array, take the first element
        const firstElement = parsed[0]
        // Check if it's a letter (A, B, C, D, E) or the actual answer text
        if (typeof firstElement === "string" && firstElement.length === 1 && /[A-E]/i.test(firstElement)) {
          // It's a letter, convert to text
          const optionKey = `option_${firstElement.toLowerCase()}` as keyof Question
          correctAnswerText = currentQuestion[optionKey] as string
        } else {
          // It's already the answer text
          correctAnswerText = firstElement
        }
      } else if (typeof parsed === "string") {
        // If it's a string after parsing, use it directly
        correctAnswerText = parsed
      }
    } catch {
      // Not JSON, treat as plain string
      // Check if it's a single letter (A, B, C, D, E)
      if (correctAnswerText.length === 1 && /[A-E]/i.test(correctAnswerText)) {
        const optionKey = `option_${correctAnswerText.toLowerCase()}` as keyof Question
        correctAnswerText = currentQuestion[optionKey] as string
      }
    }
  } else if (isTextInput) {
    try {
      const parsed = JSON.parse(correctAnswerText)
      if (Array.isArray(parsed)) {
        correctAnswerText = parsed[0] || ""
      }
    } catch {}
  }

  const isCorrect = feedback?.isCorrect ?? false
  const assessmentLabel = assessmentPreviewLabel(assessmentType)

  return (
    <div
      className={
        embedInDashboard
          ? "flex flex-1 min-h-0 flex-col overflow-hidden bg-[var(--background)]"
          : "mx-auto max-w-6xl space-y-6 px-4 py-6"
      }
    >
      <QuizPreviewToolbar
        title={quiz.title}
        assessmentLabel={assessmentLabel}
        currentIndex={currentQuestionIndex}
        questionCount={questions.length}
        timeLeft={untimed ? null : timeLeft}
        isTimerActive={isTimerActive}
        isFlagged={flaggedQuestions.has(currentQuestionIndex)}
        showNavigator={showNavigator}
        backUrl={backUrl}
        onToggleFlag={toggleFlag}
        onToggleNavigator={() => setShowNavigator((open) => !open)}
        onComplete={handleCompletePreview}
        embedded={embedInDashboard}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          className={cn(
            "hidden w-52 shrink-0 overflow-y-auto border-r p-4 lg:block",
            embedInDashboard
              ? "border-[var(--border)] bg-[var(--card)]"
              : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900",
          )}
        >
          <QuizPreviewNavigator
            questionCount={questions.length}
            currentIndex={currentQuestionIndex}
            answeredQuestions={answeredQuestions}
            flaggedQuestions={flaggedQuestions}
            sections={sections}
            onNavigate={navigateToQuestion}
            embedded={embedInDashboard}
          />
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {showNavigator ? (
            <div
              className={cn(
                "max-h-[40dvh] overflow-y-auto border-b p-4 lg:hidden",
                embedInDashboard
                  ? "border-[var(--border)] bg-[var(--card)]"
                  : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900",
              )}
            >
              <QuizPreviewNavigator
                questionCount={questions.length}
                currentIndex={currentQuestionIndex}
                answeredQuestions={answeredQuestions}
                flaggedQuestions={flaggedQuestions}
                sections={sections}
                onNavigate={(idx) => {
                  navigateToQuestion(idx)
                  setShowNavigator(false)
                }}
                compact
                embedded={embedInDashboard}
              />
            </div>
          ) : null}

          <div key={currentQuestionIndex} className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="mx-auto max-w-3xl space-y-5">
              {isFirstInSection && currentSection ? (
                <div
                  className={cn(
                    "rounded-xl border px-4 py-3",
                    embedInDashboard
                      ? "border-[var(--cc-accent)]/25 bg-[var(--cc-accent)]/10"
                      : "border-violet-200/80 bg-violet-50/80 dark:border-violet-900 dark:bg-violet-950/30",
                  )}
                >
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      embedInDashboard ? "text-[var(--cc-accent)]" : "text-[#582c83] dark:text-violet-200",
                    )}
                  >
                    {currentSection.title}
                    {currentSection.weightPercent > 0 ? (
                      <span
                        className={cn(
                          "ml-1 font-normal",
                          embedInDashboard ? PORTAL_TEXT_MUTED : "text-violet-700/80 dark:text-violet-300/80",
                        )}
                      >
                        ({currentSection.weightPercent}% of grade)
                      </span>
                    ) : null}
                  </p>
                </div>
              ) : null}

              <div
                className={cn(
                  "rounded-2xl p-5 sm:p-6",
                  embedInDashboard
                    ? PORTAL_CARD
                    : "border border-slate-200/80 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900",
                )}
              >
                {questionType !== "circuit_submission" ? (
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <QuestionStemWithMedia question={currentQuestion}>
                        {["code_write", "code_problem", "code_debug"].includes(questionType) ? (
                          <CodeWritePrompt text={currentQuestion.question_text} />
                        ) : (
                          <QuestionTextRenderer
                            text={currentQuestion.question_text}
                            className="text-lg font-medium leading-relaxed sm:text-xl"
                          />
                        )}
                      </QuestionStemWithMedia>
                    </div>
                  </div>
                ) : null}
                <QuestionRenderer
                  question={currentQuestion}
                  selectedAnswer={selectedAnswer || ""}
                  selectedMultiAnswers={selectedMultiAnswers}
                  code={code}
                  showFeedback={showFeedback}
                  isSubmittingAnswer={isSubmittingAnswer}
                  isCorrect={isCorrect}
                  partialCreditPoints={
                    showFeedback && feedback && !feedback.isCorrect && feedback.earnedPoints > 0
                      ? feedback.earnedPoints / Math.max(feedback.totalPoints, 1)
                      : null
                  }
                  onAnswerChange={handleAnswerSelect}
                  onMultiAnswerToggle={toggleMultiAnswer}
                  onCodeChange={handleCodeChange}
                  isPreviewMode={true}
                  sampleAnswers={currentQuestion.sample_answers}
                  uploadedPlot={uploadedPlot}
                  onPlotUpload={handlePlotUpload}
                  onPlotRemove={handlePlotRemove}
                />

                {showFeedback ? (
                  <div className="mt-5">
                    <QuizPreviewFeedbackPanel
                      feedback={feedback}
                      isCorrect={isCorrect}
                      isMultiSelect={isMultiSelect}
                      correctAnswerText={correctAnswerText}
                      instructorExplanation={currentQuestion.explanation}
                    />
                  </div>
                ) : null}

                <div className="mt-6">
                  <QuizPreviewActionBar
                    isFirst={currentQuestionIndex === 0}
                    isLast={currentQuestionIndex === questions.length - 1}
                    showFeedback={showFeedback}
                    isTimerActive={isTimerActive}
                    isSubmitting={isSubmittingAnswer}
                    isTextInput={isTextInput}
                    isCorrect={isCorrect}
                    onPrevious={handlePreviousQuestion}
                    onNext={handleNextQuestion}
                    onStartTimer={untimed ? undefined : startTimer}
                    onSubmit={handleSubmitAnswer}
                    onRetry={handleRetry}
                    onNextAfterFeedback={handleNextQuestion}
                    onComplete={handleCompletePreview}
                  />
                </div>
              </div>

              <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                <Eye className="mt-0.5 size-4 shrink-0 text-[#582c83]" />
                Preview mode — navigate freely, flag questions, and test the full student flow. No responses are
                saved.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
