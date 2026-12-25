"use client"

import { CourseDesk, RequestHeading, RequestJump } from "@/components/student/dashboard-v2/CourseDesk"


import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { formatCentralDateTime, scheduleInstant } from "@/lib/timezone"
import { resolveStudentDatabaseId, studentApiFetch } from "@/lib/auth"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useClientScope } from "@/lib/data/scope"
import { officeRequests, type OfficeHoursRequest } from "@/lib/data/office-requests"
import { useState } from "react"
import {
  Loader2,
  Send,
  Calendar,
  Plus,
  Trash2,
  Code2,
  Pencil,
  CheckCircle2,
} from "lucide-react"
import { motion } from "@/components/student/dashboard-v2/light-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { toast } from "@/lib/app-toast"
import { cn } from "@/lib/utils"
import { PORTAL_CTA, PORTAL_OUTLINE_BTN } from "@/lib/appearance/portal-nav-classes"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"

type SnippetAttachment = { contentType: "code"; content: string; fileName: string }

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
]

export default function DashboardV2OfficeHoursPage() {
  const client = useQueryClient()
  const scope = useClientScope()
  const query = useQuery(officeRequests(scope))
  const requests = query.data ?? []
  const loading = query.isLoading
  const loadFailed = query.isError || !scope.userId
  const loadRequests = () => client.invalidateQueries({queryKey:["student-office-hours"]})
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    topic: "",
    areaOfConcern: "",
    description: "",
    priority: "medium" as string,
    preferredDates: [] as string[],
    codeSnippet: "",
  })
  const [preferredDateModalOpen, setPreferredDateModalOpen] = useState(false)
  const [newPreferredDate, setNewPreferredDate] = useState("")
  const [editId, setEditId] = useState<number | null>(null)
  const [editForm, setEditForm] = useState({
    topic: "",
    areaOfConcern: "",
    description: "",
    priority: "medium" as string,
    preferredDates: [] as string[],
    codeSnippet: "",
  })
  const [editNewDate, setEditNewDate] = useState("")
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function validTime(value: string) {
    try {
      const instant = scheduleInstant(value,"open")
      if (instant && Date.parse(instant) > Date.now()) return true
    } catch { /* daylight saving gap */ }
    toast.error("Choose a valid future time in Central Time.")
    return false
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.topic.trim()) {
      toast.error("Topic is required")
      return
    }
    const dbId = resolveStudentDatabaseId()
    if (!dbId) {
      toast.error("Please log in again")
      return
    }
    setSubmitting(true)
    try {
      const attachments: SnippetAttachment[] = []
      if (form.codeSnippet?.trim()) {
        attachments.push({
          contentType: "code",
          content: form.codeSnippet.trim(),
          fileName: "snippet.txt",
        })
      }
      const res = await studentApiFetch("/api/student/office-hours", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: dbId,
          topic: form.topic.trim(),
          areaOfConcern: form.areaOfConcern.trim() || undefined,
          description: form.description.trim() || undefined,
          priority: form.priority,
          preferredDates: form.preferredDates.map(d => scheduleInstant(d,"open")),
          attachments,
        }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast.success("Request submitted", {
          description: "Your office hours request has been sent. Your instructor will review and schedule a time.",
        })
        setForm({ topic: "", areaOfConcern: "", description: "", priority: "medium", preferredDates: [], codeSnippet: "" })
        void loadRequests()
      } else {
        toast.error(data.error || "Failed to submit")
      }
    } catch {
      toast.error("Failed to submit request")
    } finally {
      setSubmitting(false)
    }
  }

  const openEdit = (r: OfficeHoursRequest) => {
    setEditId(r.id)
    setEditForm({
      topic: r.topic || "",
      areaOfConcern: r.area_of_concern || "",
      description: r.description || "",
      priority: r.priority || "medium",
      preferredDates: (r.preferredDates || []).map(d => formatCentralDateTime(d,"yyyy-MM-dd'T'HH:mm")),
      codeSnippet: r.attachments?.[0]?.content || "",
    })
    setEditNewDate("")
  }

  const handleUpdate = async () => {
    if (!editId || !editForm.topic.trim()) return
    const dbId = resolveStudentDatabaseId()
    if (!dbId) {
      toast.error("Please log in again")
      return
    }
    setSavingEdit(true)
    try {
      const attachments: SnippetAttachment[] = []
      if (editForm.codeSnippet?.trim()) {
        attachments.push({
          contentType: "code",
          content: editForm.codeSnippet.trim(),
          fileName: "snippet.txt",
        })
      }
      const res = await studentApiFetch(`/api/student/office-hours/${editId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: dbId,
          topic: editForm.topic.trim(),
          areaOfConcern: editForm.areaOfConcern.trim() || undefined,
          description: editForm.description.trim() || undefined,
          priority: editForm.priority,
          preferredDates: editForm.preferredDates.map(d => scheduleInstant(d,"open")),
          attachments: editForm.codeSnippet?.trim()
            ? [{ contentType: "code", content: editForm.codeSnippet.trim(), fileName: "snippet.txt" }]
            : [],
        }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast.success("Request updated", {
          description: "Your office hours request has been updated successfully.",
        })
        setEditId(null)
        void loadRequests()
      } else {
        toast.error(data.error || "Failed to update")
      }
    } catch {
      toast.error("Failed to update request")
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    const dbId = resolveStudentDatabaseId()
    if (!dbId) return
    setDeleting(true)
    try {
      const res = await studentApiFetch(`/api/student/office-hours/${deleteId}?studentId=${dbId}`, { method: "DELETE" })
      const data = await res.json()
      if (res.ok && data.success) {
        toast.success("Request deleted", {
          description: "Your office hours request has been cancelled.",
        })
        setDeleteId(null)
        void loadRequests()
      } else {
        toast.error(data.error || "Failed to delete")
      }
    } catch {
      toast.error("Failed to delete request")
    } finally {
      setDeleting(false)
    }
  }

  const statusColor = (s: string) => {
    switch (s) {
      case "approved":
      case "scheduled":
      case "completed":
        return "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]"
      case "rejected":
      case "cancelled":
        return "bg-red-500/15 text-red-700 dark:text-red-400"
      default:
        return "bg-[var(--muted)] text-[var(--cc-text-muted)]"
    }
  }


  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5 w-full min-w-0 pb-8"
    >
      <EmbedModuleCard>
        <div className="space-y-4 p-3 sm:p-5">
          <CourseDesk kind="meetings"><RequestJump count={loading || loadFailed ? undefined : requests.length} /></CourseDesk>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5 shadow-sm [&_input]:min-h-11 [&_button[role=combobox]]:min-h-11">
          <RequestHeading>New request</RequestHeading>
          <p className="mt-0.5 mb-4 text-xs text-[var(--cc-text-muted)]">Describe what you need help with</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="topic" className="text-[var(--cc-text)]">Topic / area of concern *</Label>
              <Input
                id="topic"
                value={form.topic}
                onChange={(e) => setForm((p) => ({ ...p, topic: e.target.value }))}
                placeholder="e.g. Quiz 3 Question 2, pointers, debugging"
                className="h-11 w-full rounded-xl border-[var(--border)] bg-[var(--muted)]/40"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="area" className="text-[var(--cc-text)]">Specific area (optional)</Label>
                <Input
                  id="area"
                  value={form.areaOfConcern}
                  onChange={(e) => setForm((p) => ({ ...p, areaOfConcern: e.target.value }))}
                  placeholder="e.g. Linked lists"
                  className="h-11 w-full rounded-xl border-[var(--border)] bg-[var(--muted)]/40"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[var(--cc-text)]">Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm((p) => ({ ...p, priority: v }))}>
                  <SelectTrigger aria-label="Priority" className="!h-11 w-full rounded-xl border-[var(--border)] bg-[var(--muted)]/40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[var(--card)] border-[var(--border)]">
                    {PRIORITY_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="desc" className="text-[var(--cc-text)]">Description</Label>
              <Textarea
                id="desc"
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Explain your question or what you need help with..."
                className="min-h-[96px] rounded-lg border-[var(--border)] bg-[var(--muted)]/40"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[var(--cc-text)]">Preferred times (CT)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Dialog open={preferredDateModalOpen} onOpenChange={setPreferredDateModalOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className={cn(PORTAL_OUTLINE_BTN, "rounded-xl h-11")}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add times
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md border-[var(--border)] max-h-[90dvh] overflow-y-auto !bg-[var(--card)]">
                    <DialogHeader>
                      <DialogTitle>Add preferred dates</DialogTitle>
                      <DialogDescription>
                        Choose times in Central Time. Your instructor will pick one or schedule during regular office hours.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="flex gap-2">
                        <Input
                          aria-label="Preferred time (Central)" type="datetime-local"
                          value={newPreferredDate}
                          onChange={(e) => setNewPreferredDate(e.target.value)}
                          className="h-11 min-w-0 max-w-full flex-1 rounded-xl"
                        />
                        <Button aria-label="Add preferred time"
                          type="button"
                          size="icon"
                          className={cn(PORTAL_CTA,"!size-11 shrink-0")}
                          onClick={() => {
                            if (validTime(newPreferredDate)) {
                              setForm((p) => ({ ...p, preferredDates: Array.from(new Set([...p.preferredDates, newPreferredDate])).sort() }))
                              setNewPreferredDate("")
                            }
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      {form.preferredDates.length > 0 && (
                        <ul className="max-h-40 space-y-1 overflow-y-auto">
                          {form.preferredDates.map((d, i) => (
                            <li key={i} className="flex items-center justify-between rounded-lg bg-[var(--muted)] px-2 py-1.5 text-sm">
                              {formatCentralDateTime(scheduleInstant(d,"open")!)}
                              <Button aria-label="Remove preferred time"
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-[var(--cc-text-muted)] hover:text-destructive"
                                onClick={() =>
                                  setForm((p) => ({
                                    ...p,
                                    preferredDates: p.preferredDates.filter((_, j) => j !== i),
                                  }))
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="ghost" className={PORTAL_OUTLINE_BTN} onClick={() => setPreferredDateModalOpen(false)}>
                        Done
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                {form.preferredDates.length > 0 && (
                  <span className="text-xs text-[var(--cc-text-muted)]">
                    {form.preferredDates.length} time{form.preferredDates.length !== 1 ? "s" : ""} selected
                  </span>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="code" className="text-[var(--cc-text)]">
                <Code2 className="inline h-4 w-4 mr-1" /> Code snippet (optional)
              </Label>
              <Textarea
                id="code"
                value={form.codeSnippet}
                onChange={(e) => setForm((p) => ({ ...p, codeSnippet: e.target.value }))}
                placeholder="Paste code or error output..."
                className="min-h-[72px] rounded-lg border-[var(--border)] bg-[var(--muted)]/40 font-mono text-sm"
              />
            </div>
            <Button type="submit" disabled={submitting} className={cn(PORTAL_CTA, "w-full sm:w-auto rounded-xl h-11")}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
              Submit request
            </Button>
          </form>
        </section>

        <section id="request-history" tabIndex={-1} className="min-w-0 scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/40 overflow-hidden min-h-[320px] flex flex-col">
          <div className="px-4 pt-4 pb-2 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <RequestHeading history>My requests</RequestHeading>
              <button type="button" disabled={query.isFetching} onClick={()=>void query.refetch()} className="min-h-11 rounded-xl px-3 text-xs font-semibold hover:bg-[var(--muted)]">{query.isFetching?"Updating…":"Refresh"}</button>
            </div>
            <p className="text-xs text-[var(--cc-text-muted)]">Track status and meeting details</p>
          </div>

          <div className="flex-1 xl:max-h-[32rem] overflow-y-auto px-2 pb-2 sm:px-3 sm:pb-3">
            {loading ? (
              <ModuleListSkeleton rows={3} />
            ) : loadFailed ? (
              <p role="alert" className="p-4 text-sm">Could not load requests. <button className="min-h-11 underline" onClick={() => {void query.refetch()}}>Retry</button></p>
            ) : requests.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-[var(--cc-text-muted)] sm:px-5">
                No requests yet. Submit one using the form.
              </p>
            ) : (
              <ul className="space-y-2">
                {requests.map((r) => (
                  <li key={r.id} className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm [overflow-wrap:anywhere] px-3 py-3 sm:px-4 sm:py-3.5 transition-colors hover:bg-[var(--muted)]/45">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="font-medium text-[var(--cc-text)]">{r.topic}</span>
                      <Badge className={cn("border-0 capitalize", statusColor(r.status))}>{r.status}</Badge>
                      {r.priority && (
                        <Badge variant="outline" className="text-[10px] border-[var(--border)] capitalize">
                          {r.priority}
                        </Badge>
                      )}
                    </div>
                    {r.description && (
                      <p className="text-sm text-[var(--cc-text-muted)] line-clamp-2 mb-2">{r.description}</p>
                    )}
                    {r.preferredDates?.length > 0 && (
                      <p className="text-xs text-[var(--cc-text-muted)] mb-1">
                        Preferred: {r.preferredDates.map((d: string) => formatCentralDateTime(d)).join(" · ")}
                      </p>
                    )}
                    {r.scheduled_date && (
                      <p className="text-sm flex items-center gap-1 text-[var(--cc-text)]">
                        <Calendar className="h-3.5 w-3.5 text-[var(--cc-accent-dark)]" />
                        {formatCentralDateTime(r.scheduled_date)}
                      </p>
                    )}
                    {r.instructor_notes && <p className="my-2 whitespace-pre-wrap rounded-xl bg-[var(--muted)] p-3 text-sm"><strong className="mb-1 block text-xs">Instructor reply</strong>{r.instructor_notes}</p>}
                    {r.meeting_link && /^https?:\/\//i.test(r.meeting_link) && (
                      <a
                        href={r.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-block text-sm font-medium text-[var(--cc-accent-dark)] hover:underline"
                      >
                        Join meeting →
                      </a>
                    )}
                    {r.meeting_venue && (
                      <p className="text-xs text-[var(--cc-text-muted)] mt-1">Venue: {r.meeting_venue}</p>
                    )}
                    {r.status === "pending" && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button type="button" variant="ghost" size="sm" className={cn(PORTAL_OUTLINE_BTN, "h-11 rounded-xl")} onClick={() => openEdit(r)}>
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-11 rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setDeleteId(r.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" /> Cancel
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
      <div className="grid gap-4 border-t border-[var(--border)] bg-[var(--card)] p-4 text-sm sm:grid-cols-3 lg:grid-cols-1 sm:p-5">
        <div className="flex gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--cc-accent-soft)] text-xs font-semibold text-[var(--cc-accent-dark)]">1</span>
          <div>
            <p className="font-medium text-[var(--cc-text)]">Submit</p>
            <p className="text-xs text-[var(--cc-text-muted)]">Topic, description, optional code.</p>
          </div>
        </div>
        <div className="flex gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--cc-accent-soft)] text-xs font-semibold text-[var(--cc-accent-dark)]">2</span>
          <div>
            <p className="font-medium text-[var(--cc-text)]">Review</p>
            <p className="text-xs text-[var(--cc-text-muted)]">Instructor approves or schedules a time.</p>
          </div>
        </div>
        <div className="flex gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--cc-accent-soft)] text-xs font-semibold text-[var(--cc-accent-dark)]">3</span>
          <div>
            <p className="font-medium text-[var(--cc-text)]">Meet</p>
            <p className="text-xs text-[var(--cc-text-muted)]">Join via link or in-person venue.</p>
          </div>
        </div>
      </div>
        </section>
          </div>
        </div>
      </EmbedModuleCard>

      <Dialog open={!!editId} onOpenChange={(open) => !open && setEditId(null)}>
        <DialogContent className="sm:max-w-lg border-[var(--border)] max-h-[90dvh] overflow-y-auto !bg-[var(--card)]">
          <DialogHeader>
            <DialogTitle>Edit request</DialogTitle>
            <DialogDescription>
              Update your office hours request. Only pending requests can be edited.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Topic / Area of concern *</Label>
              <Input
                value={editForm.topic}
                onChange={(e) => setEditForm((p) => ({ ...p, topic: e.target.value }))}
                placeholder="e.g. Quiz 3 Question 2"
                className="rounded-lg"
              />
            </div>
            <div className="space-y-2">
              <Label>Specific area (optional)</Label>
              <Input
                value={editForm.areaOfConcern}
                onChange={(e) => setEditForm((p) => ({ ...p, areaOfConcern: e.target.value }))}
                placeholder="e.g. Linked lists"
                className="rounded-lg"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={editForm.description}
                onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Explain your question..."
                className="rounded-lg min-h-[80px]"
              />
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={editForm.priority} onValueChange={(v) => setEditForm((p) => ({ ...p, priority: v }))}>
                <SelectTrigger className="rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[var(--card)] border-[var(--border)]">
                  {PRIORITY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Preferred times (CT)</Label>
              <div className="flex gap-2">
                <Input
                  aria-label="Preferred time (Central)" type="datetime-local"
                  value={editNewDate}
                  onChange={(e) => setEditNewDate(e.target.value)}
                  className="h-11 min-w-0 max-w-full flex-1 rounded-xl"
                />
                <Button aria-label="Add preferred time"
                  type="button"
                  size="icon" className="size-11 shrink-0"
                  onClick={() => {
                    if (validTime(editNewDate)) {
                      setEditForm((p) => ({ ...p, preferredDates: Array.from(new Set([...p.preferredDates, editNewDate])).sort() }))
                      setEditNewDate("")
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {editForm.preferredDates.length > 0 && (
                <ul className="space-y-1 max-h-24 overflow-y-auto">
                  {editForm.preferredDates.map((d, i) => (
                    <li key={i} className="flex items-center justify-between text-sm py-1 px-2 rounded bg-muted">
                      {formatCentralDateTime(scheduleInstant(d,"open")!)}
                      <Button aria-label="Remove preferred time"
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() =>
                          setEditForm((p) => ({ ...p, preferredDates: p.preferredDates.filter((_, j) => j !== i) }))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-2">
              <Label><Code2 className="inline h-4 w-4 mr-1" /> Code (optional)</Label>
              <Textarea
                value={editForm.codeSnippet}
                onChange={(e) => setEditForm((p) => ({ ...p, codeSnippet: e.target.value }))}
                placeholder="Paste code..."
                className="rounded-lg font-mono text-sm min-h-[60px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditId(null)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={savingEdit || !editForm.topic.trim()} className={PORTAL_CTA}>
              {savingEdit ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent className="border-[var(--border)] max-h-[90dvh] overflow-y-auto !bg-[var(--card)]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete request?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently cancel your office hours request. You can submit a new request anytime.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={(e) => {
                e.preventDefault()
                handleDelete()
              }}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  )
}
