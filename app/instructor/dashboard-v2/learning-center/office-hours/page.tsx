"use client"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { OfficeWorkspace } from "@/components/instructor/office-hours/OfficeWorkspace"
export default function OfficePage() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return (
    <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4">
      <OfficeWorkspace key={courseScopeVersion} />
    </EmbedModuleCard>
  )
}
