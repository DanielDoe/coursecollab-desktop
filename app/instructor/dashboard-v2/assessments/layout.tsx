"use client"

import { usePathname } from "next/navigation"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { InstructorMembershipDisclaimerBanner } from "@/components/governance/InstructorMembershipDisclaimerBanner"

export default function AssessmentsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const panel =
    pathname.endsWith("/assessments/attendance") ||
    pathname.endsWith("/assessments/course-evaluations") ||
    pathname.endsWith("/assessments/classroom-points") ||
    /\/assessments\/quizzes\/question-bank\/?$/.test(pathname) ||
    /\/assessments\/(quizzes|homework|mid-semester|finals)(\/\d+\/(edit|preview))?\/?$/.test(pathname)
  return (
    <div
      data-scroll-mode={panel ? "panel" : undefined}
      className={panel ? dashboardV2ModuleShellClass("panel") : "w-full min-w-0 overflow-x-hidden"}
    >
      <div className="shrink-0 [&:not(:empty)]:mb-4">
        <InstructorMembershipDisclaimerBanner />
      </div>
      {children}
    </div>
  )
}
