"use client"

import dynamic from "next/dynamic"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Layers, QrCode, BarChart3, Users, Settings, TrendingUp, Trash2, BookOpen } from "lucide-react"

import { InstructorAttendanceOverview } from "@/components/attendance/instructor-attendance-overview"

import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"

const QRGenerator = dynamic(() => import("@/components/attendance/qr-generator").then((m) => m.QRGenerator), {
  loading: () => <p role="status">Loading attendance…</p>,
})
const InstructorAttendanceConfig = dynamic(
  () => import("@/components/attendance/instructor-attendance-config").then((m) => m.InstructorAttendanceConfig),
  { loading: () => <p role="status">Loading attendance…</p> },
)
const InstructorAttendanceAnalytics = dynamic(
  () =>
    import("@/components/attendance/instructor-attendance-analytics").then((m) => m.InstructorAttendanceAnalytics),
  { loading: () => <p role="status">Loading attendance…</p> },
)
const InstructorAttendanceManagement = dynamic(
  () =>
    import("@/components/attendance/instructor-attendance-management").then(
      (m) => m.InstructorAttendanceManagement,
    ),
  { loading: () => <p role="status">Loading attendance…</p> },
)
const InstructorAttendanceGradebook = dynamic(
  () =>
    import("@/components/attendance/instructor-attendance-gradebook").then((m) => m.InstructorAttendanceGradebook),
  { loading: () => <p role="status">Loading attendance…</p> },
)
const AttendanceTrash = dynamic(
  () => import("@/components/attendance/attendance-trash").then((m) => m.AttendanceTrash),
  { loading: () => <p role="status">Loading attendance…</p> },
)
const AttendanceCanvas = dynamic(() => import("./attendance-canvas"))
type MenuTab = "overview" | "configure" | "qr-code" | "analytics" | "management" | "gradebook" | "trash" | "canvas"

interface InstructorAttendanceContentProps {
  embedInDashboard?: boolean
}

export function InstructorAttendanceContent({ embedInDashboard }: InstructorAttendanceContentProps = {}) {
  const router = useRouter()
  const { courseScopeVersion } = useInstructorDashboardV2()
  const [activeMenu, setActiveMenu] = useState<MenuTab>("overview")
  const [instructorData, setInstructorData] = useState<{ id: string } | null>(null)

  useEffect(() => {
    const instructorSession = localStorage.getItem("instructorSession")
    if (!instructorSession) {
      router.push("/instructor/login")
      return
    }
    const instructor = JSON.parse(instructorSession)
    setInstructorData(instructor)
  }, [router, courseScopeVersion])

  const menuItems = [
    { id: "overview" as MenuTab, label: "Overview", icon: BarChart3 },
    { id: "configure" as MenuTab, label: "Sessions", icon: Settings },
    { id: "qr-code" as MenuTab, label: "QR codes", icon: QrCode },
    { id: "analytics" as MenuTab, label: "Analytics", icon: TrendingUp },
    { id: "management" as MenuTab, label: "Manage records", icon: Users },
    { id: "gradebook" as MenuTab, label: "Gradebook", icon: BookOpen },
    { id: "canvas" as MenuTab, label: "eCourses", icon: Layers },
    { id: "trash" as MenuTab, label: "Trash", icon: Trash2 },
  ]

  if (!instructorData?.id) return <p role="status">Loading attendance…</p>
  const panel = (
    <div
      key={courseScopeVersion + "-" + activeMenu}
      className={
        embedInDashboard
          ? "@container min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scrollbar-themed pr-1 pb-4 space-y-3"
          : "space-y-3"
      }
    >
      {activeMenu === "canvas" && <AttendanceCanvas />}

      {activeMenu === "overview" && instructorData?.id && (
        <InstructorAttendanceOverview
          instructorId={instructorData.id}
          embedInDashboard={embedInDashboard}
          onNavigate={setActiveMenu}
        />
      )}

      {activeMenu === "configure" && (
        <InstructorAttendanceConfig instructorId={String(instructorData?.id ?? "")} />
      )}

      {activeMenu === "qr-code" && <QRGenerator instructorId={String(instructorData?.id ?? "")} />}

      {activeMenu === "analytics" && <InstructorAttendanceAnalytics />}

      {activeMenu === "management" && instructorData?.id && (
        <InstructorAttendanceManagement instructorId={String(instructorData.id)} />
      )}

      {activeMenu === "gradebook" && (
        <InstructorAttendanceGradebook instructorId={String(instructorData?.id ?? "")} />
      )}

      {activeMenu === "trash" && <AttendanceTrash instructorId={String(instructorData?.id ?? "")} />}
    </div>
  )

  if (!embedInDashboard) {
    return <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[var(--background)] p-6">{panel}</div>
  }

  return (
    <FacultyModuleSplitLayout
      menuWidthClass="lg:w-52 xl:w-56"
      menu={
        <FacultyModuleSideMenu
          moduleId="attendance"
          title="Attendance"
          {...facultyInnerMenuProps}
          mobileHorizontal
          activeId={activeMenu}
          onSelect={(id) => setActiveMenu(id as MenuTab)}
          items={menuItems.map((item) => ({
            id: item.id,
            label: item.label,
            section: ["overview", "configure", "qr-code"].includes(item.id)
              ? "Workspace"
              : ["analytics", "management", "gradebook"].includes(item.id)
                ? "Review"
                : "Resources",
            icon: item.icon,
            tone: item.id === "trash" ? ("destructive" as const) : undefined,
          }))}
        />
      }
    >
      {panel}
    </FacultyModuleSplitLayout>
  )
}
