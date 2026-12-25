"use client"

import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { useState } from "react"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import {
  InstructorClassroomPoints,
  type ClassroomPointsNavSection,
} from "@/components/instructor-classroom-points"
import { ClipboardList, BarChart3, Clock, History, Users, Settings, Layers } from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"

const SECTIONS: {
  id: ClassroomPointsNavSection
  label: string
  section: string
  icon: typeof ClipboardList
}[] = [
  { section: "Workspace", id: "overview", label: "Overview", icon: BarChart3 },
  { section: "Workspace", id: "code-submissions", label: "Assignments", icon: ClipboardList },
  { section: "Review", id: "pending-approvals", label: "Approvals", icon: Clock },
  { section: "Review", id: "recent-awards", label: "Recent awards", icon: History },
  { section: "Review", id: "students", label: "Leaderboard", icon: Users },
  { section: "Manage", id: "canvas", label: "eCourses", icon: Layers },
  { section: "Manage", id: "configuration", label: "Configuration", icon: Settings },
]

export default function AssessmentsClassroomPointsPage() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const [activeSection, setActiveSection] = useState<ClassroomPointsNavSection>("overview")

  return (
    <PageEnter className={dashboardV2ModuleShellClass("panel")} data-scroll-mode="panel">
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col w-full min-w-0 overflow-hidden p-3 sm:p-4 md:p-5">
          <FacultyModuleSplitLayout
            menuWidthClass="lg:w-52 xl:w-56"
            menu={
              <FacultyModuleSideMenu
                moduleId="classroom-points"
                title="Classroom Points"
                {...facultyInnerMenuProps}
                mobileHorizontal
                activeId={activeSection}
                onSelect={(id) => setActiveSection(id as ClassroomPointsNavSection)}
                items={SECTIONS}
              />
            }
          >
            <InstructorClassroomPoints key={courseScopeVersion} activeSection={activeSection} />
          </FacultyModuleSplitLayout>
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
