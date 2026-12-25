import { isFinalAssessmentDbType } from "@/lib/final-exam-policy"

/** Instructor-owned demo logins (dmdoep01 / dmdoep03 / DEMO001). Safe for client + server. */
export function isInstructorDemoStudentExternalId(studentId: string | null | undefined): boolean {
  const sid = String(studentId ?? "").trim().toLowerCase()
  if (!sid) return false
  return sid.startsWith("dmdoe") || sid === "demo001" || sid.includes("-demo-")
}

export function applyInstructorDemoExamIntegrity<T extends {
  requireFullscreen?: boolean
  trackTabSwitches?: boolean
  autoSubmitOnViolations?: boolean
  trackGeminiWindow?: boolean
}>(config: T): T {
  return {
    ...config,
    requireFullscreen: false,
    trackTabSwitches: false,
    autoSubmitOnViolations: false,
    trackGeminiWindow: false,
  }
}

export function instructorDemoBypassesFinalAvailabilityType(assessmentType?: string | null): boolean {
  return assessmentType == null || isFinalAssessmentDbType(assessmentType)
}
