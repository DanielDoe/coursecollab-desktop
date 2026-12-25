"use client"

import dynamic from "next/dynamic"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { primeFacultyDashboard } from "@/lib/dashboard-v2/faculty-queries"
import { DashboardSkeleton } from "@/components/student/dashboard-v2/ModulePageSkeleton"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2PageStackClass } from "@/lib/dashboard-v2-layout"

const RoleDashboardPage = dynamic(
  () => import("@/components/dashboard-v2/RoleDashboardPage").then(m => m.RoleDashboardPage),
  { loading: DashboardSkeleton },
)

export default function InstructorDashboardV2Page() {
  const client = useQueryClient()
  useEffect(() => { void primeFacultyDashboard(client) }, [client])
  return (
    <PageEnter className={dashboardV2PageStackClass}>
      <RoleDashboardPage portal="faculty" />
    </PageEnter>
  )
}
