"use client"

import { FlashcardsHome } from "@/components/student/flashcards/flashcards-home"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"

export default function DashboardV2FlashcardsPage() {
  return (
    <PageEnter className={dashboardV2PageRootClass}>
      <FlashcardsHome />
    </PageEnter>
  )
}
