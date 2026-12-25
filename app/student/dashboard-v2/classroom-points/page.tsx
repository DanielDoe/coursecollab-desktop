"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { getStudentData } from "@/lib/auth"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { ModulePageSkeleton } from "@/components/student/dashboard-v2/ModulePageSkeleton"

import { ClassroomPointsV2 } from "@/components/student/dashboard-v2/ClassroomPointsV2"

export default function DashboardV2ClassroomPointsPage() {
  const router = useRouter()
  const [studentId, setStudentId] = useState<number | null>(null)
  const [studentSection, setStudentSection] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const session = getStudentData()
    const dbId = session?.databaseId ?? sessionStorage.getItem("studentDatabaseId")
    const rosterId = session?.id ?? sessionStorage.getItem("studentId")
    const section = session?.section ?? sessionStorage.getItem("studentSection") ?? ""

    if (!rosterId || !dbId) {
      router.push("/student/login")
      return
    }

    setStudentId(Number.parseInt(dbId, 10))
    setStudentSection(section)
    setLoading(false)
  }, [router])

  if (loading || !studentId) {
    return <ModulePageSkeleton />
  }

  return (
    <PageEnter className={dashboardV2PageRootClass}>
      <ClassroomPointsV2 key={studentId} studentId={studentId} studentSession={studentSection} />
    </PageEnter>
  )
}
