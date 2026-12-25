"use client"

import { FacultyHelpCenterHub } from "@/components/instructor/help/FacultyHelpCenterHub"

export function InstructorHelpCenterContent({ embedInDashboard = false }: { embedInDashboard?: boolean } = {}) {
  return embedInDashboard ? (
    <FacultyHelpCenterHub />
  ) : (
    <main className="mx-auto max-w-6xl p-4">
      <FacultyHelpCenterHub />
    </main>
  )
}
export default function InstructorHelpCenterPage() {
  return <InstructorHelpCenterContent />
}
