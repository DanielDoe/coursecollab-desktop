"use client"

import "@/components/instructor/codebench/instructor-codebench-ui.css"
import { useCallback, useEffect, useState, type ReactNode } from "react"
import {
  Activity,
  BookOpen,
  Code2,
  FolderKanban,
  Layers,
  ClipboardPaste,
  Radio,
  Settings2,
  Target,
  Users,
} from "lucide-react"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { useQueryClient } from "@tanstack/react-query"
import { assignmentOptions } from "@/hooks/use-instructor-classroom-assignments"
import dynamic from "next/dynamic"
import { useInstructorScopeKey } from "@/hooks/use-instructor-scope-key"
import { useCodebenchIde } from "@/hooks/use-codebench-ide"
import { benchScope } from "@/lib/data/faculty-codebench"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import type { InstructorLibraryItem } from "@/lib/codebench-instructor-library"
import type { InstructorClassroomHandoff } from "@/lib/codebench-instructor-classroom"
import { cn } from "@/lib/utils"

const MODULE_ID = "codebench"
const loading = () => <ModuleListSkeleton rows={4} />
const BenchCanvas = dynamic(() => import("./BenchCanvas"), { loading })
const FacultyCodebenchStudioAnalytics = dynamic(
  () =>
    import("@/components/instructor/analytics/FacultyCodebenchStudioAnalytics").then(
      (m) => m.FacultyCodebenchStudioAnalytics,
    ),
  { loading },
)
const InstructorCodebenchIde = dynamic(
  () => import("@/components/instructor/codebench/InstructorCodebenchIde").then((m) => m.InstructorCodebenchIde),
  { loading },
)
const InstructorCodeLibraryPanel = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorCodeLibraryPanel").then(
      (m) => m.InstructorCodeLibraryPanel,
    ),
  { loading },
)
const InstructorCodebenchProjectsPanel = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorCodebenchProjectsPanel").then(
      (m) => m.InstructorCodebenchProjectsPanel,
    ),
  { loading },
)
const InstructorCodebenchActivityPanel = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorCodebenchActivityPanel").then(
      (m) => m.InstructorCodebenchActivityPanel,
    ),
  { loading },
)
const InstructorCodebenchChallengesPanel = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorCodebenchChallengesPanel").then(
      (m) => m.InstructorCodebenchChallengesPanel,
    ),
  { loading },
)
const InstructorCodebenchLivePanel = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorCodebenchLivePanel").then(
      (m) => m.InstructorCodebenchLivePanel,
    ),
  { loading },
)
const InstructorCodebenchClipboardPanel = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorCodebenchClipboardPanel").then(
      (m) => m.InstructorCodebenchClipboardPanel,
    ),
  { loading },
)
const InstructorLiveClassroomSession = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorLiveClassroomSession").then(
      (m) => m.InstructorLiveClassroomSession,
    ),
  { loading },
)
const InstructorCodebenchSettingsPanel = dynamic(
  () =>
    import("@/components/instructor/codebench/InstructorCodebenchSettingsPanel").then(
      (m) => m.InstructorCodebenchSettingsPanel,
    ),
  { loading },
)

import { instructorCodebenchOwnerKey, readInstructorCourseId } from "@/lib/codebench-instructor-scope"
const liveKey = () =>
  `cc-faculty-live:${instructorCodebenchOwnerKey()}:${readInstructorCourseId()}:${JSON.stringify(benchScope())}`

function readStoredLiveHandoff(): InstructorClassroomHandoff | null {
  if (typeof window === "undefined") return null
  try {
    const raw = sessionStorage.getItem(liveKey())
    if (!raw) return null
    const parsed = JSON.parse(raw) as InstructorClassroomHandoff
    if (!parsed || typeof parsed.submissionId !== "number") return null
    return parsed
  } catch {
    return null
  }
}

function storeLiveHandoff(handoff: InstructorClassroomHandoff | null) {
  try {
    if (!handoff) sessionStorage.removeItem(liveKey())
    else sessionStorage.setItem(liveKey(), JSON.stringify(handoff))
  } catch {
    /* private mode */
  }
}

type HubView =
  | "workspace"
  | "canvas"
  | "library"
  | "projects"
  | "challenges"
  | "live"
  | "clipboard"
  | "live_session"
  | "activity"
  | "insights"
  | "settings"

const MENU_ITEMS = [
  { id: "workspace", section: "Studio", label: "My Workspace", icon: Code2 },
  { id: "projects", section: "Studio", label: "Projects", icon: FolderKanban },
  { id: "library", section: "Studio", label: "Code Library", icon: BookOpen },
  { id: "clipboard", section: "Studio", label: "Clipboard", icon: ClipboardPaste },
  { id: "challenges", section: "Teaching", label: "Challenges", icon: Target },
  { id: "live", section: "Teaching", label: "Live Classroom", icon: Radio },
  { id: "canvas", section: "Teaching", label: "eCourses", icon: Layers },
  { id: "activity", section: "Review", label: "Student Activity", icon: Users },
  { id: "insights", section: "Review", label: "Insights", icon: Activity },
  { id: "settings", section: "Review", label: "Settings", icon: Settings2 },
]
export function FacultyCodebenchHubDashboard() {
  const key = useInstructorScopeKey()
  return <BenchHub key={JSON.stringify([key, ...benchScope()])} />
}
function BenchHub() {
  const qc = useQueryClient()
  const warmLibrary = () => {
    const options = assignmentOptions()
    if (options.enabled) void qc.prefetchQuery(options)
    void import("./InstructorCodeLibraryPanel").catch(() => undefined)
  }
  const ide = useCodebenchIde({ studentId: instructorCodebenchOwnerKey() })
  const [seed, setSeed] = useState<string | null>(null)
  const clearSeed = useCallback(() => setSeed(null), [])
  const [view, setView] = useState<HubView>("workspace")
  const isWorkspaceView = view === "workspace" || view === "live_session"
  const [libraryImport, setLibraryImport] = useState<InstructorLibraryItem | null>(null)
  const [classroomImport, setClassroomImport] = useState<InstructorClassroomHandoff | null>(null)
  const [liveSessionHandoff, setLiveSessionHandoff] = useState<InstructorClassroomHandoff | null>(null)

  useEffect(() => {
    const stored = readStoredLiveHandoff()
    if (!stored) {
      try {
        if (sessionStorage.getItem(liveKey() + ":view") === "live") setView("live")
      } catch {}
      return
    }
    setLiveSessionHandoff(stored)
    setView((current) => (current === "workspace" ? "live_session" : current))
  }, [])
  const [mountedViews, setMountedViews] = useState<Set<HubView>>(() => new Set(["workspace"]))

  useEffect(() => {
    setMountedViews((current) => {
      if (current.has(view)) return current
      const next = new Set(current)
      next.add(view)
      return next
    })
  }, [view])

  const openWorkspace = useCallback(() => setView("workspace"), [])
  const openChallenges = useCallback(() => setView("challenges"), [])

  const handleOpenLibraryItem = useCallback((item: InstructorLibraryItem) => {
    setClassroomImport(null)
    setLibraryImport(item)
    setView("workspace")
  }, [])

  const handleOpenClassroomInIde = useCallback((handoff: InstructorClassroomHandoff) => {
    setLibraryImport(null)
    setClassroomImport(handoff)
    setView("workspace")
  }, [])

  const handleStartLiveSession = useCallback((handoff: InstructorClassroomHandoff) => {
    setLibraryImport(null)
    setClassroomImport(null)
    storeLiveHandoff(handoff)
    setLiveSessionHandoff(handoff)
    setView("live_session")
  }, [])

  const handleLeaveLiveView = useCallback(() => {
    setView("live")
  }, [])

  const handleLiveSessionEnded = useCallback(() => {
    storeLiveHandoff(null)
    setLiveSessionHandoff(null)
    setView("live")
  }, [])

  const renderPanel = (id: HubView, node: ReactNode) => {
    if (
      view !== id &&
      (!mountedViews.has(id) || !["workspace", "clipboard", "challenges", "library"].includes(id))
    )
      return null
    return <div className={cn("min-h-0 min-w-0 flex-1 flex-col", view === id ? "flex" : "hidden")}>{node}</div>
  }

  const content = (
    <>
      {renderPanel(
        "workspace",
        <InstructorCodebenchIde
          ide={ide}
          className="h-full min-h-0 flex-1"
          importLibraryItem={libraryImport}
          onLibraryImportHandled={() => setLibraryImport(null)}
          importClassroomAssignment={classroomImport}
          onClassroomImportHandled={() => setClassroomImport(null)}
        />,
      )}
      {renderPanel(
        "library",
        <InstructorCodeLibraryPanel
          active={view === "library"}
          onOpenInIde={handleOpenLibraryItem}
          onOpenClassroomInIde={handleOpenClassroomInIde}
        />,
      )}
      {renderPanel("projects", <InstructorCodebenchProjectsPanel ide={ide} onOpenWorkspace={openWorkspace} />)}
      {renderPanel(
        "challenges",
        <InstructorCodebenchChallengesPanel
          active={view === "challenges"}
          seed={seed}
          onSeedHandled={clearSeed}
          onOpenClassroomInIde={handleOpenClassroomInIde}
          onOpenLibraryInIde={handleOpenLibraryItem}
        />,
      )}
      {renderPanel("clipboard", <InstructorCodebenchClipboardPanel active={view === "clipboard"} />)}
      {renderPanel(
        "canvas",
        <BenchCanvas
          onDraft={(title) => {
            setSeed(title)
            setView("challenges")
          }}
        />,
      )}
      {renderPanel(
        "live",
        <InstructorCodebenchLivePanel
          onStartLiveSession={handleStartLiveSession}
          onOpenClassroomInIde={handleOpenClassroomInIde}
          onOpenChallenges={openChallenges}
        />,
      )}
      {view === "live_session" && liveSessionHandoff ? (
        <InstructorLiveClassroomSession
          handoff={liveSessionHandoff}
          onBack={handleLeaveLiveView}
          onEnded={handleLiveSessionEnded}
          onOpenInIde={handleOpenClassroomInIde}
        />
      ) : null}
      {renderPanel("activity", <InstructorCodebenchActivityPanel />)}
      {renderPanel("insights", <FacultyCodebenchStudioAnalytics />)}
      {renderPanel("settings", <InstructorCodebenchSettingsPanel onChallenges={openChallenges} />)}
    </>
  )

  return (
    <div
      className={cn(
        "@container/codebench-hub flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
        "gap-0",
      )}
    >
      <h1 className="sr-only">Instructor CodeBench</h1>
      <FacultyModuleSplitLayout
        splitMode="viewport"
        className="min-h-0 flex-1 lg:gap-4"
        menuWidthClass="lg:w-48 xl:w-52"
        scrollMode="panel"
        menu={
          <FacultyModuleSideMenu
            moduleId={MODULE_ID}
            title="CodeBench"
            items={MENU_ITEMS.map((i) =>
              i.id === "library"
                ? { ...i, onIntent: warmLibrary }
                : i.id === "projects"
                  ? { ...i, badge: ide.projects.length }
                  : i,
            )}
            activeId={view === "live_session" ? "live" : view}
            onSelect={(id) => {
              try {
                sessionStorage.setItem(liveKey() + ":view", id)
              } catch {}
              if (id === "live" && liveSessionHandoff) {
                setView("live_session")
                return
              }
              setView(id as HubView)
            }}
            {...facultyInnerMenuProps}
            embedded
            hideTitle
            accent="theme"
          />
        }
      >
        <div
          ref={(node) => {
            if (node && node.dataset.view !== view) {
              node.scrollTop = 0
              node.dataset.view = view
            }
          }}
          className={cn(
            "instructor-codebench-panel @container/codebench-panel flex min-h-0 min-w-0 flex-1 flex-col",
            isWorkspaceView
              ? "overflow-hidden"
              : "instructor-codebench-scroll scrollbar-themed overflow-y-auto overflow-x-hidden overscroll-contain",
          )}
        >
          {content}
        </div>
      </FacultyModuleSplitLayout>
    </div>
  )
}
