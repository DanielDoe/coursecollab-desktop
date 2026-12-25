"use client"

import { useQueryClient } from "@tanstack/react-query"
import { refreshFacultyOfferings } from "@/lib/data/faculty-offerings"

import Image from "next/image"
import { useEffect, useMemo, useState } from "react"
import { CheckCircle2, ExternalLink, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ECOURSES_IMPORT_LIMIT, ECOURSES_SETTINGS_URL, ECOURSES_TOKEN_PURPOSE } from "@/lib/canvas/ecourses-public"
import { cn } from "@/lib/utils"

export type EcoursesConnectionView = {
  connected: boolean
  canvasUserName: string | null
  expiresOn: string | null
  tokenLast4: string | null
  promptDismissed: boolean
}

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

function localDay(offsetDays: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

function formatDay(value: string | null): string {
  if (!value) return ""
  const [year, month, day] = value.split("-")
  if (!year || !month || !day) return value
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

export function EcoursesConnectPanel({
  role,
  fetchImpl,
  onConnected,
}: {
  role: "instructor" | "student"
  fetchImpl: FetchImpl
  onConnected?: () => void
}) {
  const client = useQueryClient()
  const endpoint = role === "instructor" ? "/api/instructor/canvas/connection" : "/api/student/canvas/connection"
  const [status, setStatus] = useState<EcoursesConnectionView | null>(null)
  const [token, setToken] = useState("")
  const [expiresOn, setExpiresOn] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [courses, setCourses] = useState<
    { canvasCourseId: number; name: string; termName: string; studentCount: number; alreadyLinked: boolean }[]
  >([])
  const [selected, setSelected] = useState<number[]>([])
  const [importNote, setImportNote] = useState<string | null>(null)
  const minDay = useMemo(() => localDay(0), [])

  useEffect(() => {
    let cancelled = false
    void fetchImpl(endpoint)
      .then(async (response) => {
        if (!response.ok) throw new Error("Connection unavailable")
        const body = (await response.json()) as EcoursesConnectionView
        if (!cancelled) setStatus(body)
        if (!cancelled && role === "instructor" && body.connected) {
          const list = await fetchImpl("/api/instructor/canvas/courses")
          if (!list.ok && !cancelled) setError("Could not load courses. Check your eCourses connection.")
          if (list.ok) {
            const payload = (await list.json()) as { courses: typeof courses }
            if (!cancelled) setCourses(payload.courses ?? [])
          }
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load the eCourses connection.")
      })
    return () => {
      cancelled = true
    }
  }, [endpoint, fetchImpl, role])

  async function connect() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, expiresOn }),
      })
      const body = (await response.json().catch(() => ({}))) as EcoursesConnectionView & { error?: string }
      if (!response.ok) {
        setError(body.error || "Could not connect eCourses.")
        return
      }
      setStatus(body)
      setToken("")
      onConnected?.()
      if (role === "instructor") {
        const list = await fetchImpl("/api/instructor/canvas/courses")
        if (list.ok) {
          const payload = (await list.json()) as { courses: typeof courses }
          setCourses(payload.courses ?? [])
        }
      }
    } catch {
      setError("Could not connect eCourses.")
    } finally {
      setBusy(false)
    }
  }

  async function disconnect() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetchImpl(endpoint, { method: "DELETE" })
      const body = (await response.json().catch(() => ({}))) as EcoursesConnectionView & { error?: string }
      if (!response.ok) {
        setError(body.error || "Could not disconnect eCourses.")
        return
      }
      setStatus(body)
      setCourses([])
      setSelected([])
    } catch {
      setError("Could not disconnect eCourses.")
    } finally {
      setBusy(false)
    }
  }

  async function importSelected() {
    if (selected.length === 0) return
    setBusy(true)
    setError(null)
    setImportNote(null)
    try {
      const response = await fetchImpl("/api/instructor/canvas/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canvasCourseIds: selected }),
      })
      const body = (await response.json()) as {
        error?: string
        imported?: {
          canvasCourseId: number
          name: string
          studentsAdded: number
          syllabus: string
          announcements: number
        }[]
      }
      if (!response.ok) {
        setError(body.error || "Could not set up the courses.")
        return
      }
      refreshFacultyOfferings(client)
      const lines = (body.imported ?? []).map(
        (row) =>
          `${row.name}: ${row.studentsAdded} new students, syllabus ${row.syllabus}, ${row.announcements} announcements.`,
      )
      setImportNote(lines.join(" ") || "Those courses are already set up.")
      const saved = new Set(body.imported?.map((row) => row.canvasCourseId))
      const remaining = selected.filter((id) => !saved.has(id))
      setSelected(remaining)
      if (remaining.length) setError("Some courses were not saved. Review the remaining selection.")
      setCourses((current) =>
        current.map((course) => (saved.has(course.canvasCourseId) ? { ...course, alreadyLinked: true } : course)),
      )
    } catch {
      setError("Could not set up the courses.")
    } finally {
      setBusy(false)
    }
  }

  const terms = Array.from(new Set(courses.map((course) => course.termName)))

  const lead =
    role === "instructor"
      ? "A personal token can import a course you teach. It does not authorize Prairie View A&M’s institutional connection, and that connection stays off until CITE authorizes it. It does not change the posted grade."
      : "A personal token can match you to the course. It does not authorize the university connection. Posted grades are not changed."

  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-[var(--cc-text-muted)]">{lead}</p>

      {status?.connected ? (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-medium text-[var(--cc-text)]">
                Personal token for {status.canvasUserName}
              </p>
              <p className="text-xs text-[var(--cc-text-muted)]">
                This does not satisfy the university authorization requirement. Token ending {status.tokenLast4}.{" "}
                {status.expiresOn
                  ? `Renew it before ${formatDay(status.expiresOn)}.`
                  : "This token does not expire."}
              </p>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void disconnect()}>
            Disconnect
          </Button>
        </div>
      ) : null}

      {role === "instructor" && status?.connected ? (
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[var(--cc-text)]">Set up a course from eCourses</p>
            <p className="text-xs leading-relaxed text-[var(--cc-text-muted)]">
              Choose a term and course. CourseCollab creates the section, adds students who are not already here,
              and brings in the syllabus text and the syllabus PDF. Announcements are copied only for a new
              section. Existing grades are not changed.
            </p>
          </div>
          {courses.length === 0 ? (
            <p className="text-sm text-[var(--cc-text-muted)]">
              No teaching courses were returned for this token.
            </p>
          ) : (
            terms.map((term) => (
              <div key={term} className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-[var(--cc-text-muted)]">{term}</p>
                {courses
                  .filter((course) => course.termName === term)
                  .map((course) => (
                    <label
                      key={course.canvasCourseId}
                      className="flex items-start gap-2 text-sm text-[var(--cc-text)]"
                    >
                      <input
                        type="checkbox"
                        className="mt-1"
                        disabled={
                          busy ||
                          (selected.length >= ECOURSES_IMPORT_LIMIT && !selected.includes(course.canvasCourseId))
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
                      <span>
                        {course.name}
                        <span className="block text-xs text-[var(--cc-text-muted)]">
                          {course.studentCount} students
                          {course.alreadyLinked ? " · already in CourseCollab" : ""}
                        </span>
                      </span>
                    </label>
                  ))}
              </div>
            ))
          )}
          <p className="text-xs">
            {selected.length} of {ECOURSES_IMPORT_LIMIT} selected
          </p>
          <Button type="button" disabled={busy || selected.length === 0} onClick={() => void importSelected()}>
            {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            Set up selected courses
          </Button>
          {importNote ? <p className="text-sm text-[var(--cc-text)]">{importNote}</p> : null}
        </div>
      ) : null}

      <details className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/40 p-4">
        <summary className="cursor-pointer text-sm font-semibold">How to get an eCourses access token</summary>
      <ol className="mt-4 space-y-4 text-sm leading-relaxed text-[var(--cc-text)]">
        <li>
          <span className="font-medium">1. Open your eCourses settings.</span> Sign in, then open Account and
          choose Settings. Or open{" "}
          <a
            href={ECOURSES_SETTINGS_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[var(--cc-accent)] underline-offset-2 hover:underline"
          >
            eCourses settings
            <ExternalLink className="size-3.5" />
          </a>
          .
        </li>
        <li>
          <span className="font-medium">2. Scroll to Approved Integrations</span> and click + New Access Token.
          <Image width={480} height={180} unoptimized
            src="/ecourses-connect/new-access-token-button.png"
            alt="Purple New Access Token button on the eCourses Settings page"
            className="mt-2 h-16 w-auto rounded-lg border border-[var(--border)] bg-white"
          />
        </li>
        <li>
          <span className="font-medium">3. Fill in the form.</span> Purpose: {ECOURSES_TOKEN_PURPOSE}. Leave the
          expiration date and time empty so the token does not expire. The apps already in this list show Expires:
          never. If eCourses will not generate the token until those fields are filled, use the latest date it
          accepts and enter that same date below. Click Generate Token, then copy the token. eCourses shows it only
          once.
          <Image width={1520} height={900} unoptimized
            src="/ecourses-connect/new-access-token-dialog.png"
            alt="eCourses New Access Token dialog with Purpose, expiration date, expiration time, and Generate Token"
            className="mt-2 h-auto w-full max-w-xl rounded-lg border border-[var(--border)] bg-white"
          />
        </li>
        <li>
          <span className="font-medium">4. Paste it here</span> with the same expiration date, then choose Connect.
        </li>
      </ol>
      </details>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2 [&_input]:h-11 [&_input]:min-w-0">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ecourses-token">Access token</Label>
          <Input
            id="ecourses-token"
            type="password"
            autoComplete="off"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Paste the token from eCourses"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ecourses-expires">Expiration date</Label>
          <Input
            id="ecourses-expires"
            type="date"
            min={minDay}
            value={expiresOn}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
          <p className="text-xs text-[var(--cc-text-muted)]">Leave this blank when the token does not expire.</p>
        </div>
      </div>

      {expiresOn && expiresOn < minDay && <p role="alert" className="text-sm text-red-700 dark:text-red-300">Choose today or a later expiration date.</p>}
      {error ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}

      <Button type="button" className="h-11 rounded-xl" disabled={busy || token.trim().length < 20 || (!!expiresOn && expiresOn < minDay)} onClick={() => void connect()}>
        {busy ? <Loader2 className={cn("mr-2 size-4 animate-spin")} /> : null}
        {status?.connected ? "Replace token" : "Connect eCourses"}
      </Button>
    </div>
  )
}
