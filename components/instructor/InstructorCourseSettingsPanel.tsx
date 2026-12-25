"use client"

import { useState, useRef } from "react"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { facultyReadScope } from "@/lib/data/faculty-read"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { CalendarClock, Layers, LayoutGrid, RefreshCw, RotateCcw } from "lucide-react"
import {
  BookOpen,
  Bot,
  Code2,
  Library,
  Loader2,
  Megaphone,
  Save,
  Search,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { Switch } from "@/components/ui/switch"
import { useToast } from "@/components/ui/use-toast"
import { portalListStripe } from "@/lib/portal-module-themes"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { mergeCourseModuleSettings, type CourseModuleSettings } from "@/lib/course-module-settings"
import { CourseExchangeProvenanceBanner } from "@/components/instructor/course-exchange/CourseExchangeProvenanceBanner"
import { parseExchangeProvenance } from "@/lib/course-exchange/provenance-shared"
const loading = () => <ModuleListSkeleton />
const Calendar = dynamic(
  () => import("@/components/calendar/CalendarFeedSettingsCard").then((m) => m.CalendarFeedSettingsCard),
  { loading, ssr: false },
)
const Canvas = dynamic(() => import("@/components/canvas-assessment-sync").then((m) => m.CourseCanvasSettings), {
  loading,
  ssr: false,
})
const MODULE_LABELS: {
  key: keyof CourseModuleSettings
  label: string
  description: string
  icon: LucideIcon
}[] = [
  { key: "lectures", label: "Lectures", description: "Lecture content and materials", icon: BookOpen },
  { key: "attendance", label: "Attendance", description: "Attendance tracking for this course", icon: UserCheck },
  { key: "practiceHub", label: "Practice Hub", description: "Practice questions and drills", icon: Sparkles },
  { key: "codeBench", label: "CodeBench", description: "Coding exercises and submissions", icon: Code2 },
  { key: "aiTutor", label: "Cora Assistant", description: "Student Cora Assistant for this course", icon: Bot },
  {
    key: "questionBank",
    label: "Question Bank",
    description: "Faculty shortcut to reusable assessment questions",
    icon: Library,
  },
  { key: "announcements", label: "Announcements", description: "Course announcements", icon: Megaphone },
]

const items = [
  { id: "modules", label: "Modules", section: "Course", icon: LayoutGrid },
  { id: "canvas", label: "eCourses", section: "Course", icon: Layers },
  { id: "calendar", label: "Calendar alerts", section: "Personal", icon: CalendarClock },
]
const muted = "text-xs text-slate-600 dark:text-slate-300"
const scope = () => facultyReadScope("course-settings")
export function InstructorCourseSettingsPanel() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const selected = scope()
  const id = JSON.stringify(selected)
  return <Settings key={id + courseScopeVersion} identity={id} selection={selected} />
}
function Settings({ identity, selection }: { identity: string; selection: ReturnType<typeof scope> }) {
  const { toast } = useToast()
  const chrome = facultyEmbedChrome("course-settings")
  const client = useQueryClient()
  const query = facultyOfferingsQuery()
  const courses = useQuery({ ...query, refetchOnWindowFocus: false })
  const [courseId, term, session, code] = selection.slice(-4)
  const course = courses.data?.offerings.find(
    (c) =>
      Number(c.course_id ?? c.id) === Number(courseId) &&
      (!term || Number(c.academic_term_id) === Number(term)) &&
      (!session || Number(c.session_id) === Number(session)) &&
      (!code || session || c.session_code === code),
  )
  const [view, setView] = useState("modules")
  const [calendarOpened, openCalendar] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("All")
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)
  const [error, setError] = useState("")
  const [draft, setDraft] = useState<{ original: CourseModuleSettings; values: CourseModuleSettings } | null>(null)
  const modules = draft?.values ?? mergeCourseModuleSettings(course?.module_settings)
  const canEdit = course?.staff_role === "INSTRUCTOR"
  const provenance = parseExchangeProvenance(course?.exchange_provenance)
  const enabled = MODULE_LABELS.filter((x) => modules[x.key]).length
  const changed = MODULE_LABELS.filter((x) => draft && draft.original[x.key] !== modules[x.key])
  const rows = MODULE_LABELS.filter(
    (x) =>
      (filter === "All" || modules[x.key] === (filter === "Enabled")) &&
      (x.label + " " + x.description).toLowerCase().includes(search.trim().toLowerCase()),
  )
  function reset() {
    setSearch("")
    setFilter("All")
  }
  async function save() {
    if (!draft || !changed.length || lock.current || !canEdit || !course) return
    lock.current = true
    setSaving(true)
    setError("")
    try {
      if (JSON.stringify(scope()) !== identity) throw Error("Course changed. Reopen settings.")
      const response = await instructorApiFetch("/api/instructor/courses/module-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          previous: draft.original,
          module_settings: Object.fromEntries(changed.map((x) => [x.key, modules[x.key]])),
        }),
      })
      const result = await response.json()
      if (
        !response.ok ||
        !result.success ||
        !result.module_settings ||
        changed.some((x) => result.module_settings[x.key] !== modules[x.key])
      )
        throw Error(result.error || "Could not verify the update.")
      await client.cancelQueries({ queryKey: query.queryKey })
      client.setQueryData(
        query.queryKey,
        (old) =>
          old && {
            ...old,
            offerings: old.offerings.map((c) =>
              Number(c.course_id ?? c.id) === Number(courseId)
                ? { ...c, module_settings: result.module_settings }
                : c,
            ),
          },
      )
      setDraft(null)
      if (JSON.stringify(scope()) === identity) toast({ title: "Course modules saved" })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save changes.")
    } finally {
      lock.current = false
      setSaving(false)
    }
  }
  return (
    <div className="flex min-w-0 flex-1 min-h-0 p-3 sm:p-4 flex-col text-[var(--foreground)]">
      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        className="min-h-0 flex-1 lg:gap-4"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            mobileHorizontal
            title="Course Settings"
            moduleId="course-settings"
            items={items}
            activeId={view}
            onSelect={(id) => {
              if (id === "calendar") openCalendar(true)
              setView(id)
            }}
          />
        }
      >
        <section className="flex flex-1 min-h-0 min-w-0 flex-col gap-3 text-sm overflow-y-auto">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-lg font-semibold">
                {view === "modules"
                  ? "Course modules"
                  : view === "canvas"
                    ? "eCourses Canvas"
                    : "Teaching calendar"}
              </h1>
              {course && view !== "calendar" && (
                <p className={muted}>
                  {view === "modules"
                    ? (course.catalog_course_code || course.course_code) + " · All sections"
                    : course.session_code || course.course_code}{" "}
                  · {course.term_label || course.course_title}
                </p>
              )}
            </div>
            {view === "modules" && (
              <Button
                variant="outline"
                disabled={courses.isFetching || !!draft || saving}
                onClick={() => void courses.refetch()}
              >
                <RefreshCw className={courses.isFetching ? "animate-spin" : ""} />
                <span className="sr-only sm:not-sr-only">Refresh</span>
              </Button>
            )}
          </header>
          {view === "modules" && course && (
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative min-w-0 flex-1 basis-44">
                <Search className="absolute top-3 left-3 size-4" />
                <Input
                  className="h-10 rounded-xl px-9 bg-[var(--cc-accent-soft)]"
                  aria-label="Search modules in course"
                  placeholder="Search modules"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    aria-label="Clear search"
                    className="absolute top-0 right-0 p-3"
                    onClick={() => setSearch("")}
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <div className="flex gap-1 rounded-xl bg-[var(--muted)] p-1">
                {["All", "Enabled", "Hidden"].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={filter === v}
                    onClick={() => setFilter(v)}
                    className={
                      "rounded-lg px-2 py-2 text-xs font-medium transition-colors " +
                      (filter === v ? "bg-[var(--card)] shadow-sm" : "")
                    }
                  >
                    {v} {[MODULE_LABELS.length, enabled, MODULE_LABELS.length - enabled][i]}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex-1 min-w-0 min-h-28 overflow-y-auto overscroll-contain pr-1">
            {calendarOpened && (
              <div hidden={view !== "calendar"}>
                <Calendar
                  portal="faculty"
                  description="Across all your sections. Changes save automatically."
                  switchClass={chrome.switchChecked}
                  ctaClass={chrome.cta}
                  quietClass={chrome.outline}
                />
              </div>
            )}
            {view !== "calendar" && (
              <div
                key={view}
                className="space-y-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1"
              >
                {courses.isLoading ? (
                  loading()
                ) : courses.isError && !course ? (
                  <div role="alert">
                    {courses.error.message} <Button onClick={() => void courses.refetch()}>Retry</Button>
                  </div>
                ) : !course ? (
                  <p>Select a course and section from the dashboard.</p>
                ) : view === "canvas" ? (
                  <Canvas />
                ) : (
                  <>
                    {courses.isError && <p role="alert">Refresh failed. Showing cached settings.</p>}
                    <p className={muted}>
                      Show or hide sidebar shortcuts. Existing content and permissions stay unchanged.
                    </p>
                    {provenance && (
                      <CourseExchangeProvenanceBanner provenance={provenance} moduleId="course-settings" />
                    )}
                    {!canEdit && <p>Only the course owner can change modules.</p>}
                    <div className="rounded-2xl border border-[var(--border)] divide-y divide-[var(--border)]">
                      {rows.map((x) => {
                        const Icon = x.icon
                        const stripe = portalListStripe(MODULE_LABELS.indexOf(x), chrome.theme.family)
                        return (
                          <label
                            key={x.key}
                            className="flex gap-3 items-center p-3 sm:p-4 hover:bg-[var(--cc-accent-soft)] first:rounded-t-2xl last:rounded-b-2xl transition-colors"
                          >
                            <span
                              className={
                                "shrink-0 grid place-items-center rounded-xl size-9 " +
                                stripe.iconBg +
                                " " +
                                stripe.iconText
                              }
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="font-medium">{x.label}</span>
                              <span className={"block mt-0.5 " + muted}>{x.description}</span>
                            </span>
                            <Switch
                              aria-label={x.label}
                              className={chrome.switchChecked}
                              disabled={!canEdit || saving}
                              checked={modules[x.key]}
                              onCheckedChange={(value) => {
                                const original = draft?.original ?? modules,
                                  values = { ...modules, [x.key]: value }
                                setDraft(
                                  MODULE_LABELS.some((m) => values[m.key] !== original[m.key])
                                    ? { original, values }
                                    : null,
                                )
                                setError("")
                              }}
                            />
                          </label>
                        )
                      })}
                      {!rows.length && (
                        <div className="text-center p-6 space-y-3">
                          <p>No matching modules</p>
                          <Button variant="outline" onClick={reset}>
                            Clear filters
                          </Button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
          {error && (
            <p role="alert" className="text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
          {course && canEdit && (view === "modules" || draft) && (
            <footer className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
              <span role="status" className={muted + " mr-auto"}>
                {draft
                  ? changed.length + " unsaved module " + (changed.length === 1 ? "change" : "changes")
                  : enabled + " of " + MODULE_LABELS.length + " enabled"}
              </span>
              {draft && (
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => {
                    setDraft(null)
                    setError("")
                  }}
                >
                  <RotateCcw />
                  Discard
                </Button>
              )}
              <Button disabled={!draft || saving} onClick={() => void save()}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}Save changes
              </Button>
            </footer>
          )}
        </section>
      </FacultyModuleSplitLayout>
    </div>
  )
}
