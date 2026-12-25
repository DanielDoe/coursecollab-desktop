"use client"

import { useSearchParams } from "next/navigation"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { StudentManagement } from "@/components/student-management"

export default function ManagementStudentsPage() {
  const searchParams = useSearchParams()
  const initialTab = searchParams.get("tab") === "account-requests" ? "account-requests" : undefined

  const { courseScopeVersion } = useInstructorDashboardV2()
  return (
    <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4 md:p-5">
      <StudentManagement key={courseScopeVersion} userType="instructor" embedInDashboard initialTab={initialTab} />
    </EmbedModuleCard>
  )
}
