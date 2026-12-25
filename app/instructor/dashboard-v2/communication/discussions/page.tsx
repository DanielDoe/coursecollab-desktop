"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { FacultyCourseDiscussions } from "@/components/instructor/discussions/FacultyCourseDiscussions"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"

export default function CommunicationDiscussionsPage() {
  return (
    <PageEnter className={dashboardV2PageRootClass}>
      <EmbedModuleCard>
        <FacultyCourseDiscussions />
      </EmbedModuleCard>
    </PageEnter>
  )
}
