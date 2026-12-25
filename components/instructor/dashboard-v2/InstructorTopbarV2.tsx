"use client"

import { useQueryClient } from "@tanstack/react-query"
import { facultyOfferingsQuery, OFFERINGS_CHANGED } from "@/lib/data/faculty-offerings"

import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useTheme } from "@/hooks/use-theme"
import { useAppearance } from "@/components/appearance/AppearanceProvider"
import { AnimatedThemeToggler, runThemeReveal } from "@/components/ui/animated-theme-toggler"
import {
  persistRememberedFacultyAuth,
  readRememberedFacultyLogin,
  readRememberedFacultyUniversity,
} from "@/lib/remembered-auth"
import { CourseCollabLogo } from "@/components/course-collab-logo"
import {
  ProfileAvatarWithPresence,
  ProfileDropdownPresenceBlock,
  ProfileRoleWithStatus,
} from "@/components/presence/HeaderProfilePresence"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useInstructorDashboardV2 } from "./InstructorDashboardV2Context"
import { setInstructorDashboardVersion } from "@/lib/instructor-dashboard-version"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { InstructorNotificationBell } from "@/components/instructor-notification-bell"
import { AdminNotificationBell } from "@/components/admin-notification-bell"
import { getPortalConfig } from "@/lib/portal-config"
import { staffRoleLabel } from "@/lib/faculty-portal-nav-config"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import {
  reconcileFacultySelectedCourse,
  facultyCourseSelectValue,
  parseFacultyOfferingKey,
  resolveFacultyCourseSelectValue,
} from "@/lib/faculty-course-session-sync"
import { findOfferingByKey } from "@/lib/faculty-auth-flow"
import { facultyOfferingChipCode } from "@/lib/faculty-course-offerings-shared"
import type { FacultyCourseOffering } from "@/lib/faculty-course-offerings-shared"
import { FacultyCourseOfferingSelectItems } from "@/components/faculty-course-offering-select-items"
import { logoutAdmin, getAdminData, getInstructorData } from "@/lib/auth"
import { logoutFaculty } from "@/lib/faculty-auth-flow"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { DrawerNavIcon } from "@/components/student/dashboard-v2/DrawerNavIcon"
import { InstructorDashboardBreadcrumbs } from "@/components/instructor/dashboard-v2/InstructorDashboardBreadcrumbs"
import { magnificMergedBreadcrumbsClass } from "@/lib/appearance/magnific-shell"
import { cn } from "@/lib/utils"

function profileInitials(name?: string | null, username?: string | null, fallback = "FC") {
  const source = (name?.trim() || username?.trim() || "").trim()
  if (!source) return fallback
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function profileDisplayName(name?: string | null, username?: string | null, fallback = "Faculty") {
  return name?.trim() || username?.trim() || fallback
}

export function InstructorTopbarV2({ merged = false }: { merged?: boolean }) {
  const {
    portal,
    staffRoleForCourse,
    basePath,
    dashboardLink,
    homeNavLinks,
    navGroups,
    setMobileSidebarOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    beginCourseSwitch,
    bumpCourseScope,
    refreshPermissions,
    coraImmersive,
    setCoraImmersive,
    searchOpen,
    setSearchOpen,
  } = useInstructorDashboardV2()
  const portalCfg = getPortalConfig(portal)
  const isAdmin = portal === "admin"
  const client = useQueryClient()
  const router = useRouter()
  const { theme } = useTheme()
  const { setAppearanceMode } = useAppearance()
  const setResolvedTheme = (next: "light" | "dark") => setAppearanceMode(next)
  const [searchQuery, setSearchQuery] = useState("")
  const searchInputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileName, setProfileName] = useState<string | null>(null)
  const [profileUsername, setProfileUsername] = useState<string | null>(null)
  const [courses, setCourses] = useState<FacultyCourseOffering[]>([])
  const [activeTermLabel, setActiveTermLabel] = useState<string | null>(null)
  const [courseSelectValue, setCourseSelectValue] = useState("")

  const ADMIN_ALL_COURSES = "__all__"

  const loadProfile = useCallback(() => {
    if (isAdmin) {
      const data = getAdminData()
      setProfileName(data?.name ?? null)
      setProfileUsername(data?.username ?? null)
      return
    }
    const data = getInstructorData()
    setProfileName(data?.name ?? null)
    setProfileUsername(data?.username ?? null)
  }, [isAdmin])

  useEffect(() => {
    loadProfile()
    window.addEventListener("instructor-session-updated", loadProfile)
    return () => window.removeEventListener("instructor-session-updated", loadProfile)
  }, [loadProfile])

  // Course responses must not recreate the effect that requested them.
  const latestOfferings = useRef<FacultyCourseOffering[]>([])
  const courseRequest = useRef<AbortController | null>(null)
  const syncSelectFromSession = useCallback(() => {
    try {
      const s = JSON.parse(localStorage.getItem(portalCfg.sessionStorageKey) || "{}")
      if (isAdmin) {
        setCourseSelectValue(s.selectedCourseId != null ? String(s.selectedCourseId) : ADMIN_ALL_COURSES)
        return
      }
      const key = resolveFacultyCourseSelectValue(s, latestOfferings.current)
      if (key) setCourseSelectValue(key)
    } catch {
      /* ignore */
    }
  }, [isAdmin, portalCfg.sessionStorageKey])

  const reloadCourses = useCallback(
    (opts?: { reconcile?: boolean }) => {
      const actorId = localStorage.getItem(portalCfg.idStorageKey)
      syncSelectFromSession()
      courseRequest.current?.abort()
      if (!actorId) return
      const controller = new AbortController()
      courseRequest.current = controller
      const request = isAdmin
        ? fetch(`${portalCfg.apiPrefix}/courses`, {
            signal: controller.signal,
            headers: { [portalCfg.idHeader]: actorId },
          }).then((r) => (r.ok ? r.json() : null))
        : client.fetchQuery(facultyOfferingsQuery())
      void request
        .then((j) => {
          if (controller.signal.aborted || localStorage.getItem(portalCfg.idStorageKey) !== actorId) return
          if (!j?.courses && !j?.offerings) return
          const list = (j.offerings ?? j.courses) as FacultyCourseOffering[]
          latestOfferings.current = list
          setCourses(list)
          setActiveTermLabel(j.activeTerm?.label ?? null)
          try {
            const raw = localStorage.getItem(portalCfg.sessionStorageKey)
            if (!raw) return
            const session = JSON.parse(raw) as Record<string, unknown>
            if (!isAdmin) {
              const snapped = resolveFacultyCourseSelectValue(session, list)
              if (snapped) setCourseSelectValue(snapped)
            }
            if (isAdmin || !opts?.reconcile) return
            const { session: next, changed, valid } = reconcileFacultySelectedCourse(session, list)
            if (changed) {
              localStorage.setItem(portalCfg.sessionStorageKey, JSON.stringify(next))
              window.dispatchEvent(new Event("instructor-session-updated"))
              if (next.selectedCourseId != null) {
                setCourseSelectValue(resolveFacultyCourseSelectValue(next, list) || facultyCourseSelectValue(next))
              }
              bumpCourseScope()
            } else if (!isAdmin) {
              const snapped = resolveFacultyCourseSelectValue(next, list)
              if (snapped) setCourseSelectValue(snapped)
            }
            if (!valid && list.length > 0) {
              router.replace("/faculty/select-course")
            }
          } catch {
            /* ignore */
          }
        })
        .catch(() => {})
    },
    [
      portalCfg.apiPrefix,
      portalCfg.idHeader,
      portalCfg.idStorageKey,
      portalCfg.sessionStorageKey,
      isAdmin,
      router,
      bumpCourseScope,
      syncSelectFromSession,
      client,
    ],
  )

  useEffect(() => {
    reloadCourses({ reconcile: true })
    const onRefresh = () => reloadCourses({ reconcile: false })
    window.addEventListener("instructor-session-updated", onRefresh)
    window.addEventListener(portalCfg.courseScopeEvent, onRefresh)
    window.addEventListener(OFFERINGS_CHANGED, onRefresh)
    return () => {
      courseRequest.current?.abort()
      window.removeEventListener("instructor-session-updated", onRefresh)
      window.removeEventListener(portalCfg.courseScopeEvent, onRefresh)
      window.removeEventListener(OFFERINGS_CHANGED, onRefresh)
    }
  }, [reloadCourses, portalCfg.courseScopeEvent])

  const displayName = profileDisplayName(profileName, profileUsername, isAdmin ? "Admin" : "Faculty")
  const profileSubtitle = isAdmin
    ? "Administrator"
    : staffRoleForCourse
      ? staffRoleLabel(staffRoleForCourse)
      : portalCfg.portalLabel
  const avatarInitials = profileInitials(profileName, profileUsername, isAdmin ? "AD" : "FC")

  const onCourseChange = (val: string) => {
    try {
      const raw = localStorage.getItem(portalCfg.sessionStorageKey)
      if (!raw) return
      const s = JSON.parse(raw)

      if (isAdmin && val === ADMIN_ALL_COURSES) {
        delete s.selectedCourseId
        delete s.selectedCourseCode
        delete s.selectedCourseTitle
        localStorage.setItem(portalCfg.sessionStorageKey, JSON.stringify(s))
        setCourseSelectValue(ADMIN_ALL_COURSES)
        bumpCourseScope()
        router.refresh()
        return
      }

      const { courseId, academicTermId, sessionId } = parseFacultyOfferingKey(val)
      const c = courses.find(
        (x) =>
          x.course_id === courseId &&
          (x.academic_term_id ?? null) === academicTermId &&
          (sessionId != null ? x.session_id === sessionId : x.session_id == null),
      )
      if (!c) return
      delete s.courseScopeSkipped
      s.selectedCourseId = c.course_id
      s.selectedCourseCode = c.catalog_course_code ?? c.course_code
      s.selectedCatalogCourseCode = c.catalog_course_code ?? c.course_code
      s.selectedCourseTitle = c.course_title
      if (c.session_id != null) {
        s.selectedSessionId = c.session_id
        s.selectedSessionCode = c.session_code ?? c.course_code
      } else {
        delete s.selectedSessionId
        delete s.selectedSessionCode
      }
      s.staffRoleForCourse = c.staff_role ?? s.staffRoleForCourse
      if (c.academic_term_id != null) {
        s.selectedAcademicTermId = c.academic_term_id
        s.selectedTermLabel = c.term_label
      } else {
        delete s.selectedAcademicTermId
        delete s.selectedTermLabel
      }
      localStorage.setItem(portalCfg.sessionStorageKey, JSON.stringify(s))
      const rememberedLogin = readRememberedFacultyLogin()
      const rememberedUniversity = readRememberedFacultyUniversity()
      if (rememberedLogin?.rememberMe && rememberedUniversity) {
        persistRememberedFacultyAuth({
          university: rememberedUniversity,
          username: rememberedLogin.username,
          rememberMe: true,
          courseKey: val,
        })
      }
      setCourseSelectValue(val)
      beginCourseSwitch({
        title: c.course_title,
        code: facultyOfferingChipCode(c),
      })
      void (async () => {
        try {
          const res = await fetch("/api/faculty/permissions", {
            headers: { ...buildInstructorApiHeaders(), "x-course-id": String(c.course_id) },
          })
          const json = await res.json()
          if (res.ok) {
            const raw2 = localStorage.getItem(portalCfg.sessionStorageKey)
            if (raw2) {
              const s2 = JSON.parse(raw2)
              s2.coursePermissions = json.permissions ?? []
              s2.staffRoleForCourse = json.staffRole ?? s2.staffRoleForCourse
              localStorage.setItem(portalCfg.sessionStorageKey, JSON.stringify(s2))
            }
            await refreshPermissions()
          }
        } catch {
          /* ignore */
        }
        router.refresh()
      })()
    } catch {
      /* ignore */
    }
  }

  const closeSearchAndNavigate = (href: string) => {
    setSearchOpen(false)
    setSearchQuery("")
    setMobileSidebarOpen(false)
    router.push(href)
  }

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    if (profileOpen) document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [profileOpen])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (window.innerWidth < 768) return
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [setSearchOpen])

  const handleLogout = () => {
    if (isAdmin) {
      logoutAdmin()
      return
    }
    logoutFaculty()
  }

  const allSearchModules = useMemo(
    () => [
      {
        id: dashboardLink.id,
        label: dashboardLink.label,
        href: dashboardLink.href,
        group: "Main",
      },
      ...homeNavLinks.map((item) => ({
        id: item.id,
        label: item.label,
        href: item.href,
        group: "Main",
      })),
      ...navGroups.flatMap((group) =>
        group.items.map((item) => ({
          id: item.id,
          label: item.label,
          href: item.href,
          group: group.title,
        })),
      ),
    ],
    [dashboardLink, homeNavLinks, navGroups],
  )

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return allSearchModules
    return allSearchModules.filter((m) => m.label.toLowerCase().includes(q) || m.group.toLowerCase().includes(q))
  }, [allSearchModules, searchQuery])

  const groupedModules = useMemo(() => {
    return filteredModules.reduce<Record<string, typeof filteredModules>>((acc, m) => {
      if (!acc[m.group]) acc[m.group] = []
      acc[m.group].push(m)
      return acc
    }, {})
  }, [filteredModules])

  const selectedOffering = useMemo(() => {
    if (!courseSelectValue || (isAdmin && courseSelectValue === ADMIN_ALL_COURSES)) return null
    if (isAdmin) {
      return courses.find((c) => String(c.course_id ?? c.id) === courseSelectValue) ?? null
    }
    return findOfferingByKey(courses, courseSelectValue) ?? null
  }, [courseSelectValue, courses, isAdmin])

  const storedCourse = !isAdmin ? getInstructorData() : null
  const courseChipPrimary =
    isAdmin && (!selectedOffering || courseSelectValue === ADMIN_ALL_COURSES)
      ? "All courses"
      : selectedOffering
        ? facultyOfferingChipCode(selectedOffering)
        : storedCourse?.selectedSessionCode || storedCourse?.selectedCourseCode || "Course"
  const courseChipSecondary = selectedOffering
    ? [selectedOffering.course_title, selectedOffering.term_label ?? selectedOffering.semester]
        .filter(Boolean)
        .join(" · ")
    : isAdmin
      ? courses.length
        ? "Every assigned course"
        : "No courses"
      : storedCourse?.selectedCourseTitle || storedCourse?.selectedCourseCode
        ? [storedCourse.selectedCourseTitle, storedCourse.selectedSessionCode].filter(Boolean).join(" · ")
        : courses.length
          ? "Select a course"
          : "No courses"

  return (
    <header
      data-dashboard-topbar
      className={cn(
        merged
          ? "shrink-0 border-0 shadow-none"
          : "fixed inset-x-0 top-0 z-[60] h-16 overflow-visible border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--card)_86%,transparent)] backdrop-blur-xl",
      )}
    >
      <Popover
        open={searchOpen}
        onOpenChange={(open) => {
          setSearchOpen(open)
          if (!open) setSearchQuery("")
        }}
      >
        <div
          className={cn(
            merged
              ? "relative shrink-0 px-3 py-2 sm:px-4 sm:pt-2.5 sm:pb-0"
              : "relative flex h-full w-full items-center px-3 sm:px-4 lg:px-5",
          )}
        >
          <div className="relative flex h-11 w-full items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="size-9 shrink-0 rounded-xl text-[var(--cc-text-muted)] hover:bg-[var(--muted)] hover:text-[var(--cc-text)] lg:hidden"
              onClick={() => {
                setSidebarCollapsed(false)
                setMobileSidebarOpen(true)
              }}
              aria-label="Open navigation menu"
            >
              <DrawerNavIcon name="menu-outline" size={20} color="currentColor" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden size-9 shrink-0 rounded-xl text-[var(--cc-text-muted)] hover:bg-[var(--muted)] hover:text-[var(--cc-text)] lg:flex"
              onClick={() => {
                if (coraImmersive) {
                  setCoraImmersive(false)
                  setSidebarCollapsed(false)
                  return
                }
                setSidebarCollapsed(!sidebarCollapsed)
              }}
              aria-label={
                coraImmersive
                  ? "Exit immersive workspace"
                  : sidebarCollapsed
                    ? "Expand sidebar"
                    : "Collapse sidebar"
              }
              title={coraImmersive ? "Exit immersive workspace" : undefined}
            >
              {coraImmersive || sidebarCollapsed ? (
                <DrawerNavIcon name="panel-left-outline" size={18} color="currentColor" />
              ) : (
                <DrawerNavIcon name="panel-left-close-outline" size={18} color="currentColor" />
              )}
            </Button>
            <Link
              href={basePath}
              className={cn(
                "hidden shrink-0 items-center rounded-lg px-1 py-0.5 hover:bg-[var(--muted)] lg:flex xl:px-1.5",
                merged && "lg:hidden",
              )}
            >
              <CourseCollabLogo size="xs" tone="primary" frameClassName="rounded-lg" className="xl:hidden" />
              <CourseCollabLogo size="sm" tone="primary" className="hidden xl:inline-flex" withWordmark />
            </Link>
            <Select
              value={courseSelectValue || (isAdmin ? ADMIN_ALL_COURSES : "")}
              onValueChange={onCourseChange}
              disabled={courses.length === 0 && !isAdmin}
            >
              <SelectTrigger
                aria-label="Switch course"
                className={cn(
                  "h-9 min-w-0 max-w-[8.75rem] flex-1 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 shadow-none",
                  "sm:max-w-none sm:flex-none sm:w-[8.5rem] sm:gap-2 sm:px-2.5 md:w-[9rem] lg:w-[10rem] xl:w-[12.5rem]",
                  "text-slate-900 focus:ring-1 focus:ring-[var(--cc-accent)]/30 dark:text-white",
                )}
                title={courseChipSecondary}
              >
                <DrawerNavIcon
                  name="book-outline"
                  size={15}
                  color="var(--cc-accent-dark)"
                  className="hidden shrink-0 min-[380px]:block"
                />
                <span className="min-w-0 flex-1 truncate text-left text-[13px] font-semibold text-slate-900 dark:text-white">
                  {courseChipPrimary}
                </span>
              </SelectTrigger>
              <SelectContent className="max-h-[min(360px,60vh)] rounded-xl bg-[var(--popover)] text-[var(--cc-text)]">
                {isAdmin && (
                  <SelectItem value={ADMIN_ALL_COURSES} className="rounded-lg font-medium">
                    All courses
                  </SelectItem>
                )}
                {isAdmin ? (
                  courses.map((c) => {
                    const id = c.course_id ?? c.id
                    return (
                      <SelectItem key={id} value={String(id)} className="rounded-lg">
                        <span className="font-medium text-slate-900 dark:text-white">{c.course_title}</span>
                        <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                          {c.course_code}
                          {(c.term_label ?? c.semester) ? ` · ${c.term_label ?? c.semester}` : ""}
                        </span>
                      </SelectItem>
                    )
                  })
                ) : (
                  <FacultyCourseOfferingSelectItems offerings={courses} activeTermLabel={activeTermLabel} />
                )}
              </SelectContent>
            </Select>

            <PopoverAnchor asChild>
              <div className="absolute left-1/2 w-[min(14rem,30vw)] -translate-x-1/2 max-md:invisible max-md:pointer-events-none lg:w-[min(16rem,24vw)] xl:w-[min(28rem,42vw)]">
                <DrawerNavIcon
                  name="search-outline"
                  size={16}
                  color="var(--cc-text-muted)"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                />
                <Input
                  ref={searchInputRef}
                  placeholder="Search modules"
                  readOnly
                  aria-label="Search dashboard modules"
                  aria-expanded={searchOpen}
                  aria-controls="faculty-module-search-results"
                  className="h-9 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--muted)]/50 pl-9 pr-14 text-sm text-[var(--cc-text)] shadow-none placeholder:text-[var(--cc-text-muted)] focus-visible:ring-1 focus-visible:ring-[var(--cc-accent)]/30"
                  onClick={() => setSearchOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "ArrowDown") {
                      event.preventDefault()
                      setSearchOpen(true)
                    }
                  }}
                />
                <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-md border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--cc-text-muted)] lg:inline">
                  ⌘K
                </kbd>
              </div>
            </PopoverAnchor>

            <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSearchOpen(true)}
                className="size-9 rounded-xl text-[var(--cc-text-muted)] hover:bg-[var(--muted)] hover:text-[var(--cc-text)] md:hidden"
                aria-label="Search modules"
              >
                <DrawerNavIcon name="search-outline" size={18} color="currentColor" />
              </Button>
              <AnimatedThemeToggler
                theme={theme}
                onThemeChange={setResolvedTheme}
                className="relative hidden size-9 shrink-0 items-center justify-center rounded-xl text-[var(--cc-text-muted)] hover:bg-[var(--muted)] hover:text-[var(--cc-text)] md:inline-flex"
                aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
              >
                {theme === "light" ? (
                  <DrawerNavIcon name="moon-outline" size={18} color="currentColor" />
                ) : (
                  <DrawerNavIcon name="sunny-outline" size={18} color="currentColor" />
                )}
              </AnimatedThemeToggler>

              {isAdmin ? (
                <AdminNotificationBell variant="app-bar" />
              ) : (
                <InstructorNotificationBell variant="app-bar" />
              )}

              <div className="relative shrink-0" ref={dropdownRef}>
                <Button
                  variant="ghost"
                  className="flex h-9 items-center gap-2 rounded-xl px-0 hover:bg-[var(--muted)] sm:px-1 sm:pr-2"
                  onClick={() => setProfileOpen(!profileOpen)}
                  aria-label="Open profile menu"
                >
                  <ProfileAvatarWithPresence>
                    <span
                      className="flex size-8 items-center justify-center rounded-full text-[11px] font-semibold tracking-wide"
                      style={{ backgroundColor: "var(--cc-accent)", color: "#FFFFFF" }}
                    >
                      {avatarInitials}
                    </span>
                  </ProfileAvatarWithPresence>
                  <span className="hidden max-w-[8rem] truncate text-sm font-medium text-[var(--cc-text)] lg:inline">
                    {displayName}
                  </span>
                  <DrawerNavIcon
                    name="chevron-down"
                    size={14}
                    color="var(--cc-text-muted)"
                    className="hidden lg:block"
                  />
                </Button>

                {profileOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-[min(16rem,calc(100vw-1.5rem))] rounded-2xl bg-[var(--popover)]/95 backdrop-blur-2xl border border-[var(--border)] shadow-xl py-2 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[var(--border)]">
                      <p className="font-semibold text-[var(--cc-text)] truncate">{displayName}</p>
                      <ProfileRoleWithStatus role={profileSubtitle} />
                    </div>
                    <ProfileDropdownPresenceBlock onSelect={() => setProfileOpen(false)} />
                    <div className="py-2">
                      <button
                        onClick={(e) => {
                          const next = theme === "dark" ? "light" : "dark"
                          runThemeReveal({
                            origin: e.currentTarget.getBoundingClientRect(),
                            nextTheme: next,
                            applyTheme: () => {
                              document.documentElement.classList.toggle("dark", next === "dark")
                              setResolvedTheme(next)
                            },
                          })
                          setProfileOpen(false)
                        }}
                        className="w-full flex md:hidden items-center gap-3 px-4 py-2.5 text-sm text-[var(--cc-text-secondary)] hover:bg-[var(--sidebar-accent)] transition-colors rounded-xl mx-2"
                      >
                        {theme === "light" ? (
                          <DrawerNavIcon name="moon-outline" size={16} color="var(--cc-text-secondary)" />
                        ) : (
                          <DrawerNavIcon name="sunny-outline" size={16} color="var(--cc-text-secondary)" />
                        )}
                        {theme === "light" ? "Dark mode" : "Light mode"}
                      </button>
                      {!isAdmin && (
                        <button
                          onClick={() => {
                            setProfileOpen(false)
                            router.push(portalCfg.selectCoursePath)
                          }}
                          className="w-full flex sm:hidden items-center gap-3 px-4 py-2.5 text-sm text-[var(--cc-text-secondary)] hover:bg-[var(--sidebar-accent)] transition-colors rounded-xl mx-2"
                        >
                          <DrawerNavIcon name="book-outline" size={16} color="var(--cc-text-secondary)" />
                          Switch course (full page)
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setProfileOpen(false)
                          router.push(`${basePath}/settings?section=appearance`)
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--cc-text-secondary)] hover:bg-[var(--sidebar-accent)] transition-colors rounded-xl mx-2"
                      >
                        <DrawerNavIcon name="color-palette-outline" size={16} color="var(--cc-text-secondary)" />
                        Appearance & themes
                      </button>
                      <button
                        onClick={() => {
                          setProfileOpen(false)
                          router.push(`${basePath}/settings`)
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--cc-text-secondary)] hover:bg-[var(--sidebar-accent)] transition-colors rounded-xl mx-2"
                      >
                        <DrawerNavIcon name="settings-outline" size={16} color="var(--cc-text-secondary)" />
                        Settings
                      </button>
                      <button
                        onClick={() => {
                          setProfileOpen(false)
                          router.push(`${basePath}/learning-center/help`)
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--cc-text-secondary)] hover:bg-[var(--sidebar-accent)] transition-colors rounded-xl mx-2"
                      >
                        <DrawerNavIcon name="help-circle-outline" size={16} color="var(--cc-text-secondary)" />
                        Help & Support
                      </button>
                      {!isAdmin && (
                        <button
                          onClick={() => {
                            setProfileOpen(false)
                            setInstructorDashboardVersion("v1")
                            router.push("/instructor/dashboard")
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--cc-text-secondary)] hover:bg-[var(--sidebar-accent)] transition-colors rounded-xl mx-2"
                        >
                          <DrawerNavIcon name="grid-outline" size={16} color="var(--cc-text-secondary)" />
                          Switch to Classic Dashboard
                        </button>
                      )}
                    </div>
                    <div className="border-t border-[var(--border)] py-2">
                      <button
                        onClick={() => {
                          setProfileOpen(false)
                          handleLogout()
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors rounded-xl mx-2"
                      >
                        <DrawerNavIcon name="exit-outline" size={16} color="currentColor" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {merged && !coraImmersive ? (
            <div className={magnificMergedBreadcrumbsClass} data-dashboard-breadcrumbs>
              <InstructorDashboardBreadcrumbs compact />
            </div>
          ) : null}
        </div>

        <PopoverContent
          aria-label="Search modules"
          className="w-[min(100vw-2rem,28rem)] overflow-hidden rounded-xl p-0 shadow-lg"
          align="center"
          collisionPadding={12}
          sideOffset={10}
          onCloseAutoFocus={(event) => {
            if (searchInputRef.current?.offsetWidth && window.innerWidth >= 768) {
              event.preventDefault()
              searchInputRef.current.focus()
            }
          }}
        >
          <Command shouldFilter={false}>
            <CommandInput
              aria-label="Filter modules"
              placeholder="Search modules…"
              autoFocus
              value={searchQuery}
              onValueChange={setSearchQuery}
              className="my-1 h-8 px-1 text-base sm:text-sm"
            />
            <CommandList id="faculty-module-search-results" className="max-h-[min(320px,60dvh,calc(var(--radix-popover-content-available-height)-3rem))]">
              {filteredModules.length === 0 ? (
                <CommandEmpty className="py-6 text-center text-sm text-[var(--cc-text-muted)]">
                  No module found.
                </CommandEmpty>
              ) : (
                Object.entries(groupedModules).map(([group, items], index) => (
                  <CommandGroup key={`${group}-${index}`} heading={group}>
                    {items.map((m) => (
                      <CommandItem
                        key={m.id}
                        value={`${m.label} ${m.group}`}
                        onSelect={() => closeSearchAndNavigate(m.href)}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <span className="flex-1">{m.label}</span>
                        <ArrowRight className="h-4 w-4 text-[var(--cc-text-muted)]" />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </header>
  )
}
