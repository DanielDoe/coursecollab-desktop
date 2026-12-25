"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { AttendanceBrowseNav, resolveAttendanceBrowseId } from "@/components/student/dashboard-v2/AttendanceBrowseNav"

export function AttendanceBrowseShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const activeId = resolveAttendanceBrowseId(pathname)

  return (
    <div className="min-w-0 space-y-4">
      <AttendanceBrowseNav activeId={activeId} />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
