"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { FacultyHelpCenterHub } from "@/components/instructor/help/FacultyHelpCenterHub"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"

export default function LearningCenterHelpPage() {
  return (
    <PageEnter className={dashboardV2PageRootClass}>
      <EmbedModuleCard>
        <FacultyHelpCenterHub />
      </EmbedModuleCard>
    </PageEnter>
  )
}
