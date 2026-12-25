"use client"

import { TradeCenterContent } from "@/components/trade-center-content"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"

import { PageEnter } from "@/components/student/dashboard-v2/light-motion"

export default function DashboardV2TradeCenterPage() {
  return (
    <PageEnter className={dashboardV2PageRootClass}>
      <TradeCenterContent embedInDashboard />
    </PageEnter>
  )
}
