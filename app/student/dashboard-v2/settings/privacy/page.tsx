"use client"

import { PrivacySecurityPanel } from "@/components/compliance/PrivacySecurityPanel"
import { getStudentAuthHeaders, logoutStudent } from "@/lib/auth"

export default function StudentPrivacySettingsPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Privacy & legal</h1>
      <PrivacySecurityPanel
        accountKind="student"
        authHeaders={getStudentAuthHeaders()}
        onDeleted={() => logoutStudent(true)}
      />
    </>
  )
}
