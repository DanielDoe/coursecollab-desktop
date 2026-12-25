"use client"

import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { use } from "react"
import { AssessmentProvider } from "@/context/assessment-context"
import { QuizPreview } from "@/components/quiz-preview"

interface PreviewQuizPageProps {
  params: Promise<{ id: string }>
}

export default function PreviewQuizPage({ params }: PreviewQuizPageProps) {
  const { id } = use(params)

  return (
    <div className={dashboardV2ModuleShellClass("panel")} data-scroll-mode="panel">
      <AssessmentProvider type="quiz">
        <QuizPreview key={id} quizId={id} assessmentType="quiz" embedInDashboard />
      </AssessmentProvider>
    </div>
  )
}
