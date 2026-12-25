"use client"
import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import * as Tabs from "@radix-ui/react-tabs"
import { AssessmentPillTabs } from "@/components/assessment-pill-tabs"
import { RefreshCw } from "lucide-react"

type Destination = { canvasCourseId: number; sessionId: number; label: string; section: string }
type Options = { dest: Destination; items: { id: number; title: string }[] }
type Preview = {
  assignment: string
  version: string
  count: number
  rows: { name: string; pct: number | null; previous: number | null; status: string }[]
}
type Settings = { auto: boolean; dates: boolean }
const defaults = { auto: false, dates: false }
function identity() {
  const h = buildInstructorApiHeaders()
  return [
    "cc.canvas.assignment.v1",
    h["x-instructor-id"],
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
  ].join(":")
}
async function post<T>(action: string, body: object = {}): Promise<T> {
  const res = await instructorApiFetch("/api/instructor/canvas/assessment-sync", {
    method: "POST",
    headers: buildInstructorApiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ action, ...body }),
  })
  const data = await res.json()
  if (!res.ok) throw Error(data.error || "Check your Canvas connection.")
  return data
}
function useDestination(enabled: boolean) {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const key = identity()
  const options = useQuery({
    queryKey: ["canvas-assessment-options", courseScopeVersion, key],
    enabled,
    queryFn: () => post<Options>("options"),
    retry: false,
    staleTime: 30000,
    meta: { persist: false },
  })
  return { key, options }
}
function read(key: string): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "{}")
    return { auto: v.auto === true, dates: v.dates === true }
  } catch {
    return defaults
  }
}
function destination(d: Destination) {
  return { session: d.sessionId, course: d.canvasCourseId }
}
export function useCanvasCreation(review: boolean) {
  const key = identity()
  const [choice, set] = useState<{ key: string; enabled: boolean } | null>(null)
  const settings = read(key)
  const enabled = choice?.key === key ? choice.enabled : settings.auto
  const { options } = useDestination(review && enabled)
  const dest = options.data?.dest
  return {
    control: (
      <div className="mb-3 rounded-xl border border-[var(--border)] p-3 text-sm">
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" checked={enabled} onChange={(e) => set({ key, enabled: e.target.checked })} />
          Also create an unpublished eCourses assignment
        </label>
        <p className="mt-1 text-xs">
          {enabled
            ? options.error?.message ||
              (dest
                ? dest.label + " · 100 points" + (settings.dates ? " · Copy closing date" : "")
                : "Checking destination…")
            : "You can sync later in Manage Results → eCourses Canvas."}
        </p>
      </div>
    ),
    ready: !enabled || !!dest,
    async after(quiz: number) {
      if (!enabled) return ""
      if (!dest || identity() !== key) return "Section changed. Sync later in Manage Results."
      try {
        return (await post<{ message: string }>("create", { ...destination(dest), quiz, dates: settings.dates }))
          .message
      } catch (e) {
        return "Canvas incomplete. " + (e instanceof Error ? e.message : "Retry from Manage Results.")
      }
    },
  }
}
export function CanvasSync({ children }: { children: React.ReactNode }) {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return <SyncPanel key={courseScopeVersion}>{children}</SyncPanel>
}
function SyncPanel({ children }: { children: React.ReactNode }) {
  const [tab, setTab] = useState("sync")
  const [opened, setOpened] = useState(false)

  const { key, options } = useDestination(true)
  const [settings, setSettings] = useState(defaults)
  useEffect(() => setSettings(read(key)), [key])
  const [quiz, setQuiz] = useState("")
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [overwrite, setOverwrite] = useState(false)
  const dest = options.data?.dest
  async function run(action: "create" | "preview" | "send") {
    if (!dest || busy || !quiz) return
    setBusy(true)
    setMessage("")
    setPreview(null)
    try {
      const body = {
        ...destination(dest),
        quiz: Number(quiz),
        dates: settings.dates,
        overwrite,
        version: preview?.version,
      }
      if (action === "preview") setPreview(await post<Preview>(action, body))
      else setMessage((await post<{ message: string }>(action, body)).message)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Check Canvas and refresh.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <Tabs.Root
      className="min-w-0 space-y-4 text-sm"
      value={tab}
      onValueChange={(v) => {
        setTab(v)
        if (v === "csv") setOpened(true)
      }}
    >
      <AssessmentPillTabs
        label="Canvas tools"
        active={tab}
        options={[
          { value: "sync", label: "Direct sync" },
          { value: "csv", label: "CSV export" },
          { value: "settings", label: "Settings" },
        ]}
      />
      <Tabs.Content value="csv" forceMount hidden={tab !== "csv"}>
        {opened && children}
      </Tabs.Content>
      <Tabs.Content value="settings" className="space-y-4">
        <SyncDefaults section={dest?.section} change={setSettings} />
      </Tabs.Content>
      <Tabs.Content value="sync" className="min-w-0 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">Sync grades</h2>
            {dest && (
              <p className="mt-1 break-words text-xs text-[#475569] dark:text-[#cbd5e1]">
                {dest.label} · #{dest.canvasCourseId}
              </p>
            )}
          </div>
          <Button
            variant="outline"
            size="icon"
            className="size-9 shrink-0 rounded-xl"
            aria-label="Reload Canvas course"
            title="Reload Canvas course"
            disabled={busy || options.isFetching}
            onClick={() => {
              setMessage("")
              setPreview(null)
              void options.refetch()
            }}
          >
            <RefreshCw className={options.isFetching ? "size-4 animate-spin" : "size-4"} />
          </Button>
        </div>
        {options.isPending ? (
          <p>Checking teaching course…</p>
        ) : options.error ? (
          <p role="alert">{options.error.message}</p>
        ) : (
          dest && (
            <>
              <div className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
                <label className="block font-medium" htmlFor="sync-assessment">
                  Assessment
                </label>
                <Select
                  value={quiz}
                  disabled={busy || options.isFetching}
                  onValueChange={(v) => {
                    setQuiz(v)
                    setMessage("")
                    setOverwrite(false)
                    setPreview(null)
                  }}
                >
                  <SelectTrigger
                    id="sync-assessment"
                    aria-label="Assessment to sync"
                    className="w-full min-w-0 rounded-xl"
                  >
                    <SelectValue placeholder="Choose an assessment" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.data.items.map((q) => (
                      <SelectItem key={q.id} value={String(q.id)}>
                        {q.title} · #{q.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!options.data.items.length && <p>No assessments in this section.</p>}
                {quiz && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy || options.isFetching}
                        onClick={() => run("create")}
                      >
                        Create if missing
                      </Button>
                      <Button disabled={busy || options.isFetching} size="sm" onClick={() => run("preview")}>
                        Preview grades
                      </Button>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#cbd5e1]">
                      Only finalized grades sync to published assignments. Missing results and test accounts are
                      skipped.
                    </p>
                    <label className="block text-xs">
                      <input
                        disabled={busy}
                        type="checkbox"
                        checked={overwrite}
                        onChange={(e) => {
                          setOverwrite(e.target.checked)
                          setPreview(null)
                          setMessage("")
                        }}
                      />{" "}
                      Allow replacing existing grades for this upload
                    </label>
                  </>
                )}
              </div>
            </>
          )
        )}
        {busy && <p role="status">Checking Canvas…</p>}
        {message && (
          <p role="status" className="font-medium">
            {message}
          </p>
        )}
        {preview && (
          <div className="space-y-3">
            <p className="font-semibold">
              {preview.assignment} · {preview.count} ready
            </p>
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Canvas</th>
                    <th>Final %</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r, i) => (
                    <tr key={i} className="border-t border-[var(--border)]">
                      <td className="py-2">{r.name}</td>
                      <td>{r.previous ?? "—"}</td>
                      <td>{r.pct ?? "—"}</td>
                      <td>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button disabled={!preview.count || busy || options.isFetching} onClick={() => run("send")}>
              Send {preview.count} grades to Canvas
            </Button>
          </div>
        )}
      </Tabs.Content>
    </Tabs.Root>
  )
}

function SyncDefaults({ section, change }: { section?: string; change?: (s: Settings) => void }) {
  const key = identity()
  const [settings, setSettings] = useState(() => read(key))
  const [settingsError, setSettingsError] = useState("")
  function configure(next: Settings) {
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setSettingsError("")
      setSettings(next)
      change?.(next)
    } catch {
      setSettingsError("Could not save preferences on this device.")
    }
  }
  return (
    <div className="space-y-3">
      <h2 className="text-base font-semibold">Sync settings</h2>
      <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
        {(
          [
            {
              id: "auto",
              title: "Create in Canvas by default",
              hint: "Preselect the Canvas option when creating an assessment.",
            },
            {
              id: "dates",
              title: "Copy due dates",
              hint: "Use the assessment closing time as the Canvas due date.",
            },
          ] as const
        ).map((x) => (
          <label key={x.id} className="flex cursor-pointer items-center justify-between gap-4 p-4">
            <span>
              <span className="block font-medium">{x.title}</span>
              <span className="text-xs text-[#475569] dark:text-[#cbd5e1]">{x.hint}</span>
            </span>
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-[var(--cc-accent)]"
              checked={settings[x.id]}
              onChange={(e) => configure({ ...settings, [x.id]: e.target.checked })}
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-[#475569] dark:text-[#cbd5e1]">
        Saved on this device for {section || "this section"}. New assignments are unpublished and worth 100 points.
        Questions stay in CourseCollab.
      </p>
      {settingsError && <p role="alert">{settingsError}</p>}
    </div>
  )
}

export function CourseCanvasSettings() {
  const { basePath } = useInstructorDashboardV2()
  const { options, key } = useDestination(true)
  const dest = options.data?.dest
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Assessment destination</h3>
          <Button variant="outline" disabled={options.isFetching} onClick={() => void options.refetch()}>
            <RefreshCw className={options.isFetching ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>
        {options.isLoading ? (
          <p role="status">Checking eCourses…</p>
        ) : options.error ? (
          <p role="alert">{options.error.message}</p>
        ) : dest ? (
          <p className="break-words">{dest.label}</p>
        ) : null}
        <div className="flex flex-wrap gap-4 font-medium text-[var(--cc-accent-dark)] underline underline-offset-4">
          <a href={basePath + "/settings?section=ecourses"}>Manage connection</a>
          <a href={basePath + "/administration/my-courses"}>My Courses</a>
        </div>
      </div>
      <SyncDefaults key={key} section={dest?.section} />
    </div>
  )
}
