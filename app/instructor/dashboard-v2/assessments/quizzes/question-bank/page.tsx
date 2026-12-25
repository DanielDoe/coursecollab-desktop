"use client"

import { Suspense } from "react"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { InstructorQuestionBankContent } from "@/components/instructor-question-bank-content"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"

export default function AssessmentsQuizzesQuestionBankPage() {
  return (
    <PageEnter data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex flex-1 min-h-0 flex-col overflow-hidden">
        <div className="flex flex-1 flex-col min-h-0 w-full min-w-0 overflow-hidden p-3 sm:p-4">
          <Suspense fallback={<ModuleListSkeleton rows={8} className="min-h-[300px]" />}>
            <InstructorQuestionBankContent embedded />
          </Suspense>
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
