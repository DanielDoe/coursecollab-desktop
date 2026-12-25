"use client"


import { studentApiFetch } from "@/lib/auth"
import { useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useClientScope, scopeToken } from "@/lib/data/scope"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Loader2, Flag } from "lucide-react"

interface Quiz {
  id: number
  title: string
}

interface QuestionOption {
  number: number
  label: string
}

const fieldClass =
  "flex w-full min-w-0 appearance-none rounded-lg border px-3 text-sm sm:text-base h-9 sm:h-10 bg-background/60 dark:bg-slate-900/80 dark:border-slate-700 dark:text-slate-200"

function assessmentNoun(assessmentType: string): { one: string; many: string } {
  if (assessmentType === "mid_semester" || assessmentType === "midsem") return { one: "exam", many: "exams" }
  if (assessmentType === "homework") return { one: "homework", many: "homework" }
  if (assessmentType === "final") return { one: "final", many: "finals" }
  return { one: "quiz", many: "quizzes" }
}

export function ReportIssueModal({
  onClose,
  onSubmitted,
  assessmentType = "quiz",
}: {
  onClose: () => void
  onSubmitted: () => void
  assessmentType?: string
}) {
  const scope = scopeToken(useClientScope())
  const studentId = typeof window === "undefined" ? null : sessionStorage.getItem("studentId")
  const submitting = useRef(false)
  const [submitError, setSubmitError] = useState("")
  const [quizId, setQuizId] = useState("")
  const [quizTitle, setQuizTitle] = useState("")

  const [questionNumber, setQuestionNumber] = useState("")
  const [description, setDescription] = useState("")
  const [loading, setLoading] = useState(false)

  const noun = assessmentNoun(assessmentType).one
  const nounPlural = assessmentNoun(assessmentType).many

  const list = useQuery({
    queryKey: ["issue-assessments", scope, studentId, assessmentType],
    staleTime: 60_000,
    gcTime: 300_000,
    retry: false,
    queryFn: async ({ signal }): Promise<Quiz[]> => {
      if (!studentId) throw Error("Sign in again to report an issue.")
      const res = await studentApiFetch(
        `/api/student/quizzes?studentId=${encodeURIComponent(studentId)}&type=${assessmentType}`,
        { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) },
      )
      if (!res.ok) throw Error("Could not load assessments.")
      const data = await res.json()
      if (!Array.isArray(data.quizzes)) throw Error("Invalid assessment list.")
      return data.quizzes.map(({ id, title }: Quiz) => ({ id, title }))
    },
  })
  const quizzes = list.data ?? []
  const options = useQuery({
    queryKey: ["issue-questions", scope, studentId, assessmentType, quizId],
    enabled: Boolean(studentId && quizId),
    staleTime: 60_000,
    gcTime: 300_000,
    retry: false,
    queryFn: async ({ signal }): Promise<QuestionOption[]> => {
      const res = await studentApiFetch(
        `/api/student/issues/question-options?studentId=${encodeURIComponent(studentId ?? "")}&quizId=${encodeURIComponent(quizId)}`,
        { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) },
      )
      if (!res.ok) throw Error("Could not load questions.")
      const data = await res.json()
      if (!Array.isArray(data.questions)) throw Error("Invalid question list.")
      return data.questions
    },
  })
  const questions = options.data ?? []

  const handleSubmit = async () => {
    if (submitting.current || !quizId || !description.trim() || !quizzes.some(q => String(q.id) === quizId)) return
    submitting.current = true
    setSubmitError("")
    setLoading(true)
    try {
      const reporterName = sessionStorage.getItem("studentName") || "Anonymous"
      const reporterId = sessionStorage.getItem("studentId") || ""

      const response = await studentApiFetch("/api/student/issues", {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizId: Number.parseInt(quizId),
          quizTitle,
          questionNumber: questionNumber ? Number.parseInt(questionNumber) : null,
          description,
          reporterName,
          reporterId,
          assessmentType, // Pass assessment type to API
        }),
      })

      if (!response.ok || !(await response.json()).issue?.id) throw Error("Unconfirmed report")
    } catch {
      submitting.current = false
      setLoading(false)
      setSubmitError("We couldn’t confirm your report. Your draft is still here. Check your issues before retrying.")
      return
    }
    onSubmitted()
    onClose()
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !submitting.current) onClose() }}>
      <DialogContent className="max-w-md max-h-[85vh] sm:max-h-[90vh] overflow-y-auto bg-gradient-to-br from-background/80 to-muted/40 dark:from-slate-800/95 dark:to-slate-900/95 backdrop-blur-md border border-border/40 dark:border-slate-700/60 shadow-xl rounded-xl sm:rounded-2xl w-[calc(100%-2rem)] sm:w-full">
        <DialogHeader className="pb-2 sm:pb-3 border-b border-border/20 dark:border-slate-700/60 px-4 sm:px-6 pt-4 sm:pt-6">
          <DialogTitle className="text-lg sm:text-xl font-semibold flex items-center gap-2 dark:text-slate-200">
            <Flag className="h-4 w-4 sm:h-5 sm:w-5 text-amber-500 dark:text-amber-400 shrink-0" />
            <span>
              <span className="sm:hidden">Report Issue</span>
              <span className="hidden sm:inline">Report a Concern</span>
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground dark:text-slate-400">
            <span className="sm:hidden">Submit an issue</span>
            <span className="hidden sm:inline">Describe the issue with this {noun} or a specific question.</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 sm:space-y-5 py-3 sm:py-4 px-4 sm:px-6">
          <div className="space-y-1.5 sm:space-y-2">
            <Label htmlFor="quiz" className="text-xs sm:text-sm dark:text-slate-300">
              Select {noun}
            </Label>
            <select
              id="quiz"
              value={quizId}
              disabled={loading || list.isPending || list.isError}
              onChange={(e) => {
                const v = e.target.value
                setQuestionNumber("")
                setSubmitError("")
                setQuizId(v)
                const quiz = quizzes.find((q) => q.id === Number.parseInt(v))
                setQuizTitle(quiz?.title || "")
              }}
              className={fieldClass}
            >
              <option value="">{list.isPending ? "Loading…" : list.isError ? "Unavailable" : quizzes.length ? "Choose an assessment" : `No ${nounPlural} found`}</option>
              {quizzes.map((quiz) => (
                <option key={quiz.id} value={quiz.id.toString()}>
                  {quiz.title}
                </option>
              ))}
            </select>
            {list.isError && <p role="alert" className="text-sm">Couldn’t load assessments. <button type="button" className="underline" onClick={() => void list.refetch()}>Retry</button></p>}
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <Label htmlFor="question" className="text-xs sm:text-sm dark:text-slate-300">
              Question (optional)
            </Label>
            <select
              id="question"
              value={questionNumber}
              disabled={loading || !quizId || options.isPending || options.isError}
              onChange={(e) => setQuestionNumber(e.target.value)}
              className={fieldClass}
            >
              <option value="">{!quizId ? "Choose an assessment first" : options.isPending ? "Loading…" : "Not a specific question"}</option>
              {questions.map((question) => (
                <option key={question.number} value={String(question.number)}>
                  {`Q${question.number}: ${question.label}`}
                </option>
              ))}
            </select>
            {options.isError && <p role="alert" className="text-sm">Couldn’t load questions. <button type="button" className="underline" onClick={() => void options.refetch()}>Retry</button></p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5 sm:space-y-2">
            <Label htmlFor="description" className="text-xs sm:text-sm dark:text-slate-300">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe your concern clearly..."
              disabled={loading}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="bg-background/60 dark:bg-slate-900/80 dark:border-slate-700 dark:text-slate-200 dark:placeholder:text-slate-500 backdrop-blur-sm text-sm sm:text-base rounded-lg sm:rounded-xl"
            />
          </div>

          {submitError && <p role="alert" className="text-sm">{submitError}</p>}
          <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 pt-2">
            <Button variant="outline" onClick={onClose} disabled={loading} className="rounded-lg sm:rounded-full w-full sm:w-auto text-xs sm:text-sm h-9 sm:h-10 dark:border-slate-700 dark:text-slate-300">
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={loading || !quizzes.some(q => String(q.id) === quizId) || !description.trim()}
              className="rounded-lg sm:rounded-full bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600 hover:opacity-90 text-white w-full sm:w-auto text-xs sm:text-sm h-9 sm:h-10"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2 animate-spin" />
                  <span className="hidden sm:inline">Submitting...</span>
                  <span className="sm:hidden">Submitting</span>
                </>
              ) : (
                "Submit"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
