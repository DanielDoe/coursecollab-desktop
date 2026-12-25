"use client"

import { CollaborationHeader } from "@/components/student/dashboard-v2/CollaborationHeader"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Trophy } from "lucide-react"
import type { Project } from "@/lib/types/project"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { ProjectsPageSkeleton } from "@/components/student/dashboard-v2/ProjectsPageSkeleton"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { getStudentData } from "@/lib/auth"
import { readStudentSection, SectionSignInRequired } from "@/lib/student-section-read"
import { buildStudentScopedSearchParams } from "@/lib/student-session-ids"

type SectionGroup = NonNullable<React.ComponentProps<typeof ProjectsManager>["sharedSectionData"]>["groups"][number]

const ProjectsManager = dynamic(
  () => import("@/components/projects-manager").then((m) => ({ default: m.ProjectsManager })),
  { loading: () => <ProjectsPageSkeleton showHeader={false} /> },
)
const ProjectsList = dynamic(() => import("@/components/projects-list").then((m) => ({ default: m.ProjectsList })), {
  loading: () => <ProjectsPageSkeleton showHeader={false} />,
})
const ProjectPresentationScheduler = dynamic(
  () =>
    import("@/components/project-presentation-scheduler").then((m) => ({
      default: m.ProjectPresentationScheduler,
    })),
  { ssr: false },
)

export default function DashboardV2ProjectsPage() {
  const router = useRouter()
  const [studentId, setStudentId] = useState<string | null>(null)
  const [studentSection, setStudentSection] = useState("")
  const [studentDatabaseId, setStudentDatabaseId] = useState<number | null>(null)
  const [allProjects, setAllProjects] = useState<Project[]>([])
  const [signInRequired, setSignInRequired] = useState(false)
  const [failed, setFailed] = useState(false)
  const [groups, setGroups] = useState<SectionGroup[]>([])
  const [loadingProjects, setLoadingProjects] = useState(true)
  const [mounted, setMounted] = useState(false)
  const [instructorProposed, setInstructorProposed] = useState<{
    assignmentId: number
    title: string
    description?: string | null
    studentTitles: boolean
  } | null>(null)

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
    setStudentId(id)
    setStudentSection(section || "")
    setMounted(true)
  }, [router])

  const loadSectionData = useCallback(async () => {
    if (!studentSection || !studentDatabaseId) return

    try {
      setLoadingProjects(true)
      void Promise.all([import("@/components/projects-manager"), import("@/components/projects-list")]).catch(() => {})
      const projectParams = buildStudentScopedSearchParams({ session: studentSection })
      setSignInRequired(false)
      setFailed(false)
      const options = { signal: AbortSignal.timeout(12000) }
      const groupParams = buildStudentScopedSearchParams({
        session: studentSection,
        studentId: String(studentDatabaseId),
      })

      const [setupRes, projectsRes, groupsRes] = await Promise.all([
        readStudentSection("/api/projects/instructor-setup", studentDatabaseId, options),
        readStudentSection(`/api/projects/list?${projectParams}`, studentDatabaseId, options),
        readStudentSection(`/api/groups?${groupParams}`, studentDatabaseId, options),
      ])

      if (!setupRes.ok) throw new Error("Project setup unavailable")
      const data = await setupRes.json()
      if ((data.proposalMode === "instructor" || data.proposalMode === "named_template") && data.assignment?.id) {
        setInstructorProposed({
          assignmentId: Number(data.assignment.id),
          title: String(data.assignment.title),
          description: data.assignment.description ?? null,
          studentTitles: data.proposalMode === "named_template",
        })
      } else {
        setInstructorProposed(null)
      }
      setFailed(!groupsRes.ok || !projectsRes.ok)
      if (projectsRes.ok) {
        const data = await projectsRes.json()
        setAllProjects(data.projects ?? [])
      } else {
        setAllProjects([])
      }

      if (groupsRes.ok) {
        const data = await groupsRes.json()
        setGroups(data.groups ?? [])
      } else {
        setGroups([])
      }
    } catch (error) {
      setSignInRequired(error instanceof SectionSignInRequired)
      setFailed(true)
      setInstructorProposed(null)
      setAllProjects([])
      setGroups([])
    } finally {
      setLoadingProjects(false)
    }
  }, [studentSection, studentDatabaseId])

  useEffect(() => {
    void loadSectionData()
  }, [loadSectionData])

  const myApprovedProject = useMemo(() => {
    if (!studentDatabaseId) return null
    const myGroup = groups.find((g) => g.members?.some((m) => Number(m.id) === Number(studentDatabaseId)))
    if (!myGroup) return null
    return allProjects.find((p) => p.status === "approved" && p.group_id === myGroup.id) ?? null
  }, [allProjects, groups, studentDatabaseId])

  const sharedSectionData = useMemo(() => ({ allProjects, groups, loading: false as const }), [allProjects, groups])

  const shell = (content: ReactNode) => (
    <PageEnter className={dashboardV2PageRootClass}>
      <EmbedModuleCard>{content}</EmbedModuleCard>
    </PageEnter>
  )

  if (!mounted || !studentId || !studentDatabaseId || !studentSection) {
    return shell(<ProjectsPageSkeleton />)
  }

  return shell(
    <div className="space-y-4 p-3 sm:p-4 md:p-5">
      <CollaborationHeader
        title="Projects"
        section={studentSection}
        detail={
          myApprovedProject?.title ||
          instructorProposed?.title ||
          "Review your proposal, build with your team and share progress."
        }
      >
        {instructorProposed ? null : (
          <Link
            href="/student/dashboard-v2/projects/leaderboard"
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-sm text-white hover:bg-white/10"
          >
            <Trophy className="h-4 w-4" />
            <span className="hidden sm:inline">Leaderboard</span>
          </Link>
        )}
      </CollaborationHeader>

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
      ) : loadingProjects ? (
        <ProjectsPageSkeleton showHeader={false} />
      ) : (
        <>
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)] xl:items-stretch">
            <ProjectsManager
              presentationProjectId={myApprovedProject?.id}
              studentId={studentId}
              studentSection={studentSection}
              studentDatabaseId={studentDatabaseId}
              embedInDashboard
              sharedSectionData={sharedSectionData}
              onSectionDataChange={() => void loadSectionData()}
              instructorProposed={instructorProposed}
            />
            <ProjectsList
              projects={allProjects}
              loading={false}
              studentId={studentDatabaseId}
              showVoting={!instructorProposed}
              embedInDashboard
            />
          </div>

          {myApprovedProject ? (
            <section id="presentation-schedule" className="scroll-mt-20 rounded-xl border border-[var(--border)] bg-[var(--muted)]/20 p-3 sm:p-4">
              <h3 className="text-sm font-semibold text-[var(--cc-text)]">Schedule presentation</h3>
              <p className="mt-0.5 text-xs text-[var(--cc-text-muted)]">
                Book an in-class presentation slot for {myApprovedProject.title}
              </p>
              <div className="mt-3">
                <ProjectPresentationScheduler
                  projectId={myApprovedProject.id}
                  groupId={myApprovedProject.group_id}
                  projectTitle={myApprovedProject.title}
                  groupName={myApprovedProject.group?.name || ""}
                  studentSession={studentSection}
                />
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>,
  )
}
