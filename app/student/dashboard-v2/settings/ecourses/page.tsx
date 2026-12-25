"use client"

import { EcoursesConnectPanel } from "@/components/canvas/EcoursesConnectPanel"
import { studentApiFetch } from "@/lib/auth"

export default function StudentEcoursesSettingsPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">eCourses</h1>
      <EcoursesConnectPanel role="student" fetchImpl={studentApiFetch} />
    </>
  )
}
