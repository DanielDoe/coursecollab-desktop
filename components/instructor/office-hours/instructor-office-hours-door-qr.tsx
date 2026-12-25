"use client"

import { useEffect, useRef, useState } from "react"
import QRCode from "qrcode"
import { Clock, Copy, Download, Loader2, MapPin, Plus, Printer, QrCode, Save, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { doorQuery } from "@/lib/data/faculty-office-hours"
import { slotIssue } from "@/lib/office-hours-validation"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { PORTAL_CARD, PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"
import { notifyInstructorCalendarChanged } from "@/lib/calendar/instructor-calendar-events"
import type { DoorQrCourseHours, InstructorDoorQrBundle } from "@/lib/office-hours-public-profile"

const DAY_OPTIONS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
]

type EditableCourse = Omit<DoorQrCourseHours, "slots"> & {
  slots: { dayOfWeek: number; startTime: string; endTime: string }[]
}

const chrome = facultyEmbedChrome("office-hours")

function paintQr(canvas: HTMLCanvasElement, payload: string, size: number) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  canvas.width = size
  canvas.height = size
  ctx.fillStyle = "#FFFFFF"
  ctx.fillRect(0, 0, size, size)
  QRCode.toCanvas(canvas, payload, {
    width: size,
    margin: 3,
    color: { dark: "#000000", light: "#FFFFFF" },
    errorCorrectionLevel: "H",
  })
}

export function InstructorOfficeHoursDoorQrPanel({ view = "both" }: { view?: "both" | "qr" | "hours" }) {
  const query = useQuery({ ...doorQuery(), refetchOnReconnect: false })
  if (query.isLoading || query.isFetching) return <p role="status">Loading availability…</p>
  if (!query.data || query.isError)
    return (
      <div role="alert">
        {query.error?.message || "Choose a course to view office hours."}{" "}
        <Button variant="outline" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </div>
    )
  return <DoorEditor key={query.dataUpdatedAt} initial={query.data} view={view} />
}
function DoorEditor({ initial: bundle, view }: { initial: InstructorDoorQrBundle; view: string }) {
  const client = useQueryClient()
  const { toast } = useToast()

  const qrCanvasRef = useRef<HTMLCanvasElement>(null)

  const [saving, setSaving] = useState(false)

  const [defaultOfficeLocation, setDefaultOfficeLocation] = useState(
    bundle.defaultOfficeLocation ?? bundle.instructorContact?.officeLocation ?? "",
  )
  const [publicNote, setPublicNote] = useState(bundle.publicNote ?? "")
  const [contactEmail, setContactEmail] = useState(bundle.instructorContact?.email ?? "")
  const [contactPhone, setContactPhone] = useState(bundle.instructorContact?.phone ?? "")
  const [department, setDepartment] = useState(bundle.instructorContact?.department ?? "")
  const [officeBuilding, setOfficeBuilding] = useState(bundle.instructorContact?.officeBuilding ?? "")
  const [officeRoom, setOfficeRoom] = useState(bundle.instructorContact?.officeRoom ?? "")
  const [onDemandSupport, setOnDemandSupport] = useState(bundle.instructorContact?.onDemandSupport ?? "")
  const [additionalMeetingHours, setAdditionalMeetingHours] = useState(
    bundle.instructorContact?.additionalMeetingHours ?? "",
  )
  const [courses, setCourses] = useState<EditableCourse[]>(() =>
    bundle.courses.map((c) => ({
      ...c,
      slots: c.slots.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
    })),
  )

  useEffect(() => {
    if (!bundle?.publicUrl || !qrCanvasRef.current) return
    paintQr(qrCanvasRef.current, bundle.publicUrl, 512)
  }, [bundle?.publicUrl])

  const updateCourse = (offeringKey: string, patch: Partial<EditableCourse>) => {
    setCourses((prev) => prev.map((c) => (c.offeringKey === offeringKey ? { ...c, ...patch } : c)))
  }

  const addSlot = (offeringKey: string) => {
    setCourses((prev) =>
      prev.map((c) =>
        c.offeringKey === offeringKey
          ? { ...c, slots: [...c.slots, { dayOfWeek: 1, startTime: "12:00", endTime: "13:00" }] }
          : c,
      ),
    )
  }

  const removeSlot = (offeringKey: string, index: number) => {
    setCourses((prev) =>
      prev.map((c) =>
        c.offeringKey === offeringKey ? { ...c, slots: c.slots.filter((_, i) => i !== index) } : c,
      ),
    )
  }

  const updateSlot = (offeringKey: string, index: number, field: string, value: number | string) => {
    setCourses((prev) =>
      prev.map((c) =>
        c.offeringKey === offeringKey
          ? {
              ...c,
              slots: c.slots.map((s, i) => (i === index ? { ...s, [field]: value } : s)),
            }
          : c,
      ),
    )
  }

  const handleOpenDoorSign = () => {
    if (!bundle?.slug) return
    const url = `/office-hours/${encodeURIComponent(bundle.slug)}/sign`
    window.open(url, "_blank", "noopener,noreferrer")
  }

  const handlePrintDoorSign = () => {
    if (!bundle?.slug) return
    handleOpenDoorSign()
    toast({
      title: "Door sign opened",
      description: "Use Print / Save PDF on that page when you are ready.",
    })
  }

  const handleCopyLink = async () => {
    if (!bundle?.publicUrl) return
    try {
      await navigator.clipboard.writeText(bundle.publicUrl)
      toast({ title: "Link copied", description: "Permanent door QR link copied to clipboard." })
    } catch {
      toast({ title: "Copy failed", variant: "destructive" })
    }
  }

  const handleDownloadQr = () => {
    const canvas = qrCanvasRef.current
    if (!canvas || !bundle?.slug) return
    const link = document.createElement("a")
    link.download = `office-hours-${bundle.slug}.png`
    link.href = canvas.toDataURL("image/png")
    link.click()
  }

  const handleSave = async () => {
    if (!bundle?.academicTermId) {
      toast({
        title: "Select a semester",
        description: "Pick a course offering for the current semester in the dashboard header first.",
        variant: "destructive",
      })
      return
    }
    const changed = courses.filter((c, i) => {
      const base = bundle.courses[i]
      return (
        c.officeLocation !== base.officeLocation ||
        JSON.stringify(c.slots) !==
          JSON.stringify(
            base.slots.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
          )
      )
    })
    for (const c of changed) {
      const issue = slotIssue(c.slots)
      if (issue) {
        toast({ title: c.sessionCode || c.courseCode, description: issue, variant: "destructive" })
        return
      }
    }
    if (view === "hours" && !changed.length) {
      toast({ title: "No changes to publish" })
      return
    }
    const key = doorQuery().queryKey
    setSaving(true)
    try {
      const res = await instructorApiFetch("/api/instructor/office-hours/door-qr", {
        method: "POST",
        headers: { ...buildInstructorApiHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          academicTermId: bundle.academicTermId,
          universityId: bundle.universityId,
          hoursOnly: view === "hours",
          defaultOfficeLocation,
          publicNote,
          instructorContact: {
            email: contactEmail,
            phone: contactPhone,
            department,
            officeBuilding,
            officeRoom,
            officeLocation: defaultOfficeLocation,
            onDemandSupport,
            additionalMeetingHours,
          },
          courses: changed.map((c) => ({
            courseId: c.courseId,
            sessionId: c.sessionId,
            offeringKey: c.offeringKey,
            officeLocation: c.officeLocation,
            slots: c.slots,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Save failed", description: data.error || "Try again.", variant: "destructive" })
        return
      }
      client.setQueryData(key, data)
      void client.invalidateQueries({
        queryKey: [key[0], key[1]],
        predicate: (q) =>
          String(q.queryKey.at(-1)).endsWith("/door-qr") && JSON.stringify(q.queryKey) !== JSON.stringify(key),
      })
      void client.invalidateQueries({ queryKey: ["faculty-calendar"] })
      notifyInstructorCalendarChanged()
      toast({
        title: "Saved",
        description: "Office hours updated on your calendar and subscribe feeds. The door QR link stays the same.",
      })
    } catch {
      toast({ title: "Save failed", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <fieldset disabled={saving} className="@container min-w-0 space-y-4">
      {view !== "hours" && (
        <div className={cn(PORTAL_CARD, "p-4 sm:p-5")}>
          <div className="flex flex-col @[740px]:flex-row gap-5">
            <div className="flex flex-col items-center gap-3 shrink-0 @[740px]:w-60">
              <div className="max-w-full rounded-2xl border border-[var(--border)] bg-white p-3">
                <canvas
                  ref={qrCanvasRef}
                  className="!h-auto !w-44 max-w-full sm:!w-52"
                  aria-label="Office hours QR code"
                />
              </div>
              <div className="grid w-full max-w-sm grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handlePrintDoorSign}>
                  <Printer className="h-4 w-4 mr-1.5" />
                  Print door sign
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleOpenDoorSign}>
                  Preview sign
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleDownloadQr}>
                  <Download className="h-4 w-4 mr-1.5" />
                  Download PNG
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyLink}>
                  <Copy className="h-4 w-4 mr-1.5" />
                  Copy link
                </Button>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-start gap-2">
                <QrCode className={cn("h-5 w-5 mt-0.5 shrink-0", chrome.p.iconText)} />
                <div>
                  <h2 className={cn("text-lg font-semibold", PORTAL_TEXT)}>Permanent door QR</h2>
                  <p className={cn("text-sm mt-1", PORTAL_TEXT_MUTED)}>
                    Print this once. Students scan to see your office hours for the semester they choose — no
                    reprinting when schedules change.
                  </p>
                </div>
              </div>

              {bundle?.academicTermLabel ? (
                <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                  Editing hours for <span className="font-medium">{bundle.academicTermLabel}</span>
                </p>
              ) : null}

              <div className="rounded-xl border border-[var(--border)] bg-[var(--sidebar-accent)]/20 px-3 py-2 space-y-1">
                <p className={cn("text-xs uppercase tracking-wide", PORTAL_TEXT_MUTED)}>
                  Public link (scan target)
                </p>
                <p className={cn("text-sm break-all font-mono mt-0.5", PORTAL_TEXT)}>{bundle?.publicUrl}</p>
                <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                  The QR code points to your public page. Preview uses your saved details.
                </p>
              </div>

              <div className="grid @[740px]:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-email">Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="you@university.edu"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-phone">Phone</Label>
                  <Input
                    id="contact-phone"
                    placeholder="936-261-9980"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 @[740px]:col-span-2">
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    placeholder="Electrical and Computer Engineering"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="office-building">Building</Label>
                  <Input
                    id="office-building"
                    placeholder="Electrical Engineering Building"
                    value={officeBuilding}
                    onChange={(e) => setOfficeBuilding(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="office-room">Room / office number</Label>
                  <Input
                    id="office-room"
                    placeholder="326"
                    value={officeRoom}
                    onChange={(e) => setOfficeRoom(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 @[740px]:col-span-2">
                  <Label htmlFor="default-office">Full location line (optional)</Label>
                  <Input
                    id="default-office"
                    placeholder="Electrical Engineering Building 326; Online by appointment"
                    value={defaultOfficeLocation}
                    onChange={(e) => setDefaultOfficeLocation(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 @[740px]:col-span-2">
                  <Label htmlFor="on-demand">On-demand support note</Label>
                  <Input
                    id="on-demand"
                    placeholder="On-demand requests available through CourseCollab"
                    value={onDemandSupport}
                    onChange={(e) => setOnDemandSupport(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 @[740px]:col-span-2">
                  <Label htmlFor="additional-hours">Graduate student &amp; research meeting hours</Label>
                  <Input
                    id="additional-hours"
                    placeholder="Friday, 9:00 AM – 11:00 AM (research advisees by appointment)"
                    value={additionalMeetingHours}
                    onChange={(e) => setAdditionalMeetingHours(e.target.value)}
                  />
                  <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                    Shown separately on the public page — not listed as course walk-in office hours.
                  </p>
                </div>
                <div className="space-y-1.5 @[740px]:col-span-2">
                  <Label htmlFor="public-note">Note for students (optional)</Label>
                  <Textarea
                    id="public-note"
                    placeholder="Email me to schedule outside these hours."
                    value={publicNote}
                    onChange={(e) => setPublicNote(e.target.value)}
                    rows={2}
                  />
                </div>
              </div>
              <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                Empty contact fields use your published syllabus. Review these details before publishing.
              </p>
            </div>
          </div>
        </div>
      )}
      {view !== "qr" && (
        <div className={cn(PORTAL_CARD, "divide-y divide-[var(--border)]")}>
          <div className="p-4 sm:p-5">
            <h3 className={cn("font-semibold flex items-center gap-2", PORTAL_TEXT)}>
              <Clock className={cn("h-4 w-4", chrome.p.iconText)} />
              Weekly hours · {bundle.academicTermLabel} · Central time
            </h3>
            <p className={cn("text-sm mt-1", PORTAL_TEXT_MUTED)}>
              Set recurring hours for each course you teach this term. All courses appear on your public page.
            </p>
          </div>

          {courses.length === 0 ? (
            <div className={cn("p-4 sm:p-5 text-sm", PORTAL_TEXT_MUTED)}>
              No courses linked to the selected university and semester. Switch offering in the dashboard header.
            </div>
          ) : (
            courses.map((course) => (
              <details key={course.offeringKey} className="p-4 sm:p-5 space-y-3">
                <summary className="cursor-pointer font-medium">
                  <span className={PORTAL_TEXT}>
                    {course.courseCode}
                    {course.sessionCode && course.sessionCode !== course.courseCode
                      ? ` · ${course.sessionCode}`
                      : ""}
                  </span>{" "}
                  · {course.slots.length} {course.slots.length === 1 ? "slot" : "slots"}
                  <span className={cn("block text-sm font-normal", PORTAL_TEXT_MUTED)}>{course.courseTitle}</span>
                  <span className="mt-1 block text-xs font-normal text-primary">
                    {course.slots
                      .map((s) => DAY_OPTIONS[s.dayOfWeek]?.label + " " + s.startTime + " – " + s.endTime)
                      .join(" · ")}
                  </span>
                </summary>
                {course.hoursSource === "syllabus" ? (
                  <p className={cn("text-xs mt-1", PORTAL_TEXT_MUTED)}>
                    Showing hours from this section&apos;s published syllabus. Save here to override on the door QR
                    page.
                  </p>
                ) : null}
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    Location override (optional)
                  </Label>
                  <Input
                    placeholder={defaultOfficeLocation || "Uses default room"}
                    value={course.officeLocation ?? ""}
                    onChange={(e) => updateCourse(course.offeringKey, { officeLocation: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  {course.slots.map((slot, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--sidebar-accent)]/30 p-3"
                    >
                      <Select
                        value={String(slot.dayOfWeek)}
                        onValueChange={(v) => updateSlot(course.offeringKey, i, "dayOfWeek", parseInt(v, 10))}
                      >
                        <SelectTrigger aria-label="Weekday" className="w-[130px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DAY_OPTIONS.map((d) => (
                            <SelectItem key={d.value} value={String(d.value)}>
                              {d.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="time"
                        aria-label="start time"
                        value={slot.startTime}
                        onChange={(e) => updateSlot(course.offeringKey, i, "startTime", e.target.value)}
                        className="w-[120px]"
                      />
                      <span className="text-[var(--cc-text-muted)]">–</span>
                      <Input
                        type="time"
                        aria-label="end time"
                        value={slot.endTime}
                        onChange={(e) => updateSlot(course.offeringKey, i, "endTime", e.target.value)}
                        className="w-[120px]"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label="Remove time slot"
                        onClick={() => removeSlot(course.offeringKey, i)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" onClick={() => addSlot(course.offeringKey)}>
                    <Plus className="h-4 w-4 mr-1.5" />
                    Add time slot
                  </Button>
                </div>
              </details>
            ))
          )}
        </div>
      )}

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving || !bundle.academicTermId} className={chrome.p.cta}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
          Save & publish
        </Button>
      </div>
    </fieldset>
  )
}
