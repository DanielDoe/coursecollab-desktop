"use client"

import { useCallback, useEffect, useState } from "react"
import dynamic from "next/dynamic"
function PanelSkeleton(){return <div role="status" aria-label="Loading study tools" className="h-64 rounded-2xl bg-muted motion-safe:animate-pulse"/>}
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "@/components/student/dashboard-v2/light-motion"
import { Button } from "@/components/ui/button"
import { CardWrapper } from "@/components/student/dashboard-v2/CardWrapper"
import { getStudentAuthHeaders, getStudentData } from "@/lib/auth"
import { loadStudentTier } from "@/lib/student-tier-client"
import type { MembershipTier } from "@/lib/membership-constants"
import { canAccessAiTutor, AI_TUTOR_UPGRADE_MESSAGE } from "@/lib/ai-tutor-access"
import { TutorSettingsDrawer } from "@/components/ai-tutor/TutorSettingsDrawer"
import type { CoraPlatformTab } from "@/lib/cora/platform-nav"
const CoraHomePanel = dynamic(() => import("./CoraHomePanel").then(m=>m.CoraHomePanel), {loading:PanelSkeleton})
import { CoraPlatformNav } from "@/components/cora/platform/CoraPlatformNav"
import { CoraWorkspacePanel } from "@/components/cora/platform/CoraWorkspacePanel"
const CoraSolvePanel = dynamic(() => import("./CoraSolvePanel").then(m=>m.CoraSolvePanel), {loading:PanelSkeleton})
const CoraLearnPanel = dynamic(() => import("./CoraLearnPanel").then(m=>m.CoraLearnPanel), {loading:PanelSkeleton})
const CoraCodePanel = dynamic(() => import("./CoraCodePanel").then(m=>m.CoraCodePanel), {loading:PanelSkeleton})
const CoraInsightsPanel = dynamic(() => import("./CoraInsightsPanel").then(m=>m.CoraInsightsPanel), {loading:PanelSkeleton})
const CoraStudyPlanPanel = dynamic(() => import("./CoraStudyPlanPanel").then(m=>m.CoraStudyPlanPanel), {loading:PanelSkeleton})
const CoraToolsPanel = dynamic(() => import("./CoraToolsPanel").then(m=>m.CoraToolsPanel), {loading:PanelSkeleton})
const CoraPreferencesPanel = dynamic(() => import("./CoraPreferencesPanel").then(m=>m.CoraPreferencesPanel), {loading:PanelSkeleton})
import { useDashboardV2 } from "@/components/student/dashboard-v2/DashboardV2Context"
import {
  loadCoraTutorPreferences,
  saveCoraTutorPreferences,
  type CoraLearningMemory,
  type CoraTutorPreferences,
  DEFAULT_TUTOR_PREFERENCES,
  DEFAULT_LEARNING_MEMORY,
} from "@/lib/cora/preferences-storage"
import type { CoraPrivacySettings } from "@/lib/cora/privacy/cora-privacy-settings"
import type { StudentCoraCapability } from "@/lib/cora/student-capabilities"
import {
  buildStudentCoraTodayRecommendations,
  resolveCoraTodayLink,
  type CoraTodayRecommendation,
} from "@/lib/cora/today-recommendations"
import {
  findCoraConversationForCapability,
  loadCoraConversationsFromStorage,
} from "@/lib/cora/conversation-storage"
import { useStudentCoraContext } from "@/hooks/use-student-cora-context"
import { StudentCoraSetupOverlay } from "@/components/cora/platform/StudentCoraSetupOverlay"
import { isStudentCoraContextStale } from "@/lib/cora/student-cora-context-store"
import {
  STUDENT_CORA_SETUP_STEPS,
  type StudentCoraSetupStepId,
} from "@/lib/cora/student-cora-context"
import { useCoraChrome } from "@/hooks/use-cora-chrome"
import { peekSolveHandoff } from "@/lib/cora/solve-handoff"


export type CoraWorkspaceBootstrap = {
  draft?:{text:string,files:import("@/lib/cora/chat-attachments").ChatAttachment[]}
  capabilityId?: string
  prompt?: string
  resumeConversationId?: string
  nonce: number
}

export function CoraDashboard() {
  const router = useRouter()
  const chrome = useCoraChrome()
  const { coraImmersive, setCoraImmersive } = useDashboardV2()
  const [activeTab, setActiveTab] = useState<CoraPlatformTab>("workspace")
  const [planRetry, setPlanRetry] = useState(0)
  const [membershipFailed,setMembershipFailed]=useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [effectiveTier, setEffectiveTier] = useState<MembershipTier | null>(null)
  const [studentId, setStudentId] = useState("")
  const [studentName, setStudentName] = useState<string>()
  const [recommendations, setRecommendations] = useState<CoraTodayRecommendation[]>([])
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [initialToolId, setInitialToolId] = useState<string | null>(null)
  const [solveDomain, setSolveDomain] = useState<"circuit" | "coding" | "generic">("generic")
  const [solveHandoffNonce, setSolveHandoffNonce] = useState(0)
  const [workspaceBootstrap, setWorkspaceBootstrap] = useState<CoraWorkspaceBootstrap | null>(null)
  const [forceSetupPreview, setForceSetupPreview] = useState(false)
  const [previewSetupStep, setPreviewSetupStep] = useState<StudentCoraSetupStepId>("preparing")

  const [tutorPreferences, setTutorPreferences] = useState<CoraTutorPreferences>({
    ...DEFAULT_TUTOR_PREFERENCES,
    memory: { ...DEFAULT_LEARNING_MEMORY },
    teaching: { ...DEFAULT_TUTOR_PREFERENCES.teaching },
    explanationFormats: [...DEFAULT_TUTOR_PREFERENCES.explanationFormats],
    clearedMemoryIds: [],
  })
  const [serverPrivacy, setServerPrivacy] = useState<CoraPrivacySettings>({
    personalizedLearning: true,
    useLearningContext: true,
    shareWithInstructor: false,
  })
  const learningMemory = tutorPreferences.memory

  const syncServerPrivacy = useCallback(
    (next: CoraPrivacySettings) => {
      void fetch("/api/cora/privacy", {
        method: "PUT",
        headers: { ...getStudentAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(next),
      }).catch(() => undefined)
    },
    [],
  )

  const updateServerPrivacy = useCallback(
    (patch: Partial<CoraPrivacySettings>) => {
      setServerPrivacy((prev) => {
        const next = { ...prev, ...patch }
        if (patch.shareWithInstructor != null) {
          setTutorPreferences((tp) => {
            const synced = { ...tp, shareWithInstructor: next.shareWithInstructor }
            saveCoraTutorPreferences(studentId, synced)
            return synced
          })
        }
        syncServerPrivacy(next)
        return next
      })
    },
    [studentId, syncServerPrivacy],
  )

  const updateLearningMemory = useCallback(
    (id: keyof CoraLearningMemory, value: boolean) => {
      setTutorPreferences((prev) => {
        const next = { ...prev, memory: { ...prev.memory, [id]: value } }
        saveCoraTutorPreferences(studentId, next)
        return next
      })
    },
    [studentId],
  )

  const updateTutorPreferences = useCallback(
    (next: CoraTutorPreferences) => {
      setTutorPreferences(next)
      saveCoraTutorPreferences(studentId, next)
      if (next.shareWithInstructor !== serverPrivacy.shareWithInstructor) {
        updateServerPrivacy({ shareWithInstructor: next.shareWithInstructor === true })
      }
    },
    [studentId, serverPrivacy.shareWithInstructor, updateServerPrivacy],
  )

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      setForceSetupPreview(params.get("previewSetup") === "1")
      const tab = params.get("tab")
      const validTabs = new Set<string>([
        "home",
        "workspace",
        "solve",
        "learn",
        "code",
        "insights",
        "study-plan",
        "tools",
        "preferences",
      ])
      if (peekSolveHandoff()) {
        setActiveTab("solve")
        setSolveHandoffNonce(Date.now())
      } else if (tab && validTabs.has(tab)) {
        setActiveTab(tab as CoraPlatformTab)
      }
    } catch {
      setForceSetupPreview(false)
    }
  }, [])

  const {
    status: coraContextStatus,

    context: studentCoraContext,
    error: coraSetupError,
    capabilities,
    retrySetup,
    refreshContextIfStale,
  } = useStudentCoraContext({
    studentId: studentId || null,
    studentName,
    enabled: Boolean(studentId && effectiveTier && canAccessAiTutor(effectiveTier)),
  })

  useEffect(() => {
    if (!forceSetupPreview) return
    let index = 0
    setPreviewSetupStep(STUDENT_CORA_SETUP_STEPS[0]!.id)
    const timer = window.setInterval(() => {
      index = (index + 1) % STUDENT_CORA_SETUP_STEPS.length
      setPreviewSetupStep(STUDENT_CORA_SETUP_STEPS[index]!.id)
    }, 1100)
    return () => window.clearInterval(timer)
  }, [forceSetupPreview])

  const navigate = useCallback((tab: CoraPlatformTab, toolId?: string) => {
    if (tab === "solve" && toolId === "circuit") setSolveDomain("circuit")
    else if (tab === "solve") setSolveDomain("generic")
    setWorkspaceBootstrap(null)
    setInitialToolId(tab==="tools"?toolId??null:null)
    setActiveTab(tab)
  }, [])

  const prepareDraft=(text:string,files:import("@/lib/cora/chat-attachments").ChatAttachment[]=[])=>{
    setWorkspaceBootstrap({nonce:Date.now(),draft:{text,files}})
    setActiveTab("workspace")
  }
  const startCapability = useCallback(
    (capability: StudentCoraCapability, prompt?: string) => {
      if (!prompt && (capability.tab === "tools" || capability.tab === "study-plan" || capability.tab === "learn" || capability.tab === "code" || capability.tab === "insights")) {
        navigate(capability.tab, capability.toolId)
        return
      }
      setWorkspaceBootstrap({
        capabilityId: capability.id,
        prompt,
        nonce: Date.now(),
      })
      setActiveTab("workspace")
    },
    [navigate],
  )

  const resumeCapability = useCallback((capability: StudentCoraCapability) => {
    const conversations = loadCoraConversationsFromStorage(studentId)
    const match = findCoraConversationForCapability(conversations, capability.id)
    if (!match) {
      startCapability(capability)
      return
    }
    setWorkspaceBootstrap({
      capabilityId: capability.id,
      resumeConversationId: match.id,
      nonce: Date.now(),
    })
    setActiveTab("workspace")
  }, [studentId, startCapability])

  const canResumeCapability = useCallback(
    (capabilityId: string) => {
      if (!studentId) return false
      return Boolean(findCoraConversationForCapability(loadCoraConversationsFromStorage(studentId), capabilityId))
    },
    [studentId],
  )

  useEffect(() => {
    if (activeTab !== "workspace" && coraImmersive) {
      setCoraImmersive(false)
    }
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
    const student = getStudentData()
    if (!student) {
      router.push("/student/login")
      return
    }
    setStudentName(student.name ?? (student as { fullName?: string }).fullName)
    const currentDbId =
      sessionStorage.getItem("studentDatabaseId") ||
      (student as { databaseId?: string | number }).databaseId?.toString() ||
      ""
    if (!currentDbId) {
      setEffectiveTier("Scholar")
      setIsLoading(false)
    } else {
      setStudentId(currentDbId)
      const local = loadCoraTutorPreferences(currentDbId)
      setTutorPreferences(local)
      void fetch("/api/cora/privacy", { headers: getStudentAuthHeaders() })
        .then(async (res) => {
          if (!res.ok) return
          const data = (await res.json()) as Partial<CoraPrivacySettings>
          setServerPrivacy({
            personalizedLearning: data.personalizedLearning !== false,
            useLearningContext: data.useLearningContext !== false,
            shareWithInstructor: data.shareWithInstructor === true,
          })
          setTutorPreferences((prev) => {
            const next = { ...prev, shareWithInstructor: data.shareWithInstructor === true }
            saveCoraTutorPreferences(currentDbId, next)
            return next
          })
        })
        .catch(() => undefined)
    }
  }, [router])

  useEffect(() => {
    if (activeTab !== "home" || !studentCoraContext?.payload) return
    const controller=new AbortController()
    void (async () => {
      let apiRecommendations: CoraTodayRecommendation[] = []
      try {
        const response = await fetch(
          `/api/ai-tutor/recommendations?studentId=${studentCoraContext.studentId}`,{signal:controller.signal},
        )
        const data = await response.json()
        if (response.ok) apiRecommendations = data.recommendations || []
      } catch {
        // ignore
      }
      if(controller.signal.aborted)return
      setRecommendations(
        buildStudentCoraTodayRecommendations({
          payload: studentCoraContext.payload,
          apiRecommendations,
        }),
      )
    })()
    return ()=>controller.abort()
  }, [studentCoraContext,activeTab])

  useEffect(() => {
    if (!studentCoraContext) return
    if (isStudentCoraContextStale(studentCoraContext)) {
      void refreshContextIfStale(true)
    }
  }, [activeTab, studentCoraContext, refreshContextIfStale])

  useEffect(() => {
    if (!studentId) return
    let active = true
    setMembershipFailed(false)
    setIsLoading(true)
    void loadStudentTier(studentId)
      .then((tier) => {
        if (!active) return
        setEffectiveTier(tier)
        sessionStorage.setItem("studentMembershipTier", tier)
      })
      .catch(() => { if (active) setMembershipFailed(true) })
      .finally(() => { if (active) setIsLoading(false) })
    return () => { active = false }
  }, [studentId, planRetry])

  if (forceSetupPreview) {
    return (
      <StudentCoraSetupOverlay
        visible
        activeStep={previewSetupStep}
        courseLabel={
          studentCoraContext?.courseCode ||
          studentCoraContext?.courseTitle ||
          "ECE 2202"
        }
        focusLabel={studentCoraContext?.focusLabel ?? "Nodal analysis"}
        error={null}
      />
    )
  }

  if(membershipFailed)return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-5">Cora couldn’t verify your plan.<Button onClick={()=>setPlanRetry(n => n + 1)}>Retry</Button></div>
  if (isLoading) return <div role="status" aria-label="Loading Cora" className="space-y-4 motion-safe:animate-pulse">
    {[42,180,120,90].map(h=><div key={h} className="rounded-2xl bg-muted" style={{height:h}}/>)}
  </div>

  if (effectiveTier && !canAccessAiTutor(effectiveTier)) {
    return (
      <CardWrapper variant="inner" delay={0} hover={false} className="border-amber-200/80 bg-amber-50/90 dark:border-amber-900/50 dark:bg-amber-950/30">
        <div className="space-y-3 p-6">
          <h2 className="text-base font-semibold text-amber-950 dark:text-amber-100">Membership required</h2>
          <p className="text-sm text-amber-900/90 dark:text-amber-200/90">{AI_TUTOR_UPGRADE_MESSAGE}</p>
          <Button asChild className="rounded-full">
            <Link href="/student/dashboard-v2/membership">View membership options</Link>
          </Button>
        </div>
      </CardWrapper>
    )
  }

  const studentDbNum = studentId ? Number(studentId) : null

  const preparedStudentContext = studentCoraContext?.payload ?? null

  return (
    <div className="cora-surface min-w-0">
      <CoraPlatformNav activeTab={activeTab} onNavigate={navigate} immersive={coraImmersive}>
        {!coraImmersive && coraContextStatus==="error" && <p role="alert" className="p-2 text-sm">{coraSetupError} <button className="underline" onClick={retrySetup}>Retry</button></p>}
          <AnimatePresence mode="wait">
            {activeTab === "home" && (
              <motion.div key="home" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraHomePanel
                  studentName={studentName}
                  recommendations={recommendations}
                  capabilities={capabilities}
                  chrome={chrome}
                  onNavigate={navigate}
                  onStartCapability={startCapability}
                  onResumeCapability={resumeCapability}
                  canResumeCapability={canResumeCapability}
                  onRecommendationNavigate={(rec) => {
                    const resolved = resolveCoraTodayLink(rec.link)
                    if (resolved.kind === "tab") navigate(resolved.tab, resolved.toolId)
                    else router.push(resolved.href)
                  }}
                />
              </motion.div>
            )}
            {activeTab === "workspace" && (
              <motion.div key="workspace" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraWorkspacePanel
                  studentId={studentId}
                  studentFirstName={studentName?.split(" ")[0]}
                  learningMemory={learningMemory}
                  tutorPreferences={tutorPreferences}
                  membershipTier={effectiveTier}
                  bootstrap={workspaceBootstrap}
                  preparedStudentContext={preparedStudentContext}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                  fillHeight={coraImmersive}
                  immersive={coraImmersive}
                  onToggleImmersive={() => setCoraImmersive(!coraImmersive)}
                  onCoraNavigate={navigate}
                  onAppNavigate={(href) => router.push(href)}
                />
              </motion.div>
            )}
            {activeTab === "solve" && (
              <motion.div key="solve" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraSolvePanel onDraft={prepareDraft}
                  key={solveDomain}
                  studentDatabaseId={studentDbNum}
                  studentId={studentId}
                  initialDomain={solveDomain}
                  handoffNonce={solveHandoffNonce}
                  courseLabel={
                    studentCoraContext?.courseTitle ??
                    studentCoraContext?.courseCode ??
                    preparedStudentContext?.account?.courseCode ??
                    null
                  }
                />
              </motion.div>
            )}
            {activeTab === "learn" && (
              <motion.div key="learn" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraLearnPanel onDraft={prepareDraft}
                  studentDatabaseId={studentDbNum}
                  studentContext={preparedStudentContext}
                  onOpenWorkspace={() => navigate("workspace")}
                />
              </motion.div>
            )}
            {activeTab === "code" && (
              <motion.div key="code" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraCodePanel
                  effectiveTier={effectiveTier}
                  studentDatabaseId={studentDbNum}
                  studentContext={preparedStudentContext}
                />
              </motion.div>
            )}
            {activeTab === "insights" && (
              <motion.div key="insights" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraInsightsPanel onDraft={prepareDraft}
                  studentId={studentId}
                  studentDatabaseId={studentDbNum}
                  studentContext={preparedStudentContext}
                  onNavigate={navigate}
                />
              </motion.div>
            )}
            {activeTab === "study-plan" && (
              <motion.div key="study-plan" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraStudyPlanPanel
                  studentFirstName={studentName?.split(" ")[0] || "there"}
                  studentDatabaseId={studentDbNum}
                  studentContext={preparedStudentContext}
                  onNavigate={navigate}
                />
              </motion.div>
            )}
            {activeTab === "tools" && (
              <motion.div key="tools" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraToolsPanel onDraft={prepareDraft}
                  studentId={studentId}
                  studentDatabaseId={studentDbNum}
                  studentFirstName={studentName?.split(" ")[0] || "there"}
                  studentContext={learningMemory["use-course-progress"]?preparedStudentContext:null}
                  initialToolId={initialToolId}
                  onNavigate={navigate}
                />
              </motion.div>
            )}
            {activeTab === "preferences" && (
              <motion.div key="preferences" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CoraPreferencesPanel
                  studentId={studentId}
                  preferences={tutorPreferences}
                  onPreferencesChange={updateTutorPreferences}
                  serverPrivacy={serverPrivacy}
                  onServerPrivacyChange={updateServerPrivacy}
                  studentContext={preparedStudentContext}
                />
              </motion.div>
            )}
          </AnimatePresence>
      </CoraPlatformNav>

      {(activeTab === "workspace" || isSettingsOpen) && (
        <TutorSettingsDrawer
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          learningMemory={learningMemory}
          onLearningMemoryChange={(id, value) =>
            updateLearningMemory(id as keyof CoraLearningMemory, value)
          }
          onGenerateStudyPlan={() => {
            setActiveTab("study-plan")
            window.dispatchEvent(new CustomEvent("generate-study-plan", { detail: { learningMemory } }))
          }}
        />
      )}
    </div>
  )
}

/** @deprecated use CoraDashboard — kept for route import compatibility */
export const AITutorDashboardV2 = CoraDashboard
