"use client"

import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { assessmentBankPicker } from "@/lib/data/faculty-assessment-queries"
import { DEFAULT_TIME_LIMITS, windowError } from "@/lib/assessments/authoring"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import {useCanvasCreation} from "@/components/canvas-assessment-sync"
import { useState, useEffect } from "react"
import { useToast } from "@/components/ui/use-toast"
import { CheckCircle2, Eye, FileText, ListChecks } from "lucide-react"
import { useAssessment } from "@/context/assessment-context"
import { cn } from "@/lib/utils"
import { getInstructorScopeHeaders } from "@/lib/instructor-client-scope-headers"
import { AM_PANEL, PORTAL_TEXT } from "@/lib/assessments/assessment-management-surface-classes"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { CreateFromBankWizardView } from "@/components/instructor/CreateFromBankWizardView"

interface Question {
  id: number
  question_text: string
  question_type: string
  difficulty: string
  topic: string | null
}

interface CreateQuizFromBankWizardProps {
  seed?: { title: string; count: number } | null
  onSuccess?: () => void
  assessmentType?: "quiz" | "mid_semester" | "final" | "homework"
  variant?: "default" | "embedded"
}

export function CreateQuizFromBankWizard({
  seed,
  onSuccess,
  assessmentType = "quiz",
  variant = "default",
}: CreateQuizFromBankWizardProps = {}) {
  const isEmbedded = variant === "embedded"
  const facultyModuleId =
    assessmentType === "homework"
      ? "homeworks"
      : assessmentType === "mid_semester"
        ? "mid-semester"
        : assessmentType === "final"
          ? "final-exams"
          : "quizzes"
  const chrome = isEmbedded ? facultyEmbedChrome(facultyModuleId) : null
  const primaryBtn = isEmbedded
    ? cn(chrome!.solid, "h-9 rounded-lg sm:h-10")
    : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg shadow-blue-500/25 rounded-xl"
  const successBtn = isEmbedded
    ? cn(chrome!.success, "h-9 rounded-lg sm:h-10")
    : "bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white shadow-lg shadow-green-500/25 rounded-xl"
  const quietBtn = isEmbedded ? cn(chrome!.quiet, "h-9 rounded-lg sm:h-10") : "rounded-xl border-slate-200"
  const stepCard = isEmbedded
    ? AM_PANEL
    : "border-slate-200/60 shadow-sm bg-white/80 backdrop-blur-sm rounded-2xl border"
  const eLabel = isEmbedded ? cn("text-sm font-medium", PORTAL_TEXT) : "text-sm font-semibold text-slate-700"
  const eInput = isEmbedded
    ? "h-11 rounded-lg border-[var(--border)] bg-[var(--card)] focus-visible:ring-2 focus-visible:ring-[var(--cc-accent)]/25 focus-visible:border-[var(--cc-accent)]"
    : "h-12 border-slate-200 focus:border-blue-300 focus:ring-blue-200 rounded-xl text-base"
  const eTextarea = isEmbedded
    ? "min-h-[100px] rounded-lg border-[var(--border)] bg-[var(--card)] focus-visible:ring-2 focus-visible:ring-[var(--cc-accent)]/25 focus-visible:border-[var(--cc-accent)]"
    : "border-slate-200 focus:border-blue-300 focus:ring-blue-200 rounded-xl min-h-[100px]"
  const tabListClass = isEmbedded
    ? "grid h-11 w-full grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-muted/30 p-1"
    : "grid w-full grid-cols-2 rounded-xl bg-slate-100 h-12"
  const tabTriggerClass = isEmbedded
    ? cn(
        chrome!.quiet,
        "flex items-center justify-center gap-2 rounded-lg text-sm data-[state=active]:border-[var(--cc-accent)] data-[state=active]:bg-[var(--cc-accent)] data-[state=active]:!text-white data-[state=active]:shadow-none",
      )
    : "flex items-center gap-2 rounded-xl"
  const { toast } = useToast()
  const assessment = useAssessment()
  const [currentStep, setCurrentStep] = useState(1)
  const canvas=useCanvasCreation(currentStep===3)
  const [creating, setCreating] = useState(false)
  const bank = useQuery(assessmentBankPicker<Question>())
  const questionsLoading = bank.isLoading
  const questions = useMemo(() => bank.data?.questions ?? [], [bank.data])
  const lookup = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions])
  const [search, setSearch] = useState("")
  const [selectedQuestions, setSelectedQuestions] = useState<number[]>([])
  const [selectionMode, setSelectionMode] = useState<"random" | "manual">("random")
  const [customTimeLimits] = useState<Record<number, number>>({})
  const [randomConfig, setRandomConfig] = useState({
    count: seed?.count || 10,
    difficulty: "all",
    topic: "all",
    question_types: [] as string[],
  })
  const [quizData, setQuizData] = useState({
    title: seed?.title ?? "",
    description: "",
    time_limit: 0,
    available_from: "",
    available_until: "",
  })
  const [manualFilters, setManualFilters] = useState({
    difficulty: "all",
    topic: "all",
    question_types: [] as string[],
  })

  useEffect(() => {
    if (selectedQuestions.length > 0) {
      const totalSeconds = selectedQuestions.reduce((sum, qid) => {
        const question = lookup.get(qid)
        if (!question) return sum
        const timeLimit = customTimeLimits[qid] ?? DEFAULT_TIME_LIMITS[question.question_type] ?? 60
        return sum + timeLimit
      }, 0)
      setQuizData((prev) => ({ ...prev, time_limit: Math.ceil(totalSeconds / 60) }))
    } else {
      setQuizData((prev) => ({ ...prev, time_limit: 0 }))
    }
  }, [selectedQuestions, customTimeLimits, lookup])

  const filteredQuestions = useMemo(() => {
    let result = [...questions]

    if (manualFilters.difficulty !== "all") {
      result = result.filter((q) => q.difficulty === manualFilters.difficulty)
    }

    if (manualFilters.topic !== "all") {
      result = result.filter((q) => q.topic === manualFilters.topic)
    }

    if (manualFilters.question_types.length > 0) {
      result = result.filter((q) => manualFilters.question_types.includes(q.question_type))
    }

    return result.filter((q) =>
      [q.question_text, q.question_type, q.topic].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
    )
  }, [questions, manualFilters, search])

  const toggleQuestion = (qid: number) => {
    setSelectedQuestions((prev) => (prev.includes(qid) ? prev.filter((id) => id !== qid) : [...prev, qid]))
  }

  const selectAll = () => {
    setSelectedQuestions((prev) => Array.from(new Set([...prev, ...filteredQuestions.map((q) => q.id)])))
  }

  const clearSelection = () => {
    setSelectedQuestions([])
  }

  const handleRandomSelect = () => {
    let pool = [...questions]

    if (randomConfig.difficulty !== "all") {
      pool = pool.filter((q) => q.difficulty === randomConfig.difficulty)
    }

    if (randomConfig.topic !== "all") {
      pool = pool.filter((q) => q.topic === randomConfig.topic)
    }

    if (randomConfig.question_types.length > 0) {
      pool = pool.filter((q) => randomConfig.question_types.includes(q.question_type))
    }

    if (!Number.isInteger(randomConfig.count) || randomConfig.count <= 0 || pool.length < randomConfig.count) {
      toast({
        title: "Check the question count",
        description: "Choose a positive whole number up to " + pool.length + " for these filters.",
        variant: "destructive",
      })
      return
    }
    const shuffled = pool
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    const selected = shuffled.slice(0, Math.min(randomConfig.count, pool.length))

    setSelectedQuestions(selected.map((q) => q.id))
    toast({
      title: "Random selection complete",
      description: `${selected.length} questions selected`,
    })
  }

  const timingError = windowError(quizData.available_from, quizData.available_until)
  const handleSubmit = async () => {
    if (creating || timingError) return
    if(!canvas.ready){toast({title:"Verify Canvas or uncheck the Canvas option to create locally."});return}
    if (!quizData.title.trim()) {
      toast({
        title: "Title required",
        description: `Enter a title for this ${assessment.label.toLowerCase()} before creating it.`,
        variant: "destructive",
      })
      return
    }

    if (selectedQuestions.length === 0) {
      toast({
        title: "No questions selected",
        description: "Select at least one question from the bank.",
        variant: "destructive",
      })
      return
    }

    setCreating(true)

    try {
      const assessmentTypeMap: Record<string, string> = {
        quiz: "quiz",
        homework: "homework",
        mid_semester: "mid_semester",
        midsem: "mid_semester",
        final: "final",
        finals: "final",
      }
      const apiAssessmentType = assessmentTypeMap[assessmentType] || "quiz"

      const response = await instructorApiFetch(`/api/instructor/assessments/create-from-bank`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getInstructorScopeHeaders(),
        },
        body: JSON.stringify({
          title: quizData.title,
          description: quizData.description || null,
          time_limit: quizData.time_limit || Math.ceil(selectedQuestions.length * 60),
          question_ids: selectedQuestions,
          custom_time_limits: customTimeLimits,
          available_from: quizData.available_from || null,
          available_until: quizData.available_until || null,
          assessment_type: apiAssessmentType,

          sendNotifications: false,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to create assessment")
      }

      const created = await response.json()
      const syncMessage = await canvas.after(Number(created.quizId))
      toast({
        title: `${assessment.label} created`,
        description: syncMessage || `"${quizData.title}" has ${selectedQuestions.length} questions (${quizData.time_limit} min total).`,
      })

      if (onSuccess) onSuccess()
      else setCurrentStep(4)
    } catch (error: unknown) {
      console.error("Failed to create assessment:", error)
      toast({
        title: `Failed to create ${assessment.label.toLowerCase()}`,
        description: error instanceof Error ? error.message : "Please check your inputs and try again.",
        variant: "destructive",
      })
    } finally {
      setCreating(false)
    }
  }

  const uniqueTopics = Array.from(new Set(questions.map((q) => q.topic).filter(Boolean)))

  const steps = [
    {
      number: 1,
      title: `${assessment.label} details`,
      icon: FileText,
      description: "Title, schedule, notes",
    },
    {
      number: 2,
      title: "Pick questions",
      icon: ListChecks,
      description: "Random or manual",
    },
    {
      number: 3,
      title: "Review & create",
      icon: Eye,
      description: "Confirm and save",
    },
    {
      number: 4,
      title: "Complete",
      icon: CheckCircle2,
      description: "Done",
    },
  ]

  if (bank.isError)
    return (
      <div role="alert">
        Could not load your bank.{" "}
        <button className="underline" onClick={() => void bank.refetch()}>
          Retry
        </button>
      </div>
    )
  return (
    <CreateFromBankWizardView
      canvasControl={canvas.control}
      search={search}
      onSearch={setSearch}
      isEmbedded={isEmbedded}
      chrome={chrome}
      assessmentLabel={assessment.label}
      steps={steps}
      currentStep={currentStep}
      setCurrentStep={setCurrentStep}
      quizData={quizData}
      setQuizData={setQuizData}
      questions={questions}
      filteredQuestions={filteredQuestions}
      questionsLoading={questionsLoading}
      selectedQuestions={selectedQuestions}
      selectionMode={selectionMode}
      setSelectionMode={setSelectionMode}
      randomConfig={randomConfig}
      setRandomConfig={setRandomConfig}
      manualFilters={manualFilters}
      setManualFilters={setManualFilters}
      uniqueTopics={uniqueTopics}
      creating={creating}
      canProceedToStep2={!timingError && quizData.title.trim().length > 0}
      canProceedToStep3={selectedQuestions.length > 0}
      onRandomSelect={handleRandomSelect}
      onSubmit={handleSubmit}
      onToggleQuestion={toggleQuestion}
      onSelectAll={selectAll}
      onClearSelection={clearSelection}
      primaryBtn={primaryBtn}
      successBtn={successBtn}
      quietBtn={quietBtn}
      eLabel={eLabel}
      eInput={eInput}
      eTextarea={eTextarea}
      tabListClass={tabListClass}
      tabTriggerClass={tabTriggerClass}
      stepCard={stepCard}
    />
  )
}
