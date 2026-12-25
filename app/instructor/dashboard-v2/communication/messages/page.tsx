"use client"
import { getInstructorScopeHeaders } from "@/lib/instructor-client-scope-headers"
import { Suspense } from "react"
import dynamic from "next/dynamic"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"

const MessagesInbox = dynamic(() => import("@/components/messages/MessagesInbox").then((m) => m.MessagesInbox), {
  loading: () => <ModuleListSkeleton rows={5} />,
})
export default function FacultyMessagesPage() {
  // Scope events can repeat with identical headers. Keep the active draft in that case.
  useInstructorDashboardV2()
  const scope = JSON.stringify(getInstructorScopeHeaders())
  return (
    <div className={dashboardV2PageRootClass}>
      <EmbedModuleCard>
        <Suspense fallback={<ModuleListSkeleton rows={5} />}>
          <MessagesInbox key={scope} portal="instructor" />
        </Suspense>
      </EmbedModuleCard>
    </div>
  )
}
