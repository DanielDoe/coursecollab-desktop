import type { NextRequest } from "next/server"

export type Portal = "student" | "instructor"

export function portalPath(path: string): Portal | undefined {
  if (/^\/(?:student|guest|auth\/student)(?:\/|$)/.test(path)) return "student"
  if (/^\/(?:faculty|instructor|auth\/faculty)(?:\/|$)/.test(path)) return "instructor"
}

// Select a credential only. The server still verifies the token, role and claimed identity.
export function requestPortal(request: NextRequest): Portal | undefined {
  const header = request.headers.get("x-cc-portal")
  if (header === "student" || header === "instructor") return header
  const path = request.nextUrl?.pathname ?? ""
  const student = request.headers.has("x-student-id")
  const instructor = request.headers.has("x-instructor-id")
  if (student !== instructor) return student ? "student" : "instructor"
  const api = portalPath(path.replace(/^\/api/, ""))
  if (api) return api
  const ref = request.headers.get("referer")
  if (ref) {
    try { return portalPath(new URL(ref).pathname) } catch { return undefined }
  }
}

export function portalCookie(base: string, role?: string) {
  return role === "student" || role === "instructor" ? base + "_" + role : base
}
