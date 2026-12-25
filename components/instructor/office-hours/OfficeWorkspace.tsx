"use client"
import { FacultyViewOrganizer } from "@/components/instructor/dashboard-v2/FacultyViewOrganizer"
import { useState, useMemo } from "react"
import dynamic from "next/dynamic"
import { useQuery } from "@tanstack/react-query"
import {
  Inbox,
  CalendarDays,
  Clock,
  QrCode,
  Layers,
  RefreshCw,
  ChevronRight,
  Search,
  Paperclip,
} from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { FacultyModuleSideMenu } from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { inboxQuery, type Appointment } from "@/lib/data/faculty-office-hours"
import { normalizeDirectoryText as normalize } from "@/lib/directory-search"
import { ensureUtcDate, formatCentralDateTime } from "@/lib/timezone"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Choice, statuses, Pager } from "./OfficeControls"
const loading = () => <p role="status">Loading…</p>
const Door = dynamic(
  () => import("./instructor-office-hours-door-qr").then((m) => m.InstructorOfficeHoursDoorQrPanel),
  { loading },
)
const Detail = dynamic(() => import("./RequestDetail"), { loading })
const Calendar = dynamic(() => import("./CanvasSchedule"), { loading })
export function OfficeWorkspace() {
  const [tab, setTab] = useState("requests")
  const q = useQuery({
    ...inboxQuery(),
    refetchOnWindowFocus: true,
    refetchInterval: tab === "upcoming" ? 60000 : false,
  })
  const rows = q.data?.requests ?? []
  const items = [
    {
      id: "requests",
      label: "Requests",
      icon: Inbox,
      section: "Appointments",
      badge: rows.filter((r) => r.status === "pending").length || undefined,
    },
    { id: "upcoming", label: "Upcoming", icon: CalendarDays, section: "Appointments" },
    { id: "hours", label: "Weekly hours", icon: Clock, section: "Availability" },
    { id: "qr", label: "Door QR code", icon: QrCode, section: "Availability" },
    { id: "canvas", label: "eCourses", icon: Layers, section: "Planning" },
  ]
  return (
    <FacultyModuleSplitLayout
      scrollMode="panel"
      menuWidthClass="lg:w-48 xl:w-52"
      menu={
        <FacultyModuleSideMenu
          moduleId="office-hours"
          title="Office Hours"
          embedded
          hideTitle
          mobileHorizontal
          accent="theme"
          activeId={tab}
          onSelect={setTab}
          items={items}
        />
      }
    >
      <div
        key={tab}
        className="@container min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 text-sm text-[var(--cc-text)]"
      >
        {tab === "canvas" ? (
          <Calendar requests={rows} />
        ) : tab === "hours" || tab === "qr" ? (
          <Door view={tab} />
        ) : (
          <Requests
            rows={rows}
            upcoming={tab === "upcoming"}
            busy={q.isFetching}
            failed={q.isError}
            refresh={() => void q.refetch()}
          />
        )}
      </div>
    </FacultyModuleSplitLayout>
  )
}
const time = (r: Appointment) => (r.scheduled_date ? ensureUtcDate(r.scheduled_date).getTime() : 0)
function Requests({
  rows,
  upcoming,
  busy,
  failed,
  refresh,
}: {
  rows: Appointment[]
  upcoming: boolean
  busy: boolean
  failed: boolean
  refresh: () => void
}) {
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("All statuses"),
    [order, setOrder] = useState("Newest"),
    [page, setPage] = useState(0),
    [id, setId] = useState(0)
  const [mode, setMode] = useState<"list" | "grid">("list")
  const grid = mode === "grid"
  const minute = Math.floor(Date.now() / 60000)
  const filtered = useMemo(() => {
    const term = normalize(search)
    const result = rows.filter(
      (r) =>
        (upcoming
          ? r.status === "scheduled" && time(r) >= minute * 60000
          : status === "All statuses" || r.status === status) &&
        normalize([r.full_name, r.email, r.student_code, r.topic, r.area_of_concern].join(" ")).includes(term),
    )
    const rank = ["urgent", "high", "medium", "low"]
    if (upcoming) return result.sort((a, b) => time(a) - time(b))
    result.sort(
      (a, b) => ensureUtcDate(b.created_at).getTime() - ensureUtcDate(a.created_at).getTime() || b.id - a.id,
    )
    if (order === "Oldest") return result.reverse()
    if (order === "Priority") return result.sort((a, b) => rank.indexOf(a.priority) - rank.indexOf(b.priority))
    return result
  }, [rows, upcoming, status, search, order, minute])
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / 8) - 1))
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">{upcoming ? "Upcoming meetings" : "Office hour requests"}</h2>
          <p className="text-xs text-[var(--cc-text-secondary)]">
            {filtered.length} {upcoming ? "scheduled" : filtered.length === 1 ? "request" : "requests"} · Central
            time
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={busy} onClick={refresh}>
          <RefreshCw className={busy ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full @[510px]:basis-44 grow">
          <Search className="absolute top-2.5 left-3 size-4 opacity-60" />
          <Input
            className="h-9 pl-9 rounded-xl"
            type="search"
            aria-label="Search requests"
            placeholder="Student, ID, email or topic"
            value={search}
            onChange={(e) => {
              setPage(0)
              setSearch(e.target.value)
            }}
          />
        </div>
        {!upcoming && (
          <>
            <Choice
              label="Filter by status"
              value={status}
              values={["All statuses", ...statuses]}
              change={(v) => {
                setPage(0)
                setStatus(v)
              }}
            />
            <Choice
              label="Sort requests"
              value={order}
              values={["Newest", "Oldest", "Priority"]}
              change={(v) => {
                setPage(0)
                setOrder(v)
              }}
            />
          </>
        )}
        <FacultyViewOrganizer moduleId="office-hours" viewMode={mode} onViewModeChange={setMode} />{" "}
      </div>
      {failed && <p role="alert">Couldn’t refresh requests. Try Refresh again.</p>}
      {!filtered.length ? (
        <div role="status" className="rounded-2xl border border-[var(--border)] px-4 py-14 text-center">
          <Inbox className="mx-auto mb-3 text-primary" />
          {busy ? (
            "Loading requests…"
          ) : failed ? (
            "Requests unavailable"
          ) : search || status !== "All statuses" ? (
            <>
              No matches.{" "}
              <Button
                variant="link"
                onClick={() => {
                  setSearch("")
                  setStatus("All statuses")
                  setPage(0)
                }}
              >
                Clear filters
              </Button>
            </>
          ) : upcoming ? (
            "No upcoming meetings"
          ) : (
            "No requests for this section"
          )}
        </div>
      ) : (
        <div
          className={
            grid
              ? "grid grid-cols-1 @[680px]:grid-cols-2 gap-3"
              : "rounded-2xl border border-[var(--border)] overflow-hidden"
          }
        >
          {filtered.slice(current * 8, current * 8 + 8).map((r) => (
            <button
              key={r.id}
              onClick={() => setId(r.id)}
              className={
                "flex min-w-0 w-full gap-3 p-4 items-center text-left border-[var(--border)] hover:bg-[var(--sidebar-accent)] focus-visible:outline-offset-[-3px] " +
                (grid ? "rounded-2xl border flex-wrap" : "border-b last:border-0")
              }
            >
              <span className="hidden @[440px]:grid place-items-center rounded-xl size-10 shrink-0 bg-primary/10 text-primary font-semibold">
                {r.full_name
                  ?.split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span className={grid ? "min-w-0 flex-1 basis-3/4 space-y-2" : "min-w-0 flex-1 space-y-1"}>
                <span className="flex flex-wrap items-center gap-2">
                  <strong className="break-words min-w-0">{r.full_name}</strong>
                  <span className="text-xs opacity-75">{r.student_code}</span>
                  {["high", "urgent"].includes(r.priority) && (
                    <span className="text-xs font-medium capitalize text-amber-800 dark:text-amber-300">
                      {r.priority}
                    </span>
                  )}
                </span>
                <span className={grid ? "line-clamp-2 break-words" : "block truncate"}>{r.topic}</span>
                <span className="flex flex-wrap items-center gap-1 text-xs text-[var(--cc-text-secondary)]">
                  {r.status === "scheduled" && r.scheduled_date
                    ? formatCentralDateTime(r.scheduled_date)
                    : "Requested " + formatCentralDateTime(r.created_at, "MMM d, yyyy")}
                  {r.attachment_count > 0 && (
                    <>
                      <Paperclip className="ml-2 size-3" />
                      {r.attachment_count}
                    </>
                  )}
                </span>
              </span>
              <span
                className={
                  "rounded-full px-2 py-1 text-xs font-medium capitalize " +
                  (r.status === "pending"
                    ? "bg-amber-500/10 text-amber-800 dark:text-amber-300"
                    : r.status === "scheduled"
                      ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                      : "bg-primary/10 text-primary")
                }
              >
                {r.status}
              </span>
              <ChevronRight className="ml-auto size-4 opacity-60 shrink-0" />
            </button>
          ))}
        </div>
      )}
      <Pager page={current} count={filtered.length} change={setPage} />
      {id > 0 && <Detail id={id} close={() => setId(0)} />}
    </div>
  )
}
