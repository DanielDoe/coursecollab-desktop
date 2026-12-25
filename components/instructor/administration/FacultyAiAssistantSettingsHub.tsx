"use client"
import { PolicyRetry } from "@/components/instructor/PolicyWorkspace"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  BarChart3,
  LayoutDashboard,
  Map,
  MessageSquare,
  Settings2,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { AITutorOverview } from "@/components/ai-tutor-overview"
import { AITutorStudents } from "@/components/ai-tutor-students"
import { AITutorConversations } from "@/components/ai-tutor-conversations"
import { AITutorStruggles } from "@/components/ai-tutor-struggles"
import { AITutorAnalytics } from "@/components/ai-tutor-analytics"
import { AITutorSettings } from "@/components/ai-tutor-settings"
import { FacultyCoraCopilotSettings } from "@/components/instructor/administration/FacultyCoraCopilotSettings"
import { FacultyCoraPlatformUsage } from "@/components/instructor/administration/FacultyCoraPlatformUsage"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { InstructorPolicyLoadingState } from "@/components/instructor/InstructorPolicyLoadingState"
import { useQuery } from "@tanstack/react-query"
import { facultyReadQuery } from "@/lib/data/faculty-read"

type Section =
  "settings" | "copilot" | "usage" | "overview" | "students" | "conversations" | "struggles" | "analytics"

interface AIStats {
  totalQuestions: number
  activeStudents: number
  averageResponseTime: number
  satisfactionScore: number
  strugglingStudents: number
  weeklyGrowth: number
}

const SECTION_META: Record<Section, { label: string; icon: LucideIcon }> = {
  settings: { label: "Cora Assistant", icon: Settings2 },
  copilot: { label: "Cora Copilot", icon: Sparkles },
  usage: { label: "How Cora is used", icon: Map },
  overview: { label: "Overview", icon: LayoutDashboard },
  students: { label: "Students", icon: Users },
  conversations: { label: "Conversations", icon: MessageSquare },
  struggles: { label: "Alerts", icon: TriangleAlert },
  analytics: { label: "Analytics", icon: BarChart3 },
}

export function FacultyAiAssistantSettingsHub() {
  const router = useRouter()
  const [section, setSection] = useState<Section>("settings")
  const statsQuery = useQuery({
    ...facultyReadQuery<{ stats: AIStats }>(
      "faculty-cora-stats",
      "instructor/ai-tutor/stats",
      60000,
      section === "overview",
    ),
    meta: { persist: false },
  })
  const stats = statsQuery.data?.stats
  useEffect(() => {
    const instructorSession = localStorage.getItem("instructorSession")
    if (!instructorSession) {
      router.push("/faculty/login")
      return
    }
  }, [router])

  const sideMenuItems = useMemo(
    () =>
      (Object.keys(SECTION_META) as Section[]).map((id) => ({
        id,
        section: "Cora",
        label: SECTION_META[id].label,
        icon: SECTION_META[id].icon,
        badge:
          id === "struggles" && (stats?.strugglingStudents ?? 0) > 0
            ? (stats?.strugglingStudents ?? 0)
            : undefined,
        tone: id === "struggles" && (stats?.strugglingStudents ?? 0) > 0 ? ("warning" as const) : undefined,
      })),
    [stats?.strugglingStudents],
  )

  return (
    <FacultyModuleSplitLayout
      menuWidthClass="lg:w-48 xl:w-52"
      className="min-h-0 flex-1 lg:gap-4"
      menu={
        <FacultyModuleSideMenu
          moduleId="ai-assistant-settings"
          title="Cora Assistant"
          activeId={section}
          onSelect={(id) => setSection(id as Section)}
          items={sideMenuItems}
          {...facultyInnerMenuProps}
          mobileHorizontal
        />
      }
    >
      <div
        key={section}
        className="min-h-0 flex-1 min-w-0 space-y-4 overflow-y-auto overscroll-contain pr-1 motion-safe:animate-in motion-safe:fade-in"
      >
        {section === "settings" ? <AITutorSettings embedInDashboard /> : null}
        {section === "copilot" ? <FacultyCoraCopilotSettings /> : null}
        {section === "usage" ? <FacultyCoraPlatformUsage /> : null}
        {section === "overview" ? (
          stats ? (
            <AITutorOverview stats={stats} embedInDashboard />
          ) : statsQuery.isFetching ? (
            <InstructorPolicyLoadingState moduleId="ai-assistant-settings" label="Loading overview…" />
          ) : (
            <PolicyRetry retry={() => void statsQuery.refetch()} />
          )
        ) : null}
        {section === "students" ? <AITutorStudents embedInDashboard /> : null}
        {section === "conversations" ? <AITutorConversations embedInDashboard /> : null}
        {section === "struggles" ? <AITutorStruggles embedInDashboard /> : null}
        {section === "analytics" ? <AITutorAnalytics embedInDashboard /> : null}
      </div>
    </FacultyModuleSplitLayout>
  )
}
