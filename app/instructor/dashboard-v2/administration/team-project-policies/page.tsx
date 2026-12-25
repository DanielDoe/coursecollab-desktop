"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { InstructorTeamProjectPoliciesHub } from "@/components/instructor/InstructorTeamProjectPoliciesHub"

export default function TeamProjectPoliciesPage() {
  return (
    <PageEnter data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <InstructorTeamProjectPoliciesHub />
      </EmbedModuleCard>
    </PageEnter>
  )
}
