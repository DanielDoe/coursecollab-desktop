"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import * as Tabs from "@radix-ui/react-tabs"
import { FacultyViewOrganizer } from "@/components/instructor/dashboard-v2/FacultyViewOrganizer"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyOfferingsQuery, refreshFacultyOfferings } from "@/lib/data/faculty-offerings"
import { useRouter } from "next/navigation"
import {
  BookOpen,
  CloudDownload,
  FilePlus2,
  FileArchive,
  Building2,
  CalendarDays,
  Loader2,
  Plus,
  RefreshCw,
  ArrowLeft,
  Search,
  Settings2,
  Trash2,
  Users,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { toast } from "@/lib/app-toast"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { getPortalConfig } from "@/lib/portal-config"
import { FACULTY_DASHBOARD_BASE, staffRoleLabel } from "@/lib/faculty-portal-nav-config"
import {
  facultyOfferingKey,
  facultyOfferingChipCode,
  facultyOfferingShowsAsSection,
  type FacultyCourseOffering,
} from "@/lib/faculty-course-offerings-shared"
import { facultyCourseSelectValue } from "@/lib/faculty-course-session-sync"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { facultyModuleSpinnerClass } from "@/lib/faculty-module-themes"
import { CC_FIELD } from "@/lib/appearance/ui-primitives"
import { PORTAL_OUTLINE_BTN, PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

const FacultyCreateCourseForm = dynamic(
  () => import("@/components/faculty-create-course-form").then((m) => m.FacultyCreateCourseForm),
  { loading: () => <p role="status">Loading…</p> },
)

const ImsccImportWizard = dynamic(
  () => import("@/components/imscc-import-wizard").then((m) => m.ImsccImportWizard),
  { loading: () => <p role="status">Loading…</p> },
)

const EcoursesCourseImportPanel = dynamic(
  () => import("@/components/instructor/EcoursesCourseImportPanel").then((m) => m.EcoursesCourseImportPanel),
  { loading: () => <p role="status">Loading…</p> },
)

const SEARCH_FIELD = cn("h-10 rounded-lg border pl-9 pr-9 shadow-none", CC_FIELD.base, CC_FIELD.focus)

function isCurrentOffering(offering: FacultyCourseOffering, selectedKey: string | null): boolean {
  if (!selectedKey) return false
  return (
    facultyOfferingKey(offering.course_id, offering.academic_term_id, offering.session_id ?? null) === selectedKey
  )
}

const sources = [
  { id: "ecourses", label: "eCourses", detail: "Import from Canvas", icon: CloudDownload },
  { id: "scratch", label: "From scratch", detail: "Create a blank course", icon: FilePlus2 },
  { id: "canvas", label: "Cartridge", detail: "Upload an .imscc file", icon: FileArchive },
] as const

function courseTerm(o: FacultyCourseOffering) {
  return o.term_label || o.semester || "Unassigned"
}

function CourseOfferingRow({
  compact,
  offering,
  isCurrent,
  onOpen,
  onDelete,
  opening,
  chrome,
  spinner,
}: {
  compact: boolean
  offering: FacultyCourseOffering
  isCurrent: boolean
  onOpen: (href?: string) => void
  onDelete?: () => void
  opening: boolean
  chrome: ReturnType<typeof facultyEmbedChrome>
  spinner: string
}) {
  const settingsHref = `${FACULTY_DASHBOARD_BASE}/administration/course-settings`
  const tasHref = `${FACULTY_DASHBOARD_BASE}/administration/teaching-assistants`

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-2xl border bg-[var(--card)] p-4 transition-colors hover:border-[var(--cc-accent)]",
        compact && "gap-2 rounded-xl p-3 @[640px]:flex-row @[640px]:items-center @[640px]:gap-4",
        isCurrent ? "border-[var(--cc-accent)]" : "border-[var(--border)]",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
            chrome.p.softBg,
            chrome.p.iconText,
            compact && "hidden @[640px]:flex",
          )}
        >
          <BookOpen className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className={cn("text-xs font-semibold tracking-wide", chrome.p.iconText)}>
              {facultyOfferingShowsAsSection(offering)
                ? (offering.session_code ?? offering.course_code)
                : facultyOfferingChipCode(offering)}
            </span>
            {offering.is_active_term ? (
              <Badge className="border-0 bg-[var(--cc-sem-success)]/15 text-[var(--cc-sem-success)] hover:bg-[var(--cc-sem-success)]/15">
                Current term
              </Badge>
            ) : null}
            {isCurrent ? (
              <Badge className="border-0 bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] hover:bg-[var(--cc-accent-soft)]">
                Selected
              </Badge>
            ) : null}
            {offering.exchange_provenance ? (
              <Badge className="border-0 bg-sky-500/15 text-sky-800 hover:bg-sky-500/15 dark:text-sky-300">
                {offering.exchange_provenance.destinationInstructorName || offering.owner_name || "Your"} variant
              </Badge>
            ) : null}
          </div>
          <h3 className={cn("text-sm font-semibold leading-snug sm:text-base", PORTAL_TEXT)}>
            {offering.course_title}
          </h3>
          {offering.exchange_provenance ? (
            <p className={cn("mt-1 text-xs", PORTAL_TEXT_MUTED)}>
              Inherited from {offering.exchange_provenance.sourceInstructorName}
              {offering.exchange_provenance.sourceCourseCode
                ? ` · ${offering.exchange_provenance.sourceCourseCode}`
                : ""}
              {offering.exchange_provenance.sourceCourseTitle
                ? ` — ${offering.exchange_provenance.sourceCourseTitle}`
                : ""}
            </p>
          ) : null}
          <p
            className={cn(
              "mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]",
              "text-[var(--cc-text-secondary)]",
            )}
          >
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" />
              {courseTerm(offering)}
            </span>
            {compact && <span>· {staffRoleLabel(offering.staff_role ?? "INSTRUCTOR")}</span>}
            {offering.university && !compact ? (
              <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  {offering.university}
                </span>
              </>
            ) : null}
          </p>
          {!compact && (
            <p className={cn("mt-1.5 text-xs", PORTAL_TEXT_MUTED)}>
              {staffRoleLabel(offering.staff_role ?? "INSTRUCTOR")}
            </p>
          )}
        </div>
      </div>
      <div
        className={cn(
          "@container/actions flex shrink-0 flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3",
          compact && "border-0 pt-1 @[640px]:w-60 @[640px]:pt-0 @[840px]:w-[350px]",
        )}
      >
        <Button
          type="button"
          size="sm"
          disabled={opening}
          className={cn("h-9 gap-1.5 rounded-lg px-2 shadow-none", chrome.cta)}
          onClick={() => onOpen()}
        >
          {opening ? <Loader2 className={cn("h-4 w-4 animate-spin", spinner)} /> : null}
          Open course
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={cn("h-9 gap-1.5 rounded-lg px-2 shadow-none", PORTAL_OUTLINE_BTN)}
          disabled={opening}
          title="Settings"
          onClick={() => onOpen(settingsHref)}
        >
          <Settings2 className="h-4 w-4" />
          <span className="sr-only @[340px]/actions:not-sr-only">Settings</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={cn("h-9 gap-1.5 rounded-lg px-2 shadow-none", PORTAL_OUTLINE_BTN)}
          disabled={opening}
          title="TAs"
          onClick={() => onOpen(tasHref)}
        >
          <Users className="h-4 w-4" />
          <span className="sr-only @[340px]/actions:not-sr-only">TAs</span>
        </Button>
        {onDelete ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn("ml-auto h-9 rounded-lg px-2 shadow-none", PORTAL_OUTLINE_BTN)}
            title="Delete course"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4 text-[var(--cc-text-secondary)]" />
            <span className="sr-only">Delete</span>
          </Button>
        ) : null}
      </div>
    </div>
  )
}

const EMPTY_LIST: FacultyCourseOffering[] = []

export function InstructorMyCoursesHub() {
  const router = useRouter()
  const portalCfg = getPortalConfig("faculty")
  const { beginCourseSwitch } = useInstructorDashboardV2()
  const chrome = facultyEmbedChrome("my-courses")
  const spinner = facultyModuleSpinnerClass("my-courses")

  const client = useQueryClient()
  const query = useQuery(facultyOfferingsQuery())
  const offerings = query.data?.offerings ?? EMPTY_LIST
  const [view, setView] = useState<"grid" | "list">("grid")
  const [order, setOrder] = useState("selected")
  const viewKey = "faculty.my-courses.view." + (buildInstructorApiHeaders()["x-instructor-id"] ?? "guest")
  useEffect(() => {
    try {
      setView(localStorage.getItem(viewKey) === "list" ? "list" : "grid")
    } catch {
      /* Storage may be disabled. */
    }
  }, [viewKey])
  const [adding, setAdding] = useState(false)
  const [term, setTerm] = useState("")
  const terms = useMemo(() => Array.from(new Set(offerings.map(courseTerm))), [offerings])
  const reload = useCallback(() => refreshFacultyOfferings(client), [client])
  const [search, setSearch] = useState("")
  const [openingKey, setOpeningKey] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null)
  const [blockDelete, setBlockDelete] = useState<FacultyCourseOffering | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<FacultyCourseOffering | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const sync = () => {
      try {
        const raw = localStorage.getItem(portalCfg.sessionStorageKey)
        if (raw) {
          const s = JSON.parse(raw) as Record<string, unknown>
          setSelectedKey(facultyCourseSelectValue(s) || null)
          const cid = Number(s.selectedCourseId)
          setSelectedCourseId(Number.isFinite(cid) && cid > 0 ? cid : null)
        }
      } catch {
        /* ignore */
      }
    }
    sync()
    window.addEventListener(portalCfg.courseScopeEvent, sync)
    return () => window.removeEventListener(portalCfg.courseScopeEvent, sync)
  }, [portalCfg.courseScopeEvent, portalCfg.sessionStorageKey])

  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/)
    const rank = (o: FacultyCourseOffering) =>
      isCurrentOffering(o, selectedKey) ? 2 : Number(Boolean(o.is_active_term))
    return offerings
      .filter((o) => {
        if (term && term !== courseTerm(o)) return false
        const text = [
          o.catalog_course_code,
          o.course_code,
          o.session_code,
          o.course_title,
          o.term_label,
          o.semester,
          o.university,
        ]
          .join(" ")
          .toLowerCase()
        return words.every((word) => text.includes(word))
      })
      .sort((a, b) => {
        if (order === "title") return a.course_title.localeCompare(b.course_title)
        if (order === "code")
          return (a.session_code || a.course_code).localeCompare(b.session_code || b.course_code, undefined, {
            numeric: true,
          })
        return rank(b) - rank(a)
      })
  }, [offerings, term, search, selectedKey, order])

  const groups = useMemo(() => {
    if (order !== "term") return null
    const grouped = new Map<string, FacultyCourseOffering[]>()
    for (const offering of filtered) {
      const label = courseTerm(offering)
      const rows = grouped.get(label)
      if (rows) rows.push(offering)
      else grouped.set(label, [offering])
    }
    return Array.from(grouped)
  }, [filtered, order])

  const openOffering = async (offering: FacultyCourseOffering, href: string = FACULTY_DASHBOARD_BASE) => {
    if (isCurrentOffering(offering, selectedKey)) return router.push(href)
    const key = facultyOfferingKey(offering.course_id, offering.academic_term_id, offering.session_id ?? null)
    setOpeningKey(key)
    try {
      const raw = localStorage.getItem(portalCfg.sessionStorageKey)
      const s = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
      delete s.coursePermissions
      delete s.courseScopeSkipped
      s.selectedCourseId = offering.course_id
      s.selectedCourseCode = offering.catalog_course_code ?? offering.course_code
      s.selectedCatalogCourseCode = offering.catalog_course_code ?? offering.course_code
      s.selectedCourseTitle = offering.course_title
      if (offering.session_id != null) {
        s.selectedSessionId = offering.session_id
        s.selectedSessionCode = offering.session_code ?? offering.course_code
      } else {
        delete s.selectedSessionId
        delete s.selectedSessionCode
      }
      s.staffRoleForCourse = offering.staff_role ?? "INSTRUCTOR"
      if (offering.academic_term_id != null) {
        s.selectedAcademicTermId = offering.academic_term_id
        s.selectedTermLabel = offering.term_label
      } else {
        delete s.selectedAcademicTermId
        delete s.selectedTermLabel
      }
      localStorage.setItem(portalCfg.sessionStorageKey, JSON.stringify(s))
      setSelectedKey(key)
      setSelectedCourseId(offering.course_id)
      window.dispatchEvent(new Event("instructor-session-updated"))
      beginCourseSwitch({
        title: offering.course_title,
        code: facultyOfferingChipCode(offering),
      })
      router.push(href)
    } catch {
      toast.error("Could not switch courses. Please try again.")
    } finally {
      setOpeningKey(null)
    }
  }

  const renderOfferingList = (list: FacultyCourseOffering[]) => (
    <div className={view === "list" ? "grid gap-2" : "grid gap-3 @[710px]:grid-cols-2 @[1180px]:grid-cols-3"}>
      {list.map((o) => {
        const key = facultyOfferingKey(o.course_id, o.academic_term_id, o.session_id ?? null)
        return (
          <CourseOfferingRow
            key={key}
            compact={view === "list"}
            offering={o}
            isCurrent={isCurrentOffering(o, selectedKey)}
            onOpen={(href) => void openOffering(o, href)}
            onDelete={
              String(o.staff_role ?? "INSTRUCTOR").toUpperCase() === "INSTRUCTOR"
                ? () => {
                    if (selectedCourseId != null && o.course_id === selectedCourseId) {
                      setBlockDelete(o)
                      return
                    }
                    setConfirmDelete(o)
                  }
                : undefined
            }
            opening={openingKey === key}
            chrome={chrome}
            spinner={spinner}
          />
        )
      })}
    </div>
  )

  const deleteCourse = async () => {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      const res = await instructorApiFetch("/api/instructor/courses", {
        method: "DELETE",
        headers: {
          ...buildInstructorApiHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ courseId: confirmDelete.course_id }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409 && data.code === "course_selected") {
        setConfirmDelete(null)
        setBlockDelete(confirmDelete)
        return
      }
      if (!res.ok) throw new Error(data.error || "Could not delete course")
      client.setQueryData(
        facultyOfferingsQuery().queryKey,
        (prev) =>
          prev && { ...prev, offerings: prev.offerings.filter((o) => o.course_id !== confirmDelete.course_id) },
      )
      setConfirmDelete(null)
      toast.success("Course permanently deleted")
      reload()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete course")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div className="@container min-w-0 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className={cn("text-xl font-semibold tracking-tight", PORTAL_TEXT)}>
                {adding ? "Add a course" : "My Courses"}
              </h1>
              <p className={cn("mt-1 text-sm", "text-[var(--cc-text-secondary)]")} role="status">
                {adding
                  ? "Import from Canvas or create a course here."
                  : query.data
                    ? [filtered.length + " of " + offerings.length + " offerings", query.data.activeTerm?.label]
                        .filter(Boolean)
                        .join(" · ")
                    : "Course library"}
              </p>
            </div>
            <Button
              className={cn("gap-2 rounded-xl shadow-none", adding ? PORTAL_OUTLINE_BTN : chrome.cta)}
              variant={adding ? "outline" : "default"}
              onClick={() => setAdding(!adding)}
            >
              {adding ? (
                <>
                  <ArrowLeft size={16} />
                  Back to courses
                </>
              ) : (
                <>
                  <Plus size={16} />
                  Add course
                </>
              )}
            </Button>
          </div>
          {!adding ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-[calc(100%_-_80px)] @[660px]:w-auto @[660px]:flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search courses or sections…"
                    className={SEARCH_FIELD}
                    aria-label="Search courses"
                  />
                  {search ? (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-[var(--cc-text-muted)] hover:bg-[var(--cc-accent-soft)]/45 hover:text-[var(--cc-text)]"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
                <select
                  aria-label="Filter by term"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className={cn(
                    "order-1 h-10 min-w-0 flex-1 rounded-lg border px-2 text-xs @[660px]:order-none @[660px]:max-w-44 @[660px]:text-sm",
                    CC_FIELD.base,
                  )}
                >
                  <option value="">All terms</option>
                  {terms.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <select
                  aria-label="Organize courses"
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                  className={cn(
                    "order-1 h-10 min-w-0 flex-1 rounded-lg border px-2 text-xs @[660px]:order-none @[660px]:max-w-40 @[660px]:text-sm",
                    CC_FIELD.base,
                  )}
                >
                  <option value="selected">Selected first</option>
                  <option value="code">Course code</option>
                  <option value="title">Title A–Z</option>
                  <option value="term">Group by term</option>
                </select>
                <FacultyViewOrganizer
                  moduleId="my-courses"
                  viewMode={view}
                  className="h-10 w-[72px] border border-[var(--border)]"
                  onViewModeChange={(mode) => {
                    setView(mode)
                    try {
                      localStorage.setItem(viewKey, mode)
                    } catch {
                      /* Session-only preference. */
                    }
                  }}
                />
                <Button
                  variant="outline"
                  aria-label="Refresh courses"
                  title="Refresh courses"
                  disabled={query.isFetching}
                  className="order-1 size-10 rounded-lg shadow-none @[660px]:order-none"
                  onClick={reload}
                >
                  <RefreshCw className={query.isFetching ? "animate-spin" : ""} />
                </Button>
              </div>
              {query.isError && (
                <p role="alert">
                  Unable to update courses.{" "}
                  <button className="underline" onClick={reload}>
                    Try again
                  </button>
                </p>
              )}
              {query.isPending ? (
                <div role="status" aria-label="Loading courses" className="grid gap-3 @[710px]:grid-cols-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-48 rounded-2xl bg-[var(--muted)] motion-safe:animate-pulse" />
                  ))}
                </div>
              ) : filtered.length ? (
                groups ? (
                  groups.map(([label, rows]) => (
                    <section key={label} className="space-y-3">
                      <h2 className="text-sm font-semibold">
                        {label}{" "}
                        <span className="ml-1 text-xs font-normal text-[var(--cc-text-secondary)]">
                          ({rows.length})
                        </span>
                      </h2>
                      {renderOfferingList(rows)}
                    </section>
                  ))
                ) : (
                  renderOfferingList(filtered)
                )
              ) : (
                !query.isError && (
                  <div className="rounded-xl border border-dashed p-8 text-center text-sm">
                    {offerings.length ? (
                      <>
                        No matching courses.{" "}
                        <button
                          className="underline"
                          onClick={() => {
                            setTerm("")
                            setSearch("")
                          }}
                        >
                          Reset filters
                        </button>
                      </>
                    ) : (
                      "Add your first course to get started."
                    )}
                  </div>
                )
              )}
            </>
          ) : (
            <Tabs.Root defaultValue="ecourses" className="space-y-5">
              <Tabs.List aria-label="Course source" className="grid grid-cols-3 gap-1.5 @[580px]:gap-3">
                {sources.map(({ id, label, detail, icon: Icon }) => (
                  <Tabs.Trigger
                    key={id}
                    value={id}
                    aria-label={label}
                    className="group flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-1 py-3 text-[var(--cc-text-secondary)] transition-colors hover:bg-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cc-accent)] data-[state=active]:border-[var(--cc-accent)] data-[state=active]:bg-[var(--cc-accent-soft)] data-[state=active]:text-[var(--cc-accent-dark)] @[660px]:flex-row @[660px]:justify-start @[660px]:gap-3 @[660px]:px-3 @[660px]:text-left"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--muted)] group-data-[state=active]:bg-[var(--cc-accent)] group-data-[state=active]:text-white">
                      <Icon size={18} aria-hidden />
                    </span>
                    <span>
                      <span className="block text-xs font-semibold @[480px]:text-sm">{label}</span>
                      <span className="hidden text-xs leading-5 text-[var(--cc-text-secondary)] @[570px]:block">
                        {detail}
                      </span>
                    </span>
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
              <Tabs.Content value="ecourses">
                <EcoursesCourseImportPanel onImported={reload} />
              </Tabs.Content>
              <Tabs.Content value="scratch">
                <FacultyCreateCourseForm
                  portal
                  onCreated={() => {
                    reload()
                    setTerm("")
                    setSearch("")
                    setAdding(false)
                  }}
                />
              </Tabs.Content>
              <Tabs.Content value="canvas">
                <ImsccImportWizard
                  portal="faculty"
                  onImported={reload}
                  onOpenCourse={(result) => {
                    void openOffering({
                      id: result.course.id,
                      course_id: result.course.id,
                      academic_term_id: result.course.academic_term_id,
                      term_label: result.course.semester,
                      is_active_term: result.course.academic_term_id != null,
                      course_code: result.course.course_code,
                      course_title: result.course.course_title,
                      university: result.course.university,
                      semester: result.course.semester,
                      staff_role: "INSTRUCTOR",
                      module_settings: result.course.module_settings as FacultyCourseOffering["module_settings"],
                    })
                  }}
                  commit={async (payload) => {
                    const res = await instructorApiFetch("/api/instructor/courses/import/commit", {
                      method: "POST",
                      headers: {
                        ...buildInstructorApiHeaders(),
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify(payload),
                    })
                    const data = await res.json()
                    if (!res.ok) throw new Error(data.error || "Import failed")
                    return data
                  }}
                />
              </Tabs.Content>
            </Tabs.Root>
          )}
        </div>
      </div>
      <AlertDialog
        open={blockDelete != null}
        onOpenChange={(open) => {
          if (!open) setBlockDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Course is active in your dashboard</AlertDialogTitle>
            <AlertDialogDescription>
              {blockDelete
                ? `${blockDelete.course_code} is currently selected. Switch to another course, then delete.`
                : "Switch to another course, then delete."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={confirmDelete != null}
        onOpenChange={(open) => {
          if (!open && !deleting) setConfirmDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Permanently delete this course?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete
                ? `${confirmDelete.catalog_course_code ?? confirmDelete.course_code} across all terms and sections will be deleted, including students, sessions, notes, syllabus, quizzes, lectures, files, and related records. This cannot be undone.`
                : "This course and all of its data will be permanently deleted."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={chrome.danger}
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault()
                void deleteCourse()
              }}
            >
              {deleting ? <Loader2 className={cn("h-4 w-4 animate-spin", spinner)} /> : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
