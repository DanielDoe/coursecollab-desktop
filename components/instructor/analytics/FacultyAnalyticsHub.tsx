"use client"

import { OutcomePanel } from "@/components/outcomes/OutcomePanel"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { FileText, Plus, BarChart3, TrendingUp, Users, BookOpen, LineChart, Brain, Layers } from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { AnalyticsCanvasWorkspace, InstructorAdvancedAnalytics } from "@/components/instructor-advanced-analytics"
import dynamic from "next/dynamic"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { ResultsViewer } from "@/components/results-viewer"
import { InstructorActionRequestList } from "@/components/instructor/action-request-list"
import { ClassGradebook } from "@/components/instructor/analytics/ClassGradebook"

import { cn } from "@/lib/utils"
import { type AnalyticsHubSection, AN_SPINNER } from "@/lib/analytics/analytics-instructor-ui"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"

const ProgressReviewPanel = dynamic(
  () => import("@/components/instructor/MidtermProgressReviewPanel").then((m) => m.ProgressReviewPanel),
  {
    loading: () => (
      <div role="status" className="animate-pulse p-4">
        Loading progress reviews…
      </div>
    ),
  },
)
const InstructorReportsContent = dynamic(
  () => import("@/app/instructor/reports/route-content").then((m) => m.InstructorReportsContent),
  {
    loading: () => (
      <div role="status" className="animate-pulse p-4">
        Loading reports…
      </div>
    ),
  },
)
const HUB_SECTIONS: Array<{ id: AnalyticsHubSection; label: string }> = [
  { id: "results", label: "Manage Results" },
  { id: "class-grades", label: "Class Grades" },
  { id: "student-progress", label: "Class Analytics" },
  { id: "reports", label: "Reports" },
  { id: "progress-reviews", label: "Progress Reviews" },
]

function parseSection(raw: string | null): AnalyticsHubSection {
  const normalized = raw === "analytics" ? "student-progress" : raw
  const allowed: AnalyticsHubSection[] = [
    "results",
    "class-grades",
    "student-progress",
    "reports",
    "progress-reviews",
  ]
  if (normalized && allowed.includes(normalized as AnalyticsHubSection)) {
    return normalized as AnalyticsHubSection
  }
  return "results"
}

export function FacultyAnalyticsHub() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const router = useRouter()
  const searchParams = useSearchParams()
  const section = parseSection(searchParams.get("section"))
  const subParam = searchParams.get("sub")

  useEffect(() => {
    if (!searchParams.get("section")) {
      router.replace("/faculty/dashboard/analytics?section=results", { scroll: false })
    }
  }, [router, searchParams])

  useEffect(() => {
    const active = document.querySelector<HTMLElement>(
      'nav[aria-label="Analytics sections"] [aria-current="page"]',
    )
    const nav = active?.parentElement
    if (nav && active && nav.scrollWidth > nav.clientWidth)
      nav.scrollLeft +=
        active.getBoundingClientRect().left -
        nav.getBoundingClientRect().left -
        (nav.clientWidth - active.offsetWidth) / 2
  }, [section])
  const defaultSub = useMemo(() => {
    if (section === "progress-reviews") return "prepare"
    if (section === "reports") return "templates"
    if (section === "student-progress") return "overview"
    return "main"
  }, [section])

  const [activeSub, setActiveSub] = useState(subParam || defaultSub)

  useEffect(() => {
    setActiveSub(subParam || defaultSub)
  }, [section, subParam, defaultSub])

  const syncSub = useCallback(
    (nextSub: string) => {
      const params = new URLSearchParams()
      params.set("section", section)
      if (nextSub && nextSub !== "main") params.set("sub", nextSub)
      router.replace(`/faculty/dashboard/analytics?${params.toString()}`, { scroll: false })
    },
    [router, section],
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="w-full min-w-0 overflow-x-hidden"
    >
      <nav className="mb-4 flex gap-2 overflow-x-auto pb-1" aria-label="Analytics sections">
        {HUB_SECTIONS.map((item) => (
          <Link
            key={item.id}
            aria-current={section === item.id ? "page" : undefined}
            href={`${FACULTY_DASHBOARD_BASE}/analytics?section=${item.id}`}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium",
              section === item.id
                ? "border-[var(--cc-accent)] bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]"
                : "border-[var(--border)] text-[var(--cc-text-muted)]",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {section === "student-progress" ? (
        <div className="flex h-[calc(100dvh-14.5rem)] min-h-[22rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 lg:p-4">
          <FacultyModuleSplitLayout
            menuWidthClass="lg:w-48 xl:w-52"
            className="lg:gap-4"
            menu={
              <FacultyModuleSideMenu
                {...facultyInnerMenuProps}
                mobileHorizontal
                moduleId="advanced-analytics"
                title="Class Analytics"
                activeId={activeSub}
                onSelect={(id) => {
                  setActiveSub(id)
                  syncSub(id)
                }}
                items={[
                  { id: "overview", section: "Class", label: "Overview", icon: BarChart3 },
                  { id: "performance", section: "Class", label: "Performance", icon: TrendingUp },
                  { id: "students", section: "Class", label: "Class roster", icon: Users },
                  { id: "assessments", section: "Activity", label: "Assessments", icon: BookOpen },
                  { id: "trends", section: "Activity", label: "Trends", icon: LineChart },
                  { id: "ai-tutor", section: "Activity", label: "AI Tutor", icon: Brain },
                  { id: "canvas", section: "Export", label: "eCourses Canvas", icon: Layers },
                ]}
              />
            }
          >
            <div
              className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pr-1"
              data-class-analytics=""
            >
              <InstructorAdvancedAnalytics
                key="student-progress"
                embedInDashboard
                embedInHub
                activeTab={activeSub}
                onActiveTabChange={(tab) => {
                  setActiveSub(tab)
                  syncSub(tab)
                }}
                hideSideMenu
              />
            </div>
          </FacultyModuleSplitLayout>
        </div>
      ) : null}

      {section === "reports" ? (
        <div className="flex h-[calc(100dvh-14.5rem)] min-h-[22rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 lg:p-4">
          <FacultyModuleSplitLayout
            menuWidthClass="lg:w-48 xl:w-52"
            className="lg:gap-4"
            menu={
              <FacultyModuleSideMenu
                {...facultyInnerMenuProps}
                mobileHorizontal
                moduleId="reports"
                title="Manage Reports"
                activeId={activeSub}
                onSelect={(id) => {
                  setActiveSub(id)
                  syncSub(id)
                }}
                items={[
                  { section: "Library", id: "templates", label: "Templates", icon: Plus },
                  { section: "Library", id: "generated", label: "Generated", icon: FileText },
                  { section: "Export", id: "canvas", label: "eCourses Canvas", icon: Layers },
                ]}
              />
            }
          >
            <div className="min-w-0 flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1">
              {activeSub === "canvas" ? (
                <AnalyticsCanvasWorkspace />
              ) : (
                <InstructorReportsContent
                  key={courseScopeVersion}
                  embedInDashboard
                  embedInHub
                  activeTab={activeSub === "generated" ? "generated" : "templates"}
                  onActiveTabChange={(tab) => {
                    setActiveSub(tab)
                    syncSub(tab)
                  }}
                />
              )}
            </div>
          </FacultyModuleSplitLayout>
        </div>
      ) : null}

      {section === "results" ? (
        <div key="results" className="space-y-4">
          <InstructorActionRequestList />
          <ResultsViewer userType="instructor" embedInDashboard embedInHub />
        </div>
      ) : null}

      {section === "class-grades" ? <ClassGradebook key="class-grades" /> : null}

      {section === "progress-reviews" ? (
        <div className="flex h-[calc(100dvh-14.5rem)] min-h-[22rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 lg:p-4">
          <FacultyModuleSplitLayout
            menuWidthClass="lg:w-48 xl:w-52"
            className="lg:gap-4"
            menu={
              <FacultyModuleSideMenu
                {...facultyInnerMenuProps}
                mobileHorizontal
                moduleId="progress-reviews"
                title="Progress Reviews"
                activeId={activeSub}
                onSelect={(id) => {
                  setActiveSub(id)
                  syncSub(id)
                }}
                items={[
                  { section: "Workspace", id: "prepare", label: "Prepare", icon: Brain },
                  { section: "Workspace", id: "saved", label: "Saved reviews", icon: FileText },
                  { section: "Workspace", id: "delivery", label: "Delivery", icon: Users },
                  { section: "Export", id: "canvas", label: "eCourses Canvas", icon: Layers },
                ]}
              />
            }
          >
            <div className="min-w-0 flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1">
              {activeSub === "canvas" && <AnalyticsCanvasWorkspace />}
              <div hidden={activeSub === "canvas"}>
                {activeSub === "prepare" && <OutcomePanel audience="faculty" key={"outcome-" + courseScopeVersion} />}
                <ProgressReviewPanel
                  key={courseScopeVersion}
                  fullPage
                  embedInHub
                  view={activeSub}
                  onView={(id) => {
                    setActiveSub(id)
                    syncSub(id)
                  }}
                />
              </div>
            </div>
          </FacultyModuleSplitLayout>
        </div>
      ) : null}
    </motion.div>
  )
}

export function FacultyAnalyticsHubFallback() {
  return (
    <div className="flex min-h-[280px] items-center justify-center">
      <div className={cn("h-8 w-8", AN_SPINNER)} />
    </div>
  )
}
