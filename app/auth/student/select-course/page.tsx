"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { PortalSignIn } from "@/components/auth/PortalSignIn"
import { StudentSelectCoursePanel } from "@/components/auth/StudentSelectCoursePanel"
import { DesktopAuthLoading } from "@/components/auth/DesktopAuthLoading"
import { getStudentData, isStudentAuthenticated } from "@/lib/auth"
import { resolveStudentPostLoginPath, syncAppearanceSetupFromServer } from "@/lib/appearance/appearance-setup"
import { bindStudentActiveEnrollment } from "@/lib/student-course-switch-client"
import { studentApiFetch } from "@/lib/auth"
import { studentEnrollmentCount, type StudentSelectCourseOption } from "@/lib/student-select-course"
import { tryRestoreStudentSessionFromRefresh } from "@/lib/student-session-restore-client"

export default function StudentSelectCoursePage() {
  const router = useRouter()
  const [enrollments, setEnrollments] = useState<StudentSelectCourseOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    router.prefetch("/student/dashboard-v2")
    void (async () => {
      if (!isStudentAuthenticated()) {
        const restored = await tryRestoreStudentSessionFromRefresh()
        if (cancelled) return
        if (!restored || !isStudentAuthenticated()) {
          router.replace("/auth/student")
          return
        }
      }
      const session = getStudentData()
      if (!session) {
        router.replace("/auth/student")
        return
      }
      try {
        const res = await studentApiFetch("/api/student/enrollments")
        const json = res.ok ? await res.json() : null
        const rows = (Array.isArray(json?.enrollments) ? json.enrollments : session.enrollments ?? []) as
          StudentSelectCourseOption[]
        if (cancelled) return
        if (rows.length === 0) {
          router.replace("/student/dashboard-v2")
          return
        }
        setEnrollments(rows)
      } catch {
        if (cancelled) return
        const fallback = (session.enrollments ?? []) as StudentSelectCourseOption[]
        if (studentEnrollmentCount(fallback) === 0) {
          router.replace("/student/dashboard-v2")
          return
        }
        setEnrollments(fallback)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [router])

  const continueAfterPick = async () => {
    const session = getStudentData()
    const appearanceSetupCompleted = session?.databaseId
      ? await syncAppearanceSetupFromServer(session.databaseId)
      : true
    router.replace(
      resolveStudentPostLoginPath({
        studentDbId: session?.databaseId ?? session?.id ?? "",
        hasChangedPassword: true,
        appearanceSetupCompleted,
        courseSelectionCompleted: true,
      }),
    )
  }

  const onSelect = async (course: StudentSelectCourseOption) => {
    if (saving) return
    setSaving(true)
    setError("")
    try {
      const current = getStudentData()
      const sameCourse =
        course.studentRowId != null &&
        current?.databaseId != null &&
        String(course.studentRowId) === String(current.databaseId)
      if (sameCourse) {
        await continueAfterPick()
        return
      }
      const ok = await bindStudentActiveEnrollment({
        courseId: course.courseId,
        section: course.section,
        studentRowId: course.studentRowId,
        sessionId: course.sessionId,
        academicTermId: course.academicTermId,
      })
      if (!ok) {
        setError("Could not open that course. Try again.")
        setSaving(false)
        return
      }
      await continueAfterPick()
    } catch {
      setError("Connection interrupted. Try opening the course again.")
      setSaving(false)
    }
  }

  return (
    <PortalSignIn portal="courses">
      {loading ? <DesktopAuthLoading label="Loading your courses" compact /> : (
        <StudentSelectCoursePanel enrollments={enrollments} loading={saving} error={error} onSelect={onSelect} />
      )}
    </PortalSignIn>
  )
}
