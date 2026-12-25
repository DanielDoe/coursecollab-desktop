"use client"

import { CalendarCheck, History, TrendingUp } from "lucide-react"
import { RewardsNav } from "./RewardsUI"

export const ATTENDANCE_HUB_BASE = "/student/dashboard-v2/attendance"

export type AttendanceBrowseId = "overview" | "history" | "analytics"

export function resolveAttendanceBrowseId(pathname: string | null): AttendanceBrowseId {
  const path = (pathname || "").replace(/\/$/, "")
  if (path.endsWith("/history")) return "history"
  if (path.endsWith("/analytics")) return "analytics"
  return "overview"
}

export function AttendanceBrowseNav({ activeId }: { activeId: AttendanceBrowseId; className?: string }) {
  return (
    <RewardsNav
      label="Attendance"
      activeId={activeId}
      items={[
        {
          id: "overview",
          label: "Overview",
          icon: CalendarCheck,
          href: ATTENDANCE_HUB_BASE,
        },
        {
          id: "history",
          label: "Session log",
          icon: History,
          href: `${ATTENDANCE_HUB_BASE}/history`,
        },
        {
          id: "analytics",
          label: "Insights",
          icon: TrendingUp,
          href: `${ATTENDANCE_HUB_BASE}/analytics`,
        },
      ]}
    />
  )
}
