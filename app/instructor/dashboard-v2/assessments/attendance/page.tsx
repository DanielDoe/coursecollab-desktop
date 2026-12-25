"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { InstructorAttendanceContent } from "@/components/attendance/instructor-attendance-content"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"

export default function AssessmentsAttendancePage() {
  return (
    <PageEnter className={dashboardV2ModuleShellClass("panel")} data-scroll-mode="panel">
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col w-full min-w-0 overflow-hidden p-3 sm:p-4 md:p-5">
          <InstructorAttendanceContent embedInDashboard />
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
