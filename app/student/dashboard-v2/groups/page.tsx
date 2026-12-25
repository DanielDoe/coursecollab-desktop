"use client"

import { CollaborationHeader } from "@/components/student/dashboard-v2/CollaborationHeader"
import dynamic from "next/dynamic"
import { useRef, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { GroupsPageSkeleton } from "@/components/student/dashboard-v2/GroupsPageSkeleton"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { getStudentData } from "@/lib/auth"
import { readStudentSection, SectionSignInRequired } from "@/lib/student-section-read"
import { buildStudentScopedSearchParams } from "@/lib/student-session-ids"

const GroupsManager = dynamic(() => import("@/components/groups-manager").then((m) => ({ default: m.GroupsManager })), {
  loading: () => <GroupsPageSkeleton showHeader={false} />,
})

const GroupRequestsPanel = dynamic(
  () => import("@/components/group-requests-panel").then((m) => ({ default: m.GroupRequestsPanel })),
  { loading: () => <GroupsPageSkeleton showHeader={false} /> },
)

export default function DashboardV2GroupsPage() {
  const router = useRouter()
  const [studentDatabaseId, setStudentDatabaseId] = useState<number | null>(null)
  const [studentSection, setStudentSection] = useState("")
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [signInRequired, setSignInRequired] = useState(false)
  const [failed, setFailed] = useState(false)
  const [groups, setGroups] = useState<
    NonNullable<React.ComponentProps<typeof GroupsManager>["sharedSectionData"]>["groups"]
  >([])
  const [students, setStudents] = useState<
    NonNullable<React.ComponentProps<typeof GroupsManager>["sharedSectionData"]>["students"]
  >([])
  const [discovery, setDiscovery] = useState({
    openGroups: [] as NonNullable<React.ComponentProps<typeof GroupRequestsPanel>["sharedDiscoveryData"]>["openGroups"],
    studentsWithoutGroup: [] as NonNullable<
      React.ComponentProps<typeof GroupRequestsPanel>["sharedDiscoveryData"]
    >["studentsWithoutGroup"],
    openCalls: [] as NonNullable<React.ComponentProps<typeof GroupRequestsPanel>["sharedDiscoveryData"]>["openCalls"],
  })
  const [requests, setRequests] = useState({
    incomingJoinRequests: [] as NonNullable<
      React.ComponentProps<typeof GroupRequestsPanel>["sharedDiscoveryData"]
    >["incomingJoinRequests"],
    outgoingJoinRequests: [] as NonNullable<
      React.ComponentProps<typeof GroupRequestsPanel>["sharedDiscoveryData"]
    >["outgoingJoinRequests"],
    incomingLinkRequests: [] as NonNullable<
      React.ComponentProps<typeof GroupRequestsPanel>["sharedDiscoveryData"]
    >["incomingLinkRequests"],
    outgoingLinkRequests: [] as NonNullable<
      React.ComponentProps<typeof GroupRequestsPanel>["sharedDiscoveryData"]
    >["outgoingLinkRequests"],
  })

  useEffect(() => {
    const session = getStudentData()
    const dbId = session?.databaseId ?? sessionStorage.getItem("studentDatabaseId")
    const id = session?.id ?? sessionStorage.getItem("studentId")
    const section = session?.section ?? sessionStorage.getItem("studentSection")

    if (!id || !dbId) {
      router.push("/student/login")
      return
    }

    setStudentDatabaseId(Number.parseInt(dbId, 10))
    setStudentSection(section || "")
    setMounted(true)
  }, [router])

  const request = useRef<AbortController | null>(null)
  const [panelState, setPanelState] = useState<"loading" | "ready" | "error">("loading")
  const loadSectionData = useCallback(async () => {
    if (!studentSection || !studentDatabaseId) return

    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const options = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]) }
    setLoading(true)
    setSignInRequired(false)
    setFailed(false)
    setPanelState("loading")
    const groupParams = buildStudentScopedSearchParams({ session: studentSection })
    const rosterParams = buildStudentScopedSearchParams({ section: studentSection })
    const discoverParams = buildStudentScopedSearchParams({ session: studentSection })
    const myReqParams = buildStudentScopedSearchParams({
      studentId: String(studentDatabaseId),
      session: studentSection,
    })

    void Promise.all([import("@/components/groups-manager"), import("@/components/group-requests-panel")]).catch(
      () => {},
    )
    const read = async (url: string) => {
      const response = await readStudentSection(url, studentDatabaseId, options)
      if (!response.ok) throw new Error("Section unavailable")
      return response.json()
    }
    // Discovery can be slower than the directory. Each panel settles independently.
    void Promise.all([
      read(`/api/groups/requests/discover?${discoverParams}`),
      read(`/api/groups/requests/my-requests?${myReqParams}`),
    ])
      .then(([discover, mine]) => {
        if (controller.signal.aborted) return
        if (!discover.ok || !mine.ok) throw new Error("Discovery unavailable")
        setDiscovery({
          openGroups: discover.data?.openGroups ?? [],
          studentsWithoutGroup: discover.data?.studentsWithoutGroup ?? [],
          openCalls: discover.data?.openCalls ?? [],
        })
        setRequests({
          incomingJoinRequests: mine.data?.incomingJoinRequests ?? [],
          outgoingJoinRequests: mine.data?.outgoingJoinRequests ?? [],
          incomingLinkRequests: mine.data?.incomingLinkRequests ?? [],
          outgoingLinkRequests: mine.data?.outgoingLinkRequests ?? [],
        })
        setPanelState("ready")
      })
      .catch(() => {
        if (!controller.signal.aborted) setPanelState("error")
      })
    try {
      const [directory, roster] = await Promise.all([
        read(`/api/groups?${groupParams}`),
        read(`/api/student/roster?${rosterParams}`),
      ])
      if (controller.signal.aborted) return
      setGroups(directory.groups ?? [])
      setStudents(
        (roster.students ?? []).map((student: Record<string, unknown>) => ({
          ...student,
          section: studentSection,
        })),
      )
    } catch (error) {
      if (!controller.signal.aborted) {
        setSignInRequired(error instanceof SectionSignInRequired)
        setFailed(true)
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [studentSection, studentDatabaseId])

  useEffect(() => {
    void loadSectionData()
    return () => request.current?.abort()
  }, [loadSectionData])

  const sharedGroupsData = useMemo(() => ({ groups, students, loading: false as const }), [groups, students])

  const sharedDiscoveryData = useMemo(
    () => ({
      ...discovery,
      ...requests,
      loading: false as const,
    }),
    [discovery, requests],
  )

  const shell = (content: ReactNode) => (
    <PageEnter className={dashboardV2PageRootClass}>
      <EmbedModuleCard>{content}</EmbedModuleCard>
    </PageEnter>
  )

  if (!mounted || !studentDatabaseId || !studentSection) {
    return shell(<GroupsPageSkeleton />)
  }
  return shell(
    <div className="space-y-4 p-3 sm:p-4 md:p-5">
      <CollaborationHeader
        title="Groups"
        section={studentSection}
        detail="Find teammates or start a team with a project idea."
      />
      {signInRequired ? (
        <div role="alert" className="rounded-2xl border p-5">
          Your student session needs to be renewed.{" "}
          <a className="font-semibold underline" href="/auth/student?reason=session_expired">Sign in as a student</a>
        </div>
      ) : failed ? (
        <div role="alert" className="rounded-2xl border p-5">
          Some section data is unavailable.{" "}
          <button className="underline" onClick={() => void loadSectionData()}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <GroupsPageSkeleton showHeader={false} />
      ) : (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)] xl:items-stretch">
          <GroupsManager
            studentDatabaseId={studentDatabaseId}
            studentSection={studentSection}
            embedInDashboard
            sharedSectionData={sharedGroupsData}
            onSectionDataChange={() => void loadSectionData()}
          />
          {panelState === "loading" ? (
            <div
              role="status"
              aria-label="Loading team requests"
              className="min-h-48 rounded-2xl bg-muted motion-safe:animate-pulse"
            />
          ) : panelState === "error" ? (
            <div role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
              Requests unavailable.{" "}
              <button className="underline" onClick={() => void loadSectionData()}>
                Retry
              </button>
            </div>
          ) : (
            <GroupRequestsPanel
              hasActiveGroup={groups.some(group =>
                !group.deleted_at && ["pending", "approved", "pending_update"].includes(group.status) &&
                group.members?.some(member => Number(member.id) === Number(studentDatabaseId))
              )}
              studentDatabaseId={studentDatabaseId}
              studentSection={studentSection}
              embedInDashboard
              sharedDiscoveryData={sharedDiscoveryData}
              onDiscoveryDataChange={() => void loadSectionData()}
            />
          )}
        </div>
      )}
    </div>,
  )
}
