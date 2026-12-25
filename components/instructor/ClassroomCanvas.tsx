"use client"
import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { Download, Eye } from "lucide-react"
import {
  CANVAS_EXTRA_EXPORT_CLASSROOM_ID,
  CANVAS_EXTRA_EXPORT_ATTENDANCE_ID,
} from "@/lib/canvas-extra-export-columns"
import { canvasMatrixToCsv } from "@/lib/canvas-gradebook-export"
import { instructorApiFetch } from "@/lib/instructor-api-headers"

export default function ClassroomCanvas({
  section,
  sessions,
  change,
  attendance = false,
}: {
  section: string
  attendance?: boolean
  sessions: string[]
  change: (v: string) => void
}) {
  const [rows, setRows] = useState<string[][] | null>(null)
  const [mapping, setMapping] = useState("")
  const unmapped = rows?.slice(2).filter((row) => !row[4]?.trim()).length ?? 0
  const sectionName = mapping.trim()
  const needsMapping = unmapped > 0 && (!sectionName || /^[=+@-]|[\r\n]/.test(sectionName))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [page, setPage] = useState(0)
  const ref = useRef<AbortController | null>(null)
  useEffect(() => () => ref.current?.abort(), [])
  async function preview() {
    const controller = new AbortController()
    ref.current = controller
    setBusy(true)
    setRows(null)
    setPage(0)
    setError("")
    try {
      const res = await instructorApiFetch("/api/export/canvas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          sectionFilter: section,
          assignmentIds: [attendance ? CANVAS_EXTRA_EXPORT_ATTENDANCE_ID : CANVAS_EXTRA_EXPORT_CLASSROOM_ID],
          preview: true,
          missingScoreDisplay: "blank",
        }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
      })
      const data = await res.json()
      if (!res.ok || data.assignmentColumnCount !== 1 || !Array.isArray(data.rows) || data.rows.length < 2)
        throw Error(data.error || "Could not verify the Canvas gradebook columns.")
      if (!controller.signal.aborted) setRows(data.rows)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cannot load grade preview.")
    } finally {
      setBusy(false)
    }
  }
  function download() {
    if (!rows || needsMapping) return
    const link = document.createElement("a")
    link.href = URL.createObjectURL(
      new Blob(
        [
          canvasMatrixToCsv(
            rows.map((r, i) => (i < 2 || r[4]?.trim() ? r : r.map((value, j) => (j === 4 ? sectionName : value)))),
          ),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
    )
    link.download = (attendance ? "attendance-" : "classroom-") + section + ".csv"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <section className="space-y-4 text-sm">
      <div>
        <h2 className="text-lg font-semibold">eCourses gradebook</h2>
        <p className="mt-1 text-[var(--cc-text-muted)]">
          {attendance
            ? "Preview attendance percentages, including gradebook overrides."
            : "Preview approved classroom points as a percentage of the course cap."}{" "}
          Download the reviewed CSV for import into Canvas. No grades are posted automatically.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          disabled={busy}
          value={section === "all" ? "" : section}
          onValueChange={(v) => {
            setRows(null)
            setError("")
            setMapping("")
            change(v)
          }}
        >
          <SelectTrigger aria-label="Canvas section" className="w-48 max-w-full">
            <SelectValue placeholder="Choose section" />
          </SelectTrigger>
          <SelectContent>
            {Array.from(new Set([...sessions, section]))
              .filter((s) => s !== "all")
              .map((s) => (
                <SelectItem value={s} key={s}>
                  {s}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <Button disabled={busy || section === "all"} onClick={preview}>
          <Eye className="size-4" />
          {busy ? "Loading grades…" : rows ? "Refresh preview" : "Preview grades"}
        </Button>
        <Button variant="outline" disabled={!rows || rows.length <= 2 || needsMapping} onClick={download}>
          <Download className="size-4" />
          Download CSV
        </Button>
      </div>
      {unmapped > 0 && (
        <div className="rounded-xl border border-amber-500/30 p-3 space-y-2">
          <label htmlFor="canvasSection" className="block font-medium">
            Canvas section name
          </label>
          <p>
            {unmapped} rows have no Canvas section. Enter the exact section name from the Canvas gradebook to fill
            only these blank cells in this CSV.
          </p>
          <input
            id="canvasSection"
            className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 w-full"
            value={mapping}
            onChange={(e) => setMapping(e.target.value)}
          />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {rows &&
        (rows.length === 2 ? (
          <p>No students matched this section and Canvas roster.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <strong>
                {rows.length - 2} students · {section}
              </strong>
              <span>{attendance ? "Attendance" : "Classroom points"} · 100 possible</span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
              <table className="w-full text-left">
                <thead className="bg-[var(--muted)]">
                  <tr>
                    {["Student", "Canvas section", "Score (%)"].map((label) => (
                      <th className="p-3 font-medium" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(2 + page * 10, 12 + page * 10).map((row, i) => (
                    <tr key={i} className="border-t border-[var(--border)]">
                      <td className="p-3">{row[0]}</td>
                      <td className="p-3">{row[4]?.trim() || sectionName || "Missing section"}</td>
                      <td className="p-3 tabular-nums">{row[5] || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between">
              <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              Page {page + 1} of {Math.ceil((rows.length - 2) / 10)}
              <Button variant="outline" disabled={12 + page * 10 >= rows.length} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          </>
        ))}
    </section>
  )
}
