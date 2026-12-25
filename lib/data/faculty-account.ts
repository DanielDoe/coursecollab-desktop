"use client"
import { facultyOfferingsQuery } from "./faculty-offerings"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "./fetch-json"
import type { InstructorMembershipPlan } from "@/lib/instructor-membership-constants"

function retryRead(attempt: number, error: Error) {
  return (
    attempt === 0 &&
    (error instanceof TypeError ||
      error.name === "TimeoutError" ||
      ((error as { status?: number }).status ?? 0) >= 500)
  )
}
export function accountQuery<T>(path: string, id: string | null, enabled = true, ttl = 60000) {
  const scope = facultyOfferingsQuery().queryKey.slice(1)
  return {
    queryKey: ["faculty-account", ...scope, id, path],
    enabled: !!id && enabled,
    staleTime: ttl,
    gcTime: 300000,
    meta: { persist: false },
    retry: retryRead,
    retryDelay: 600,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      if (!id || String(facultyOfferingsQuery().queryKey[1]) !== id) throw Error("Sign in again.")
      return readJson<T>(
        await instructorApiFetch("/api/instructor/" + path + "?instructorId=" + encodeURIComponent(id), {
          signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
          cache: "no-store",
        }),
      )
    },
  }
}

export const planCatalog = {
  queryKey: ["faculty-plan-catalog"],
  staleTime: 120000,
  gcTime: 300000,
  retry: retryRead,
  retryDelay: 600,
  refetchOnWindowFocus: false,
  queryFn: async ({ signal }: { signal: AbortSignal }) => {
    const { plans } = await readJson<{ plans: (InstructorMembershipPlan & { annualSavingsCents: number })[] }>(
      await instructorApiFetch("/api/instructor/membership/plans", {
        signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
      }),
    )
    if (
      !Array.isArray(plans) ||
      !plans.length ||
      plans.some((p) => ![p.semesterPriceInCents, p.annualPriceInCents].every((v) => Number.isFinite(v) && v >= 0))
    )
      throw Error("Plans unavailable")
    return plans
  },
}
