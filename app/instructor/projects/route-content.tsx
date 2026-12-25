"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { projectsQuery, projectQuery, projectScope, setupsQuery } from "@/lib/data/faculty-projects"
import { useCallback, useState, useEffect, useMemo } from "react"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import {
  Trophy,
  Star,
  BarChart3,
  FolderKanban,
  Target,
  Users,
  AlertTriangle,
  Settings,
  ArrowLeft,
  FileText,
  Calendar,
  RefreshCw,
  Download,
  Loader2,
} from "lucide-react"
import type { Project } from "@/lib/types/project"

import { ProjectStarVoting } from "@/components/project-star-voting"

import Link from "next/link"
import { ProjectListPaginationBar } from "@/components/project-list-pagination-bar"
import type { ProjectListPageSize } from "@/lib/pagination-ui"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"

import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import {
  FacultyIntegratedToolbar,
  facultyToolbarFilterButtonClass,
} from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"

import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import lazyPanel from "next/dynamic"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import {
  ProjectScoreListCard,
  ProjectLeaderboardCard,
} from "@/components/instructor/projects/project-overview-card"
import { cn } from "@/lib/utils"
import {
  PortalLeaderboardPodium,
  buildPortalPodiumEntries,
} from "@/components/dashboard-v2/PortalLeaderboardPodium"

import { ProjectOperationsDashboard } from "@/components/instructor/projects/ProjectOperationsDashboard"

import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { legacyProjectGradingConfig } from "@/lib/projects/project-grading-config"
import { formatGradingMethodsSummary, readGradingMethodFlags } from "@/lib/projects/project-grading-methods"

interface ProjectScore {
  projectId: number
  title: string
  groupName: string
  leaderName: string
  session: string
  studentVotes: number
  instructorVotes: number
  studentPoints: number
  instructorPoints: number
  totalScore: number
  maxPoints?: number
  status: string
}

function ProjectLoading() {
  return (
    <div role="status" className="space-y-3 text-sm text-[var(--cc-text-muted)]">
      Loading projects…
      <div className="h-20 animate-pulse rounded-xl bg-[var(--sidebar-accent)]" />
    </div>
  )
}
const InstructorProjectsManagement = lazyPanel(
  () => import("@/components/instructor-projects-management").then((m) => m.InstructorProjectsManagement),
  { loading: ProjectLoading },
)
const InstructorProjectStudentGrades = lazyPanel(
  () => import("@/components/instructor-project-student-grades").then((m) => m.InstructorProjectStudentGrades),
  { loading: ProjectLoading },
)
const InstructorPresentationsSchedule = lazyPanel(
  () => import("@/components/instructor-presentations-schedule").then((m) => m.InstructorPresentationsSchedule),
  { loading: ProjectLoading },
)
const InstructorPresentationConfig = lazyPanel(
  () => import("@/components/instructor-presentation-config").then((m) => m.InstructorPresentationConfig),
  { loading: ProjectLoading },
)
const InstructorProjectAssignmentsPanel = lazyPanel(
  () =>
    import("@/components/instructor/projects/InstructorProjectAssignmentsPanel").then(
      (m) => m.InstructorProjectAssignmentsPanel,
    ),
  { loading: ProjectLoading },
)
const ProjectReportProgressMatrix = lazyPanel(
  () =>
    import("@/components/instructor/projects/ProjectReportProgressMatrix").then(
      (m) => m.ProjectReportProgressMatrix,
    ),
  { loading: ProjectLoading },
)
const InstructorProjectGradingWorkspace = lazyPanel(
  () =>
    import("@/components/instructor/projects/InstructorProjectGradingWorkspace").then(
      (m) => m.InstructorProjectGradingWorkspace,
    ),
  { loading: ProjectLoading },
)
export default function InstructorProjectsPage(props: { embedInDashboard?: boolean } = {}) {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return <ProjectHub key={JSON.stringify([courseScopeVersion, ...projectScope()])} {...props} />
}
function ProjectHub({ embedInDashboard }: { embedInDashboard?: boolean } = {}) {
  const chrome = facultyEmbedChrome("projects")

  const cardBase = chrome.card
  const { toast } = useToast()
  const { setPageBreadcrumbTail } = useInstructorDashboardV2()
  const [activeMenu, setActiveMenu] = useState("overview")

  useEffect(() => {
    if (typeof window === "undefined") return
    const tab = sessionStorage.getItem("cc-projects-menu")
    if (tab) {
      setActiveMenu(tab === "config" ? "project-setup" : tab)
      sessionStorage.removeItem("cc-projects-menu")
    }
  }, [])

  useEffect(() => {
    if (activeMenu === "config") setActiveMenu("project-setup")
  }, [activeMenu])
  const client = useQueryClient()
  const setup = useQuery(setupsQuery())
  const projectSetups = setup.data?.assignments ?? []
  const needsScores = activeMenu === "rate" || activeMenu === "leaderboard"
  const list = useQuery(projectsQuery(needsScores))
  const projects = useMemo(() => list.data?.projects ?? [], [list.data])
  const sessions = Array.from(
    new Set(projects.map((p) => p.group?.session).filter((v): v is string => !!v)),
  ).sort()
  const totals = useQuery(
    projectQuery<{ byProjectId?: Record<string, Partial<ProjectScore>> }>(
      "projects/vote-totals",
      15000,
      needsScores,
    ),
  )
  const loading = list.isFetching || totals.isFetching
  const refresh = () => client.invalidateQueries({ queryKey: projectScope() })
  const [choice, choose] = useState<number | null>(null)
  const current =
    projectSetups.find((a) => a.id === choice) ??
    projectSetups.find((a) => a.status === "published") ??
    projectSetups[0]
  const [returnView, setReturnView] = useState("rate")
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)

  useEffect(() => {
    if (!embedInDashboard) return
    setPageBreadcrumbTail(selectedProject ? selectedProject.title : null)
    return () => setPageBreadcrumbTail(null)
  }, [embedInDashboard, selectedProject, setPageBreadcrumbTail])

  useEffect(() => {
    const closeReport = () => {
      if (!selectedProject) return
      setActiveMenu(returnView)
      setSelectedProject(null)
      void client.invalidateQueries({ queryKey: projectScope() })
    }
    window.addEventListener("instructor-breadcrumb-module-home", closeReport)
    return () => window.removeEventListener("instructor-breadcrumb-module-home", closeReport)
  }, [client, returnView, selectedProject])
  const [instructorId, setInstructorId] = useState<number | null>(null)
  const [selectedSession, setSelectedSession] = useState<string | null>(null)
  const [overviewSearch, setOverviewSearch] = useState("")
  const [overviewRatingFilter, setOverviewRatingFilter] = useState<"all" | "scored" | "needs-rating">("all")
  const [exporting, setExporting] = useState(false)
  const [scoreProjectsPage, setScoreProjectsPage] = useState(1)
  const [scoreProjectsPageSize, setScoreProjectsPageSize] = useState<ProjectListPageSize>(30)
  const grading = projectSetups.find((a) => a.status === "published")
  const studentVoting = grading
    ? readGradingMethodFlags(grading).studentVoting
    : legacyProjectGradingConfig().peer_voting.enabled
  const maxPoints = Number(grading?.max_points) || 50
  const scoringBlurb =
    (grading ? formatGradingMethodsSummary(grading) : "Peer and instructor grading") +
    " · " +
    maxPoints +
    " pts max"
  useEffect(() => {
    const instructorSession = localStorage.getItem("instructorSession")
    if (instructorSession) {
      try {
        const session = JSON.parse(instructorSession)
        setInstructorId(session.databaseId || session.id)
      } catch (error) {
        console.error("Error parsing instructor session:", error)
      }
    }
  }, [])

  useEffect(
    () => setScoreProjectsPage(1),
    [selectedSession, scoreProjectsPageSize, overviewSearch, overviewRatingFilter],
  )
  const scores = useMemo(() => {
    const byId = totals.data?.byProjectId ?? {}
    const scoresData: ProjectScore[] = projects.map((project) => {
      const row = byId[String(project.id)]
      return {
        projectId: project.id,
        title: project.title,
        groupName: project.group?.name || "",
        leaderName: project.leader?.full_name || "",
        session: project.group?.session || "",
        studentVotes: row?.studentVotes ?? 0,
        instructorVotes: row?.instructorVotes ?? 0,
        studentPoints: row?.studentPoints ?? 0,
        instructorPoints: row?.instructorPoints ?? 0,
        totalScore: row?.totalScore ?? 0,
        maxPoints: row?.maxPoints,
        status: project.status,
      }
    })

    return scoresData
  }, [projects, totals.data])
  const exportAllReports = async () => {
    if (filteredProjectsForScoring.length === 0) return
    setExporting(true)
    try {
      const JSZip = (await import("jszip")).default
      const { buildProjectReportPdf, gradingWorkspaceToReportInput } =
        await import("@/lib/projects/project-report-pdf")
      const zip = new JSZip()
      let added = 0
      for (const project of filteredProjectsForScoring) {
        const res = await instructorApiFetch(`/api/instructor/projects/${project.id}/grading-workspace`, {
          headers: buildInstructorApiHeaders(),
        })
        if (!res.ok) continue
        const data = await res.json()
        const pdf = await buildProjectReportPdf(gradingWorkspaceToReportInput(data))
        const slug = `${project.group?.session || "session"}-${project.group?.name || "group"}-${project.id}`
          .replace(/[^\w]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 80)
        zip.file(`${slug || `project-${project.id}`}.pdf`, pdf.output("arraybuffer"))
        added += 1
      }
      if (!added) {
        toast({ title: "No reports to export", variant: "destructive" })
        return
      }
      const blob = await zip.generateAsync({ type: "blob" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "project-reports.zip"
      a.click()
      URL.revokeObjectURL(url)
      toast({ title: "Reports exported", description: `${added} PDF${added === 1 ? "" : "s"} in the zip` })
    } catch (error) {
      toast({
        title: "Could not export reports",
        description: error instanceof Error ? error.message : "Try again",
        variant: "destructive",
      })
    } finally {
      setExporting(false)
    }
  }

  const sortedScores = useMemo(
    () =>
      [...scores].sort((a, b) =>
        studentVoting ? b.totalScore - a.totalScore : b.instructorPoints - a.instructorPoints,
      ),
    [scores, studentVoting],
  )
  const scoresByProject = useMemo(() => new Map(scores.map((s) => [s.projectId, s])), [scores])
  const matchesProjectQuery = useCallback(
    (title: string, groupName: string, leaderName: string, session: string) => {
      const query = overviewSearch.trim().toLowerCase()
      if (!query) return true
      return (
        title.toLowerCase().includes(query) ||
        groupName.toLowerCase().includes(query) ||
        leaderName.toLowerCase().includes(query) ||
        session.toLowerCase().includes(query)
      )
    },
    [overviewSearch],
  )

  const filteredProjectsForScoring = useMemo(() => {
    return projects.filter((p) => {
      if (p.status !== "approved") return false
      if (selectedSession && p.group?.session !== selectedSession) return false
      const score = scoresByProject.get(p.id)
      const scored = !!score && (score.instructorVotes > 0 || score.instructorPoints > 0)
      if (overviewRatingFilter === "scored" && !scored) return false
      if (overviewRatingFilter === "needs-rating" && scored) return false
      return matchesProjectQuery(p.title, p.group?.name ?? "", p.leader?.full_name ?? "", p.group?.session ?? "")
    })
  }, [projects, selectedSession, scoresByProject, matchesProjectQuery, overviewRatingFilter])

  const leaderboardScores = useMemo(() => {
    const approvedIds = new Set(projects.filter((p) => p.status === "approved").map((p) => p.id))
    return sortedScores.filter((s) => {
      if (!approvedIds.has(s.projectId)) return false
      if (selectedSession && s.session !== selectedSession) return false
      if (overviewRatingFilter === "scored" && s.instructorVotes === 0 && s.instructorPoints <= 0) return false
      if (overviewRatingFilter === "needs-rating" && (s.instructorVotes > 0 || s.instructorPoints > 0))
        return false
      return matchesProjectQuery(s.title, s.groupName, s.leaderName, s.session)
    })
  }, [sortedScores, projects, selectedSession, matchesProjectQuery, overviewRatingFilter])

  const podiumEntries = useMemo(
    () =>
      buildPortalPodiumEntries(leaderboardScores, (score, rank) => ({
        rank,
        primaryLabel: score.groupName,
        score: studentVoting ? score.totalScore : score.instructorPoints,
        scoreUnit: "pts",
        scoreDetail: studentVoting
          ? `${score.studentPoints.toFixed(0)} + ${score.instructorPoints.toFixed(0)}`
          : `${score.instructorPoints.toFixed(1)} instructor`,
      })),
    [leaderboardScores, studentVoting],
  )

  const scoreTotalPages = Math.max(1, Math.ceil(filteredProjectsForScoring.length / scoreProjectsPageSize))
  const scorePageClamped = Math.min(scoreProjectsPage, scoreTotalPages)
  const pagedScoreProjects = useMemo(() => {
    const start = (scorePageClamped - 1) * scoreProjectsPageSize
    return filteredProjectsForScoring.slice(start, start + scoreProjectsPageSize)
  }, [filteredProjectsForScoring, scorePageClamped, scoreProjectsPageSize])

  const toolbarEmbedProps = embedInDashboard
    ? ({
        embedded: true,
        searchCompact: true,
        searchFill: true,
        className: "shrink-0",
      } as const)
    : {}

  const presentationEnabled = projectSetups.some((assignment) => assignment.presentation?.required)
  const menuItems = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "manage", label: "Projects", icon: FolderKanban, section: "Project" },
    { id: "report-progress", label: "Report Progress", icon: Target, section: "Project" },
    { id: "submissions", label: "Submissions", icon: FileText, section: "Project" },
    { id: "rate", label: "Grading", icon: Star, section: "Evaluation" },
    { id: "leaderboard", label: "Leaderboard", icon: Trophy, section: "Evaluation" },
    ...(presentationEnabled
      ? [{ id: "presentations", label: "Presentations", icon: Calendar, section: "Evaluation" }]
      : []),
    { id: "grades", label: "Student Grades", icon: Users, section: "Evaluation" },
    { id: "issues", label: "Issues", icon: AlertTriangle, section: "Monitoring" },
    { id: "project-setup", label: "Project Setup", icon: Settings, section: "Settings" },
  ]

  return (
    <div
      className={
        embedInDashboard
          ? "flex min-h-0 w-full min-w-0 flex-1 flex-col"
          : "w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6"
      }
    >
      {!embedInDashboard && (
        <div className="flex justify-end mb-4">
          <Link href="/instructor/dashboard">
            <Button variant="outline" className="gap-2 rounded-xl border-slate-200 dark:border-white/10">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      )}

      <FacultyModuleSplitLayout
        scrollMode={embedInDashboard ? "panel" : "page"}
        splitMode="viewport"
        menuWidthClass="lg:w-48 xl:w-52"
        className={embedInDashboard ? "min-h-0 flex-1" : undefined}
        menu={
          selectedProject && activeMenu === "rate" ? null : (
            <FacultyModuleSideMenu
              moduleId="projects"
              title="Projects"
              {...facultyInnerMenuProps}
              activeId={activeMenu}
              onSelect={(id) => {
                if (selectedProject) void refresh()
                setSelectedProject(null)
                setActiveMenu(id)
              }}
              items={menuItems}
            />
          )
        }
      >
        {/* Main Content */}
        <div
          className={cn(
            "@container/projects-panel flex min-h-0 min-w-0 w-full flex-1 flex-col",
            embedInDashboard && "overflow-hidden",
          )}
        >
          <div
            key={activeMenu}
            data-lecture-pane=""
            className={cn(
              "min-w-0 flex-1",
              embedInDashboard && selectedProject && activeMenu === "rate"
                ? "flex min-h-0 flex-col overflow-hidden"
                : cn(
                    "space-y-4 sm:space-y-6",
                    embedInDashboard && "min-h-0 overflow-y-auto overscroll-contain pr-1 sm:pr-2",
                  ),
            )}
          >
            {setup.isError || (needsScores && (list.isError || totals.isError)) ? (
              <div role="alert">
                Could not load project data.{" "}
                <Button variant="outline" onClick={() => void refresh()}>
                  Retry
                </Button>
              </div>
            ) : setup.isLoading || (needsScores && (list.isLoading || totals.isLoading)) ? (
              <ProjectLoading />
            ) : (
              <>
                {activeMenu === "overview" || activeMenu === "issues" || activeMenu === "submissions" ? (
                  <ProjectOperationsDashboard
                    key={activeMenu + current?.id}
                    options={projectSetups}
                    assignmentId={current?.id ?? null}
                    setAssignmentId={choose}
                    variant={
                      activeMenu === "issues"
                        ? "issues"
                        : activeMenu === "submissions"
                          ? "submissions"
                          : "overview"
                    }
                    onGrade={(projectId, title, groupName) => {
                      const project =
                        projects.find((item) => item.id === projectId) ??
                        ({
                          id: projectId,
                          title,
                          status: "approved",
                          group: { name: groupName },
                        } as Project)
                      setReturnView(activeMenu)
                      setSelectedProject(project)
                      setActiveMenu("rate")
                    }}
                  />
                ) : null}

                {/* Score Projects */}
                {activeMenu === "rate" && selectedProject ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    <section
                      className={cn(cardBase, "flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-3 sm:p-4")}
                    >
                      <div className="flex shrink-0 items-center gap-3">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedProject(null)
                            setActiveMenu(returnView)
                            void refresh()
                          }}
                        >
                          <ArrowLeft className="mr-1 size-4" />
                          Back to {menuItems.find((m) => m.id === returnView)?.label ?? "Grading"}
                        </Button>
                        <span className="truncate text-sm font-medium">{selectedProject.title}</span>
                      </div>
                      {studentVoting && instructorId ? (
                        <ProjectStarVoting
                          projectId={selectedProject.id}
                          voterId={instructorId}
                          voterType="instructor"
                          onVoteUpdate={() => {
                            void refresh()
                          }}
                        />
                      ) : null}
                      <div className="min-h-0 flex-1 overflow-hidden [&_figcaption]:[overflow-wrap:anywhere]">
                        <InstructorProjectGradingWorkspace
                          key={selectedProject.id}
                          projectId={selectedProject.id}
                          projectNav={projects.map((project) => ({ id: project.id, title: project.title }))}
                          onOpenProject={(project) => {
                            const match = projects.find((item) => item.id === project.id)
                            setSelectedProject(
                              match ??
                                ({
                                  id: project.id,
                                  title: project.title,
                                  status: "approved",
                                  group: { name: selectedProject.group?.name ?? "" },
                                } as Project),
                            )
                          }}
                        />
                      </div>
                    </section>
                  </div>
                ) : activeMenu === "rate" ? (
                  <div className="space-y-4">
                    <FacultyIntegratedToolbar
                      moduleId="projects"
                      {...toolbarEmbedProps}
                      search={overviewSearch}
                      onSearchChange={setOverviewSearch}
                      onSearchClear={() => setOverviewSearch("")}
                      searchPlaceholder="Search projects…"
                      filters={
                        <>
                          <Select
                            value={selectedSession || "all"}
                            onValueChange={(v) => setSelectedSession(v === "all" ? null : v)}
                          >
                            <SelectTrigger
                              className={cn(
                                facultyToolbarFilterButtonClass(Boolean(selectedSession)),
                                "h-9 w-[148px] shadow-none",
                              )}
                            >
                              <SelectValue placeholder="Session" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All sessions</SelectItem>
                              {sessions.map((code) => (
                                <SelectItem key={code} value={code}>
                                  {code}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Select
                            value={overviewRatingFilter}
                            onValueChange={(v) => setOverviewRatingFilter(v as "all" | "scored" | "needs-rating")}
                          >
                            <SelectTrigger
                              className={cn(
                                facultyToolbarFilterButtonClass(overviewRatingFilter !== "all"),
                                "h-9 w-[148px] shadow-none",
                              )}
                            >
                              <SelectValue placeholder="Rating" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All ratings</SelectItem>
                              <SelectItem value="needs-rating">Needs rating</SelectItem>
                              <SelectItem value="scored">Rated</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            size="sm"
                            disabled={exporting || filteredProjectsForScoring.length === 0}
                            className={cn("h-9 gap-1.5 rounded-full px-4", chrome.quiet)}
                            onClick={() => void exportAllReports()}
                          >
                            {exporting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            {exporting ? "Exporting…" : "Export reports"}
                          </Button>
                        </>
                      }
                      meta={
                        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                          {filteredProjectsForScoring.length} approved project
                          {filteredProjectsForScoring.length === 1 ? "" : "s"}
                          {selectedSession ? ` · ${selectedSession}` : ""}
                        </p>
                      }
                    />

                    {filteredProjectsForScoring.length === 0 ? (
                      <div className={cn(cardBase, "p-8 text-center sm:p-10")}>
                        <div className={cn("mx-auto mb-3", chrome.iconBadge())}>
                          <FolderKanban className="h-5 w-5 !text-white" />
                        </div>
                        <p className={cn("font-semibold", PORTAL_TEXT)}>
                          {overviewSearch.trim() || selectedSession || overviewRatingFilter !== "all"
                            ? "No matching projects"
                            : "No approved projects to score"}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className={cn(cardBase, "divide-y divide-[var(--border)] overflow-hidden")}>
                          {pagedScoreProjects.map((project, index) => {
                            const projectScore = scoresByProject.get(project.id)
                            return (
                              <ProjectScoreListCard
                                key={project.id}
                                index={(scorePageClamped - 1) * scoreProjectsPageSize + index}
                                layout="list"
                                title={project.title}
                                meta={`${project.group?.name ?? "Group"} · ${project.group?.session ?? ""} · ${project.leader?.full_name ?? ""}`}
                                scored={Boolean(
                                  projectScore &&
                                  (projectScore.instructorVotes > 0 || projectScore.instructorPoints > 0),
                                )}
                                votes={studentVoting ? projectScore?.studentVotes : undefined}
                                totalScore={
                                  studentVoting ? projectScore?.totalScore : projectScore?.instructorPoints
                                }
                                maxPoints={projectScore?.maxPoints ?? maxPoints}
                                actionLabel={studentVoting ? "Score" : "View report"}
                                onSelect={() => {
                                  setReturnView("rate")
                                  setSelectedProject(project)
                                  setActiveMenu("rate")
                                }}
                              />
                            )
                          })}
                        </div>
                        <ProjectListPaginationBar
                          totalItems={filteredProjectsForScoring.length}
                          page={scoreProjectsPage}
                          pageSize={scoreProjectsPageSize}
                          onPageChange={setScoreProjectsPage}
                          onPageSizeChange={setScoreProjectsPageSize}
                        />
                      </>
                    )}
                  </div>
                ) : null}

                {/* Leaderboard */}
                {activeMenu === "leaderboard" && (
                  <div className="space-y-4">
                    <FacultyIntegratedToolbar
                      moduleId="projects"
                      {...toolbarEmbedProps}
                      search={overviewSearch}
                      onSearchChange={setOverviewSearch}
                      onSearchClear={() => setOverviewSearch("")}
                      searchPlaceholder="Search projects…"
                      filters={
                        <>
                          <Select
                            value={selectedSession || "all"}
                            onValueChange={(v) => setSelectedSession(v === "all" ? null : v)}
                          >
                            <SelectTrigger
                              className={cn(
                                facultyToolbarFilterButtonClass(Boolean(selectedSession)),
                                "h-9 w-[148px] shadow-none",
                              )}
                            >
                              <SelectValue placeholder="Session" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All sessions</SelectItem>
                              {sessions.map((code) => (
                                <SelectItem key={code} value={code}>
                                  {code}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Select
                            value={overviewRatingFilter}
                            onValueChange={(v) => setOverviewRatingFilter(v as "all" | "scored" | "needs-rating")}
                          >
                            <SelectTrigger
                              className={cn(
                                facultyToolbarFilterButtonClass(overviewRatingFilter !== "all"),
                                "h-9 w-[148px] shadow-none",
                              )}
                            >
                              <SelectValue placeholder="Rating" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All ratings</SelectItem>
                              <SelectItem value="needs-rating">Needs rating</SelectItem>
                              <SelectItem value="scored">Rated</SelectItem>
                            </SelectContent>
                          </Select>
                        </>
                      }
                      trailing={
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={loading}
                          className={cn("h-9 gap-2 rounded-lg", chrome.outline)}
                          onClick={() => {
                            void refresh()
                          }}
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                          Refresh
                        </Button>
                      }
                      meta={
                        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                          {leaderboardScores.length} ranked project
                          {leaderboardScores.length === 1 ? "" : "s"}
                          {selectedSession ? ` · ${selectedSession}` : ""}
                        </p>
                      }
                    />

                    <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                      {studentVoting
                        ? `Combined student and instructor scores for approved projects. Project maximum is ${maxPoints} pts.`
                        : `Instructor scores for approved projects. ${maxPoints} pts max.`}
                    </p>

                    {loading ? (
                      <div className={cn(cardBase, "flex items-center justify-center py-16")}>
                        <div
                          className="size-8 animate-spin rounded-full border-2 border-[var(--cc-accent)] border-t-transparent"
                          aria-hidden
                        />
                      </div>
                    ) : leaderboardScores.length === 0 ? (
                      <div className={cn(cardBase, "py-14 text-center")}>
                        <div className={cn("mx-auto mb-3", chrome.iconBadge())}>
                          <Trophy className="h-5 w-5 !text-white" />
                        </div>
                        <p className={cn("text-sm font-medium", PORTAL_TEXT)}>No ranked projects yet</p>
                        <p className={cn("mt-1 text-xs", PORTAL_TEXT_MUTED)}>
                          {selectedSession
                            ? `No approved projects with scores in session ${selectedSession}.`
                            : "Scores appear after students vote and you rate approved projects."}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {podiumEntries.length > 0 ? (
                          <PortalLeaderboardPodium entries={podiumEntries} heading="Top projects" compact />
                        ) : null}
                        <div className={cn(cardBase, "divide-y divide-[var(--border)] overflow-hidden")}>
                          <div className="px-3 py-2">
                            <p className={cn("text-xs font-semibold", PORTAL_TEXT)}>Ranked groups</p>
                          </div>
                          {leaderboardScores.map((score, index) => (
                            <ProjectLeaderboardCard
                              key={score.projectId}
                              index={index}
                              rank={index + 1}
                              title={score.groupName}
                              groupName={score.title}
                              session={score.session}
                              studentPoints={score.studentPoints}
                              instructorPoints={score.instructorPoints}
                              totalScore={studentVoting ? score.totalScore : score.instructorPoints}
                              breakdown={
                                studentVoting
                                  ? `${score.studentPoints.toFixed(0)} student · ${score.instructorPoints.toFixed(0)} faculty`
                                  : `${score.instructorPoints.toFixed(1)} / ${score.maxPoints ?? maxPoints} instructor`
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeMenu === "manage" && <InstructorProjectsManagement />}
                {(activeMenu === "project-setup" || activeMenu === "config") && (
                  <div className="space-y-8">
                    <InstructorProjectAssignmentsPanel />
                    <div className="space-y-3">
                      <div>
                        <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Presentation windows</p>
                        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                          Session dates, lecture days, and slot length used by Presentations.
                        </p>
                      </div>
                      <InstructorPresentationConfig />
                    </div>
                  </div>
                )}
                {activeMenu === "report-progress" && (
                  <ProjectReportProgressMatrix
                    key={current?.id}
                    assignmentId={current?.id ?? null}
                    setAssignmentId={choose}
                    assignments={projectSetups.map((a) => ({ id: a.id, title: a.title }))}
                  />
                )}
                {activeMenu === "presentations" && <InstructorPresentationsSchedule />}
                {activeMenu === "grades" && <InstructorProjectStudentGrades />}

                {activeMenu === "rate" && !selectedProject ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 p-3">
                    <p className={cn("mb-1 text-xs font-medium", PORTAL_TEXT)}>Scoring</p>
                    <p className={cn("text-[11px] leading-relaxed", PORTAL_TEXT_MUTED)}>{scoringBlurb}</p>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </FacultyModuleSplitLayout>
    </div>
  )
}
