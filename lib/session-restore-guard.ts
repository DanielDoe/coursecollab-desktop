"use client"

import { portalPath, type Portal } from "./portal-session"

const STUDENT_EXPLICIT_SIGNOUT_KEY = "studentExplicitSignOut"
const FACULTY_EXPLICIT_SIGNOUT_KEY = "facultyExplicitSignOut"

function clearDesktopRefreshTokenSafe(): void {
  void import("@/lib/desktop-refresh-token").then(({ clearDesktopRefreshToken }) => {
    clearDesktopRefreshToken()
  })
}

export function isAuthPublicPath(pathname?: string): boolean {
  const path = pathname ?? (typeof window === "undefined" ? "" : window.location.pathname)
  if (!path) return typeof window === "undefined"
  return (
    path === "/" ||
    path.startsWith("/auth") ||
    path.includes("/login") ||
    path.includes("/signup") ||
    path.includes("/change-password")
  )
}

export function hasSignedOutQuery(): boolean {
  if (typeof window === "undefined") return false
  const params = new URLSearchParams(window.location.search)
  return params.get("signed_out") === "1" || params.get("change") === "1"
}

/** After an explicit sign-out, never silently rebuild a portal session. */
export function shouldBlockSessionRestore(role?: Portal): boolean {
  if (typeof window === "undefined") return true
  try {
    const portal = role ?? portalPath(window.location.pathname)
    const signedOut = (key: string) => sessionStorage.getItem(key) || localStorage.getItem(key)
    if ((portal !== "instructor" && signedOut(STUDENT_EXPLICIT_SIGNOUT_KEY)) ||
        (portal !== "student" && signedOut(FACULTY_EXPLICIT_SIGNOUT_KEY))) {
      return true
    }
  } catch {
    return true
  }
  if (hasSignedOutQuery()) return true
  return false
}

/** Drop stale local portal session blobs (keeps refresh token for silent restore). */
export function clearLeftoverClientSessions(role?: Portal): void {
  if (typeof window === "undefined") return
  try {
    if (role !== "instructor") {
      localStorage.removeItem("studentSession")
      for (const key of ["studentId", "studentName", "studentSection", "studentDatabaseId"]) sessionStorage.removeItem(key)
    }
    if (role !== "student") {
      localStorage.removeItem("instructorSession")
      localStorage.removeItem("instructorId")
      sessionStorage.removeItem("instructorId")
    }
    if (!role) {
      localStorage.removeItem("adminSession")
      localStorage.removeItem("adminId")
      sessionStorage.removeItem("adminId")
      sessionStorage.removeItem("adminUsername")
    }
  } catch {
    /* ignore */
  }
}

/** Explicit sign-out only — also revoke the desktop refresh token fallback. */
export function clearAllClientSessionsIncludingRefresh(): void {
  clearLeftoverClientSessions(portalPath(window.location.pathname))
  clearDesktopRefreshTokenSafe()
}
