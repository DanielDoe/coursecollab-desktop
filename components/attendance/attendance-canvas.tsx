"use client"
import { useState } from "react"
import ClassroomCanvas from "@/components/instructor/ClassroomCanvas"
import { useAttendanceSections, useAttendanceRefresh } from "@/lib/data/faculty-attendance"
import { defaultFacultySessionFilter } from "@/hooks/use-instructor-scope-key"
export default function AttendanceCanvas() {
  const [section, change] = useState(defaultFacultySessionFilter)
  const { availableSessions, sectionsError, loadingSessions } = useAttendanceSections()
  const refresh = useAttendanceRefresh()
  if (sectionsError)
    return (
      <p role="alert">
        Sections unavailable.{" "}
        <button className="underline" onClick={() => void refresh()}>
          Retry
        </button>
      </p>
    )
  if (loadingSessions) return <p role="status">Loading sections…</p>
  return (
    <ClassroomCanvas
      attendance
      sessions={availableSessions.map((s) => s.code)}
      section={section}
      change={change}
    />
  )
}
