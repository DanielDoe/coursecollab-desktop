"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { FacultyCodebenchHubDashboard } from "@/components/instructor/codebench/FacultyCodebenchHubDashboard"

export default function InstructorCodebenchPage() {
  return (
    <PageEnter data-scroll-mode="panel" className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden shadow-none">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-3 lg:p-4">
          <FacultyCodebenchHubDashboard />
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
