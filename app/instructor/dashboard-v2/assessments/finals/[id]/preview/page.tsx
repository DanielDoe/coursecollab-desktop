"use client"

import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { use } from "react"
import { AssessmentProvider } from "@/context/assessment-context"
import { QuizPreview } from "@/components/quiz-preview"

interface PreviewFinalPageProps {
  params: Promise<{ id: string }>
}

export default function PreviewFinalPage({ params }: PreviewFinalPageProps) {
  const { id } = use(params)

  return (
    <div className={dashboardV2ModuleShellClass("panel")} data-scroll-mode="panel">
      <AssessmentProvider type="final">
        <QuizPreview key={id} quizId={id} assessmentType="final" embedInDashboard />
      </AssessmentProvider>
    </div>
  )
}
