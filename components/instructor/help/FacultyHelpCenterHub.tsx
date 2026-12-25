"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  GraduationCap,
  Layers,
  LifeBuoy,
  Loader2,
  MessagesSquare,
  RefreshCw,
  Search,
  Send,
  Users,
  ChartColumn,
  ClipboardCheck,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectTrigger, SelectValue, SelectItem } from "@/components/ui/select"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { instructorApiFetch, buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import { readJson } from "@/lib/data/fetch-json"
import { helpContent, faqs, topics } from "@/lib/faculty-help-content"
import { ECOURSES_ORIGIN } from "@/lib/canvas/ecourses-public"

const items = [
  { id: "guides", label: "Guides", icon: BookOpen, section: "Help center" },
  { id: "faq", label: "FAQs", icon: CircleHelp, section: "Help center" },
  { id: "canvas", label: "eCourses", icon: Layers, section: "Help center" },
  { id: "contact", label: "Contact support", icon: MessagesSquare, section: "Support" },
  { id: "history", label: "My requests", icon: ClipboardList, section: "Support" },
]
const icons = {
  general: GraduationCap,
  quizzes: ClipboardCheck,
  students: Users,
  analytics: ChartColumn,
  technical: LifeBuoy,
  canvas: Layers,
}
const muted = "text-[var(--cc-text-muted)]"
const field =
  "h-10 w-full min-w-0 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm focus-visible:outline-[var(--cc-accent)]"
const panel = "rounded-2xl border border-[var(--border)]"
const api = "/api/instructor/support-tickets"
const common = { staleTime: 60000, gcTime: 300000, retry: false, meta: { persist: false } }
const blank = { subject: "", description: "", priority: "medium", category: "general" }
const categories = {
  general: "General help",
  canvas: "eCourses Canvas",
  bug: "Bug report",
  feature: "Feature request",
}
const priorities = { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" }
type Ticket = {
  id: string
  subject: string
  description: string
  status: string
  priority: string
  createdAt: string
  courseName?: string
}
type Course = { id: number; label: string; linked: boolean }
function scopeKey() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-support",
    h["x-instructor-id"],
    h["x-university-id"],
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
function matches(search: string, text: string) {
  return search
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => text.toLowerCase().includes(word))
}
function Picker({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: Record<string, string>
  change: (v: string) => void
}) {
  return (
    <Select value={value} onValueChange={change}>
      <SelectTrigger aria-label={label} className={field}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(options).map(([key, name]) => (
          <SelectItem value={key} key={key}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
function SearchBox({ value, change, label }: { value: string; change: (v: string) => void; label: string }) {
  return (
    <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-[var(--cc-accent-soft)] px-3 focus-within:ring-2 ring-[var(--cc-accent)]">
      <Search className="size-4 shrink-0" />
      <input
        aria-label={label}
        type="search"
        placeholder={label}
        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--cc-text-muted)] [&::-webkit-search-cancel-button]:hidden"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      {value && (
        <button className="grid size-8 place-items-center" aria-label="Clear search" onClick={() => change("")}>
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
export function FacultyHelpCenterHub() {
  const { basePath } = useInstructorDashboardV2()
  const scope = scopeKey()
  return <Support key={JSON.stringify(scope)} scope={scope} base={basePath} />
}
function Support({ scope, base }: { scope: string[]; base: string }) {
  const [view, setView] = useState("guides")
  const [previous, setPrevious] = useState("guides")
  const [search, setSearch] = useState("")
  const [courseSearch, setCourseSearch] = useState("")
  const [topic, setTopic] = useState("all")
  const [expanded, setExpanded] = useState<string | null>(null)
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [receipt, setReceipt] = useState("")
  const [page, setPage] = useState(1)
  const lock = useRef(false)
  const client = useQueryClient()
  const help = view === "guides" || view === "faq"
  const courseId = scope[3]
  const account = scope[1]
  const courseLink = base + "/administration/my-courses"
  function check() {
    if (JSON.stringify(scopeKey()) !== JSON.stringify(scope))
      throw Error("Account or course changed. Reopen Student Support.")
  }
  async function get<T>(url: string, signal: AbortSignal) {
    check()
    return readJson<T>(await instructorApiFetch(url, { signal, cache: "no-store" }))
  }
  const requests = useQuery({
    ...common,
    queryKey: [...scope, "requests", page],
    enabled: !!account && view === "history",
    queryFn: ({ signal }) => get<{ tickets: Ticket[]; hasNext: boolean }>(api + "?page=" + page, signal),
  })
  const canvas = useQuery({
    ...common,
    queryKey: [...scope, "canvas"],
    enabled: !!account && view === "canvas",
    queryFn: async ({ signal }) => {
      const status = await get<{ connected: boolean; expiresOn: string | null }>(
        "/api/instructor/canvas/connection",
        signal,
      )
      if (!status.connected) return { state: "disconnected" as const, courses: [] }
      if (
        status.expiresOn &&
        status.expiresOn < new Date().toLocaleDateString("sv-SE", { timeZone: "America/Chicago" })
      )
        return { state: "expired" as const, courses: [] }
      if (!courseId) return { state: "select" as const, courses: [] }
      const data = await get<{ courses: Course[] }>("/api/instructor/announcements/ecourses", signal)
      if (!Array.isArray(data.courses)) throw Error("Canvas did not return teaching courses.")
      return {
        state: "ready" as const,
        courses: data.courses.slice().sort((a, b) => Number(b.linked) - Number(a.linked)),
      }
    },
  })
  function navigate(next: string) {
    if (lock.current) return
    if (next === "contact" && view !== "contact") {
      setPrevious(view)
      if (!form.subject && !form.description)
        setForm({ ...form, category: view === "canvas" ? "canvas" : "general" })
    }
    if (next === "history") setPage(1)
    setExpanded(null)
    setView(next)
  }
  function filter(value: string) {
    setExpanded(null)
    setSearch(value)
  }
  const entries = (
    view === "faq"
      ? faqs.map((f) => ({ ...f, title: f.question, content: f.answer, sections: [], action: "", path: "" }))
      : helpContent
  ).filter(
    (g) =>
      (topic === "all" || topic === g.category) &&
      matches(
        search,
        [g.title, g.content, topics[g.category], ...g.sections.flatMap((s) => [s.title, s.content])].join(" "),
      ),
  )
  async function submit() {
    if (lock.current || !form.subject.trim() || !form.description.trim()) return
    lock.current = true
    setBusy(true)
    setError("")
    try {
      check()
      const res = await instructorApiFetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          subject: form.subject.trim(),
          description: form.description.trim(),
          courseId: courseId ? Number(courseId) : null,
          moduleId: "help-center",
          moduleName: "Student Support",
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.success || !data.ticket?.id || !data.ticket?.logId) {
        setError(data?.error || "Couldn’t confirm submission. Check My requests before retrying.")
        return
      }
      setReceipt(data.ticket.id)
      setForm(blank)
    } catch {
      setError("Couldn’t confirm submission. Your draft is here. Check My requests before retrying.")
    } finally {
      // A lost response may still mean the ticket was saved. Recheck before a retry.
      void client.invalidateQueries({
        queryKey: ["faculty-support", account],
        predicate: (q) => q.queryKey.at(-2) === "requests",
      })
      setBusy(false)
      lock.current = false
    }
  }
  const active = view === "history" ? requests : canvas
  const courses = canvas.data?.courses.filter((c) => matches(courseSearch, c.label)) ?? []
  const linked = canvas.data?.courses.filter((c) => c.linked).length ?? 0
  const current = items.find((i) => i.id === view)!
  const CurrentIcon = current.icon
  return (
    <div className="flex h-[calc(100dvh-11rem)] min-h-[24rem] min-w-0 flex-col overflow-hidden p-3 lg:p-4 text-[var(--foreground)]">
      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        className="lg:gap-4"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            moduleId="help-center"
            activeId={view}
            title="Student support"
            mobileHorizontal
            onSelect={navigate}
            items={items}
          />
        }
      >
        <section className="@container flex min-w-0 min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 mr-auto text-lg font-semibold">
              <CurrentIcon className="size-5 text-[var(--cc-accent-dark)]" />
              {current.label}
            </h1>
            {!help && view !== "contact" && account && (
              <Button
                variant="outline"
                className="h-9 rounded-xl"
                aria-label="Refresh"
                disabled={active.isFetching}
                onClick={() => void active.refetch()}
              >
                <RefreshCw className={active.isFetching ? "animate-spin" : ""} />
                <span className="hidden @min-[32rem]:inline">Refresh</span>
              </Button>
            )}
            {view !== "contact" && (
              <Button className="h-9 rounded-xl" onClick={() => navigate("contact")}>
                <Send className="size-4" />
                {form.subject || form.description ? "Resume draft" : receipt ? "View receipt" : "New request"}
              </Button>
            )}
          </div>
          {help && (
            <div className="flex flex-col gap-2 @min-[24rem]:flex-row">
              <SearchBox label="Search help" value={search} change={filter} />
              <div className="@min-[24rem]:w-48">
                <Picker
                  label="Topic"
                  options={{ all: "All topics", ...topics }}
                  value={topic}
                  change={(v) => {
                    setTopic(v)
                    setExpanded(null)
                  }}
                />
              </div>
            </div>
          )}
          <div
            key={view}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 space-y-3 text-sm motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 duration-200"
          >
            {help ? (
              entries.length ? (
                <div className={panel + " overflow-hidden divide-y divide-[var(--border)]"}>
                  {entries.map((g) => {
                    const Icon = icons[g.category],
                      open = expanded === String(g.id)
                    return (
                      <div key={g.id}>
                        <button
                          aria-expanded={open}
                          aria-controls={"guide-" + g.id}
                          className="group flex w-full gap-3 items-center py-4 px-3 text-left hover:bg-[var(--muted)] focus-visible:outline-offset-[-3px] motion-safe:transition-colors aria-expanded:bg-[var(--cc-accent-soft)]"
                          onClick={() => setExpanded(open ? null : String(g.id))}
                        >
                          <span className="hidden @min-[23rem]:grid place-items-center size-10 shrink-0 rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]">
                            <Icon className="size-5" />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-semibold">{g.title}</span>
                            <span className={"mt-1 block text-xs leading-5 " + muted}>
                              {view === "faq" ? topics[g.category] : g.content}
                            </span>
                          </span>
                          <ChevronDown
                            className={
                              "size-4 shrink-0 motion-safe:transition-transform " + (open ? "rotate-180" : "")
                            }
                          />
                        </button>
                        <div id={"guide-" + g.id} hidden={!open} className="space-y-4 p-4 @min-[23rem]:pl-16">
                          {view === "faq" ? (
                            <p className="leading-6">{g.content}</p>
                          ) : (
                            <>
                              {g.sections.map((s) => (
                                <div key={s.title}>
                                  <h2 className="font-medium">{s.title}</h2>
                                  <p className={"mt-1 leading-6 " + muted}>{s.content}</p>
                                </div>
                              ))}
                              {g.path ? (
                                <Link
                                  prefetch={false}
                                  href={base + g.path}
                                  className="inline-flex items-center gap-1 font-medium text-[var(--cc-accent-dark)] hover:underline"
                                >
                                  {g.action}
                                  <ArrowUpRight className="size-4" />
                                </Link>
                              ) : (
                                <Button
                                  variant="outline"
                                  onClick={() => navigate(g.category === "canvas" ? "canvas" : "contact")}
                                >
                                  {g.action}
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className={panel + " grid justify-items-center gap-3 p-8 text-center"}>
                  <Search />
                  <strong>No matches</strong>
                  <Button
                    variant="outline"
                    onClick={() => {
                      filter("")
                      setTopic("all")
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              )
            ) : !account ? (
              <p>Sign in as an instructor to use this feature.</p>
            ) : view === "contact" ? (
              receipt ? (
                <div role="status" className={panel + " space-y-4 p-5"}>
                  <CheckCircle2 className="size-8 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="font-semibold text-base">Request submitted</h2>
                  <p>Keep this reference number for follow-up.</p>
                  <code className="block select-all break-all rounded-xl p-3 bg-[var(--muted)]">{receipt}</code>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={() => {
                        setReceipt("")
                        navigate("history")
                      }}
                    >
                      View requests
                    </Button>
                    <Button variant="outline" onClick={() => setReceipt("")}>
                      New request
                    </Button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void submit()
                  }}
                  className={panel + " p-4 @min-[36rem]:p-5 space-y-4"}
                >
                  <p className={muted}>
                    Send a private request to CourseCollab support{scope[6] ? " for " + scope[6] : ""}. Leave out
                    passwords, access tokens and student records.
                  </p>
                  <fieldset disabled={busy} className="min-w-0 grid gap-4 @min-[30rem]:grid-cols-2">
                    <div className="space-y-2">
                      <span className="font-medium">Request type</span>
                      <Picker
                        label="Request type"
                        options={categories}
                        value={form.category}
                        change={(category) => setForm({ ...form, category })}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="font-medium">Priority</span>
                      <Picker
                        label="Priority"
                        options={priorities}
                        value={form.priority}
                        change={(priority) => setForm({ ...form, priority })}
                      />
                    </div>
                    <label className="grid min-w-0 gap-2 font-medium @min-[30rem]:col-span-2">
                      Subject
                      <input
                        required
                        maxLength={160}
                        className={field}
                        placeholder="Brief summary"
                        value={form.subject}
                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                      />
                    </label>
                    <div className="@min-[30rem]:col-span-2 space-y-2">
                      <div className="flex justify-between">
                        <label htmlFor="request-details" className="font-medium">
                          Details
                        </label>
                        <span className={"text-xs " + muted}>{form.description.length} / 5000</span>
                      </div>
                      <Textarea
                        required
                        id="request-details"
                        maxLength={5000}
                        className="min-h-36 rounded-xl text-sm"
                        placeholder="What happened, what did you expect, and when?"
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                      />
                    </div>
                  </fieldset>
                  {error && (
                    <p role="alert" className="text-rose-700 dark:text-rose-300">
                      {error}
                    </p>
                  )}
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" disabled={busy} onClick={() => navigate(previous)}>
                      {form.subject || form.description ? "Keep draft" : "Cancel"}
                    </Button>
                    <Button disabled={busy || !form.subject.trim() || !form.description.trim()} type="submit">
                      {busy ? <Loader2 className="animate-spin" /> : <Send />}Submit request
                    </Button>
                  </div>
                </form>
              )
            ) : active.isLoading ? (
              <ModuleListSkeleton rows={4} />
            ) : active.isError ? (
              <div role="alert" className={panel + " space-y-3 p-4"}>
                <p>{active.error.message}</p>
                <Button variant="outline" onClick={() => void active.refetch()}>
                  Retry
                </Button>
                {view === "canvas" && (
                  <Link href={courseLink} className="ml-3 underline">
                    My Courses
                  </Link>
                )}
              </div>
            ) : view === "history" ? (
              <>
                <p className={muted}>Your requests across courses</p>
                {!requests.data?.tickets.length ? (
                  <div className={panel + " grid place-items-center gap-3 p-8 text-center"}>
                    <ClipboardList className="size-7 text-[var(--cc-accent)]" />
                    <strong>No requests yet</strong>
                    <p className={muted}>Submitted requests and their status will appear here.</p>
                  </div>
                ) : (
                  requests.data.tickets.map((t) => (
                    <details key={t.id} className={panel + " p-4"}>
                      <summary className="cursor-pointer [overflow-wrap:anywhere]">
                        <strong>{t.subject}</strong>{" "}
                        <span className="inline-block rounded-full bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] px-2 py-1 text-xs capitalize">
                          {t.status.replaceAll("_", " ")}
                        </span>
                        <span className={"block mt-1 text-xs " + muted}>
                          {new Date(t.createdAt).toLocaleString(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}{" "}
                          · {t.priority} priority {t.courseName && "· " + t.courseName}
                        </span>
                      </summary>
                      <p className="my-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{t.description}</p>
                      <code className="break-all select-all text-xs">{t.id}</code>
                    </details>
                  ))
                )}
                {(page > 1 || requests.data?.hasNext) && (
                  <div className="flex items-center justify-between">
                    <Button
                      variant="outline"
                      aria-label="Previous page"
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                    >
                      <ChevronLeft />
                    </Button>
                    Page {page}
                    <Button
                      variant="outline"
                      aria-label="Next page"
                      disabled={!requests.data?.hasNext}
                      onClick={() => setPage(page + 1)}
                    >
                      <ChevronRight />
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className={panel + " flex flex-wrap items-center justify-between gap-3 p-4"}>
                  <div className="space-y-1">
                    <h2 className="font-semibold">
                      {canvas.data?.state === "ready"
                        ? "Canvas connected"
                        : canvas.data?.state === "expired"
                          ? "Connection expired"
                          : canvas.data?.state === "select"
                            ? "Select a course"
                            : "Connect your Canvas account"}
                    </h2>
                    <p className={muted}>
                      {canvas.data?.state === "ready"
                        ? (linked ? linked + " linked to this selection" : "No link for this selection") +
                          " · " +
                          canvas.data.courses.length +
                          " teaching courses"
                        : "Manage eCourses access in My Courses."}
                    </p>
                  </div>
                  <Link prefetch={false} className="inline-flex items-center gap-1 underline" href={courseLink}>
                    My Courses
                    <ArrowUpRight className="size-4" />
                  </Link>
                </div>
                {canvas.data?.state === "ready" && (
                  <>
                    <SearchBox
                      label="Find a Canvas course or term"
                      value={courseSearch}
                      change={setCourseSearch}
                    />
                    {!courses.length ? (
                      <p className={muted}>
                        {courseSearch ? "No courses match your search." : "No teaching courses found."}
                      </p>
                    ) : (
                      <ul className={panel + " divide-y divide-[var(--border)]"}>
                        {courses.map((c) => (
                          <li key={c.id}>
                            <a
                              href={ECOURSES_ORIGIN + "/courses/" + c.id}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-3 p-4 hover:bg-[var(--muted)]"
                            >
                              <span className="flex-1 [overflow-wrap:anywhere]">{c.label}</span>
                              {c.linked && (
                                <span className="px-2 py-1 text-xs rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
                                  Linked
                                </span>
                              )}
                              <ArrowUpRight className="size-4" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </section>
      </FacultyModuleSplitLayout>
    </div>
  )
}
