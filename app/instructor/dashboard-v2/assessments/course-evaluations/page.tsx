"use client"

import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { useState } from "react"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import {
  InstructorCourseEvaluations,
  type CourseEvaluationNavSection,
} from "@/components/instructor/course-evaluations-hub"
import { ClipboardList, BarChart3, Clock, Layers } from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"

const SECTIONS: {
  id: CourseEvaluationNavSection
  label: string
  section: string
  icon: typeof ClipboardList
}[] = [
  { section: "Workspace", id: "overview", label: "Overview", icon: BarChart3 },
  { section: "Workspace", id: "evaluations", label: "Evaluations", icon: ClipboardList },
  { section: "Review", id: "pending-approval", label: "Pending approval", icon: Clock },
  { section: "Review", id: "canvas", label: "eCourses", icon: Layers },
]

export default function AssessmentsCourseEvaluationsPage() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const [activeSection, setActiveSection] = useState<CourseEvaluationNavSection>("overview")

  return (
    <PageEnter className={dashboardV2ModuleShellClass("panel")} data-scroll-mode="panel">
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col w-full min-w-0 overflow-hidden p-3 sm:p-4 md:p-5">
          <FacultyModuleSplitLayout
            menuWidthClass="lg:w-52 xl:w-56"
            menu={
              <FacultyModuleSideMenu
                moduleId="course-evaluations"
                title="Course Evaluations"
                {...facultyInnerMenuProps}
                mobileHorizontal
                activeId={activeSection}
                onSelect={(id) => setActiveSection(id as CourseEvaluationNavSection)}
                items={SECTIONS}
              />
            }
          >
            <div
              className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scrollbar-themed pr-1 pb-4 @container"
              key={courseScopeVersion + "-" + activeSection}
            >
              <InstructorCourseEvaluations
                activeSection={activeSection}
                onOpenEvaluations={() => setActiveSection("evaluations")}
                onOpenPending={() => setActiveSection("pending-approval")}
              />
            </div>
          </FacultyModuleSplitLayout>
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
