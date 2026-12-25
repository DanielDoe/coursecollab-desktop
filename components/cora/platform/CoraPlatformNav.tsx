"use client"

import type { ReactNode } from "react"
import { CORA_PLATFORM_NAV, type CoraPlatformTab } from "@/lib/cora/platform-nav"
import { StudentModuleMenu } from "@/components/student/dashboard-v2/StudentModuleMenu"

const items = CORA_PLATFORM_NAV.map(item => ({
  ...item,
  label: item.id === "home" ? "For you" : item.id === "workspace" ? "Tutor" : item.label,
}))

export function CoraPlatformNav({ activeTab, onNavigate, immersive, children }: {
  activeTab: CoraPlatformTab
  onNavigate: (tab: CoraPlatformTab) => void
  immersive: boolean
  children: ReactNode
}) {
  return (
    <StudentModuleMenu moduleId="ai-tutor" title="Cora tools" items={items} activeId={activeTab}
      onSelect={id => onNavigate(id as CoraPlatformTab)} immersive={immersive} fill={immersive}>
      {children}
    </StudentModuleMenu>
  )
}
