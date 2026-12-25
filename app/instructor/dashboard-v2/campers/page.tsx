"use client"
import { useSearchParams } from "next/navigation"
import { useMemo, useState, useRef } from "react"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Users,
  Inbox,
  BookOpen,
  RefreshCw,
  ChevronRight,
  Search,
  KeyRound,
  GraduationCap,
  ArrowUpRight,
} from "lucide-react"
import { FacultyModuleSideMenu } from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog"
import { campWrite } from "@/lib/data/faculty-camp"
import {
  campersKey,
  campersQuery,
  applicationsQuery,
  trackQuery,
  matchCampRows,
  resetRequest,
  awaitingEmail,
  ready,
  type Application,
  type Camper,
} from "@/lib/data/faculty-campers"
import { directoryKey } from "@/lib/data/faculty-directory"
const muted = "text-xs text-[var(--cc-text-secondary)]"
const line = "border-[var(--border)]"
const date = (v: string) =>
  v ? new Date(v).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—"
function Picker({
  label,
  value,
  onChange,
  items,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  items: string[][]
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="h-9 min-w-0 w-full [&>span]:truncate">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {items.map(([key, name]) => (
          <SelectItem key={key} value={key}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
export default function Campers() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return (
    <div data-scroll-mode="panel" className="flex min-h-0 min-w-0 flex-1 flex-col">
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4">
        <Workspace key={courseScopeVersion} />
      </EmbedModuleCard>
    </div>
  )
}
type Row = Camper | Application
type Decision = { title: string; description: string; data: Record<string, unknown> }
function Workspace() {
  const client = useQueryClient()
  const params = useSearchParams()
  const [target, setTarget] = useState(params.get("requestId"))
  const [tab, select] = useState(params.get("tab") === "requests" ? "requests" : "roster"),
    [q, search] = useState(""),
    [filter, choose] = useState("all"),
    [program, setProgram] = useState("all"),
    [page, go] = useState(1)
  const [person, show] = useState<Row | null>(null),
    [decision, confirm] = useState<Decision | null>(null),
    [saving, busy] = useState(false),
    lock = useRef(false)
  const [password, setPassword] = useState(""),
    [repeat, setRepeat] = useState(""),
    [reason, explain] = useState(""),
    [camp, setCamp] = useState("")
  const [notice, notify] = useState(""),
    [error, fail] = useState("")
  const roster = tab === "roster"
  const directory = useQuery(campersQuery()),
    applications = useQuery(applicationsQuery(!roster))
  const tracks = useQuery(trackQuery(person && "enrollments" in person ? person.id : undefined))
  const programs = directory.data?.programs ?? []
  const options = programs.map((p) => [String(p.id), p.title])
  const list = roster ? directory : applications
  const results = useMemo(
    () =>
      matchCampRows(
        roster
          ? (directory.data?.campers ?? [])
          : (applications.data?.requests ?? []).filter((r) => !target || String(r.id) === target),
        q,
        filter,
        program,
        directory.data?.programs ?? [],
      ),
    [directory.data, applications.data, q, filter, program, roster, target],
  )
  const pages = Math.max(1, Math.ceil(results.length / 12)),
    current = Math.min(page, pages),
    shown = results.slice((current - 1) * 12, current * 12)
  const eligible = shown.filter((r): r is Application => "request_kind" in r && ready(r))
  const pending =
    applications.data?.requests.filter((r) => r.status === "pending").length ?? directory.data?.pending
  function close() {
    show(null)
    setPassword("")
    setRepeat("")
    explain("")
    setCamp("")
    fail("")
  }
  function refresh() {
    void directory.refetch()
    if (!roster) void applications.refetch()
  }
  async function commit() {
    if (!decision || lock.current) return
    lock.current = true
    busy(true)
    fail("")
    try {
      const result = (await campWrite("campers", "POST", decision.data)) as {
        failedCount?: number
        approvedCount?: number
      }
      notify(
        result.failedCount
          ? result.approvedCount + " approved · " + result.failedCount + " failed. Review remaining requests."
          : "Saved · " + decision.title,
      )
      confirm(null)
      close()
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to save. Refresh and check the request.")
    } finally {
      lock.current = false
      busy(false)
      for (const key of [campersKey, directoryKey]) void client.invalidateQueries({ queryKey: [key] })
    }
  }
  const menu = (
    <FacultyModuleSideMenu
      moduleId="campers"
      title="Campers"
      embedded
      hideTitle
      accent="theme"
      activeId={tab}
      onSelect={(id) => {
        select(id)
        setTarget(null)
        search("")
        choose("all")
        setProgram("all")
        go(1)
        notify("")
      }}
      items={[
        {
          id: "roster",
          section: "Directory",
          label: "Campers",
          icon: Users,
          badge: directory.data?.campers.length,
        },
        {
          id: "requests",
          label: "Requests",
          icon: Inbox,
          badge: pending || undefined,
          onIntent: () => {
            const o = applicationsQuery(true)
            if (o.enabled) void client.prefetchQuery(o)
          },
        },
        {
          id: "programs",
          section: "Programs",
          label: "Summer Camp",
          icon: BookOpen,
          href: "/faculty/dashboard/summer-camp",
        },
        {
          id: "students",
          section: "Academic",
          label: "Student requests",
          icon: GraduationCap,
          href: "/faculty/dashboard/management/students?tab=account-requests",
        },
      ]}
    />
  )
  return (
    <FacultyModuleSplitLayout menuWidthClass="lg:w-48 xl:w-52" menu={menu}>
      <div
        key={tab}
        className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 text-sm text-[var(--cc-text)]"
      >
        <header className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h1 className="text-lg font-semibold">{roster ? "Camper directory" : "Camp requests"}</h1>
            <p className={muted}>
              {roster
                ? "Summer students and campers"
                : (pending ?? "—") + " pending · Signups and password resets"}
            </p>
          </div>
          <Button size="sm" variant="outline" disabled={list.isFetching} onClick={refresh}>
            <RefreshCw className={list.isFetching ? "animate-spin" : ""} />
            Refresh
          </Button>
          {!roster && eligible.length > 0 && (
            <Button
              size="sm"
              onClick={() =>
                confirm({
                  title: "Approve " + eligible.length + " signups",
                  description:
                    "Eligible signups on this page only. " +
                    eligible.map((r) => r.full_name + " (" + r.program + ")").join(", "),
                  data: { action: "approve_all", request_ids: eligible.map((r) => r.id) },
                })
              }
            >
              Approve ready ({eligible.length})
            </Button>
          )}
        </header>
        <div className="my-4 grid min-w-0 grid-cols-1 gap-2 @[370px]:grid-cols-2 @[660px]:grid-cols-[minmax(0,1fr)_165px_165px]">
          <div className="relative col-span-full @[660px]:col-span-1">
            <Search className="absolute left-3 top-2.5 size-4 opacity-60" />
            <Input
              type="search"
              aria-label="Search directory"
              value={q}
              className="h-9 pl-9"
              placeholder={roster ? "Name, email, ID or program" : "Name, school, email or ID"}
              onChange={(e) => {
                search(e.target.value)
                go(1)
              }}
            />
          </div>
          <Picker
            label="Program"
            items={[["all", "All programs"], ...options]}
            value={program}
            onChange={(v) => {
              setProgram(v)
              go(1)
            }}
          />
          <Picker
            label="Status"
            items={
              roster
                ? [
                    ["all", "All campers"],
                    ["active", "Active training"],
                    ["none", "No active tracks"],
                  ]
                : [
                    ["all", "All requests"],
                    ["pending", "Pending"],
                    ["ready", "Ready to approve"],
                    ["waiting", "Awaiting email"],
                    ["reset", "Password resets"],
                    ["approved", "Approved"],
                    ["rejected", "Rejected"],
                  ]
            }
            value={filter}
            onChange={(v) => {
              choose(v)
              go(1)
            }}
          />
        </div>
        {notice && (
          <p role="status" className="mb-3 rounded-xl bg-[var(--sidebar-accent)] p-3">
            {notice}
          </p>
        )}
        {(list.error || directory.error) && (
          <p role="alert" className="my-2">
            {(list.error || directory.error)?.message}{" "}
            <Button variant="outline" size="sm" onClick={refresh}>
              Retry
            </Button>
          </p>
        )}
        {list.isLoading ? (
          <p role="status">Loading {roster ? "campers" : "requests"}…</p>
        ) : (
          list.data && (
            <>
              <div className="mb-2 flex items-center justify-between">
                <span className={muted}>
                  {results.length} {roster ? "campers" : "requests"}
                </span>
                {(target || q || program !== "all" || filter !== "all") && (
                  <button
                    className="text-primary font-medium"
                    onClick={() => {
                      setTarget(null)
                      search("")
                      setProgram("all")
                      choose("all")
                      go(1)
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
              <div className={"overflow-hidden rounded-2xl border " + line}>
                {shown.length === 0 && (
                  <p className="p-8 text-center">No {roster ? "campers" : "requests"} found.</p>
                )}
                {shown.map((r) => {
                  const isCamper = "enrollments" in r
                  const status = isCamper
                    ? r.enrollments
                      ? r.enrollments + " active"
                      : "No active tracks"
                    : r.status !== "pending"
                      ? r.status
                      : awaitingEmail(r)
                        ? "Awaiting email"
                        : resetRequest(r)
                          ? "Pending"
                          : r.camp_id
                            ? "Ready"
                            : "Choose program"
                  return (
                    <button
                      key={r.id}
                      className={
                        "group flex w-full flex-wrap items-center gap-x-3 gap-y-2 border-b p-3 text-left last:border-0 hover:bg-[var(--sidebar-accent)] focus-visible:outline-offset-[-2px] " +
                        line
                      }
                      onClick={() => show(r)}
                    >
                      <span
                        aria-hidden
                        className="hidden @[440px]:grid size-9 shrink-0 place-items-center rounded-full bg-[var(--sidebar-accent)] text-xs font-semibold text-primary"
                      >
                        {r.full_name
                          ?.split(/ +/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")}
                      </span>
                      <span className="min-w-0 flex-1 basis-44 break-words">
                        <strong className="block font-medium">{r.full_name}</strong>
                        <span className={"block break-all " + muted}>
                          {[r.student_id, r.email].filter(Boolean).join(" · ")}
                        </span>
                        {!isCamper && (
                          <span className={muted}>
                            {[
                              resetRequest(r) ? "Password reset" : "Signup",
                              r.program || r.school_affiliation,
                              date(r.created_at),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </span>
                      <span className="rounded-full bg-[var(--sidebar-accent)] px-2.5 py-1 text-xs font-medium capitalize">
                        {status}
                      </span>
                      <ChevronRight className="ml-auto size-4 opacity-60" />
                    </button>
                  )
                })}
              </div>
              <footer className="mt-3 flex flex-wrap items-center gap-2 pb-2">
                <span className={"mr-auto " + muted}>
                  Page {current} of {pages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={current <= 1}
                  onClick={(e) => {
                    go(current - 1)
                    e.currentTarget.closest("footer")?.parentElement?.scrollTo(0, 0)
                  }}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={current >= pages}
                  onClick={(e) => {
                    go(current + 1)
                    e.currentTarget.closest("footer")?.parentElement?.scrollTo(0, 0)
                  }}
                >
                  Next
                </Button>
              </footer>
            </>
          )
        )}
      </div>
      <Sheet
        open={!!person}
        onOpenChange={(open) => {
          if (!open && !saving) close()
        }}
      >
        <SheetContent className="w-full overflow-y-auto bg-[var(--card)] text-[var(--cc-text)] sm:max-w-lg">
          {person && (
            <div className="space-y-5 break-words p-4">
              <div>
                <SheetTitle className="pr-8">{person.full_name}</SheetTitle>
                <SheetDescription className="break-all">
                  {[person.student_id, person.email].filter(Boolean).join(" · ")}
                </SheetDescription>
              </div>
              {"enrollments" in person ? (
                <>
                  <p className={muted}>
                    Joined {date(person.created_at)} · {person.enrollments} active tracks
                  </p>
                  <h3 className="font-semibold">Training progress</h3>
                  {tracks.isLoading ? (
                    <p>Loading progress…</p>
                  ) : tracks.error ? (
                    <Button onClick={() => void tracks.refetch()}>Retry progress</Button>
                  ) : !tracks.data?.tracks.length ? (
                    <p>No training enrollments found.</p>
                  ) : (
                    tracks.data.tracks.map((t) => (
                      <section key={t.id} className={"space-y-2 rounded-xl border p-4 " + line}>
                        <p className={muted}>
                          {t.program} · {t.status}
                        </p>
                        <Link
                          href={"/faculty/dashboard/summer-camp/training/" + t.id}
                          className="font-medium text-primary"
                        >
                          {t.title}
                          <ArrowUpRight className="ml-1 inline size-4" />
                        </Link>
                        {t.total > 0 && (
                          <progress
                            aria-label={t.title}
                            max={t.total}
                            value={t.completed}
                            className="h-2 w-full accent-[var(--primary)]"
                          />
                        )}
                        <p className={muted}>
                          {t.total
                            ? t.completed + " of " + t.total + " published modules complete"
                            : "No published modules"}{" "}
                          · Enrolled {date(t.enrolled_at)}
                        </p>
                      </section>
                    ))
                  )}
                  <details className={"rounded-xl border p-4 " + line}>
                    <summary className="cursor-pointer font-medium">
                      <KeyRound className="mr-2 inline size-4" />
                      Reset password
                    </summary>
                    <form
                      className="mt-4 space-y-3"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (
                          password === repeat &&
                          password.length >= 8 &&
                          new TextEncoder().encode(password).length <= 72
                        )
                          confirm({
                            title: "Reset password",
                            description:
                              "Replace the password for " + person.full_name + " (" + person.student_id + ")?",
                            data: { action: "reset_password", student_id: person.id, password },
                          })
                      }}
                    >
                      <label className="block">
                        New password
                        <Input
                          required
                          minLength={8}
                          type="password"
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </label>
                      <label className="block">
                        Confirm password
                        <Input
                          required
                          type="password"
                          autoComplete="new-password"
                          value={repeat}
                          onChange={(e) => setRepeat(e.target.value)}
                        />
                      </label>
                      <p className={muted}>
                        {repeat && password !== repeat
                          ? "Passwords do not match."
                          : "Use at least 8 characters and at most 72 bytes."}
                      </p>
                      <Button
                        type="submit"
                        disabled={
                          password.length < 8 ||
                          repeat !== password ||
                          new TextEncoder().encode(password).length > 72
                        }
                      >
                        Review reset
                      </Button>
                    </form>
                  </details>
                </>
              ) : (
                <>
                  <dl className={"rounded-xl border p-4 " + line}>
                    {[
                      ["Request", resetRequest(person) ? "Password reset" : "Camp signup"],
                      ["Status", person.status],
                      ["Submitted", date(person.created_at)],
                      ["School", person.school_affiliation || person.organization],
                      ["Program", person.program],
                      [
                        "Verification",
                        resetRequest(person)
                          ? "Not required for resets"
                          : awaitingEmail(person)
                            ? "Awaiting email confirmation"
                            : person.email_verified_at
                              ? "Verified " + date(person.email_verified_at)
                              : "Not required",
                      ],
                      ["Reason", person.rejection_reason],
                    ].map(
                      ([label, v]) =>
                        v && (
                          <div className="py-2" key={label}>
                            <dt className={muted}>{label}</dt>
                            <dd>{v}</dd>
                          </div>
                        ),
                    )}
                  </dl>
                  {person.status === "pending" && (
                    <>
                      {!resetRequest(person) && !person.camp_id && (
                        <div className="space-y-2">
                          <p>Review under a program you manage</p>
                          <Picker label="Choose program" items={options} value={camp} onChange={setCamp} />
                          <p className={muted}>Approval grants account access. Training enrollment is separate.</p>
                        </div>
                      )}
                      {awaitingEmail(person) && <p>Approval unlocks when the applicant verifies their email.</p>}
                      <label className="block">
                        Reason for rejection (optional)
                        <Input value={reason} onChange={(e) => explain(e.target.value)} maxLength={500} />
                      </label>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="outline"
                          onClick={() =>
                            confirm({
                              title: "Reject request",
                              description: "Reject the request from " + person.full_name + "? " + reason,
                              data: { action: "reject", request_id: person.id, reason },
                            })
                          }
                        >
                          Reject
                        </Button>
                        <Button
                          disabled={awaitingEmail(person) || (!resetRequest(person) && !person.camp_id && !camp)}
                          onClick={() =>
                            confirm({
                              title: resetRequest(person) ? "Approve password reset" : "Approve camp account",
                              description: [
                                person.full_name,
                                person.email,
                                person.program || options.find((o) => o[0] === camp)?.[1],
                              ]
                                .filter(Boolean)
                                .join(" · "),
                              data: {
                                action: "approve",
                                request_id: person.id,
                                camp_id: person.camp_id || Number(camp),
                              },
                            })
                          }
                        >
                          Approve
                        </Button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
      <AlertDialog
        open={!!decision}
        onOpenChange={(open) => {
          if (!open && !saving) {
            confirm(null)
            fail("")
          }
        }}
      >
        <AlertDialogContent className="max-h-[85dvh] overflow-y-auto break-words bg-[var(--card)]">
          <AlertDialogTitle>{decision?.title}?</AlertDialogTitle>
          <AlertDialogDescription>{decision?.description}</AlertDialogDescription>
          {error && <p role="alert">{error}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Go back</AlertDialogCancel>
            <Button disabled={saving || !!error} onClick={commit}>
              {saving ? "Saving…" : "Confirm decision"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FacultyModuleSplitLayout>
  )
}
