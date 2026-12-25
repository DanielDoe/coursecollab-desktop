"use client"

import { useEffect, useRef, useState } from "react"
import layout from "./FacultyTerms.module.css"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CalendarDays,
  CloudDownload,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  BookOpen,
  Layers,
  X,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Archive,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { instructorApiFetch, buildInstructorApiHeaders, withInstructorApiInit } from "@/lib/instructor-api-headers"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { refreshFacultyOfferings } from "@/lib/data/faculty-offerings"
import { termWorkspaceQuery, type Term, type Course, type Section } from "@/lib/data/faculty-terms"
import { toast } from "@/lib/app-toast"

const ImportPanel = dynamic(() => import("./EcoursesCourseImportPanel").then((m) => m.EcoursesCourseImportPanel), {
  loading: () => <p role="status">Loading eCourses…</p>,
})
const subtle = "text-[var(--cc-text-secondary)]"
const field =
  "h-10 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm shadow-none"
const count = (n: number, label: string) => n + " " + label + (n === 1 ? "" : "s")
const dateLabel = (value: string) =>
  new Date(value + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })
const linkedBadge = (
  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--cc-accent-soft)] px-2 py-1 text-xs font-medium text-[var(--cc-accent-dark)]">
    <CloudDownload size={13} />
    eCourses
  </span>
)

type Action = "term" | "course" | "section" | "activate" | "remove" | "delete"
type Target = { action: Action; term?: Term; course?: Course; section?: Section }
const titles = {
  term: "Add academic term",
  course: "Add course",
  section: "Add section",
  activate: "Set active term?",
  remove: "Remove course from term?",
  delete: "Delete section?",
}
const actions = {
  term: "Create term",
  course: "Add course",
  section: "Add section",
  activate: "Set active",
  remove: "Remove course",
  delete: "Delete section",
}

export function FacultyTerms() {
  const client = useQueryClient()
  const query = useQuery(termWorkspaceQuery())
  const chrome = facultyEmbedChrome("sections")
  const headers = buildInstructorApiHeaders()
  const [termId, setTerm] = useState<number>()
  const [courseId, setCourse] = useState<number>()
  const [search, setSearch] = useState("")
  const [importing, setImporting] = useState(false)
  const [target, setTarget] = useState<Target>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [manage, setManage] = useState(false)
  const [savingId, setSavingId] = useState<number>()
  const [archiveError, setArchiveError] = useState("")
  const allTerms = query.data?.terms ?? []
  const terms = allTerms.filter((t) => !t.archived || t.active)
  const archivedCount = allTerms.length - terms.length
  const rail = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const overflow = edges.left || edges.right
  const updateEdges = () => {
    const el = rail.current
    if (!el) return
    const left = el.scrollLeft > 1
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }
  const slide = (direction: number) => {
    const el = rail.current
    if (!el || !el.firstElementChild) return
    const step = el.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap)
    el.scrollBy({
      left: direction * step,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    })
  }
  const setArchived = async (item: Term) => {
    if (savingId || item.active) return
    const archived = !item.archived
    const key = termWorkspaceQuery().queryKey
    setSavingId(item.id)
    setArchiveError("")
    try {
      const response = await instructorApiFetch("/api/instructor/academic-terms/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ termId: item.id, archived }),
      })
      if (!response.ok) {
        if (response.status === 409) void query.refetch()
        throw new Error((await response.json()).error || "Could not update the archive.")
      }
      await client.cancelQueries({ queryKey: key })
      client.setQueryData(
        key,
        (data) => data && { ...data, terms: data.terms.map((t) => (t.id === item.id ? { ...t, archived } : t)) },
      )
      if (!archived || item.id === term?.id) {
        setTerm(archived ? undefined : item.id)
        setCourse(undefined)
        setSearch("")
      }
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : "Could not update the archive.")
    } finally {
      setSavingId(undefined)
    }
  }
  const term =
    terms.find((t) => t.id === (termId ?? Number(headers["x-academic-term-id"]))) ??
    terms.find((t) => t.active) ??
    terms[0]
  useEffect(() => {
    const el = rail.current
    if (!el || typeof ResizeObserver === "undefined") return
    const measure = () => {
      const selected = el.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (selected) {
        const box = el.getBoundingClientRect()
        const card = selected.getBoundingClientRect()
        if (card.left < box.left - 1 || card.right > box.right + 1) el.scrollLeft += card.left - box.left
      }
      updateEdges()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [term?.id, terms.length, importing])
  const courses = term?.courses ?? []
  const filtered = courses.filter((c) =>
    [c.title, c.code, ...c.sections.map((s) => s.code)]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )
  const course = filtered.find((c) => c.id === (courseId ?? Number(headers["x-course-id"]))) ?? filtered[0]
  const choices = query.data?.catalog.filter((c) => !courses.some((row) => row.id === c.id)) ?? []
  const open = (action: Action, section?: Section) => {
    setError("")
    setTarget({ action, term, course, section })
  }
  const reload = () => refreshFacultyOfferings(client)
  const destructive = target?.action === "remove" || target?.action === "delete"
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!target || busy) return
    const { term: t, course: c, section: s, action } = target
    const fields = new FormData(e.currentTarget)
    const val = (name: string) => String(fields.get(name) ?? "").trim()
    const base = "/api/instructor/academic-terms"
    const offerings = base + "/" + t?.id + "/courses"
    const paths = {
      term: base,
      activate: base + "/" + t?.id + "/activate",
      course: offerings,
      section: offerings + "/" + c?.id + "/sections",
      remove: offerings + "/" + c?.id,
      delete: "/api/instructor/sessions/" + s?.id,
    }
    if (action === "term" && val("start") && val("end") && val("start") > val("end"))
      return setError("End date must be on or after the start date.")
    if (action === "section" && !val("code")) return setError("Enter a section code.")
    const body =
      action === "term"
        ? {
            term: val("season"),
            year: Number(val("year")),
            start_date: val("start"),
            end_date: val("end"),
            is_active: false,
          }
        : action === "course"
          ? { course_id: Number(val("course")) }
          : action === "section"
            ? { code: val("code"), description: val("description") }
            : undefined
    setBusy(true)
    setError("")
    try {
      const init = withInstructorApiInit({ method: destructive ? "DELETE" : "POST", body: JSON.stringify(body) })
      const requestHeaders = new Headers(init.headers)
      if (body) requestHeaders.set("Content-Type", "application/json")
      if (t) requestHeaders.set("x-academic-term-id", String(t.id))
      if (c && ["section", "remove", "delete"].includes(action)) {
        requestHeaders.set("x-course-id", String(c.id))
        requestHeaders.delete("x-session-id")
        requestHeaders.delete("x-session-code")
        if (s) requestHeaders.set("x-session-id", String(s.id))
      }
      const res = await fetch(paths[action], { ...init, headers: requestHeaders })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Changes could not be saved.")
      if (action === "term") {
        setTerm(Number(data.term.id))
        setCourse(undefined)
      }
      if (action === "course") setCourse(Number(val("course")))
      setSearch("")
      setTarget(undefined)
      reload()
      toast.success(
        {
          term: "Term created",
          course: "Course added",
          section: "Section created",
          activate: "Active term updated",
          remove: "Course removed",
          delete: "Section deleted",
        }[action],
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.")
    } finally {
      setBusy(false)
    }
  }
  const small = "h-9 rounded-lg px-3 text-xs shadow-none"
  const add = (label: string, action: Action) => (
    <Button variant="outline" className={small} onClick={() => open(action)}>
      <Plus size={15} />
      {label}
    </Button>
  )
  return (
    <div className="@container min-w-0 space-y-5 text-[var(--cc-text)]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {importing ? "Import from eCourses" : "Academic Terms"}
          </h1>
          <p className={cn("mt-1 text-sm", subtle)}>
            {importing
              ? "Courses follow their Canvas term and section."
              : "Your assigned courses and sections by term."}
          </p>
        </div>
        {importing ? (
          <Button variant="outline" className={small} onClick={() => setImporting(false)}>
            <ArrowLeft />
            Back to terms
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="size-9 rounded-lg shadow-none"
              aria-label="Refresh terms"
              title="Refresh terms"
              disabled={query.isFetching || busy}
              onClick={() => void query.refetch()}
            >
              <RefreshCw className={query.isFetching ? "animate-spin" : ""} />
            </Button>
            <Button
              variant="outline"
              className={small}
              aria-label="Manage term archive"
              title="Manage term archive"
              disabled={!allTerms.length}
              onClick={() => {
                setArchiveError("")
                setManage(true)
              }}
            >
              <Archive size={15} />
              <span className="hidden @[460px]:inline">
                Archive{archivedCount ? " (" + archivedCount + ")" : ""}
              </span>
            </Button>
            <Button className={small} variant="outline" onClick={() => setImporting(true)}>
              <CloudDownload />
              eCourses
            </Button>
            <Button className={cn(small, chrome.cta)} onClick={() => open("term")}>
              <Plus />
              Add term
            </Button>
          </div>
        )}
      </header>
      {importing ? (
        <ImportPanel onImported={reload} />
      ) : (
        <>
          {query.isError && (
            <p role="alert" className="rounded-xl border p-4 text-sm">
              Could not refresh terms.{" "}
              <button className="underline" onClick={() => void query.refetch()}>
                Retry
              </button>
            </p>
          )}
          {query.isPending ? (
            <div role="status" aria-label="Loading terms" className="grid grid-cols-2 gap-3 @[720px]:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-[var(--muted)] motion-safe:animate-pulse" />
              ))}
            </div>
          ) : !term && !query.isError ? (
            <p>
              {archivedCount
                ? "All terms are archived. Open the archive to restore a term."
                : "No terms yet. Add a term or import from eCourses."}
            </p>
          ) : (
            term && (
              <>
                <div className={layout.picker}>
                  {overflow && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0"
                      aria-label="Previous terms"
                      disabled={!edges.left}
                      onClick={() => slide(-1)}
                    >
                      <ChevronLeft />
                    </Button>
                  )}
                  <div
                    ref={rail}
                    onScroll={updateEdges}
                    role="group"
                    aria-label="Academic terms"
                    className={layout.terms}
                  >
                    {terms.map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        aria-pressed={term.id === t.id}
                        onClick={() => {
                          setTerm(t.id)
                          setSearch("")
                          setCourse(t.courses.some((c) => c.id === course?.id) ? course?.id : undefined)
                        }}
                        className={cn(
                          "rounded-xl border p-3 text-left transition-colors hover:border-[var(--cc-accent)] @[820px]:p-4",
                          term.id === t.id
                            ? "border-[var(--cc-accent)] bg-[var(--cc-accent-soft)]"
                            : "border-[var(--border)] bg-[var(--card)]",
                        )}
                      >
                        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                          <CalendarDays size={16} className={chrome.p.iconText} />
                          {t.label}
                        </span>
                        <span className={cn("mt-2 flex flex-wrap items-center gap-2 text-xs", subtle)}>
                          {count(t.courses.length, "course")}
                          {t.active && (
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--cc-text)]">
                              <span className="size-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                  {overflow && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0"
                      aria-label="Next terms"
                      disabled={!edges.right}
                      onClick={() => slide(1)}
                    >
                      <ChevronRight />
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{term.label}</h2>
                    {term.start && term.end && (
                      <span className={cn("text-xs", subtle)}>
                        {dateLabel(term.start)} – {dateLabel(term.end)}
                      </span>
                    )}
                    <span className={cn("text-xs", subtle)}>
                      {count(
                        courses.reduce((n, c) => n + c.sections.length, 0),
                        "section",
                      )}{" "}
                      ·{" "}
                      {count(
                        courses.reduce((n, c) => n + c.students, 0),
                        "student",
                      )}
                    </span>
                  </div>
                  {!term.active && (
                    <Button className={small} variant="outline" onClick={() => open("activate")}>
                      Set active
                    </Button>
                  )}
                </div>
                <div className={layout.panels}>
                  <section className="min-w-0 rounded-2xl border border-[var(--border)] p-3 @[800px]:p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 font-semibold">
                        <BookOpen size={17} className={chrome.p.iconText} />
                        Courses
                      </h3>
                      {add("Add course", "course")}
                    </div>
                    {courses.length > 0 && (
                      <div className="relative mb-3">
                        <Search size={16} className={cn("absolute left-3 top-3", subtle)} />
                        <Input
                          className={cn(field, "pl-9 pr-9")}
                          placeholder="Search courses or sections"
                          aria-label="Search courses or sections"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                        {search && (
                          <button
                            aria-label="Clear search"
                            className="absolute right-1 top-1 grid size-8 place-items-center"
                            onClick={() => setSearch("")}
                          >
                            <X size={15} />
                          </button>
                        )}
                      </div>
                    )}
                    <div className="max-h-[50dvh] space-y-1 overflow-y-auto">
                      {filtered.map((c) => (
                        <button
                          key={c.id}
                          aria-pressed={course?.id === c.id}
                          onClick={() => setCourse(c.id)}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-xl border p-3 text-left focus-visible:-outline-offset-2",
                            course?.id === c.id
                              ? "border-[var(--cc-accent)] bg-[var(--cc-accent-soft)]"
                              : "border-transparent hover:bg-[var(--muted)]",
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className={cn("block text-xs font-semibold", chrome.p.iconText)}>{c.code}</span>
                            <span className="my-1 block break-words text-sm font-medium">{c.title}</span>
                            <span className={cn("block text-xs", subtle)}>
                              {c.usesSections ? count(c.sections.length, "section") : "Single roster"} ·{" "}
                              {count(c.students, "student")}
                            </span>
                          </span>
                          <ChevronRight size={16} className={subtle} />
                        </button>
                      ))}
                      {!filtered.length && (
                        <p className={cn("p-3 text-sm", subtle)}>
                          {courses.length
                            ? "No matching courses."
                            : "Add a course or import from eCourses to get started."}
                        </p>
                      )}
                    </div>
                  </section>
                  <section className="min-w-0 rounded-2xl border border-[var(--border)] p-3 @[800px]:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 font-semibold">
                        <Layers size={17} className={chrome.p.iconText} />
                        Sections
                      </h3>
                      {course?.usesSections && add("Add section", "section")}
                    </div>
                    {course ? (
                      <>
                        <div className="my-3 flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold">{course.code}</span>
                          <span className={subtle}>{term.label}</span>
                          {course.linked && !course.usesSections && linkedBadge}
                        </div>
                        {!course.usesSections ? (
                          <p className={cn("text-sm", subtle)}>
                            Students enroll directly in this course. It uses a single roster.
                          </p>
                        ) : !course.sections.length ? (
                          <p className={cn("text-sm", subtle)}>No sections yet.</p>
                        ) : (
                          course.sections.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center gap-2 border-t border-[var(--border)] py-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                                  {s.code}
                                  {s.linked && linkedBadge}
                                </div>
                                {s.description && s.description !== s.code && (
                                  <p className={cn("mt-1 break-words text-xs", subtle)}>{s.description}</p>
                                )}
                                <span className={cn("mt-2 flex items-center gap-1.5 text-xs", subtle)}>
                                  <Users size={14} />
                                  {count(s.students, "student")}
                                </span>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={"Delete " + s.code}
                                title={
                                  s.linked
                                    ? "Linked to eCourses"
                                    : s.students
                                      ? "Reassign students before deleting"
                                      : "Delete section"
                                }
                                disabled={s.linked || s.students > 0}
                                onClick={() => open("delete", s)}
                              >
                                <Trash2 size={15} />
                              </Button>
                            </div>
                          ))
                        )}
                        <div className="mt-4 border-t border-[var(--border)] pt-3">
                          {course.linked || course.students > 0 ? (
                            <p className={cn("text-xs leading-5", subtle)}>
                              {course.linked
                                ? "Linked eCourses sections are protected from removal."
                                : "Reassign enrolled students before removing this course or their section."}
                            </p>
                          ) : (
                            <Button
                              variant="ghost"
                              className={cn(small, "text-[var(--cc-danger)]")}
                              onClick={() => open("remove")}
                            >
                              <Trash2 />
                              Remove course from term
                            </Button>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className={cn("mt-4 text-sm", subtle)}>Select a course to see its sections.</p>
                    )}
                  </section>
                </div>
              </>
            )
          )}
        </>
      )}
      <Dialog
        open={manage}
        onOpenChange={(open) => {
          if (!savingId) setManage(open)
        }}
      >
        {manage && (
          <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle>Term archive</DialogTitle>
              <DialogDescription>
                Hide semesters from your view. Courses, student access and Canvas links stay unchanged.
              </DialogDescription>
            </DialogHeader>
            <ul className="divide-y divide-[var(--border)]">
              {allTerms.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{t.label}</p>
                    <p className={cn("text-xs", subtle)}>
                      {count(t.courses.length, "course")}
                      {t.archived ? " · Archived" : ""}
                    </p>
                  </div>
                  {t.active ? (
                    <span className="px-3 text-xs font-medium text-[var(--cc-accent-dark)]">Active</span>
                  ) : (
                    <Button
                      variant="outline"
                      className={small}
                      disabled={!!savingId}
                      aria-label={(t.archived ? "Restore " : "Archive ") + t.label}
                      onClick={() => void setArchived(t)}
                    >
                      {savingId === t.id ? "Saving…" : t.archived ? "Restore" : "Archive"}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {archiveError && (
              <p role="alert" className="text-sm text-[var(--cc-danger)]">
                {archiveError}
              </p>
            )}
            <DialogFooter>
              <Button disabled={!!savingId} className={chrome.cta} onClick={() => setManage(false)}>
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={!!target}
        onOpenChange={(v) => {
          if (!v && !busy) setTarget(undefined)
        }}
      >
        {target && (
          <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle>{titles[target.action]}</DialogTitle>
              <DialogDescription>
                {
                  {
                    term: "New terms stay inactive until you activate them.",
                    course: "Choose a course for " + target.term?.label + ".",
                    section: target.course?.code + " · " + target.term?.label,
                    activate: "This changes the term used for student login to " + target.term?.label + ".",
                    remove:
                      "Remove " +
                      target.course?.code +
                      " and its empty sections from " +
                      target.term?.label +
                      "? The catalog course will remain.",
                    delete: "Permanently delete " + target.section?.code + " from " + target.term?.label + "?",
                  }[target.action]
                }
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4 text-sm">
              {target.action === "term" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label>
                    Term
                    <select name="season" className={field}>
                      {["Spring", "Summer", "Fall", "Winter"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Year
                    <input
                      required
                      type="number"
                      name="year"
                      min={1900}
                      max={2200}
                      defaultValue={new Date().getFullYear()}
                      className={field}
                    />
                  </label>
                  <label>
                    Start date
                    <input type="date" name="start" className={field} />
                  </label>
                  <label>
                    End date
                    <input type="date" name="end" className={field} />
                  </label>
                </div>
              )}
              {target.action === "course" &&
                (choices.length ? (
                  <label>
                    Course
                    <select name="course" className={field} required defaultValue="">
                      <option value="" disabled>
                        Choose a course
                      </option>
                      {choices.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.title}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p>
                    All available courses are already in this term. Add a course in My Courses or import from
                    eCourses.
                  </p>
                ))}
              {target.action === "section" && (
                <div className="space-y-3">
                  <label className="block">
                    Section code
                    <input
                      className={field}
                      required
                      name="code"
                      placeholder={"P01 or " + target.course?.code + "P01"}
                    />
                  </label>
                  <label className="block">
                    Description (optional)
                    <input className={field} name="description" />
                  </label>
                </div>
              )}
              {error && (
                <p role="alert" className="text-[var(--cc-danger)]">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={() => setTarget(undefined)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className={destructive ? chrome.danger : chrome.cta}
                  disabled={busy || (target.action === "course" && !choices.length)}
                >
                  {busy ? "Saving…" : actions[target.action]}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
