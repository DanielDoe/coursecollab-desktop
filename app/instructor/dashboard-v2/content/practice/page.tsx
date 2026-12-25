"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import InstructorPracticeManagementPage from "@/app/instructor/practice-management/route-content"

export default function ContentPracticePage() {
  return (
    <PageEnter data-scroll-mode="panel" className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden shadow-none">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-3 lg:p-4">
          <InstructorPracticeManagementPage embedInDashboard />
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
