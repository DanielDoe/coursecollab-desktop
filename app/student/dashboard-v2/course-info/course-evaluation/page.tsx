"use client"

import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { SystemErrorBoundary } from "@/components/system-error-boundary"
import { CourseEvaluationPanel } from "@/components/student/course-evaluation-panel"
import { getStudentData } from "@/lib/auth"

export default function CourseEvaluationPage() {
  const router = useRouter()
  const [studentId, setStudentId] = useState<number | null>(null)
  const [session, setSession] = useState("ALL")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const data = getStudentData()
    const dbId = data?.databaseId ?? sessionStorage.getItem("studentDatabaseId")
    const section = data?.section ?? sessionStorage.getItem("studentSection") ?? "ALL"
    if (!dbId) {
      router.push("/student/login")
      return
    }
    setStudentId(parseInt(String(dbId), 10))
    setSession(section || "ALL")
    setLoading(false)
  }, [router])

  if (loading || !studentId) {
    return <ModuleListSkeleton rows={5} />
  }

  return (
    <PageEnter className="pb-8">
      <SystemErrorBoundary moduleName="Course Evaluation" fallbackTitle="Course evaluation">
        <CourseEvaluationPanel key={JSON.stringify([studentId, session])} studentId={studentId} session={session} />
      </SystemErrorBoundary>
    </PageEnter>
  )
}
