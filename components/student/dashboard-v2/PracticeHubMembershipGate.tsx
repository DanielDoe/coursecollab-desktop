"use client"

import { useEffect, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useClientScope } from "@/lib/data/scope"
import { PracticeLoading } from "./PracticeHero"
import Link from "next/link"
import { Crown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SolidListThumbTile } from "@/components/student/dashboard-v2/SignatureListCard"
import { EMBED_MATERIAL_PANEL } from "@/components/student/dashboard-v2/embed-module-ui"
import { resolveStudentDatabaseId, studentApiFetch } from "@/lib/auth"
import { canAccessPracticeHub, PRACTICE_HUB_MIN_TIER } from "@/lib/practice-hub-access"
import type { MembershipTier } from "@/lib/membership-constants"
import { DEV_MODE_UNRESTRICTED_ACCESS } from "@/lib/membership-constants"
import { usePracticeChrome } from "@/hooks/use-practice-chrome"
import { cn } from "@/lib/utils"
import { useRouter } from "next/navigation"

export function PracticeHubMembershipGate({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { roles } = usePracticeChrome()
  const scope = useClientScope()
  const id = resolveStudentDatabaseId()
  const {
    data: tier,
    isLoading,
    isError,
    refetch,
  } = useQuery<MembershipTier>({
    queryKey: ["practice-membership", scope, id],
    enabled: !!id,
    staleTime: 60000,
    retry: 1,
    queryFn: async () => {
      const res = await studentApiFetch("/api/student/membership?studentId=" + id, {
        signal: AbortSignal.timeout(12000),
      })
      if (!res.ok) throw Error()
      const data = await res.json()
      return data.membership?.effectiveFeatureTier ?? data.membership?.tier ?? "Scholar"
    },
  })
  useEffect(() => {
    if (!id) router.push("/student/login")
  }, [router, id])
  if (isError)
    return (
      <button className="rounded-xl border p-4" onClick={() => void refetch()}>
        Couldn’t check access. Retry
      </button>
    )
  if (isLoading || !tier) return <PracticeLoading />
  if (!DEV_MODE_UNRESTRICTED_ACCESS && !canAccessPracticeHub(tier)) {
    return (
      <div
        className={cn(
          "flex flex-col gap-4 rounded-xl p-4 sm:flex-row sm:items-center sm:p-5",
          EMBED_MATERIAL_PANEL,
        )}
      >
        <SolidListThumbTile thumb={roles.hero} icon={Crown} />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-[var(--cc-text)]">{PRACTICE_HUB_MIN_TIER} required</h3>
          <p className="mt-0.5 text-sm text-[var(--cc-text-muted)]">
            Practice Hub topics, sessions, and leaderboard unlock with {PRACTICE_HUB_MIN_TIER} membership or
            higher.
          </p>
        </div>
        <Button
          className="shrink-0 rounded-xl border-0 shadow-sm hover:opacity-90"
          style={{ backgroundColor: roles.cta.fill, color: roles.cta.icon }}
          asChild
        >
          <Link href="/student/dashboard-v2/membership">View plans</Link>
        </Button>
      </div>
    )
  }

  return <>{children}</>
}
