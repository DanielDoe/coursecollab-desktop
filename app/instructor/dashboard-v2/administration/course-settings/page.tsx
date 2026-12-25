"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { InstructorCourseSettingsPanel } from "@/components/instructor/InstructorCourseSettingsPanel"

export default function CourseSettingsPage() {
  return (
    <PageEnter data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <InstructorCourseSettingsPanel />
      </EmbedModuleCard>
    </PageEnter>
  )
}
