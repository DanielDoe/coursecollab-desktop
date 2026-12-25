"use client"
import { useState, useMemo, useDeferredValue } from "react"
import dynamic from "next/dynamic"
import {
  Search,
  Plus,
  Upload,
  MoreHorizontal,
  ChevronRight,
  LayoutGrid,
  List,
  RefreshCw,
  Trash2,
  KeyRound,
  Pencil,
  Users,
  Layers,
  ExternalLink,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { Select, SelectTrigger, SelectValue, SelectItem, SelectContent } from "@/components/ui/select"
import { directoryIndex, searchDirectory, type DirectoryStudent as Student } from "@/lib/directory-search"
import { cn } from "@/lib/utils"
const Profile = dynamic(() => import("./StudentRecordView").then((m) => m.StudentRecordView), {
  loading: () => (
    <p className="p-5" role="status">
      Loading student record…
    </p>
  ),
})
type Props = {
  students: Student[]
  sessions: { id: number; code: string }[]
  section: string
  choose: (s: string) => void
  readOnly: boolean
  busy: boolean
  refresh: () => void
  open: (s: Student) => void
  edit: (s?: Student) => void
  reset: (s: Student) => void
  remove: (s: Student) => void
  bulk: () => void
  upload: () => void
  canvas: boolean
}
function Picker({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: string[][]
  change: (s: string) => void
}) {
  return (
    <Select value={value} onValueChange={change}>
      <SelectTrigger
        size="sm"
        aria-label={label}
        className="w-auto min-w-0 max-w-full rounded-xl text-xs shadow-none"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([id, text]) => (
          <SelectItem value={id} key={id}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
export function FacultyDirectory(p: Props) {
  const [query, setQuery] = useState(""),
    [sort, setSort] = useState("name"),
    [filter, setFilter] = useState("all"),
    [grid, setGrid] = useState(false),
    [page, setPage] = useState(1),
    [studentId, select] = useState<number | null>(null)
  const selected = p.students.find((s) => s.id === studentId)
  const deferred = useDeferredValue(query)
  const index = useMemo(() => directoryIndex(p.students), [p.students])
  const rows = useMemo(
    () => searchDirectory(index, deferred, p.section, sort, filter),
    [index, deferred, p.section, sort, filter],
  )
  const pages = Math.max(1, Math.ceil(rows.length / 12)),
    current = Math.min(page, pages)
  const change = (fn: (value: string) => void) => (v: string) => {
    setPage(1)
    fn(v)
  }
  const inSection = p.students.filter((s) => p.section === "all" || String(s.session_id) === p.section)
  const missing = inSection.filter((s) => !s.canvas_section?.trim()).length
  const muted = "text-[var(--cc-text-secondary)]"
  const outline = "rounded-xl border border-[var(--border)]"
  const upload = (
    <Button size="sm" variant="outline" className="h-9 rounded-xl shadow-none" onClick={p.upload}>
      <Upload className="size-4" />
      Import
    </Button>
  )
  return (
    <div className="@container min-w-0 space-y-3 text-[var(--cc-text)]">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold tracking-tight">
          {p.canvas ? "eCourses roster" : "Students"}{" "}
          <span className="ml-1 rounded-full bg-[var(--sidebar-accent)] px-2 py-1 text-xs tabular-nums">
            {inSection.length}
          </span>
        </h2>
        <Button
          aria-label="Refresh directory"
          title="Refresh directory"
          size="icon"
          variant="outline"
          disabled={p.busy}
          onClick={p.refresh}
          className="size-9 rounded-xl shadow-none"
        >
          <RefreshCw className={cn("size-4", p.busy && "animate-spin")} />
        </Button>
        {!p.readOnly && (
          <>
            {upload}
            {!p.canvas && (
              <Button size="sm" className="h-9 rounded-xl" onClick={() => p.edit()}>
                <Plus className="size-4" />
                Add student
              </Button>
            )}
          </>
        )}
      </header>
      {p.canvas && (
        <section className={cn(outline, "space-y-3 p-4 text-sm")}>
          <div className="flex items-center gap-2 font-medium">
            <Layers className="size-4 text-[var(--cc-accent)]" />
            Canvas section mapping
            <span className="ml-auto tabular-nums">
              {inSection.length - missing} / {inSection.length}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--sidebar-accent)]">
            <div
              className="h-full rounded-full bg-[var(--primary)]"
              style={{ width: ((inSection.length - missing) / Math.max(inSection.length, 1)) * 100 + "%" }}
            />
          </div>
          <p className={muted}>
            Import a Canvas roster ZIP or CSV and map the section column for grade exports. Preview changes before
            importing. This only updates CourseCollab.
          </p>
          {missing > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => change(setFilter)(filter === "missing" ? "all" : "missing")}
            >
              {filter === "missing" ? "Show all students" : "Review " + missing + " missing sections"}
            </Button>
          )}
        </section>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full @[780px]:flex-1">
          <Search className={cn("absolute left-3 top-2.5 size-4", muted)} />
          <Input
            aria-label="Search directory"
            value={query}
            onChange={(e) => change(setQuery)(e.target.value)}
            placeholder="Name, email, student ID or SIS ID"
            className="h-9 rounded-xl pl-9 pr-9 shadow-none"
          />
          {query && (
            <button
              aria-label="Clear search"
              className="absolute top-0 right-0 grid size-9 place-items-center"
              onClick={() => change(setQuery)("")}
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <Picker
          label="Section"
          value={p.section}
          change={change(p.choose)}
          options={[["all", "All sections"], ...p.sessions.map((s) => [String(s.id), s.code])]}
        />
        <Picker
          label="Student filter"
          value={filter}
          change={change(setFilter)}
          options={[
            ["all", "All students"],
            ["missing", "Missing Canvas section"],
            ["email", "Missing email"],
            ["none", "No quiz attempts"],
          ]}
        />
        <Picker
          label="Sort students"
          value={sort}
          change={change(setSort)}
          options={[
            ["name", "Name A–Z"],
            ["id", "Student ID"],
            ["recent", "Newest first"],
            ["attempts", "Most attempts"],
          ]}
        />
        <div className={cn(outline, "ml-auto flex p-0.5")}>
          {[List, LayoutGrid].map((Icon, i) => (
            <button
              key={i}
              className={cn(
                "grid size-[30px] place-items-center rounded-lg",
                grid === !!i && "bg-[var(--sidebar-accent)] text-[var(--primary)]",
              )}
              aria-label={i ? "Grid view" : "List view"}
              aria-pressed={grid === !!i}
              onClick={() => setGrid(!!i)}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
        {!p.readOnly && !p.canvas && p.section !== "all" && inSection.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button aria-label="Section actions" size="icon" variant="outline" className="size-9">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={p.bulk} className="text-destructive">
                Delete section roster
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {rows.length === 0 ? (
        <div className={cn(outline, "py-10 text-center")}>
          <Users className="mx-auto mb-2 size-6" />
          <p className="text-sm font-medium">No students found</p>
          {(query || filter !== "all" || p.section !== "all") && (
            <Button
              variant="ghost"
              onClick={() => {
                setQuery("")
                setFilter("all")
                p.choose("all")
                setPage(1)
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div
          className={
            grid
              ? "grid gap-3 @[500px]:grid-cols-2 @[950px]:grid-cols-3"
              : cn(outline, "divide-y divide-[var(--border)] overflow-hidden")
          }
        >
          {rows.slice((current - 1) * 12, current * 12).map((s) => {
            const initials = s.full_name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")
            return (
              <div
                key={s.id}
                className={cn(
                  "flex min-w-0 items-center gap-1 px-2 hover:bg-[var(--sidebar-accent)]/40 focus-within:bg-[var(--sidebar-accent)]/40",
                  grid && cn(outline, "items-start p-2"),
                )}
              >
                <button
                  onClick={() => select(s.id)}
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-3 text-left text-sm",
                    grid && "flex-col items-start",
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--sidebar-accent)] text-xs font-semibold uppercase text-[var(--sidebar-accent-foreground)]">
                    {initials}
                  </span>
                  <span className="min-w-0 max-w-full flex-1">
                    <strong className="block break-words font-semibold">{s.full_name}</strong>
                    <span className={cn("block break-all text-xs leading-5", muted)}>
                      {s.student_id}
                      {s.email && " · " + s.email}
                    </span>
                    {(grid || p.canvas) && (
                      <span className={cn("mt-1 block break-words text-xs", muted)}>
                        {p.canvas
                          ? s.canvas_section || "Canvas section missing"
                          : s.session_code + " · " + s.quiz_attempts + " attempts"}
                      </span>
                    )}
                    {!grid && !p.canvas && (
                      <span className={cn("text-xs @[510px]:hidden", muted)}>{s.session_code}</span>
                    )}
                  </span>
                  {!grid && (
                    <>
                      <span className={cn("hidden text-xs @[510px]:block", muted)}>{s.session_code}</span>
                      <span className={cn("hidden w-24 text-right text-xs tabular-nums @[650px]:block", muted)}>
                        {s.quiz_attempts} attempts
                      </span>
                      <ChevronRight className={cn("size-4 shrink-0", muted)} />
                    </>
                  )}
                </button>
                {!p.readOnly && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={"Actions for " + s.full_name}
                        className="size-9 shrink-0"
                      >
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => p.edit(s)}>
                        <Pencil />
                        Edit student
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => p.reset(s)}>
                        <KeyRound />
                        Reset password
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onSelect={() => p.remove(s)}>
                        <Trash2 />
                        Delete student
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            )
          })}
        </div>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-2 pb-1 text-xs">
        <span className={muted} role="status">
          {rows.length} results · Page {current} of {pages}
        </span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={current === 1} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          <Button size="sm" variant="outline" disabled={current === pages} onClick={() => setPage(current + 1)}>
            Next
          </Button>
        </div>
      </footer>
      <Sheet
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) select(null)
        }}
      >
        <SheetContent className="flex h-dvh !w-full flex-col gap-0 bg-[var(--card)] p-0 sm:!max-w-[850px]">
          {selected && (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] py-3 pl-5 pr-12">
                <SheetTitle className="text-sm">Student record</SheetTitle>
                <SheetDescription className="sr-only">Enrollment and course activity</SheetDescription>
                <Button size="sm" variant="outline" onClick={() => p.open(selected)}>
                  Full page
                  <ExternalLink className="size-3.5" />
                </Button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
                <dl className={cn(outline, "grid grid-cols-2 gap-3 p-3 text-xs sm:grid-cols-3")}>
                  {[
                    ["SIS ID", selected.sis_user_id],
                    ["SIS login", selected.sis_login_id],
                    ["Canvas section", selected.canvas_section],
                  ].map(([label, value]) => (
                    <div key={label} className="break-words">
                      <dt className={muted}>{label}</dt>
                      <dd className="mt-1 font-medium">{value || "Not mapped"}</dd>
                    </div>
                  ))}
                </dl>
                <Profile key={selected.id} studentDbId={String(selected.id)} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

type RequestItem = {
  review_course_code?: string
  email_verified_at?: string | null
  id: number
  status: string
  full_name: string
  section?: string
  email?: string | null
  student_number?: string
  student_id?: string | number
  created_at?: string
  requested_at?: string
  organization?: string
  rejection_reason?: string
  admin_notes?: string | null
  request_kind?: string
}
export function DirectoryRequests<T extends RequestItem>({
  rows,
  loading,
  title,
  review,
  refresh,
}: {
  rows: T[]
  loading: boolean
  title: string
  review: (r: T) => void
  refresh: () => void
}) {
  const [q, search] = useState(""),
    [status, filter] = useState("all"),
    [order, sort] = useState("new"),
    [page, setPage] = useState(1),
    [grid, view] = useState(false)
  const matching = rows.filter(
    (r) =>
      (status === "all" || r.status === status) &&
      q
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((w) =>
          [
            r.full_name,
            r.section,
            r.student_number ?? r.student_id,
            r.email,
            r.organization,
            r.review_course_code,
            r.request_kind,
          ]
            .join(" ")
            .toLowerCase()
            .includes(w),
        ),
  )
  const date = (r: T) => new Date(r.requested_at || r.created_at || 0)
  matching.sort(
    (a, b) =>
      Number(b.status === "pending") - Number(a.status === "pending") ||
      (order === "new" ? -1 : 1) * (+date(a) - +date(b)),
  )
  const pages = Math.max(1, Math.ceil(matching.length / 10)),
    current = Math.min(pages, page)
  return (
    <div className="@container space-y-3 text-sm text-[var(--cc-text)]">
      <header className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Button size="sm" variant="outline" onClick={refresh}>
          <RefreshCw />
          Refresh
        </Button>
      </header>
      <div className="flex flex-wrap gap-2">
        <Input
          className="h-9 min-w-0 basis-full @[560px]:flex-1"
          type="search"
          placeholder="Search requests"
          aria-label="Search requests"
          value={q}
          onChange={(e) => {
            search(e.target.value)
            setPage(1)
          }}
        />
        <Picker
          label="Request status"
          value={status}
          change={(v) => {
            filter(v)
            setPage(1)
          }}
          options={[
            ["all", "All statuses"],
            ["pending", "Pending"],
            ["approved", "Approved"],
            ["rejected", "Rejected"],
            ...(title === "Password resets" ? [["completed", "Completed"]] : []),
          ]}
        />
        <Picker
          label="Order requests"
          value={order}
          change={(v) => {
            sort(v)
            setPage(1)
          }}
          options={[
            ["new", "Newest first"],
            ["old", "Oldest first"],
          ]}
        />
        <Button
          size="icon"
          variant="outline"
          aria-label={grid ? "List view" : "Grid view"}
          onClick={() => view(!grid)}
          className="size-9"
        >
          {grid ? <List /> : <LayoutGrid />}
        </Button>
      </div>
      {loading ? (
        <p role="status">Loading requests…</p>
      ) : !matching.length ? (
        <p role="status" className="rounded-xl border border-[var(--border)] p-6 text-center">
          No matching requests
        </p>
      ) : (
        <div
          className={
            grid
              ? "grid gap-3 @[500px]:grid-cols-2"
              : "overflow-hidden rounded-xl border border-[var(--border)] divide-y divide-[var(--border)]"
          }
        >
          {matching.slice(10 * (current - 1), 10 * current).map((r) => (
            <article
              key={r.id}
              className={cn(
                "flex flex-wrap items-center gap-2 p-3",
                grid && "rounded-xl border border-[var(--border)]",
              )}
            >
              <div className={cn("min-w-0 break-words", grid ? "basis-full" : "flex-1 basis-44")}>
                <h3 className="font-semibold">{r.full_name}</h3>
                <p className="break-all text-xs text-[var(--cc-text-secondary)]">
                  {[r.student_number || r.student_id, r.email].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-1 text-xs text-[var(--cc-text-secondary)]">
                  {[
                    r.review_course_code,
                    r.section || r.organization || r.request_kind,
                    date(r).toLocaleString(),
                    r.status === "pending" && r.request_kind === "roster" && r.email?.includes("@")
                      ? r.email_verified_at
                        ? "Email verified"
                        : "Awaiting verification"
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {(r.rejection_reason || r.admin_notes) && (
                  <p className="mt-1 text-xs">{r.rejection_reason || r.admin_notes}</p>
                )}
              </div>
              <span className="rounded-full bg-[var(--sidebar-accent)] px-2 py-1 text-xs capitalize">
                {r.status}
              </span>
              {r.status === "pending" && (
                <Button size="sm" variant="outline" onClick={() => review(r)}>
                  Review
                  <ChevronRight />
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
      <footer className="flex flex-wrap items-center gap-2 text-xs">
        <span className="mr-auto">
          {matching.length} requests · Page {current} of {pages}
        </span>
        {pages > 1 && (
          <>
            <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>
              Next
            </Button>
          </>
        )}
      </footer>
    </div>
  )
}
