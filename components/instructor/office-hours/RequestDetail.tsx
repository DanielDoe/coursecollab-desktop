"use client"
import { useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { detailQuery, officeScope, type Appointment } from "@/lib/data/faculty-office-hours"
import { notifyInstructorCalendarChanged } from "@/lib/calendar/instructor-calendar-events"
import { formatCentralDateTime, scheduleInstant } from "@/lib/timezone"
import { safeMeetingLink } from "@/lib/office-hours-validation"
import { Choice, statuses } from "./OfficeControls"
const wall = (d: string) => formatCentralDateTime(d, "yyyy-MM-dd'T'HH:mm")
export default function Detail({ id, close }: { id: number; close: () => void }) {
  const q = useQuery(detailQuery(id))
  const r = q.data?.requests[0]
  const [busy, setBusy] = useState(false)
  return (
    <Sheet
      open
      onOpenChange={(v) => {
        if (!v && !busy) close()
      }}
    >
      <SheetContent className="flex flex-col w-full sm:max-w-xl p-5 gap-3 text-sm text-[var(--cc-text)]">
        <SheetTitle>Request details</SheetTitle>
        <SheetDescription className="break-words">
          {r ? [r.full_name, r.student_code, r.email].filter(Boolean).join(" · ") : "Office hours"}
        </SheetDescription>
        {q.isError ? (
          <Button onClick={() => void q.refetch()}>Retry loading request</Button>
        ) : !r || q.isFetching ? (
          <p role="status">Loading…</p>
        ) : (
          <Editor initial={r} close={close} busy={busy} setBusy={setBusy} />
        )}
      </SheetContent>
    </Sheet>
  )
}
function Editor({
  initial,
  close,
  busy,
  setBusy,
}: {
  initial: Appointment
  close: () => void
  busy: boolean
  setBusy: (v: boolean) => void
}) {
  const [r] = useState(initial)
  const client = useQueryClient(),
    { toast } = useToast(),
    lock = useRef(false)
  const original = r.scheduled_date ? wall(r.scheduled_date) : ""
  const [status, setStatus] = useState(r.status),
    [priority, setPriority] = useState(r.priority),
    [date, setDate] = useState(original)
  const [error, setError] = useState(""),
    [review, setReview] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  async function submit() {
    if (lock.current || !form.current) return
    setError("")
    const fields = Object.fromEntries(new FormData(form.current))
    const link = String(fields.meetingLink ?? "").trim()
    if (link && !safeMeetingLink(link)) return setError("Enter a valid HTTP or HTTPS meeting link.")
    if (!String(fields.topic ?? "").trim()) return setError("Enter a topic.")
    if (status === "scheduled" && !date) return setError("Choose a meeting time.")
    try {
      if (date !== original && date) scheduleInstant(date, "open")
    } catch {
      return setError("Check the Central date and time, including daylight saving time.")
    }
    if (!review) return setReview(true)
    lock.current = true
    setBusy(true)
    try {
      const res = await instructorApiFetch("/api/instructor/office-hours/" + r.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          meetingLink: link,
          priority,
          status,
          revision: r.revision,
          scheduledDate: date === original ? undefined : date || null,
        }),
      })
      const data = await res.json()
      if (res.status === 409) {
        toast({ title: data.error, variant: "destructive" })
        close()
        void client.invalidateQueries({ queryKey: officeScope() })
        return
      }
      if (!res.ok) throw Error(data.error || "Could not update request.")
      close()
      void client.invalidateQueries({ queryKey: officeScope() })
      void client.invalidateQueries({ queryKey: ["faculty-calendar"] })
      notifyInstructorCalendarChanged()
      toast({ title: data.notified ? "Saved and student notified" : "Saved. Student notification failed." })
    } catch (e) {
      setReview(false)
      setError(e instanceof Error ? e.message : "Could not update request.")
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <form
      ref={form}
      className="flex flex-col flex-1 min-h-0 gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div hidden={review} className="overflow-y-auto min-h-0 space-y-4 p-1">
        <div className="grid grid-cols-2 gap-3">
          <div>
            Status
            <Choice label="Request status" value={status} values={statuses} change={setStatus} />
          </div>
          <div>
            Priority
            <Choice
              label="Priority"
              value={priority}
              values={["low", "medium", "high", "urgent"]}
              change={setPriority}
            />
          </div>
        </div>
        <label className="block">
          Topic
          <Input name="topic" required maxLength={255} defaultValue={r.topic} />
        </label>
        <label className="block">
          Area of concern
          <Input name="areaOfConcern" maxLength={255} defaultValue={r.area_of_concern ?? ""} />
        </label>
        <label className="block">
          Description
          <Textarea name="description" defaultValue={r.description ?? ""} />
        </label>
        {r.attachments.map((a, i) => (
          <details key={i} className="rounded-xl border border-[var(--border)] p-3">
            <summary className="cursor-pointer break-words">{a.file_name || "Attachment " + (i + 1)}</summary>
            <pre className="overflow-auto text-xs max-h-56 mt-2">{a.content || "No content"}</pre>
          </details>
        ))}
        {r.preferredDates.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <p className="w-full">Choose a preferred time</p>
            {r.preferredDates.map((d, i) => (
              <Button
                type="button"
                key={i}
                variant="outline"
                size="sm"
                onClick={() => {
                  setDate(wall(d))
                  setStatus("scheduled")
                }}
              >
                {formatCentralDateTime(d)}
              </Button>
            ))}
          </div>
        )}
        <label className="block">
          Meeting time (Central)
          <Input
            type="datetime-local"
            required={status === "scheduled"}
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              if (e.target.value) setStatus("scheduled")
            }}
          />
        </label>
        <label className="block">
          Location
          <Input name="meetingVenue" defaultValue={r.meeting_venue ?? ""} />
        </label>
        <label className="block">
          Meeting link
          <Input type="url" name="meetingLink" defaultValue={r.meeting_link ?? ""} />
        </label>
        <label className="block">
          Note to student
          <Textarea name="instructorNotes" defaultValue={r.instructor_notes ?? ""} />
        </label>
      </div>
      {review && (
        <div className="rounded-xl border border-[var(--border)] p-4 space-y-2">
          <h3 className="font-semibold">Update {r.full_name}’s request?</h3>
          <p className="capitalize">
            {r.status} → {status} · {priority} priority
          </p>
          {date && (
            <p>{formatCentralDateTime(date === original ? r.scheduled_date! : scheduleInstant(date, "open")!)}</p>
          )}
          <p>Saving sends an in-app notification to the student.</p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          disabled={busy}
          variant="outline"
          onClick={() => (review ? setReview(false) : close())}
        >
          {review ? "Back" : "Cancel"}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : review ? "Save and notify" : "Review changes"}
        </Button>
      </div>
    </form>
  )
}
