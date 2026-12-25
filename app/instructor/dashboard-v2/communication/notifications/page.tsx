"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { FacultyNotificationsHub } from "@/components/instructor/notifications/FacultyNotificationsHub"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"

export default function CommunicationNotificationsPage() {
  return (
    <PageEnter className={dashboardV2PageRootClass}>
      <EmbedModuleCard>
        <FacultyNotificationsHub />
      </EmbedModuleCard>
    </PageEnter>
  )
}
