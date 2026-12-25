"use client"

import { use } from "react"
import { AssessmentProvider } from "@/context/assessment-context"
import { EditQuizForm } from "@/components/edit-quiz-form"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"

interface EditPageProps {
  params: Promise<{ id: string }>
}

export default function EditMidSemesterPage({ params }: EditPageProps) {
  const { id } = use(params)

  return (
    <PageEnter data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-w-0 w-full flex-1 min-h-0 flex-col p-3 sm:p-4">
          <AssessmentProvider type="mid_semester">
            <EditQuizForm quizId={id} assessmentType="mid_semester" embedInDashboard />
          </AssessmentProvider>
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
