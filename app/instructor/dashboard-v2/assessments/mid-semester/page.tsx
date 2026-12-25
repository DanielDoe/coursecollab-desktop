"use client"

import { AssessmentProvider } from "@/context/assessment-context"
import { InstructorQuizManagement } from "@/components/instructor-quiz-management"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"

export default function AssessmentsMidSemesterPage() {
  return (
    <PageEnter data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-w-0 w-full flex-1 min-h-0 flex-col p-3 sm:p-4">
          <AssessmentProvider type="mid_semester">
            <InstructorQuizManagement embedInDashboard />
          </AssessmentProvider>
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
