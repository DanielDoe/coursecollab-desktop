"use client"

import { ECOURSES_IMPORT_LIMIT } from "@/lib/canvas/ecourses-public"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyReadScope } from "@/lib/data/faculty-read"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { useMemo, useState } from "react"
import Link from "next/link"
import { Select, SelectContent, SelectTrigger, SelectValue, SelectItem } from "@/components/ui/select"
import { CheckCircle2, Loader2, Search, RefreshCw, Users, ChevronDown, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { CC_FIELD } from "@/lib/appearance/ui-primitives"
import { PORTAL_TEXT } from "@/lib/appearance/portal-nav-classes"
const secondary = "text-[var(--cc-text-secondary)]"
import { cn } from "@/lib/utils"

type CanvasCourse = {
  canvasCourseId: number
  name: string
  termName: string
  studentCount: number
  alreadyLinked: boolean
}

/** Only split registrar names when Canvas confirms the term prefix. */
function CanvasCourseName({ course }: { course: CanvasCourse }) {
  const match = course.name.match(/^([A-Za-z]+\d{4})_([A-Z]+\d{4}[A-Z]\d{2})-(\d+-\d+)$/)
  if (!match || match[1].toLowerCase() !== course.termName.replace(/\s/g, "").toLowerCase())
    return <>{course.name}</>
  return (
    <span title={course.name} className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className="font-semibold">{match[2]}</span>
      <span className="text-xs font-normal tabular-nums text-[var(--cc-text-secondary)]">{match[3]}</span>
    </span>
  )
}
type ImportRow = {
  canvasCourseId: number
  name: string
  studentsAdded: number
  syllabus: string
  announcements: number
  lectures: number
}

export function EcoursesCourseImportPanel({ onImported }: { onImported: () => void }) {
  const scope = JSON.stringify(facultyReadScope("faculty-canvas-picker"))
  return <CoursePicker key={scope} onImported={onImported} />
}

function CoursePicker({ onImported }: { onImported: () => void }) {
  const chrome = facultyEmbedChrome("my-courses")
  const client = useQueryClient()
  const key = facultyReadScope("faculty-canvas-picker")
  const picker = useQuery({
    queryKey: key,
    staleTime: 45000,
    gcTime: 120000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const options = { signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]), cache: "no-store" as const }
      const status = await instructorApiFetch("/api/instructor/canvas/connection", options)
      const body = await status.json()
      if (!status.ok || typeof body.connected !== "boolean") throw Error("Connection unavailable")
      if (!body.connected) return { connected: false, courses: [] as CanvasCourse[] }
      if (JSON.stringify(key) !== JSON.stringify(facultyReadScope("faculty-canvas-picker")))
        throw Error("Course changed")
      const list = await instructorApiFetch("/api/instructor/canvas/courses", options)
      const payload = await list.json()
      if (!list.ok || !Array.isArray(payload.courses))
        throw Error(payload.error || "Could not load Canvas courses.")
      return { connected: true, courses: payload.courses as CanvasCourse[] }
    },
  })
  const { connected, courses } = picker.data ?? { connected: false, courses: [] as CanvasCourse[] }
  const [page, setPage] = useState(1)
  const [term, setTerm] = useState<string>("all")
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<number[]>([])
  const loading = picker.isLoading
  const [busy, setBusy] = useState(false)
  const [saveError, setError] = useState<string | null>(null)
  const error = saveError ?? picker.error?.message
  const [note, setNote] = useState<string | null>(null)

  function refresh() {
    setSelected([])
    setNote(null)
    setError(null)
    setTerm("all")
    setPage(1)
    setQuery("")
    void picker.refetch()
  }
  const terms = useMemo(() => ["all", ...Array.from(new Set(courses.map((course) => course.termName)))], [courses])
  const visible = courses.filter((course) => {
    if (term !== "all" && course.termName !== term) return false
    const q = query.trim().toLowerCase()
    return !q || course.name.toLowerCase().includes(q) || course.termName.toLowerCase().includes(q)
  })

  const currentPage = Math.min(page, Math.max(1, Math.ceil(visible.length / 8)))
  async function saveSelected() {
    if (selected.length === 0 || busy || picker.isFetching) return
    if (JSON.stringify(key) !== JSON.stringify(facultyReadScope("faculty-canvas-picker")) ||
        selected.some(id => !courses.some(course => course.canvasCourseId === id))) {
      setError("The course list changed. Refresh and select courses again.")
      return
    }
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      const response = await instructorApiFetch("/api/instructor/canvas/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canvasCourseIds: selected }),
      })
      const body = (await response.json()) as { error?: string; imported?: ImportRow[] }
      if (!response.ok) {
        setError(body.error || "Could not add those courses.")
        return
      }
      const rows = body.imported ?? []
      setNote(
        rows.length
          ? rows
              .map(
                (row) =>
                  `${row.name}: ${row.studentsAdded} new students, syllabus ${row.syllabus}, ${row.lectures} modules, ${row.announcements} announcements.`,
              )
              .join(" ")
          : "Nothing new was added.",
      )
      const saved = new Set(rows.map((row) => row.canvasCourseId))
      setSelected(selected.filter((id) => !saved.has(id)))
      if (selected.some((id) => !saved.has(id)))
        setError("Some courses were not saved. Review the remaining selection.")
      client.setQueryData<typeof picker.data>(key, (current) =>
        current
          ? {
              ...current,
              courses: current.courses.map((course) =>
                saved.has(course.canvasCourseId) ? { ...course, alreadyLinked: true } : course,
              ),
            }
          : current,
      )
      onImported()
    } catch {
      setError("Could not add those courses.")
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <p className={cn("flex items-center gap-2 text-sm", secondary)}>
        <Loader2 className="size-4 animate-spin" />
        Loading Canvas courses
      </p>
    )
  }

  if (error && !courses.length) {
    return (
      <div className="space-y-3 text-sm">
        <p role="alert">{error}</p>
        <Button variant="outline" onClick={refresh}>
          Retry
        </Button>
        <Link className="ml-4 underline" href={`${FACULTY_DASHBOARD_BASE}/settings?section=ecourses`}>
          Connection settings
        </Link>
      </div>
    )
  }
  if (!connected) {
    return (
      <div className="space-y-2">
        <p className={cn("text-sm", PORTAL_TEXT)}>
          Connect eCourses once. After that, the courses you teach show up here and can be saved into this list.
        </p>
        <Button asChild size="sm" className={cn("h-9 rounded-lg", chrome.cta)}>
          <Link href={`${FACULTY_DASHBOARD_BASE}/settings?section=ecourses`}>Connect eCourses</Link>
        </Button>
        <Button variant="outline" onClick={refresh}>
          Check connection
        </Button>
      </div>
    )
  }

  return (
    <div className="@container/picker min-w-0 space-y-3 text-[var(--cc-text)]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <details className="group min-w-0">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-medium text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]">
            What gets imported?
            <ChevronDown className="size-4 group-open:rotate-180" />
          </summary>
          <p className="my-2 max-w-prose text-sm leading-relaxed text-[var(--cc-text-secondary)]">
            CourseCollab adds the section, new students, syllabus text and PDF, assignments, and unpublished
            modules. Existing grades stay unchanged.
          </p>
        </details>
        <button
          type="button"
          disabled={busy || picker.isFetching}
          onClick={refresh}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium hover:bg-[var(--muted)]"
        >
          <RefreshCw className={cn("size-3.5", picker.isFetching && "animate-spin")} />
          Refresh list
        </button>
      </div>
      <div className="grid gap-2 @[430px]/picker:grid-cols-[minmax(0,1fr)_11rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            aria-label="Search eCourses"
            placeholder="Search eCourses"
            className={cn(
              "h-10 rounded-xl border pl-9 pr-9 shadow-none placeholder:text-[var(--cc-text-secondary)]",
              CC_FIELD.base,
              CC_FIELD.focus,
            )}
          />

          {query && (
            <button
              type="button"
              aria-label="Clear search"
              className="absolute right-1 top-1 grid size-8 place-items-center rounded-lg"
              onClick={() => {
                setQuery("")
                setPage(1)
              }}
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <Select
          value={term}
          onValueChange={(v) => {
            setTerm(v)
            setPage(1)
          }}
        >
          <SelectTrigger aria-label="Academic term" className="h-10 w-full rounded-xl shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {terms.map((item) => (
              <SelectItem key={item} value={item}>
                {item === "all" ? "All terms" : item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="overflow-hidden rounded-xl border border-[var(--border)]">
        <div className="grid grid-cols-1 items-center gap-3 bg-[color-mix(in_srgb,var(--cc-text)_5%,transparent)] px-4 py-2.5 text-xs font-medium text-[var(--cc-text-secondary)] @[580px]/picker:grid-cols-[minmax(0,1fr)_7rem_6rem]">
          <span>
            Canvas course <span className="ml-1 tabular-nums">({visible.length})</span>
          </span>
          <span className="hidden @[580px]/picker:block">Term</span>
          <span className="hidden text-right @[580px]/picker:block">Students</span>
        </div>
        {visible.length === 0 ? (
          <p className={cn("px-3 py-4 text-sm", secondary)}>No courses match.</p>
        ) : (
          visible.slice((currentPage - 1) * 8, currentPage * 8).map((course) => (
            <label
              key={course.canvasCourseId}
              className={cn(
                "grid cursor-pointer grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 border-t border-[color-mix(in_srgb,var(--cc-text)_9%,transparent)] px-4 py-3.5 transition-colors focus-within:ring-inset focus-within:ring-1 focus-within:ring-[var(--primary)] @[580px]/picker:grid-cols-[1rem_minmax(0,1fr)_7rem_6rem]",
                selected.includes(course.canvasCourseId)
                  ? "bg-[var(--cc-accent-soft)]"
                  : "hover:bg-[color-mix(in_srgb,var(--cc-text)_4%,transparent)]",
              )}
            >
              <input
                type="checkbox"
                aria-label={course.name}
                className="size-4 scroll-mb-24 accent-[var(--primary)]"
                disabled={
                  busy || (selected.length >= ECOURSES_IMPORT_LIMIT && !selected.includes(course.canvasCourseId))
                }
                checked={selected.includes(course.canvasCourseId)}
                onChange={(event) => {
                  const checked = event.currentTarget.checked
                  setSelected((current) =>
                    checked
                      ? [...current, course.canvasCourseId]
                      : current.filter((id) => id !== course.canvasCourseId),
                  )
                }}
              />
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 break-words text-sm font-medium [overflow-wrap:anywhere]">
                  <CanvasCourseName course={course} />
                </span>
                {course.alreadyLinked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="size-3.5" />
                    Linked
                  </span>
                )}
              </span>
              <span className="col-start-2 text-xs text-[var(--cc-text-secondary)] @[580px]/picker:col-start-auto @[580px]/picker:text-sm">
                {course.termName}
                <span className="@[580px]/picker:hidden"> · {course.studentCount} students</span>
              </span>
              <span className="hidden items-center justify-end gap-2 text-sm tabular-nums text-[var(--cc-text-secondary)] @[580px]/picker:flex">
                <Users className="size-4" />
                {course.studentCount}
              </span>
            </label>
          ))
        )}
      </div>
      {visible.length > 8 && (
        <LecturePagination
          count={visible.length}
          size={8}
          page={currentPage}
          change={setPage}
          label="Canvas courses"
        />
      )}
      {selected.length > 0 && (
        <ul className="text-xs">
          {courses
            .filter((c) => selected.includes(c.canvasCourseId))
            .map((c) => (
              <li className="break-all" key={c.canvasCourseId}>
                {c.name} · {c.termName}
              </li>
            ))}
        </ul>
      )}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--card)] py-3 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span role="status" className="tabular-nums">
            {selected.length} of {ECOURSES_IMPORT_LIMIT} selected
          </span>
          {selected.length > 0 && (
            <button
              type="button"
              className="text-xs underline underline-offset-4"
              disabled={busy}
              onClick={() => setSelected([])}
            >
              Clear selection
            </button>
          )}
        </div>
        <Button
          type="button"
          disabled={busy || picker.isFetching || selected.length === 0}
          className={cn(
            "h-9 rounded-lg",
            selected.length
              ? chrome.cta
              : "border border-[var(--border)] bg-[var(--muted)] text-[var(--cc-text-secondary)] shadow-none disabled:opacity-100",
          )}
          onClick={() => void saveSelected()}
        >
          {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
          {busy
            ? "Saving…"
            : selected.length === 0
              ? "Save courses"
              : selected.length === 1
                ? "Save course"
                : "Save " + selected.length + " courses"}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {note ? <p className={cn("text-sm", PORTAL_TEXT)}>{note}</p> : null}
    </div>
  )
}
