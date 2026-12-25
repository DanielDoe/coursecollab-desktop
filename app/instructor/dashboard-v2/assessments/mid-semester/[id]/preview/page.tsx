"use client"

import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { use } from "react"
import { AssessmentProvider } from "@/context/assessment-context"
import { QuizPreview } from "@/components/quiz-preview"

interface PreviewMidSemesterPageProps {
  params: Promise<{ id: string }>
}

export default function PreviewMidSemesterPage({ params }: PreviewMidSemesterPageProps) {
  const { id } = use(params)

  return (
    <div className={dashboardV2ModuleShellClass("panel")} data-scroll-mode="panel">
      <AssessmentProvider type="mid_semester">
        <QuizPreview key={id} quizId={id} assessmentType="mid_semester" embedInDashboard />
      </AssessmentProvider>
    </div>
  )
}
