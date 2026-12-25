"use client"

import { SyllabusSkeleton } from "@/components/syllabus/SyllabusSkeleton"
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "@/components/student/dashboard-v2/light-motion"
import { CourseSyllabusPanel } from "@/components/syllabus/CourseSyllabusPanel"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"

export default function DashboardV2SyllabusPage() {
  const router = useRouter()
  const [studentId, setStudentId] = useState("")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const studentSession = localStorage.getItem("studentSession")
    if (!studentSession) {
      router.push("/student/login")
      return
    }
    try {
      const session = JSON.parse(studentSession)
      setStudentId(session.databaseId?.toString() || sessionStorage.getItem("studentDatabaseId") || session.id?.toString() || "")
    } catch {
      router.push("/student/login")
    } finally {
      setMounted(true)
    }
  }, [router])

  const headers = useCallback(() => ({ "x-student-id": studentId }), [studentId])

  if (!mounted || !studentId) {
    return <SyllabusSkeleton />
  }

  return (
    <motion.div
      className="flex h-[max(28rem,calc(100dvh-9rem))] w-full min-w-0 flex-col overflow-hidden"
    >
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col">
        <CourseSyllabusPanel
          courseId={0}
          mode="student"
          fetchUrl="/api/student/syllabus"
          studentId={studentId}
          buildHeaders={headers}
        />
      </EmbedModuleCard>
    </motion.div>
  )
}
