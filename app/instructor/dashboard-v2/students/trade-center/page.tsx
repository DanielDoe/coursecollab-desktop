"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { Layers, ChartNoAxesCombined } from "lucide-react"
import { InstructorTradeCenterOverview } from "@/components/instructor-trade-center-overview"
const InstructorTradeCenterConfig = dynamic(
  () => import("@/components/instructor-trade-center-config").then((m) => m.InstructorTradeCenterConfig),
  { loading: Loading },
)
const InstructorTradeCenterAnalytics = dynamic(
  () => import("@/components/instructor-trade-center-analytics").then((m) => m.InstructorTradeCenterAnalytics),
  { loading: Loading },
)
const InstructorTradeCenterDonations = dynamic(
  () => import("@/components/instructor-trade-center-donations").then((m) => m.InstructorTradeCenterDonations),
  { loading: Loading },
)
const InstructorTradeCenterActivitySettings = dynamic(
  () =>
    import("@/components/instructor-trade-center-activity-settings").then(
      (m) => m.InstructorTradeCenterActivitySettings,
    ),
  { loading: Loading },
)
const InstructorTradeCenterRolloverTrades = dynamic(
  () =>
    import("@/components/instructor-trade-center-rollover-trades").then(
      (m) => m.InstructorTradeCenterRolloverTrades,
    ),
  { loading: Loading },
)
const InstructorTradeCenterTradeLog = dynamic(
  () => import("@/components/instructor-trade-center-trade-log").then((m) => m.InstructorTradeCenterTradeLog),
  { loading: Loading },
)
import { InstructorMembershipDisclaimerBanner } from "@/components/governance/InstructorMembershipDisclaimerBanner"
import { getInstructorData } from "@/lib/auth"
import { BarChart3, Settings, Gift, Users, RotateCw, History } from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { FacultyModuleSideMenu, facultyInnerMenuProps } from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { TC_SPINNER } from "@/lib/trade-center/trade-center-instructor-ui"
import { cn } from "@/lib/utils"

function Loading() {
  return (
    <div role="status" className="p-6 text-sm">
      Loading Trade Center…
    </div>
  )
}
const Courses = dynamic(() => import("@/components/instructor-trade-center-courses"), { loading: Loading })
type MenuTab =
  | "courses"
  | "overview"
  | "config"
  | "analytics"
  | "donations"
  | "trade-log"
  | "rollover-trades"
  | "activity-settings"

const MENU_ITEMS = [
  { id: "overview", label: "Overview", icon: ChartNoAxesCombined, section: "Workspace" },
  { id: "analytics", label: "Student analytics", icon: BarChart3, section: "Workspace" },
  { id: "donations", label: "Donations", icon: Gift, section: "Review" },
  { id: "trade-log", label: "Trade log", icon: History, section: "Review" },
  { id: "rollover-trades", label: "Rollover trades", icon: RotateCw, section: "Review" },
  { id: "config", label: "Conversion rules", icon: Settings, section: "Manage" },
  { id: "activity-settings", label: "Activity settings", icon: Users, section: "Manage" },
  { id: "courses", label: "eCourses", icon: Layers, section: "Manage" },
]
export default function StudentsTradeCenterPage() {
  const [instructorId, setInstructorId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const { courseScopeVersion } = useInstructorDashboardV2()
  const [activeMenu, setActiveMenu] = useState<MenuTab>("overview")

  useEffect(() => {
    const instructor = getInstructorData()
    if (!instructor?.id) return setLoading(false)
    setInstructorId(parseInt(instructor.id.toString(), 10))
    setLoading(false)
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className={cn("mx-auto h-8 w-8", TC_SPINNER)} />
      </div>
    )
  }

  if (!instructorId) return <p role="alert">Sign in as an instructor to review trades.</p>

  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 lg:p-4">
      <InstructorMembershipDisclaimerBanner />
      <FacultyModuleSplitLayout
        className="lg:gap-4"
        scrollMode="panel"
        menuWidthClass="lg:w-48 xl:w-52"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            mobileHorizontal
            moduleId="trade-center"
            title="Trade Center"
            activeId={activeMenu}
            onSelect={(id) => setActiveMenu(id as MenuTab)}
            items={MENU_ITEMS}
          />
        }
      >
        <div
          key={activeMenu + courseScopeVersion}
          className="@container flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-contain pr-1 text-sm text-[var(--cc-text)]"
        >
          {activeMenu === "courses" && <Courses />}
          {activeMenu === "overview" && <InstructorTradeCenterOverview instructorId={instructorId} />}
          {activeMenu === "config" && <InstructorTradeCenterConfig />}
          {activeMenu === "analytics" && <InstructorTradeCenterAnalytics instructorId={instructorId} />}
          {activeMenu === "donations" && <InstructorTradeCenterDonations instructorId={instructorId} />}
          {activeMenu === "trade-log" && <InstructorTradeCenterTradeLog instructorId={instructorId} />}
          {activeMenu === "rollover-trades" && <InstructorTradeCenterRolloverTrades instructorId={instructorId} />}
          {activeMenu === "activity-settings" && <InstructorTradeCenterActivitySettings />}
        </div>
      </FacultyModuleSplitLayout>
    </div>
  )
}
