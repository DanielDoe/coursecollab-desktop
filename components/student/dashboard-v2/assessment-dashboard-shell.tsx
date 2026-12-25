"use client"

import Link from "next/link"
import { History } from "lucide-react"
import type { ReactNode } from "react"
import { ExtendSelfServiceClosedBanner } from "@/components/student/ExtendSelfServiceClosedBanner"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { useAssessmentType } from "@/context/assessment-type-context"

export function AssessmentDashboardShell({
  main,
  sidebar,
}: {
  main: ReactNode
  sidebar?: ReactNode
}) {
  const assessmentConfig = useAssessmentType()
  const lead =
    assessmentConfig.assessmentType === "quiz"
      ? "Official and practice"
      : assessmentConfig.assessmentType === "homework"
        ? "Assigned work"
        : "Timed exams"

  return (
    <EmbedModuleCard>
      <div className="p-3 sm:p-4 md:p-5">
        <header className="mb-5 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{assessmentConfig.pluralName}</h1>
            <p className="mt-1 text-sm text-[var(--cc-text-muted)]">{lead} · Central time</p>
          </div>
          <Link href="/student/dashboard-v2/quiz-history" className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-muted">
            <History className="size-4"/>History
          </Link>
        </header>
        <div className="flex w-full min-w-0 flex-col gap-3">
          <ExtendSelfServiceClosedBanner />
          <div className="grid w-full min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(285px,32%)] xl:items-start">
            <div className="min-w-0">{main}</div>
            {sidebar ? <div className="min-w-0">{sidebar}</div> : null}
          </div>
        </div>
      </div>
    </EmbedModuleCard>
  )
}
