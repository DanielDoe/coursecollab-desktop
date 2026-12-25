"use client"

import { use } from "react"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { QuizResults } from "@/components/quiz-results"

export default function InstructorDashboardV2ResultDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)

  const { courseScopeVersion } = useInstructorDashboardV2()
  return (
    <div key={id + ":" + courseScopeVersion} className="w-full min-w-0 overflow-x-hidden">
      <QuizResults attemptId={id} isAdminView userType="instructor" embedInDashboard />
    </div>
  )
}
