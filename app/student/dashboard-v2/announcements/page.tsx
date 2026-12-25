"use client"

import { useSearchParams } from "next/navigation"
import { AnnouncementsFeedRedesign } from "@/components/announcements-feed-redesign"
import { useClientScope, scopeToken } from "@/lib/data/scope"

export default function DashboardV2AnnouncementsPage() {
  const scope = useClientScope()
  const open = Number(useSearchParams().get("open"))
  if (!scope.userId || (scope.role !== "student" && scope.role !== "guest")) {
    return (
      <a className="block rounded-2xl bg-card p-6 underline" href="/auth/student">
        Sign in to see announcements
      </a>
    )
  }
  return (
    <AnnouncementsFeedRedesign
      key={scopeToken(scope)}
      studentId={scope.userId}
      embedInDashboard
      initialOpenId={Number.isSafeInteger(open) && open > 0 ? open : null}
    />
  )
}
