"use client"

import { NotetakerClientGate } from "@/components/ai-notetaker/notetaker-client-gate"
import { NotetakerHome } from "@/components/ai-notetaker/notetaker-home"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { useNativeApp } from "@/hooks/use-native-app"

export default function DashboardV2AiNotetakerPage() {
  const isNativeApp = useNativeApp()

  if (isNativeApp) {
    return (
      <div className={dashboardV2PageRootClass}>
        <NotetakerClientGate>
          <NotetakerHome />
        </NotetakerClientGate>
      </div>
    )
  }

  return (
    <PageEnter className={dashboardV2PageRootClass}>
      <NotetakerClientGate>
        <NotetakerHome />
      </NotetakerClientGate>
    </PageEnter>
  )
}
