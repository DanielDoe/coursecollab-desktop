"use client"

import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { campKey } from "@/lib/data/faculty-camp"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { useSearchParams, usePathname } from "next/navigation"
import { Layers, LayoutGrid, MessageCircle, Award } from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  facultyInnerMenuProps,
  FacultyModuleSideMenu,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"

const CAMP_BASE = `${FACULTY_DASHBOARD_BASE}/summer-camp`

const SUMMER_CAMP_NAV = [
  { section: "Summer Camp", id: "overview", label: "Programs & tracks", href: CAMP_BASE, icon: LayoutGrid },
  { id: "ecourses", label: "eCourses", href: CAMP_BASE + "?tab=ecourses", icon: Layers },
  {
    section: "Campers",
    id: "discussions",
    label: "Discussions",
    href: `${CAMP_BASE}/discussions`,
    icon: MessageCircle,
  },
  { id: "certificates", label: "Certificates", href: `${CAMP_BASE}/certificates`, icon: Award },
] as const

function activeSummerCampId(pathname: string): string {
  if (pathname.includes("/summer-camp/discussions")) return "discussions"
  if (pathname.includes("/summer-camp/certificates")) return "certificates"
  return "overview"
}

export default function SummerCampLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? ""
  const { courseScopeVersion } = useInstructorDashboardV2()
  const context = JSON.stringify([...campKey(), courseScopeVersion])
  const activeId =
    useSearchParams().get("tab") === "ecourses" && pathname.endsWith("/summer-camp")
      ? "ecourses"
      : activeSummerCampId(pathname)
  const isTrainingDetail = pathname.includes("/summer-camp/training/") || pathname.includes("/summer-camp/module/")

  if (isTrainingDetail)
    return (
      <div key={context + pathname} data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
        {children}
      </div>
    )
  return (
    <div data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4 md:p-5">
          <FacultyModuleSplitLayout
            splitMode="viewport"
            menuWidthClass="lg:w-48 xl:w-52"
            className="min-h-0 flex-1"
            menu={
              <FacultyModuleSideMenu
                {...facultyInnerMenuProps}
                moduleId="summer-camp"
                title="Summer Camp"
                activeId={activeId}
                items={[...SUMMER_CAMP_NAV]}
              />
            }
          >
            <div
              key={context + activeId}
              role="region"
              aria-label="Summer Camp content"
              data-lecture-pane=""
              tabIndex={0}
              className="@container/camp min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scrollbar-themed pr-2 pb-2 focus-visible:outline-none"
            >
              {children}
            </div>
          </FacultyModuleSplitLayout>
        </div>
      </EmbedModuleCard>
    </div>
  )
}
