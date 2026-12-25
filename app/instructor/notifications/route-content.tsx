"use client"

import { FacultyNotificationsHub } from "@/components/instructor/notifications/FacultyNotificationsHub"
import Link from "next/link"

export function InstructorNotificationsContent({ embedInDashboard }: { embedInDashboard?: boolean } = {}) {
  return (
    <>
      {!embedInDashboard && (
        <Link className="inline-block p-4" href="/faculty/dashboard">
          Back to dashboard
        </Link>
      )}
      <FacultyNotificationsHub />
    </>
  )
}

export default function InstructorNotificationsPage() {
  return <InstructorNotificationsContent />
}
