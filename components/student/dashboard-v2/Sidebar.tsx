"use client"
import { useSidebarMotion } from "@/src/router/sidebar-motion"
import { StudentPlaygroundLobbyNoticeHost } from "@/components/playground/StudentPlaygroundLobbyBanner"

import { useAssessmentCache } from "./assessment-cache"
import { useRef as useIntentTimer } from "react"
import type { ReactNode } from "react"
import { useIsLg } from "@/hooks/use-breakpoint"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { prefetchRouteData } from "@/lib/data/prefetch"
import { prepareStudentModule } from "@/lib/data/prepare-student-module"
import { useIntentPrefetch } from "@/hooks/data/use-intent-prefetch"
import {
  LayoutDashboard,
  ClipboardList,
  History,
  Lightbulb,
  Code2,
  Search,
  UsersRound,
  FolderKanban,
  BookOpen,
  FileText,
  GraduationCap,
  MessageSquare,
  Mail,
  Calendar,
  CalendarClock,
  CalendarDays,
  Trophy,
  ChevronRight,
  Gem,
  Megaphone,
  Layers,
  Zap,
  Presentation,
  Lock,
  Settings,
  HelpCircle,
  LifeBuoy,
  Send,
  Bug,
  Sparkles,
  Clock,
  Mic,
  FilePenLine,
  ScrollText,
  Shield,
  TrendingUp,
  ClipboardCheck,
  ChartColumn,
} from "lucide-react"
import { isSummerProgramRole } from "@/lib/summer-camp/program-roles"
import { cn } from "@/lib/utils"
import { CORA_NAV_LABEL } from "@/lib/cora/constants"
import { CoraSidebarMark } from "@/components/cora/CoraLogo"
import { useDashboardV2 } from "./DashboardV2Context"
import { ShellSidebarHeader } from "@/components/dashboard-v2/ShellSidebarHeader"
import { ShellSidebarFooter } from "@/components/dashboard-v2/ShellSidebarFooter"
import { magnificShellCardClass, magnificSidebarNavIconClass, magnificSidebarNavItemActiveClass, magnificSidebarNavItemClass } from "@/lib/appearance/magnific-shell"
import { useDesktopAppChrome } from "@/hooks/use-desktop-app-chrome"
import { useEffect, useState } from "react"
import { rewardsRead } from "@/lib/student-rewards-read"
import { getStudentData, studentApiFetch } from "@/lib/auth"
import { COURSE_SWITCH_EVENT } from "@/lib/data/types"
import { loadStudentTier } from "@/lib/student-tier-client"
import {
  CAMPER_NAV_GROUPS,
  SUMMER_CAMP_DASHBOARD_BASE,
} from "@/lib/summer-camp/camper-nav"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const assessmentCatalogTypes = new Map([
    ["quizzes","quiz"], ["homework","homework"], ["mid-semester-exams","mid_semester"], ["final-exams","final"]
  ])

type MembershipTier = "Scholar" | "Explorer" | "Trailblazer"

type NavItem = {
  id: string
  label: string
  href: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  locked?: boolean
  /** Minimum tier required to unlock (Explorer+ or Trailblazer) */
  minTier?: MembershipTier
  proBadge?: boolean
  notificationCount?: number
}

const TIER_ORDER: Record<MembershipTier, number> = {
  Scholar: 0,
  Explorer: 1,
  Trailblazer: 2,
}

function hasAccessToModule(tier: MembershipTier | null, minTier?: MembershipTier): boolean {
  if (!minTier || !tier) return false
  return TIER_ORDER[tier] >= TIER_ORDER[minTier]
}

type NavGroup = {
  id: string
  label: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  items: NavItem[]
}

export const DASHBOARD_LINK: NavItem = {
  id: "dashboard",
  label: "Dashboard",
  href: "/student/dashboard-v2",
  icon: LayoutDashboard,
}

const MY_COURSES_LINK: NavItem = {
  id: "my-courses",
  label: "My Courses",
  href: "/auth/student/select-course",
  icon: GraduationCap,
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "learning-center",
    label: "Learning Center",
    icon: Lightbulb,
    items: [
      { id: "lectures", label: "Lectures", href: "/student/dashboard-v2/lectures", icon: Presentation },
      { id: "notes", label: "My Notes", href: "/student/dashboard-v2/notes", icon: FilePenLine },
      { id: "flashcards", label: "Flashcards", href: "/student/dashboard-v2/flashcards", icon: Layers },
      { id: "ai-notetaker", label: "AI Notetaker", href: "/student/dashboard-v2/ai-notetaker", icon: Mic, locked: true, minTier: "Explorer" },
      { id: "practice", label: "Practice Hub", href: "/student/dashboard-v2/practice", icon: Lightbulb, locked: true, minTier: "Explorer" },
      { id: "ai-tutor", label: CORA_NAV_LABEL, href: "/student/dashboard-v2/ai-tutor", icon: CoraSidebarMark },
      { id: "codebench", label: "CodeBench", href: "/student/dashboard-v2/codebench", icon: Code2 },
    ],
  },
  {
    id: "assessments",
    label: "Assessments",
    icon: ClipboardList,
    items: [
      { id: "quizzes", label: "Quizzes", href: "/student/dashboard-v2/quizzes", icon: ClipboardList },
      { id: "quiz-history", label: "History", href: "/student/dashboard-v2/quiz-history", icon: History },
      { id: "homework", label: "Homework", href: "/student/dashboard-v2/homework", icon: BookOpen },
      { id: "mid-semester-exams", label: "Mid-Semester", href: "/student/dashboard-v2/mid-semester-exams", icon: FileText },
      { id: "final-exams", label: "Finals", href: "/student/dashboard-v2/final-exams", icon: GraduationCap },
      { id: "grades", label: "Grades", href: "/student/dashboard-v2/grades", icon: ChartColumn },
    ],
  },
  {
    id: "collaboration",
    label: "Collaboration",
    icon: UsersRound,
    items: [
      { id: "forum", label: "Forum Hub", href: "/student/dashboard-v2/forum", icon: MessageSquare },
      { id: "messages", label: "Messages", href: "/student/dashboard-v2/messages", icon: Mail },
      { id: "groups", label: "Groups", href: "/student/dashboard-v2/groups", icon: UsersRound },
      { id: "projects", label: "Projects", href: "/student/dashboard-v2/projects", icon: FolderKanban },
      { id: "playground", label: "Playground", href: "/student/dashboard-v2/playground", icon: Zap },
    ],
  },
  {
    id: "performance-rewards",
    label: "Performance & Rewards",
    icon: Trophy,
    items: [
      { id: "classroom-points", label: "Classroom Points", href: "/student/dashboard-v2/classroom-points", icon: Trophy },
      { id: "attendance", label: "Attendance", href: "/student/dashboard-v2/attendance", icon: Calendar },
      { id: "trade-center", label: "Trade Center", href: "/student/dashboard-v2/trade-center", icon: Gem },
    ],
  },
  {
    id: "course-info",
    label: "Course Info",
    icon: Megaphone,
    items: [
      { id: "announcements", label: "Announcements", href: "/student/dashboard-v2/announcements", icon: Megaphone },
      { id: "progress-review", label: "Progress Review", href: "/student/dashboard-v2/progress-review", icon: TrendingUp },
      { id: "syllabus", label: "Syllabus", href: "/student/dashboard-v2/syllabus", icon: ScrollText },
      { id: "calendar", label: "Calendar", href: "/student/dashboard-v2/calendar", icon: CalendarDays },
      { id: "schedule-adjustment", label: "Schedule Adjustment", href: "/student/dashboard-v2/schedule-adjustment", icon: CalendarClock },
      { id: "timeline", label: "Semester Timeline", href: "/student/dashboard-v2/timeline", icon: Clock },
      { id: "office-hours", label: "Office Hours", href: "/student/dashboard-v2/office-hours", icon: Clock },
      { id: "course-policies", label: "Policies", href: "/student/dashboard-v2/course-info/policies", icon: Shield },
      { id: "course-evaluation", label: "Course Evaluation", href: "/student/dashboard-v2/course-info/course-evaluation", icon: ClipboardCheck },
      { id: "recommendations", label: "Recommendation Letters", href: "/student/dashboard-v2/recommendations", icon: FilePenLine },
    ],
  },
]

export const SUPPORT_GROUP: NavGroup = {
  id: "support",
  label: "Support",
  icon: LifeBuoy,
  items: [
    { id: "membership", label: "View Plans", href: "/student/dashboard-v2/membership", icon: Gem },
    { id: "report-bug", label: "Report Bug", href: "/student/dashboard-v2/report-bug", icon: Bug },
    { id: "help-center", label: "Help Center", href: "/student/dashboard-v2/help", icon: HelpCircle },
    { id: "submit-ticket", label: "Submit Ticket", href: "/student/dashboard-v2/submit-ticket", icon: Send },
    { id: "feature-requests", label: "Feature Requests", href: "/student/dashboard-v2/feature-requests", icon: Sparkles },
  ],
}

export const SETTINGS_LINK: NavItem = {
  id: "settings",
  label: "Settings",
  href: "/student/dashboard-v2/settings",
  icon: Settings,
}

/** Rail mode: show icon tooltips when sidebar is collapsed to icon rail. */
const SIDEBAR_NAV_ROW =
  "flex w-full items-center gap-2.5 px-3 py-2 text-[14px] font-normal"

function SidebarNavIcon({
  children,
  active = false,
}: {
  children: ReactNode
  active?: boolean
}) {
  return (
    <span
      className={cn(
        "inline-flex size-[18px] shrink-0 items-center justify-center [&>svg]:size-[18px]",
        magnificSidebarNavIconClass(active),
      )}
    >
      {children}
    </span>
  )
}

function SidebarCollapsedTooltip({
  label,
  collapsed,
  children,
}: {
  label: string
  collapsed: boolean
  children: ReactNode
}) {
  if (!collapsed) return <>{children}</>
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10} className="text-xs font-medium">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

/** Returns the most specific (longest path) matching item to avoid multiple highlights for nested routes (e.g. codebench + codebench/more) */
function getActiveItemInGroup(group: NavGroup, pathname: string): NavItem | null {
  const matches = group.items.filter(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/")
  )
  if (matches.length === 0) return null
  return matches.reduce((best, curr) => (curr.href.length > best.href.length ? curr : best))
}

function NavLink({
  item,
  isActive,
  collapsed,
  onNavigate,
  membershipTier,
}: {
  item: NavItem
  isActive: boolean
  collapsed: boolean
  onNavigate: () => void
  membershipTier: MembershipTier | null
  navGroupId?: string
}) {
  const { onIntentEnter, onIntentLeave } = useIntentPrefetch()
  const queryClient = useQueryClient()
  const cache = useAssessmentCache()
  const timer = useIntentTimer<number | undefined>(undefined)
  const Icon = item.icon
  const hasAccess = item.locked && item.minTier ? hasAccessToModule(membershipTier, item.minTier) : false
  const showLocked = membershipTier !== null && item.locked && !item.proBadge && !hasAccess

  const catalogType = assessmentCatalogTypes.get(item.id)
  const warm = () => {
    if (!isActive && !showLocked && catalogType) cache?.warmCatalog(catalogType)
  }
  const enter = () => {
    onIntentEnter(item.href)
    if (catalogType) {
      clearTimeout(timer.current)
      timer.current = window.setTimeout(warm,140)
    }
  }
  const leave = () => { clearTimeout(timer.current); onIntentLeave() }
  const link = (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={isActive ? "page" : undefined}
      onClick={(event) => {
        clearTimeout(timer.current)
        if (!isActive && !showLocked && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          if (["calendar", "office-hours", "course-info/policies", "timeline"].some(path => item.href === "/student/dashboard-v2/" + path)) {
            prefetchRouteData(queryClient, item.href)
          }
          else prepareStudentModule(item.href)
        }
        warm()
        if (item.id === "trade-center" && !isActive && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          const student = getStudentData()
          // Begin reconciliation on navigation only. The page shares the scoped in-flight read.
          if (student?.databaseId && student.section) {
            void rewardsRead(`/api/trade-center/points?studentId=${student.databaseId}&session=${encodeURIComponent(student.section)}`).catch(() => {})
          }
        }
        onNavigate()
      }}
      onMouseEnter={enter}
      onMouseLeave={leave}
      onFocus={enter}
      onBlur={leave}
      className={cn(
        "group",
        SIDEBAR_NAV_ROW,
        magnificSidebarNavItemClass,
        collapsed && "justify-center px-2 py-2.5",
        isActive ? magnificSidebarNavItemActiveClass : null,
        showLocked && !isActive && "opacity-60",
      )}
    >
      <SidebarNavIcon active={isActive}>
        {item.id === "ai-tutor" ? (
          <CoraSidebarMark />
        ) : (
          <Icon strokeWidth={1.75} aria-hidden />
        )}
      </SidebarNavIcon>
      {!collapsed && (
        <span className="flex-1 truncate leading-5">{item.label}</span>
      )}
      {!collapsed && item.notificationCount !== undefined && item.notificationCount > 0 && (
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white" aria-label={`${item.notificationCount} notifications`}>
          {item.notificationCount > 99 ? "99+" : item.notificationCount}
        </span>
      )}
      {!collapsed && item.proBadge && (
        <span className="shrink-0 rounded-md bg-[var(--cc-accent)] px-2 py-0.5 text-[10px] font-medium text-white">
          Pro
        </span>
      )}
      {!collapsed && showLocked && (
        <span
          className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-[var(--cc-drawer-icon-well-bg)]"
          aria-label="Upgrade to unlock"
        >
          <Lock className="h-[11px] w-[11px] text-[var(--cc-drawer-label-secondary)]" strokeWidth={2.25} />
        </span>
      )}
    </Link>
  )

  return (
    <SidebarCollapsedTooltip label={item.label} collapsed={collapsed}>
      {link}
    </SidebarCollapsedTooltip>
  )
}

function FlatNavSection({
  group,
  pathname,
  collapsed,
  onNavigate,
  membershipTier,
  showLeadingDivider = true,
}: {
  group: NavGroup
  pathname: string
  collapsed: boolean
  onNavigate: () => void
  membershipTier: MembershipTier | null
  showLeadingDivider?: boolean
}) {
  const activeChild = getActiveItemInGroup(group, pathname)

  return (
    <section className="pt-0.5" data-tour={`nav-${group.id}`}>
      {showLeadingDivider ? (
        <div className="my-2 border-t border-[var(--border)]" aria-hidden />
      ) : null}
      <div className="space-y-0.5">
        {group.items.map((item) => (
          <NavLink
            key={item.id}
            item={item}
            isActive={activeChild?.id === item.id}
            collapsed={collapsed}
            onNavigate={onNavigate}
            membershipTier={membershipTier}
            navGroupId={group.id}
          />
        ))}
      </div>
    </section>
  )
}

/** Premium Sidebar — Magnific-style flat grouped nav (footer: updates + upgrade). */
export function StudentSidebarV2() {
  const {
    mobileSidebarOpen,
    setMobileSidebarOpen,
    sidebarCollapsed,
    setSearchOpen,
  } = useDashboardV2()
  const pathname = usePathname()
  const motionProps = useSidebarMotion(pathname ?? "")
  const isLg = useIsLg()
  const [membershipTier, setMembershipTier] = useState<MembershipTier | null>(null)
  const [studentName, setStudentName] = useState("")
  const [isSummerCamper, setIsSummerCamper] = useState(false)
  const [showMyCourses, setShowMyCourses] = useState(false)

  const isOnSummerCampRoute = Boolean(pathname?.startsWith(SUMMER_CAMP_DASHBOARD_BASE))
  const showSummerCampNav = isSummerCamper || isOnSummerCampRoute
  const [enrollment, setEnrollment] = useState("")
  const visibility = useQuery({
    queryKey: ["student-course-shortcuts", enrollment],
    enabled: Boolean(enrollment) && !showSummerCampNav,
    staleTime: 60_000,
    gcTime: 300_000,
    retry: false,
    meta: { persist: false },
    queryFn: async ({ signal }) => {
      const res = await studentApiFetch("/api/student/courses/modules", { signal, cache: "no-store" })
      if (!res.ok) throw Error("Could not check course shortcuts")
      const data = await res.json()
      const active = getStudentData()
      if (active?.courseId && Number(active.courseId) !== data.courseId) return []
      return Array.isArray(data.hidden) ? data.hidden as string[] : []
    },
  })
  const navGroups = showSummerCampNav ? CAMPER_NAV_GROUPS : !visibility.data?.length ? NAV_GROUPS :
    NAV_GROUPS.map(group => ({ ...group, items: group.items.filter(item => !visibility.data.includes(item.id)) }))
  const dashboardLink = DASHBOARD_LINK

  useEffect(() => {
    const sync = () => {
      const data = getStudentData()
      setStudentName(data?.name?.trim() || "")
      setIsSummerCamper(
        !!(data?.isSummerCamper || isSummerProgramRole(data?.studentProgramRole ?? "")),
      )
      setEnrollment(data?.databaseId && !data.isPlatformGuest
        ? JSON.stringify([data.databaseId, data.universityId, data.courseId, data.section]) : "")
      setShowMyCourses((data?.enrollments?.length ?? 0) > 1)
    }
    sync()
    window.addEventListener(COURSE_SWITCH_EVENT, sync)
    window.addEventListener("student-session-ready", sync)
    return () => {
      window.removeEventListener(COURSE_SWITCH_EVENT, sync)
      window.removeEventListener("student-session-ready", sync)
    }
  }, [pathname])

  useEffect(() => {
    if (showSummerCampNav) return
    const studentId = typeof window !== "undefined" ? sessionStorage.getItem("studentDatabaseId") : null
    if (!studentId) return

    let active = true
    void loadStudentTier(studentId)
      .then((tier) => { if (active) setMembershipTier(tier) })
      .catch(() => { if (active) setMembershipTier("Scholar") })
    return () => { active = false }
  }, [showSummerCampNav])

  /** Icon-only rail is desktop-only; mobile drawer always shows labels. */
  const iconOnlySidebar = isLg && sidebarCollapsed && !mobileSidebarOpen

  /** Close mobile drawer only — never force-collapse the desktop rail on nav. */
  const onNavigate = () => {
    setMobileSidebarOpen(false)
  }

  const desktopChrome = useDesktopAppChrome()
  const desktopSidebarWidthClass = desktopChrome
    ? sidebarCollapsed
      ? "lg:w-[72px] lg:min-w-[72px] lg:max-w-[72px]"
      : "lg:w-[230px] lg:min-w-[230px] lg:max-w-[230px]"
    : sidebarCollapsed
      ? "lg:w-20 lg:min-w-20 lg:max-w-20"
      : "lg:w-72 lg:min-w-72 lg:max-w-72"

  const homeHref = showSummerCampNav ? SUMMER_CAMP_DASHBOARD_BASE : "/student/dashboard-v2"

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden transition-opacity duration-300",
          mobileSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none",
        )}
        onClick={() => setMobileSidebarOpen(false)}
        aria-hidden
      />

      <StudentPlaygroundLobbyNoticeHost />
      <aside
        data-tour="sidebar"
        className={cn(
          "z-50 flex shrink-0 flex-col overflow-hidden transition-[width] duration-300 ease-out",
          desktopSidebarWidthClass,
          desktopChrome
            ? cn(
                magnificShellCardClass,
                "lg:h-full",
                "max-lg:fixed max-lg:left-0 max-lg:top-0 max-lg:h-[100dvh] max-lg:w-[min(80vw,280px)] max-lg:max-w-[280px]",
                "max-lg:rounded-r-2xl max-lg:border-r max-lg:border-[#EBEBEB] max-lg:bg-white max-lg:shadow-xl",
                "dark:max-lg:bg-[#111111] dark:max-lg:border-[#262626]",
                mobileSidebarOpen ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
              )
            : cn(
                "fixed left-0 top-16 z-50 h-[calc(100dvh-4rem)]",
                "max-lg:w-[min(80vw,280px)] max-lg:max-w-[280px]",
                "bg-[var(--cc-drawer-panel-bg)]",
                "border-r border-[var(--cc-drawer-border)]",
                "rounded-r-2xl sm:rounded-r-3xl",
                "shadow-[0_4px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.2)]",
                "lg:translate-x-0",
                mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
              ),
        )}
      >
        <nav
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-hidden",
            desktopChrome ? "px-2 pb-2 pt-1 sm:px-2.5" : "px-2 pt-4 sm:px-3 sm:pt-6",
            // Keep the local Next.js indicator clear of the plan shortcut.
            !desktopChrome && (process.env.NODE_ENV === "development"
              ? "pb-16"
              : "pb-[max(.75rem,env(safe-area-inset-bottom))]"),
          )}
        >
          <TooltipProvider delayDuration={300}>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {desktopChrome ? <ShellSidebarHeader collapsed={iconOnlySidebar} homeHref={homeHref} /> : null}

            <div {...motionProps} className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain pb-3 scroll-pb-3">
            {desktopChrome ? (
            !iconOnlySidebar ? (
              <SidebarCollapsedTooltip label="Search" collapsed={false}>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(true)
                    setMobileSidebarOpen(false)
                  }}
                  className={cn("mx-0 mb-1", SIDEBAR_NAV_ROW, magnificSidebarNavItemClass)}
                >
                  <SidebarNavIcon>
                    <Search strokeWidth={1.75} aria-hidden />
                  </SidebarNavIcon>
                  <span className="truncate leading-5">Search</span>
                </button>
              </SidebarCollapsedTooltip>
            ) : (
              <SidebarCollapsedTooltip label="Search" collapsed>
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className={cn(
                    "mx-auto mb-1 flex size-9 items-center justify-center",
                    magnificSidebarNavItemClass,
                  )}
                  aria-label="Search"
                >
                  <Search className="size-[18px]" strokeWidth={1.75} />
                </button>
              </SidebarCollapsedTooltip>
            )
            ) : null}

            <div className="min-h-0 flex-1 space-y-0.5">
            {/* Dashboard — regular students only; campers use Dashboard inside Summer Camp group */}
            {!showSummerCampNav && (
              <>
                <NavLink
                  item={dashboardLink}
                  isActive={
                    pathname === dashboardLink.href || pathname === "/student/dashboard-v2"
                  }
                  collapsed={iconOnlySidebar}
                  onNavigate={onNavigate}
                  membershipTier={membershipTier}
                />
                {showMyCourses ? (
                  <NavLink
                    item={MY_COURSES_LINK}
                    isActive={pathname === MY_COURSES_LINK.href}
                    collapsed={iconOnlySidebar}
                    onNavigate={onNavigate}
                    membershipTier={membershipTier}
                  />
                ) : null}
              </>
            )}

            {navGroups.map((group) => (
              <FlatNavSection
                key={group.id}
                group={group}
                pathname={pathname}
                collapsed={iconOnlySidebar}
                onNavigate={onNavigate}
                membershipTier={membershipTier}
              />
            ))}

            {!showSummerCampNav && (
              <>
                <div className="my-2 border-t border-[var(--border)]" aria-hidden />
                <NavLink
                  item={SETTINGS_LINK}
                  isActive={pathname === SETTINGS_LINK.href || pathname.startsWith(SETTINGS_LINK.href + "/")}
                  collapsed={iconOnlySidebar}
                  onNavigate={onNavigate}
                  membershipTier={membershipTier}
                />
                <FlatNavSection
                  group={SUPPORT_GROUP}
                  pathname={pathname}
                  collapsed={iconOnlySidebar}
                  onNavigate={onNavigate}
                  membershipTier={membershipTier}
                />
              </>
            )}
            </div>
            </div>

            {desktopChrome ? (
            <ShellSidebarFooter
              collapsed={iconOnlySidebar}
              userName={studentName}
              planLabel={membershipTier ?? undefined}
              membershipHref="/student/dashboard-v2/membership"
              onMembershipNavigate={onNavigate}
            />
            ) : !showSummerCampNav ? (
              <div className="shrink-0 border-t border-[var(--cc-drawer-soft-border)] pt-3">
                <Link
                  href="/student/dashboard-v2/membership"
                  onClick={onNavigate}
                  aria-label={membershipTier ? membershipTier + " plan and usage" : "View membership plans"}
                  className={cn(
                    "group flex items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-[#25254e] to-[#171833] text-white shadow-sm ring-1 ring-inset ring-indigo-300/20 hover:ring-indigo-300/60 focus-visible:outline-2 focus-visible:outline-indigo-400",
                    iconOnlySidebar ? "mx-auto size-11" : "px-3 py-2.5",
                  )}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-300/15 text-teal-200">
                    <Gem size={19} aria-hidden />
                  </span>
                  {!iconOnlySidebar && (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-white">{membershipTier || "Membership"}</span>
                        <span className="block text-xs text-indigo-100">{membershipTier === "Trailblazer" ? "Plan & usage" : "Compare plans"}</span>
                      </span>
                      <ChevronRight aria-hidden size={16} className="text-indigo-100 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                    </>
                  )}
                </Link>
              </div>
            ) : null}
            </div>
          </TooltipProvider>
        </nav>
      </aside>
    </>
  )
}
