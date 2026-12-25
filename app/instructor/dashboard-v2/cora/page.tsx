"use client"

import dynamic from "next/dynamic"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { ModulePageSkeleton } from "@/components/student/dashboard-v2/ModulePageSkeleton"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { cn } from "@/lib/utils"

const FacultyCoraDashboard = dynamic(
  () =>
    import("@/components/cora/platform/FacultyCoraDashboard").then((m) => ({
      default: m.FacultyCoraDashboard,
    })),
  { loading: () => <ModulePageSkeleton className="min-h-[420px]" /> },
)

export default function FacultyCoraPage() {
  const { coraImmersive, courseScopeVersion } = useInstructorDashboardV2()

  return (
    <PageEnter data-scroll-mode="panel" className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <EmbedModuleCard className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden shadow-none",
        coraImmersive && "border-0",
      )}>
        <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden", !coraImmersive && "p-2 sm:p-3 lg:p-4")}>
          <FacultyCoraDashboard key={courseScopeVersion} />
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
