"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "@/components/student/dashboard-v2/light-motion"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { FacultyCoraPlatformNav } from "@/components/cora/platform/FacultyCoraPlatformNav"
import { FacultyCoraHomePanel } from "@/components/cora/platform/FacultyCoraHomePanel"

import dynamic from "next/dynamic"
import { FacultyCoraToolPicker } from "./FacultyCoraToolPicker"
import { useFacultyCoraContext } from "@/hooks/use-faculty-cora-context"
import { useCoraChrome } from "@/hooks/use-cora-chrome"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { getInstructorData } from "@/lib/auth"
import {
  facultyCoraCapability,
  type FacultyCoraCapability,
} from "@/lib/cora/faculty-capabilities"
import {
  isFacultyCoraCapabilityTab,
  type FacultyCoraPlatformTab,
} from "@/lib/cora/faculty-platform-nav"
import { cn } from "@/lib/utils"

function PanelLoading() {
  return <div role="status" className="min-h-64 animate-pulse rounded-2xl bg-[var(--muted)] p-5 text-sm">Loading…</div>
}

const FacultyCoraWorkspacePanel = dynamic(() => import("./FacultyCoraWorkspacePanel").then(m => m.FacultyCoraWorkspacePanel), { loading: PanelLoading })
const FacultyCoraInsightsPanel = dynamic(() => import("./FacultyCoraInsightsPanel").then(m => m.FacultyCoraInsightsPanel), { loading: PanelLoading })
const FacultyCoraPreferencesPanel = dynamic(() => import("./FacultyCoraPreferencesPanel").then(m => m.FacultyCoraPreferencesPanel), { loading: PanelLoading })
const FacultyCoraAutomatePanel = dynamic(() => import("./FacultyCoraAutomatePanel").then(m => m.FacultyCoraAutomatePanel), { loading: PanelLoading })
const FacultyCoraCapabilityPanel = dynamic(() => import("./FacultyCoraCapabilityPanel").then(m => m.FacultyCoraCapabilityPanel), { loading: PanelLoading })
export type FacultyCoraWorkspaceBootstrap = {
  capabilityId?: string
  prompt?: string
  nonce: number
}

export function FacultyCoraDashboard() {
  const chrome = useCoraChrome()
  const { coraImmersive, setCoraImmersive } = useInstructorDashboardV2()
  const content = useRef<HTMLDivElement>(null)
  const [activeTab, setActiveTab] = useState<FacultyCoraPlatformTab>("home")
  const [instructorName, setInstructorName] = useState<string>()
  const [workspaceBootstrap, setWorkspaceBootstrap] = useState<FacultyCoraWorkspaceBootstrap | null>(null)

  const {
    status,
    error,
    courseTitle,
    courseCode,
    insights,
    capabilities,
    retrySetup,
  } = useFacultyCoraContext(true)

  useEffect(() => {
    const data = getInstructorData() as { name?: string; fullName?: string } | null
    setInstructorName(data?.name ?? data?.fullName)
  }, [])

  useEffect(() => {
    if (activeTab !== "workspace" && coraImmersive) setCoraImmersive(false)
  }, [activeTab, coraImmersive, setCoraImmersive])

  useEffect(() => {
    if (!coraImmersive) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCoraImmersive(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [coraImmersive, setCoraImmersive])

  useEffect(() => {
    if (!("requestIdleCallback" in window)) return
    const id = window.requestIdleCallback(() => {
      void import("./FacultyCoraWorkspacePanel").catch(() => undefined)
    })
    return () => window.cancelIdleCallback(id)
  }, [])

  const startCapability = useCallback((capability: FacultyCoraCapability, prompt?: string) => {
    setWorkspaceBootstrap({
      capabilityId: capability.id,
      prompt,
      nonce: Date.now(),
    })
    setActiveTab("workspace")
  }, [])

  const courseLabel = [courseCode, courseTitle].filter(Boolean).join(" · ") || null
  const [chatMounted, setChatMounted] = useState(false)
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0
    if (activeTab === "workspace") setChatMounted(true)
  }, [activeTab])
  const activeCapability = isFacultyCoraCapabilityTab(activeTab)
    ? capabilities.find((item) => item.id === activeTab) ?? facultyCoraCapability(activeTab)
    : null

  return (
    <FacultyModuleSplitLayout
      className="min-h-0 min-w-0 flex-1 gap-2 overflow-hidden sm:gap-3 lg:gap-4"
      menuWidthClass="w-full lg:w-52 xl:w-56"
      menu={
        coraImmersive ? null : (
          <FacultyCoraPlatformNav activeTab={activeTab} onNavigate={setActiveTab} chrome={chrome} />
        )
      }
    >
      <div ref={content} role="region" aria-label="Copilot content"
        className={cn("relative h-full min-h-0 min-w-0 flex-1 overflow-x-hidden overscroll-contain",
          activeTab === "workspace" ? "overflow-y-hidden" : "overflow-y-auto")}>
        {activeTab === "home" && status === "error" && (
          <p role="alert" className="mb-2 text-sm">{error} <button type="button" className="underline" onClick={() => void retrySetup()}>Retry course context</button></p>
        )}
        {activeTab === "tools" && <div className="space-y-3">
          <h1 className="text-xl font-semibold">Teaching tools</h1>
          <FacultyCoraToolPicker onPick={prompt => startCapability(facultyCoraCapability("assistant"), prompt)} />
        </div>}
          {(chatMounted || activeTab === "workspace") && (
            <motion.div
              key="workspace"
              hidden={activeTab !== "workspace"}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="h-full min-h-0 min-w-0"
            >
              <FacultyCoraWorkspacePanel
                visible={activeTab === "workspace"}
                capabilityId={workspaceBootstrap?.capabilityId}
                initialPrompt={workspaceBootstrap?.prompt}
                bootstrapNonce={workspaceBootstrap?.nonce}
                fillHeight
                immersive={coraImmersive}
                onToggleImmersive={() => setCoraImmersive(!coraImmersive)}
              />
            </motion.div>
          )}

        <AnimatePresence mode="wait">
          {activeTab === "home" && (
            <motion.div key="home" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <FacultyCoraHomePanel
                instructorName={instructorName}
                courseCode={courseCode}
                courseLabel={courseLabel}
                capabilities={capabilities}
                insights={insights}
                chrome={chrome}
                onOpenCapability={(capability) => setActiveTab(capability.id)}
                onOpenInsights={() => setActiveTab("insights")}
                onOpenWorkspace={() => setActiveTab("workspace")}
              />
            </motion.div>
          )}

          {activeCapability ? (
            <motion.div
              key={activeCapability.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="min-w-0"
            >
              <FacultyCoraCapabilityPanel
                capability={activeCapability}
                chrome={chrome}
                onAsk={startCapability}
              >
                {activeTab === "insights" ? (
                  <FacultyCoraInsightsPanel
                    initialInsights={insights}
                    capabilities={capabilities}
                    onStartCapability={startCapability}
                  />
                ) : null}
                {activeTab === "automate" ? <FacultyCoraAutomatePanel /> : null}
              </FacultyCoraCapabilityPanel>
            </motion.div>
          ) : null}

          {activeTab === "preferences" && (
            <motion.div key="preferences" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <FacultyCoraPreferencesPanel />
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </FacultyModuleSplitLayout>
  )
}
