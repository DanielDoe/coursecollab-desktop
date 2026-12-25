"use client"

import { studentApiFetch } from "@/lib/auth"
import type { MembershipTier } from "@/lib/membership-constants"
import { cachedFetchJson } from "@/lib/student-client-cache"

// Shared display state only. Billing and protected actions still use the server.
export function loadStudentTier(studentId: string | number): Promise<MembershipTier> {
  return cachedFetchJson<MembershipTier>(`membership:tier:${studentId}`, async () => {
    const res = await studentApiFetch(`/api/student/membership?studentId=${encodeURIComponent(studentId)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw new Error("Membership unavailable")
    const tier = (await res.json())?.membership?.tier
    if (tier !== "Scholar" && tier !== "Explorer" && tier !== "Trailblazer") {
      throw new Error("Missing or unknown membership tier")
    }
    return tier
  }, 60_000)
}
