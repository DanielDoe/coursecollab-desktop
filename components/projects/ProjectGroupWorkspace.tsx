"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { StudentModuleMenu } from "@/components/student/dashboard-v2/StudentModuleMenu"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import type {
  ProjectSectionContentType,
  ProjectSectionRevisionContent,
  SectionContentBlock,
} from "@/lib/projects/project-template-types"
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Circle,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Paperclip,
  Pencil,
  Download,
  Presentation,
  Send,
} from "lucide-react"
import { ProjectSectionEditor } from "@/components/projects/ProjectSectionEditor"
import { ProjectSectionFieldForm } from "@/components/projects/ProjectSectionFieldForm"
import { ProjectWorkspaceFiles } from "@/components/projects/ProjectWorkspaceFiles"
import { uploadProjectWorkspaceFile } from "@/lib/projects/upload-project-workspace-file"
import type { ProjectResponseField } from "@/lib/projects/project-template-types"
import { isSlideDeckField } from "@/lib/projects/project-slide-limits"
import { fieldTracksTyping, type ProjectFieldMeta, type ProjectFieldTypingFrame } from "@/lib/projects/project-template-types"
import { blockHasContent, blockStamp, blockWords, claimFieldMeta, summarizeContributions } from "@/lib/projects/project-contribution"

type WorkspacePayload = {
  project: { id: number; title: string; status: string; summary?: string | null; target_platform?: string | null }
  workspace: { id: number; submission_status: string }
  sections: Array<Record<string, unknown>>
  members: Array<{ id: number; full_name: string; student_id: string }>
  classmates?: Array<{ id: number; full_name: string; student_id?: string }>
  activity: Array<{
    id?: number
    summary: string
    created_at: string
    event_type?: string
    actor_name?: string | null
    actor_instructor_id?: number | null
    section_title?: string | null
    metadata?: { revision_number?: number; section_title?: string; file_name?: string; excerpt?: string } | null
  }>
  references: Array<Record<string, unknown>>
  files: Array<Record<string, unknown>>
  checklist: Array<{ id: string; label: string; ok: boolean }>
  confirmations?: Array<{ student_id: number; confirmed_at?: string }>
  leaderId?: number | null
  viewerId?: number | null
  assignment?: {
    submission_mode?: string
    description?: string | null
    instructions?: string | null
    title?: string
    submission_workflow?: { allow_file_upload?: boolean }
    closesAt?: string | null
  } | null
  cover?: { course: string | null; instructor: string | null; term: string | null }
}

function sectionStatusLabel(status: string) {
  if (status === "COMPLETE") return "Complete"
  if (status === "IN_PROGRESS") return "In progress"
  if (status === "NEEDS_ATTENTION") return "Needs attention"
  return "Not started"
}

function sectionFieldProgress(section: Record<string, unknown>) {
  const fields = ((section.config as { response_fields?: ProjectResponseField[] })?.response_fields ?? []).filter(
    (field) => field.required !== false,
  )
  const blocks =
    ((section.current_revision as { content?: { blocks?: SectionContentBlock[] } } | null)?.content?.blocks ?? [])
  const filled = fields.filter((field) => blockHasContent(blocks.find((block) => block.id === field.id))).length
  const ratio = fields.length ? filled / fields.length : String(section.status) === "COMPLETE" ? 1 : 0
  return { filled, total: fields.length, ratio }
}

function activityKind(type?: string) {
  switch (type) {
    case "SECTION_COMPLETED":
      return { verb: "marked a section complete", Icon: CheckCircle2 }
    case "SECTION_EDITED":
      return { verb: "saved a draft", Icon: Pencil }
    case "COMMENT_ADDED":
      return { verb: "posted a comment", Icon: MessageSquare }
    case "FILE_UPLOADED":
      return { verb: "uploaded a file", Icon: Paperclip }
    case "FILE_DELETED":
      return { verb: "removed a file", Icon: Paperclip }
    case "REFERENCE_ADDED":
      return { verb: "added a reference", Icon: BookOpen }
    case "SUBMISSION_STATUS_CHANGED":
      return { verb: "updated the submission", Icon: Send }
    default:
      return { verb: "updated the project", Icon: Activity }
  }
}

function activityInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?"
}

function activityDay(iso: string) {
  const date = new Date(iso)
  const now = new Date()
  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
  if (date.toDateString() === now.toDateString()) return { group: "Today", time }
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return { group: "Yesterday", time }
  return {
    group: date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }),
    time,
  }
}

function activityDetail(event: WorkspacePayload["activity"][number], section: string | null) {
  const meta = event.metadata && typeof event.metadata === "object" ? event.metadata : {}
  const bits: string[] = []
  if (typeof meta.revision_number === "number") bits.push(`Revision ${meta.revision_number}`)
  if (meta.file_name) bits.push(String(meta.file_name))
  if (meta.excerpt) bits.push(String(meta.excerpt))
  const summary = String(event.summary || "").trim()
  const generic = /saved section draft|updated section content|comment on section/i.test(summary)
  if (summary && !generic && summary !== section) bits.push(summary)
  return bits.join(" · ")
}


const COMMENT_TOPICS = [
  { id: "discussion", label: "Discussion" },
  { id: "assignment", label: "Assign work" },
  { id: "finished", label: "Finished a section" },
  { id: "general", label: "General" },
] as const

function commentTopicLabel(row: Record<string, unknown>) {
  const topic = String(row.topic || "section")
  const section = row.section_title ? String(row.section_title) : ""
  if (topic === "discussion") return "Discussion"
  if (topic === "assignment") return "Assign work"
  if (topic === "finished") return section ? `Finished · ${section}` : "Finished a section"
  if (topic === "general") return "General"
  return section || "Section"
}

const WORKSPACE_TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "report", label: "Report", icon: FileText },
  { id: "files", label: "Files", icon: Paperclip },
  { id: "comments", label: "Comments", icon: MessageSquare },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "presentation", label: "Presentation", icon: Presentation },
  { id: "submission", label: "Submission", icon: Send },
] as const

export function ProjectGroupWorkspace({ projectId }: { projectId: number }) {
  const [data, setData] = useState<WorkspacePayload | null>(null)
  const [tab, setTab] = useState("overview")
  const [activityWho, setActivityWho] = useState("all")
  const [previewOpen, setPreviewOpen] = useState(false)
  const [submitGate, setSubmitGate] = useState<null | { missing: string[]; openItems: string[] }>(null)
  const [previewHtml, setPreviewHtml] = useState("")
  const [previewLoading, setPreviewLoading] = useState(false)
  const [activeSectionId, setActiveSectionId] = useState<number | null>(null)
  const [blocks, setBlocks] = useState<SectionContentBlock[]>([{ id: "main-text", type: "text", html: "" }])
  const [sectionComments, setSectionComments] = useState<Array<Record<string, unknown>>>([])
  const [revisions, setRevisions] = useState<Array<Record<string, unknown>>>([])
  const [comment, setComment] = useState("")
  const [commentTopic, setCommentTopic] = useState("")
  const [finishedSectionId, setFinishedSectionId] = useState<number | null>(null)
  const [replyTo, setReplyTo] = useState<number | null>(null)
  const [replyBody, setReplyBody] = useState("")
  const [commentFilter, setCommentFilter] = useState<"all" | "open" | "resolved">("all")
  const [saving, setSaving] = useState(false)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const [studentDbId, setStudentDbId] = useState<number | null>(null)
  const [studentName, setStudentName] = useState("")
  const typingRef = useRef<Record<string, ProjectFieldTypingFrame[]>>({})
  const metaRef = useRef<Record<string, ProjectFieldMeta>>({})
  const savedBlocksRef = useRef<SectionContentBlock[]>([])
  const typingOrigin = useRef(0)

  const headers = useMemo(() => {
    const h: Record<string, string> = { "Content-Type": "application/json" }
    const session = typeof window !== "undefined" ? localStorage.getItem("studentSession") : null
    if (session) {
      try {
        const s = JSON.parse(session)
        if (s.databaseId) h["x-student-id"] = String(s.databaseId)
        else if (s.studentId) h["x-student-id"] = String(s.studentId)
        if (s.databaseId) setStudentDbId(Number(s.databaseId))
        if (s.fullName || s.full_name || s.name) setStudentName(String(s.fullName || s.full_name || s.name))
      } catch {
        /* ignore */
      }
    }
    return h
  }, [])

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/workspace/${projectId}`, { headers })
    if (!res.ok) return
    const json = await res.json()
    setData(json)
    const secs = json.sections as Array<Record<string, unknown>>
    if (secs?.length && activeSectionId == null) {
      setActiveSectionId(Number(secs[0].id))
    }
  }, [projectId, headers, activeSectionId])

  useEffect(() => {
    void load()
  }, [load])

  const activeSection = data?.sections.find((s) => Number(s.id) === activeSectionId)

  useEffect(() => {
    if (!activeSection) return
    const rev = activeSection.current_revision as { content?: ProjectSectionRevisionContent } | null
    const fields = ((activeSection.config as { response_fields?: ProjectResponseField[] })?.response_fields ?? [])
    const loaded = (rev?.content?.blocks ?? []).filter(
      (block) => !(fields.length && block.id === "main-text" && block.type === "text" && !("html" in block && block.html)),
    )
    const meta = (rev?.content as { field_meta?: Record<string, ProjectFieldMeta> } | undefined)?.field_meta ?? {}
    typingOrigin.current = Date.now()
    metaRef.current = meta
    savedBlocksRef.current = loaded
    typingRef.current = Object.fromEntries(
      Object.entries(meta).map(([id, row]) => [id, row.typing ?? []]),
    )
    let next = fields.length ? loaded : loaded.length ? loaded : [{ id: "main-text", type: "text" as const, html: "" }]
    const blank = (id: string) => {
      const block = next.find((item) => item.id === id)
      return !(block?.type === "text" && block.html.trim())
    }
    const fill = (id: string, value: string | null | undefined) => {
      if (!value || !fields.some((field) => field.id === id) || !blank(id)) return
      next = [...next.filter((block) => block.id !== id), { id, type: "text", html: value }]
    }
    const groupNames = (data?.members ?? []).map((member) => member.full_name).filter(Boolean)
    fill("cover-members", groupNames.join("\n"))
    fill("cover-title", data?.project?.title)
    fill("s1-name", data?.project?.title)
    fill("s1-summary", data?.project?.summary)
    fill("need-problem", data?.project?.summary)
    fill("cover-course", data?.cover?.course)
    fill("cover-instructor", data?.cover?.instructor)
    fill("cover-term", data?.cover?.term)
    setBlocks(next)
  }, [activeSection, data])

  const refreshComments = useCallback(async () => {
    const res = await fetch(`/api/projects/workspace/${projectId}/comments`, { headers })
    if (res.ok) {
      const json = await res.json()
      setSectionComments(json.comments ?? [])
    }
  }, [projectId, headers])

  useEffect(() => {
    if (tab !== "comments") return
    void refreshComments()
  }, [tab, refreshComments])

  useEffect(() => {
    if (!activeSectionId) return
    void (async () => {
      const revRes = await fetch(`/api/projects/workspace/sections/${activeSectionId}/revision`, { headers })
      if (revRes.ok) {
        const revJson = await revRes.json()
        setRevisions(revJson.revisions ?? [])
      }
    })()
  }, [activeSectionId, headers, tab])

  const saveSection = async (markComplete?: boolean, source?: SectionContentBlock[], quiet?: boolean) => {
    if (!activeSectionId || !activeSection) return false
    const snapshot = source ?? blocks
    if (!quiet) setSaving(true)
    try {
      const fields = ((activeSection.config as { response_fields?: ProjectResponseField[] })?.response_fields ?? [])
      const field_meta: Record<string, ProjectFieldMeta> = { ...metaRef.current }
      for (const block of snapshot) {
        const prev = savedBlocksRef.current.find((item) => item.id === block.id)
        if (blockStamp(block) === blockStamp(prev)) continue
        if (!blockHasContent(block)) continue
        const field = fields.find((item) => item.id === block.id)
        const frames = typingRef.current[block.id]
        field_meta[block.id] = claimFieldMeta(
          metaRef.current[block.id],
          { id: studentDbId, name: studentName },
          blockWords(block),
          field && fieldTracksTyping(field) ? frames : undefined,
        )
      }
      const content: ProjectSectionRevisionContent = {
        blocks: snapshot,
        collab: { version: 1, provider: "none" },
        field_meta,
      }
      const res = await fetch(`/api/projects/workspace/sections/${activeSectionId}/revision`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          content,
          changeSummary: markComplete ? "Saved and marked complete" : "Saved section draft",
          markComplete,
        }),
      })
      if (!res.ok) {
        const failed = await res.json().catch(() => null)
        const reason = typeof failed?.error === "string" ? failed.error : "Could not save this section."
        setSaveNote(quiet ? `The image was uploaded, but the report did not save. ${reason}` : reason)
        return false
      }
      savedBlocksRef.current = snapshot
      setSaveNote(null)
      if (!quiet) await load()
      return true
    } finally {
      if (!quiet) setSaving(false)
    }
  }

  const sectionDirty = () =>
    blocks.length !== savedBlocksRef.current.length ||
    blocks.some((block) => blockStamp(block) !== blockStamp(savedBlocksRef.current.find((item) => item.id === block.id)))

  const selectSection = async (id: number, openReport = false) => {
    const status = String(data?.workspace?.submission_status || "")
    const locked = status === "SUBMITTED" || status === "FINALIZED"
    if (id !== activeSectionId && !locked && sectionDirty()) {
      const ok = await saveSection(false)
      if (!ok) return
    }
    setActiveSectionId(id)
    if (openReport) setTab("report")
  }

  const figureSignature = (list: SectionContentBlock[]) =>
    list
      .map((block) => {
        if ((block.type === "image" || block.type === "figure" || block.type === "diagram") && block.url) {
          return `${block.id}:${block.url}`
        }
        if (
          block.type === "link" &&
          block.url &&
          /vercel-storage\.com|\.(png|jpe?g|webp|gif|pdf|pptx?)(\?|$)/i.test(block.url)
        ) {
          return `${block.id}:${block.url}`
        }
        if (block.type === "text" && block.html) {
          const srcs = [...block.html.matchAll(/\bsrc="([^"]+)"/gi)].map((match) => match[1])
          if (srcs.length) return `${block.id}:${srcs.join("|")}`
        }
        return ""
      })
      .filter(Boolean)
      .join("\n")


  const postComment = async (input?: { body: string; parentCommentId?: number; sectionId?: number | null; topic?: string }) => {
    const textBody = (input?.body ?? comment).trim()
    if (!textBody) return
    const selected = commentTopic || (data?.sections[0] ? `section:${data.sections[0].id}` : "topic:general")
    const topic = input?.topic ?? (selected.startsWith("section:") ? "section" : selected.slice("topic:".length))
    const sectionId = input
      ? input.sectionId ?? null
      : selected.startsWith("section:")
        ? Number(selected.slice("section:".length))
        : topic === "finished"
          ? finishedSectionId ?? (data?.sections[0] ? Number(data.sections[0].id) : null)
          : null
    const res = await fetch(`/api/projects/workspace/${projectId}/comments`, {
      method: "POST",
      headers,
      body: JSON.stringify({ body: textBody, topic, sectionId, parentCommentId: input?.parentCommentId ?? null }),
    })
    if (!res.ok) return
    if (input?.parentCommentId) {
      setReplyBody("")
      setReplyTo(null)
    } else {
      setComment("")
    }
    await refreshComments()
    await load()
  }

  const uploadFile = async (file: File) => {
    setSaving(true)
    setSaveNote(null)
    try {
      await uploadProjectWorkspaceFile({
        projectId,
        file,
        workspaceSectionId: activeSectionId,
      })
      await load()
    } catch (err) {
      setSaveNote(err instanceof Error ? err.message : "Could not upload that file.")
    } finally {
      setSaving(false)
    }
  }

  const deleteFile = async (fileId: number) => {
    const res = await fetch(`/api/projects/workspace/${projectId}/files/${fileId}`, { method: "DELETE", headers })
    if (!res.ok) return
    await load()
  }

  const resolveComment = async (commentId: number) => {
    const res = await fetch(`/api/projects/workspace/${projectId}/comments`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ commentId }),
    })
    if (!res.ok) return
    await refreshComments()
  }

  const confirmSubmit = async (action: "confirm" | "submit" | "reopen") => {
    const res = await fetch(`/api/projects/workspace/${projectId}/submission`, {
      method: "POST",
      headers,
      body: JSON.stringify({ action }),
    })
    const json = (await res.json().catch(() => ({}))) as { error?: string; missing?: string[] }
    await load()
    return { ok: res.ok, error: json.error, missing: json.missing ?? [] }
  }

  if (!data) {
    return <p className={cn("p-4 text-sm", PORTAL_TEXT_MUTED)}>Loading workspace…</p>
  }

  const structured = data.assignment?.submission_mode === "STRUCTURED_REPORT"
  const allowFileUpload = data.assignment?.submission_workflow?.allow_file_upload !== false
  const workspaceTabs = WORKSPACE_TABS.filter((item) => allowFileUpload || item.id !== "files")
  const contributions = summarizeContributions(
    data.sections.map((section) => ({
      id: Number(section.id),
      current_revision: section.current_revision as {
        content?: { blocks?: SectionContentBlock[]; field_meta?: Record<string, ProjectFieldMeta> }
        created_by_student_id?: number | null
        author_name?: string | null
      } | null,
    })),
    data.members,
  )
  const sectionProgress = data.sections.map((section) => ({ section, progress: sectionFieldProgress(section) }))
  const requiredFilled = sectionProgress.reduce((sum, row) => sum + row.progress.filled, 0)
  const requiredTotal = sectionProgress.reduce((sum, row) => sum + row.progress.total, 0)
  const completeCount = data.sections.filter((section) => String(section.status) === "COMPLETE").length
  const readyToSubmit = data.checklist.every((item) => item.ok)
  const confirmedIds = new Set((data.confirmations ?? []).map((row) => Number(row.student_id)))
  const viewerId = data.viewerId ?? studentDbId
  const isLeader = data.leaderId != null && viewerId != null && Number(data.leaderId) === Number(viewerId)
  const missingConfirmations = data.members.filter((member) => !confirmedIds.has(Number(member.id)))
  const allConfirmed = data.members.length > 0 && missingConfirmations.length === 0
  const iConfirmed = viewerId != null && confirmedIds.has(Number(viewerId))
  const openChecklist = data.checklist.filter((item) => !item.ok).map((item) => item.label)
  const canSubmit = isLeader && allConfirmed && readyToSubmit
  const submissionStatus = String(data.workspace.submission_status || "")
  const reportLocked = submissionStatus === "SUBMITTED" || submissionStatus === "FINALIZED"
  const closesAtMs = data.assignment?.closesAt ? new Date(data.assignment.closesAt).getTime() : NaN
  const revisionOpen = submissionStatus === "SUBMITTED" && (!Number.isFinite(closesAtMs) || closesAtMs > Date.now())
  const closeLabel =
    Number.isFinite(closesAtMs)
      ? new Date(closesAtMs).toLocaleString("en-US", {
          timeZone: "America/Chicago",
          weekday: "long",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        })
      : null

  const openSubmissionPreview = async () => {
    setPreviewOpen(true)
    setPreviewLoading(true)
    try {
      const res = await fetch(`/api/projects/workspace/${projectId}/preview?format=html&view=submission`, { headers })
      setPreviewHtml(res.ok ? await res.text() : "")
    } finally {
      setPreviewLoading(false)
    }
  }

  const downloadSubmissionPdf = async () => {
    const res = await fetch(`/api/projects/workspace/${projectId}/preview?format=pdf&view=submission`, { headers })
    if (!res.ok) return
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${data.project.title.replace(/[^\w.-]+/g, "-").slice(0, 80) || "project-report"}.pdf`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className={cn("text-xl font-semibold", PORTAL_TEXT)}>{data.project.title}</h1>
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
            Shared group workspace · Status: {data.workspace.submission_status.replace(/_/g, " ")}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/student/dashboard-v2/projects">Back to projects</Link>
        </Button>
      </div>

      <StudentModuleMenu moduleId="projects" title="Project workspace" items={workspaceTabs} activeId={tab} onSelect={setTab}>

        {tab === "overview" && <section aria-label="Overview" className="space-y-4">
          {data.assignment?.description ? (
            <p className={cn("text-sm leading-relaxed", PORTAL_TEXT)}>{data.assignment.description}</p>
          ) : null}
          {data.assignment?.instructions ? (
            <p className={cn("text-sm leading-relaxed", PORTAL_TEXT_MUTED)}>{data.assignment.instructions}</p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Sections complete</p>
              <p className={cn("mt-1 text-2xl font-semibold tabular-nums", PORTAL_TEXT)}>
                {data.sections.filter((section) => String(section.status) === "COMPLETE").length}
                <span className="text-base font-medium text-[var(--cc-text-muted)]"> / {data.sections.length}</span>
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Required fields filled</p>
              <p className={cn("mt-1 text-2xl font-semibold tabular-nums", PORTAL_TEXT)}>
                {data.sections.reduce((sum, section) => sum + sectionFieldProgress(section).filled, 0)}
                <span className="text-base font-medium text-[var(--cc-text-muted)]">
                  {" "}/ {data.sections.reduce((sum, section) => sum + sectionFieldProgress(section).total, 0)}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Group</p>
              <p className={cn("mt-1 text-sm font-medium", PORTAL_TEXT)}>
                {data.members.map((member) => member.full_name).join(", ") || "No members"}
              </p>
            </div>
          </div>
          {structured && data.sections.length ? (
            <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)]">
              {data.sections.map((section) => {
                const progress = sectionFieldProgress(section)
                const status = String(section.status)
                return (
                  <button
                    key={String(section.id)}
                    type="button"
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/40"
                    onClick={() => void selectSection(Number(section.id), true)}
                  >
                    {status === "COMPLETE" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--cc-sem-success-text,#166534)]" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[var(--cc-text-muted)]" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm font-medium", PORTAL_TEXT)}>{String(section.title)}</span>
                      <span className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                        {sectionStatusLabel(status)}
                        {progress.total ? ` · ${progress.filled}/${progress.total} required` : ""}
                      </span>
                    </span>
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                      <span className="block h-full bg-[var(--cc-accent)]" style={{ width: `${Math.round(progress.ratio * 100)}%` }} />
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
              This project uses freeform submission. Use the projects page for the legacy fields.
            </p>
          )}
        </section>}

        {tab === "report" && <section aria-label="Report">
          {!structured || data.sections.length === 0 ? (
            <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>No structured report template linked to this project yet.</p>
          ) : (
            <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
              <nav className="max-h-[min(70vh,720px)] space-y-1 overflow-y-auto rounded-xl border border-[var(--border)] p-2">
                {data.sections.map((s) => {
                  const progress = sectionFieldProgress(s)
                  const status = String(s.status)
                  const selected = Number(s.id) === activeSectionId
                  return (
                    <button
                      key={String(s.id)}
                      type="button"
                      className={cn(
                        "w-full rounded-lg px-2.5 py-2 text-left",
                        selected ? "bg-[var(--cc-accent-soft)]" : "hover:bg-muted/40",
                      )}
                      onClick={() => void selectSection(Number(s.id))}
                    >
                      <span className="flex items-start gap-2">
                        {status === "COMPLETE" ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--cc-sem-success-text,#166534)]" />
                        ) : progress.ratio > 0 ? (
                          <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-[var(--cc-accent)] text-[var(--cc-accent)]" />
                        ) : (
                          <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--cc-text-muted)]" />
                        )}
                        <span className="min-w-0">
                          <span className={cn("block text-sm font-medium leading-snug", PORTAL_TEXT)}>{String(s.title)}</span>
                          <span className={cn("text-[11px]", PORTAL_TEXT_MUTED)}>
                            {sectionStatusLabel(status)}
                            {progress.total ? ` · ${progress.filled}/${progress.total}` : ""}
                          </span>
                        </span>
                      </span>
                    </button>
                  )
                })}
              </nav>
              <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
                {activeSection ? (
                  <>
                    <h2 className={cn("text-lg font-semibold", PORTAL_TEXT)}>{String(activeSection.title)}</h2>
                    {activeSection.instructions ? (
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>{String(activeSection.instructions)}</p>
                    ) : null}
                    {(() => {
                      const cfg = (activeSection.config ?? {}) as {
                        points?: number
                        required?: boolean
                        expected_content?: string
                        allowed_content_types?: ProjectSectionContentType[]
                      }
                      return (
                        <div className="space-y-2 text-sm text-[var(--cc-text-muted)]">
                          {cfg.required === false ? <p>Optional section</p> : <p>Required section</p>}
                          {cfg.points ? <p>Points: {cfg.points}</p> : null}
                          {cfg.expected_content ? <p>Expected: {cfg.expected_content}</p> : null}
                        </div>
                      )
                    })()}
                    {reportLocked ? (
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                        This report is submitted{submissionStatus === "FINALIZED" ? " and finalized" : ""}. Reopen it from the Submit tab before editing.
                      </p>
                    ) : null}
                    <div className={reportLocked ? "pointer-events-none opacity-60" : undefined}>
                    {(() => {
                      const fields = ((activeSection.config as { response_fields?: ProjectResponseField[] })?.response_fields ?? [])
                      if (fields.length > 0) {
                        return (
                          <ProjectSectionFieldForm
                            fields={fields}
                            blocks={blocks}
                            blockPaste={Boolean((activeSection.config as { block_paste?: boolean })?.block_paste)}
                            classmates={data?.classmates?.length ? data.classmates : data?.members ?? []}
                            onChange={(next) => {
                              const fields = ((activeSection.config as { response_fields?: ProjectResponseField[] })?.response_fields ?? [])
                              const now = Date.now()
                              if (!typingOrigin.current) typingOrigin.current = now
                              const gap = Math.min(Math.max(now - typingOrigin.current, 40), 1200)
                              let recorded = false
                              for (const block of next) {
                                if (block.type !== "text") continue
                                const field = fields.find((item) => item.id === block.id)
                                if (!fieldTracksTyping(field)) continue
                                const frames = typingRef.current[block.id] ?? []
                                const last = frames[frames.length - 1]
                                if (last?.v === block.html) continue
                                frames.push({
                                  t: frames.length ? (last?.t ?? 0) + gap : 0,
                                  v: block.html.slice(0, 8000),
                                })
                                typingRef.current[block.id] = frames.slice(-120)
                                recorded = true
                              }
                              if (recorded) typingOrigin.current = now
                              setBlocks(next)
                              if (figureSignature(next) !== figureSignature(blocks)) {
                                void saveSection(false, next, true)
                              }
                            }}
                            onUpload={async (file, fieldId) => {
                              const uploadedField = fields.find((item) => item.id === fieldId)
                              return uploadProjectWorkspaceFile({
                                projectId,
                                file,
                                workspaceSectionId: activeSectionId,
                                evidenceKind: isSlideDeckField(uploadedField ?? { id: fieldId }) ? "slides" : undefined,
                              })
                            }}
                          />
                        )
                      }
                      const blockPaste = Boolean((activeSection.config as { block_paste?: boolean })?.block_paste)
                      return (
                    <div
                      onPaste={blockPaste ? (event) => event.preventDefault() : undefined}
                      onCopy={blockPaste ? (event) => event.preventDefault() : undefined}
                      onCut={blockPaste ? (event) => event.preventDefault() : undefined}
                      onDrop={blockPaste ? (event) => event.preventDefault() : undefined}
                      onDragOver={blockPaste ? (event) => event.preventDefault() : undefined}
                      onKeyDown={
                        blockPaste
                          ? (event) => {
                              if ((event.metaKey || event.ctrlKey) && ["v", "c", "x"].includes(event.key.toLowerCase())) event.preventDefault()
                            }
                          : undefined
                      }
                    >
                      {blockPaste ? (
                        <p className={cn("mb-2 text-xs", PORTAL_TEXT_MUTED)}>Copy and paste is off for this section. Type the answer.</p>
                      ) : null}
                    <ProjectSectionEditor
                      blocks={blocks}
                      allowedTypes={
                        ((activeSection.config as { allowed_content_types?: ProjectSectionContentType[] })?.allowed_content_types ??
                          ["text", "figure", "table", "code", "equation", "link"]) as ProjectSectionContentType[]
                      }
                      onChange={setBlocks}
                      onAttachFigure={async (file) => {
                        const url = await uploadProjectWorkspaceFile({
                          projectId,
                          file,
                          workspaceSectionId: activeSectionId,
                        })
                        return { url }
                      }}
                    />
                    </div>
                      )
                    })()}
                    </div>

                    {revisions.length ? (
                      <div className="rounded-lg bg-muted/30 p-3 text-xs space-y-1">
                        <p className="font-medium">Recent revisions</p>
                        {revisions.slice(0, 5).map((r) => (
                          <p key={String(r.id)}>
                            v{String(r.revision_number)} — {String(r.author_name || "Member")}: {String(r.change_summary || "edit")}
                          </p>
                        ))}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      {saveNote ? <p className="w-full text-xs text-[var(--cc-sem-danger)]">{saveNote}</p> : null}
                      <Button type="button" disabled={saving || reportLocked} onClick={() => void saveSection(false)}>
                        {saving ? "Saving…" : "Save draft"}
                      </Button>
                      <Button type="button" variant="secondary" disabled={saving || reportLocked} onClick={() => void saveSection(true)}>
                        Mark complete
                      </Button>
                      <Button type="button" variant="outline" asChild>
                        <a href={`/api/projects/workspace/${projectId}/preview?format=html`} target="_blank" rel="noreferrer">
                          Preview full report
                        </a>
                      </Button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          )}
        </section>}

        {tab === "files" && <section aria-label="Files" className="space-y-4">
          {allowFileUpload ? (
            <ProjectWorkspaceFiles
              files={data.files}
              members={data.members}
              busy={saving}
              onUpload={uploadFile}
              onDelete={deleteFile}
            />
          ) : (
            <div className="mx-auto max-w-md rounded-xl border border-[var(--border)] px-5 py-8 text-center">
              <p className={cn("text-sm font-medium", PORTAL_TEXT)}>This project uses the report fields</p>
              <p className={cn("mt-1 text-sm", PORTAL_TEXT_MUTED)}>
                File upload is off. Write each section in Report, including any images the template asks for.
              </p>
              <Button type="button" className="mt-4" onClick={() => setTab("report")}>
                Open report
              </Button>
            </div>
          )}
        </section>}

        {tab === "comments" && <section aria-label="Comments">
          {(() => {
            const selectedTopic = commentTopic || (data.sections[0] ? `section:${data.sections[0].id}` : "topic:general")
            const roots = sectionComments
              .filter((row) => !row.parent_comment_id)
              .filter((row) => {
                if (commentFilter === "open") return !row.resolved_at
                if (commentFilter === "resolved") return Boolean(row.resolved_at)
                return true
              })
              .sort((a, b) => +new Date(String(b.created_at || 0)) - +new Date(String(a.created_at || 0)))
            const repliesFor = (id: number) =>
              sectionComments
                .filter((row) => Number(row.parent_comment_id) === id)
                .sort((a, b) => +new Date(String(a.created_at || 0)) - +new Date(String(b.created_at || 0)))
            return (
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="min-h-[280px] overflow-hidden rounded-xl border border-[var(--border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
                    <div>
                      <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Group thread</p>
                      <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Anyone in the group can reply or mark a thread resolved.</p>
                    </div>
                    <div className="flex gap-1">
                      {(["all", "open", "resolved"] as const).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setCommentFilter(key)}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-xs capitalize",
                            commentFilter === key ? "bg-[var(--cc-accent)] text-white" : cn("border border-[var(--border)]", PORTAL_TEXT_MUTED),
                          )}
                        >
                          {key}
                        </button>
                      ))}
                    </div>
                  </div>
                  {roots.length ? (
                    <ul className="max-h-[560px] divide-y divide-[var(--border)] overflow-y-auto">
                      {roots.map((row) => {
                        const id = Number(row.id)
                        const replies = repliesFor(id)
                        const resolved = Boolean(row.resolved_at)
                        return (
                          <li key={id} className={cn("px-4 py-3", resolved && "opacity-70")}>
                            <div className="flex items-start justify-between gap-3">
                              <span className="rounded-full bg-[color-mix(in_srgb,var(--cc-accent)_16%,transparent)] px-2 py-0.5 text-[11px] font-medium text-[var(--cc-accent)]">
                                {commentTopicLabel(row)}
                              </span>
                              {resolved ? (
                                <span className={cn("text-[11px]", PORTAL_TEXT_MUTED)}>Resolved</span>
                              ) : (
                                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => void resolveComment(id)}>
                                  Resolve
                                </Button>
                              )}
                            </div>
                            <p className={cn("mt-2 text-sm", PORTAL_TEXT)}>{String(row.body)}</p>
                            <p className={cn("mt-1 text-xs", PORTAL_TEXT_MUTED)}>
                              {String(row.author_name || "Member")}
                              {row.created_at ? ` · ${new Date(String(row.created_at)).toLocaleString()}` : ""}
                            </p>
                            {replies.length ? (
                              <ul className="mt-3 space-y-2 border-l border-[var(--border)] pl-3">
                                {replies.map((reply) => (
                                  <li key={String(reply.id)}>
                                    <p className={cn("text-sm", PORTAL_TEXT)}>{String(reply.body)}</p>
                                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                                      {String(reply.author_name || "Member")}
                                      {reply.created_at ? ` · ${new Date(String(reply.created_at)).toLocaleString()}` : ""}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                            {!resolved ? (
                              replyTo === id ? (
                                <div className="mt-3 space-y-2">
                                  <Textarea
                                    value={replyBody}
                                    onChange={(event) => setReplyBody(event.target.value)}
                                    placeholder="Reply to this thread…"
                                    className="min-h-[72px]"
                                  />
                                  <div className="flex justify-end gap-2">
                                    <Button type="button" size="sm" variant="ghost" onClick={() => { setReplyTo(null); setReplyBody("") }}>
                                      Cancel
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={!replyBody.trim()}
                                      onClick={() =>
                                        void postComment({
                                          body: replyBody,
                                          parentCommentId: id,
                                          topic: String(row.topic || "section"),
                                          sectionId: row.workspace_section_id == null ? null : Number(row.workspace_section_id),
                                        })
                                      }
                                    >
                                      Reply
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div className="mt-2 flex justify-end">
                                  <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => { setReplyTo(id); setReplyBody("") }}>
                                    Reply
                                  </Button>
                                </div>
                              )
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className={cn("px-4 py-8 text-sm", PORTAL_TEXT_MUTED)}>No comments in this view yet.</p>
                  )}
                </div>
                <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
                  <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Post a comment</p>
                  <label className={cn("block text-xs", PORTAL_TEXT_MUTED)} htmlFor="comment-section">
                    Topic
                  </label>
                  <select
                    id="comment-section"
                    className="h-9 w-full rounded-lg border border-[var(--border)] bg-transparent px-2 text-sm text-[var(--cc-text)]"
                    value={selectedTopic}
                    onChange={(event) => setCommentTopic(event.target.value)}
                  >
                    <optgroup label="Sections">
                      {data.sections.map((section) => (
                        <option key={String(section.id)} value={`section:${section.id}`}>
                          {String(section.title)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Other">
                      {COMMENT_TOPICS.map((topic) => (
                        <option key={topic.id} value={`topic:${topic.id}`}>
                          {topic.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  {selectedTopic === "topic:finished" ? (
                    <select
                      aria-label="Finished section"
                      className="h-9 w-full rounded-lg border border-[var(--border)] bg-transparent px-2 text-sm text-[var(--cc-text)]"
                      value={String(finishedSectionId ?? data.sections[0]?.id ?? "")}
                      onChange={(event) => setFinishedSectionId(Number(event.target.value))}
                    >
                      {data.sections.map((section) => (
                        <option key={String(section.id)} value={String(section.id)}>
                          {String(section.title)}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <Textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      selectedTopic === "topic:assignment"
                        ? "Ask a teammate to take a section…"
                        : selectedTopic === "topic:finished"
                          ? "Say what you finished…"
                          : selectedTopic === "topic:discussion"
                            ? "Start a discussion…"
                            : selectedTopic.startsWith("topic:")
                              ? "Write a note for the group…"
                              : "Comment on this section…"
                    }
                    className="min-h-[140px]"
                  />
                  <div className="flex justify-end">
                    <Button type="button" disabled={!comment.trim()} onClick={() => void postComment()}>
                      Post comment
                    </Button>
                  </div>
                </div>
              </div>
            )
          })()}
        </section>}

        {tab === "activity" && <section aria-label="Activity">
          {(() => {
            const people = [...new Set(data.activity.map((event) => event.actor_name || (event.actor_instructor_id ? "Instructor" : "Member")))]
            const visible = data.activity.filter((event) => {
              if (activityWho === "all") return true
              const name = event.actor_name || (event.actor_instructor_id ? "Instructor" : "Member")
              return name === activityWho
            })
            const groups: Array<{ label: string; items: typeof visible }> = []
            for (const event of visible) {
              const { group } = activityDay(event.created_at)
              const last = groups[groups.length - 1]
              if (last?.label === group) last.items.push(event)
              else groups.push({ label: group, items: [event] })
            }
            return (
              <div className="overflow-hidden rounded-xl border border-[var(--border)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
                  <div>
                    <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Activity</p>
                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                      {visible.length} event{visible.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  {people.length > 1 ? (
                    <div className="flex flex-wrap gap-1">
                      {["all", ...people].map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setActivityWho(name)}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-xs",
                            activityWho === name
                              ? "bg-[var(--cc-accent)] text-white"
                              : cn("border border-[var(--border)]", PORTAL_TEXT_MUTED),
                          )}
                        >
                          {name === "all" ? "Everyone" : name}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                {groups.length ? (
                  groups.map((group) => (
                    <div key={group.label}>
                      <p className={cn("bg-[color-mix(in_srgb,var(--cc-text)_4%,transparent)] px-4 py-1.5 text-[11px] font-medium uppercase tracking-wide", PORTAL_TEXT_MUTED)}>
                        {group.label}
                      </p>
                      <ul className="divide-y divide-[var(--border)]">
                        {group.items.map((event, index) => {
                          const name = event.actor_name || (event.actor_instructor_id ? "Instructor" : "Member")
                          const kind = activityKind(event.event_type)
                          const section =
                            event.section_title ||
                            (event.metadata && typeof event.metadata === "object" ? event.metadata.section_title : null) ||
                            null
                          const detail = activityDetail(event, section)
                          const { time } = activityDay(event.created_at)
                          return (
                            <li key={String(event.id ?? index)} className="flex gap-3 px-4 py-3 hover:bg-[color-mix(in_srgb,var(--cc-text)_4%,transparent)]">
                              <span className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--cc-accent)_16%,transparent)] text-xs font-semibold text-[var(--cc-accent)]">
                                {activityInitials(name)}
                                <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--cc-accent)] text-white">
                                  <kind.Icon className="h-2.5 w-2.5" />
                                </span>
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-3">
                                  <p className={cn("text-sm", PORTAL_TEXT)}>
                                    <span className="font-medium">{name}</span>{" "}
                                    <span className={PORTAL_TEXT_MUTED}>{kind.verb}</span>
                                  </p>
                                  <time className={cn("shrink-0 text-xs tabular-nums", PORTAL_TEXT_MUTED)} dateTime={event.created_at}>
                                    {time}
                                  </time>
                                </div>
                                {section ? <p className={cn("mt-0.5 truncate text-sm", PORTAL_TEXT)}>{section}</p> : null}
                                {detail ? <p className={cn("mt-0.5 text-xs", PORTAL_TEXT_MUTED)}>{detail}</p> : null}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))
                ) : (
                  <p className={cn("px-4 py-8 text-sm", PORTAL_TEXT_MUTED)}>
                    No activity yet. Saves, comments, and uploads show up here.
                  </p>
                )}
              </div>
            )
          })()}
        </section>}

        {tab === "presentation" && <section aria-label="Presentation">
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Use the existing Presentations scheduler to book your slot.</p>
        </section>}

        {tab === "submission" && <section aria-label="Submission">
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-4">

              <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
                <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Submit the report</p>
                <p className={cn("text-xs leading-relaxed", PORTAL_TEXT_MUTED)}>
                  Confirm your part, then the group leader submits. The status changes to SUBMITTED.
                </p>
                <Button type="button" variant="outline" className="w-full" disabled={iConfirmed || reportLocked} onClick={() => void confirmSubmit("confirm")}>
                  {iConfirmed ? "Part confirmed" : "Confirm my part"}
                </Button>
                {revisionOpen ? (
                  <>
                    <Button type="button" className="w-full" onClick={() => void confirmSubmit("reopen")}>
                      Revise and resubmit
                    </Button>
                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                      The report is already submitted. Reopening keeps what you wrote, clears confirmations, and lets the group edit and submit again
                      {closeLabel ? ` before ${closeLabel}` : " before the deadline"}. The new submission is graded again.
                    </p>
                  </>
                ) : null}
                {isLeader && !reportLocked ? (
                  <>
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => setSubmitGate({ missing: missingConfirmations.map((member) => member.full_name), openItems: openChecklist })}
                    >
                      Submit group project
                    </Button>
                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                      {canSubmit
                        ? "Everyone has confirmed. Submit asks you once more before the report is sent."
                        : missingConfirmations.length
                          ? `Waiting on ${missingConfirmations.map((member) => member.full_name).join(", ")}. Submit lists what is still missing.`
                          : "The checklist is still open. Submit lists what to finish first."}
                    </p>
                  </>
                ) : (
                  <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                    {reportLocked
                      ? submissionStatus === "FINALIZED"
                        ? "This report is finalized."
                        : revisionOpen
                          ? `This report is submitted. Anyone in the group can reopen it${closeLabel ? ` until ${closeLabel}` : ""} and keep editing.`
                          : closeLabel
                            ? `This report is submitted. The deadline was ${closeLabel}.`
                            : "This report is submitted."
                      : "Only the group leader can submit, after every member confirms their part."}
                  </p>
                )}
                <Button type="button" variant="outline" className="w-full" onClick={() => void openSubmissionPreview()}>
                  Preview submission
                </Button>
                <Button type="button" variant="outline" className="w-full" onClick={() => void downloadSubmissionPdf()}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download PDF
                </Button>
              </div>

              <div className="rounded-xl border border-[var(--border)] p-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Report progress</p>
                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                      {completeCount} of {data.sections.length} sections complete
                      {requiredTotal ? ` · ${requiredFilled}/${requiredTotal} required fields` : ""}
                    </p>
                  </div>
                  <p className={cn("text-2xl font-semibold tabular-nums", PORTAL_TEXT)}>
                    {data.sections.length ? Math.round((completeCount / data.sections.length) * 100) : 0}
                    <span className="text-sm font-medium text-[var(--cc-text-muted)]">%</span>
                  </p>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--cc-text)_10%,transparent)]">
                  <div
                    className="h-full rounded-full bg-[var(--cc-accent)]"
                    style={{ width: `${data.sections.length ? (completeCount / data.sections.length) * 100 : 0}%` }}
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[var(--border)]">
                <div className="border-b border-[var(--border)] px-4 py-3">
                  <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Sections</p>
                </div>
                <ul className="divide-y divide-[var(--border)]">
                  {sectionProgress.map(({ section, progress }) => {
                    const status = String(section.status || "")
                    const done = status === "COMPLETE"
                    return (
                      <li key={String(section.id)}>
                        <button
                          type="button"
                          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[color-mix(in_srgb,var(--cc-text)_4%,transparent)]"
                          onClick={() => void selectSection(Number(section.id), true)}
                        >
                          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", done ? "bg-[var(--cc-accent)] text-white" : "bg-[color-mix(in_srgb,var(--cc-accent)_16%,transparent)] text-[var(--cc-accent)]")}>
                            {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={cn("block truncate text-sm font-medium", PORTAL_TEXT)}>{String(section.title)}</span>
                            <span className={cn("mt-1 flex items-center gap-2 text-xs", PORTAL_TEXT_MUTED)}>
                              <span>{sectionStatusLabel(status)}</span>
                              {progress.total ? <span>{progress.filled}/{progress.total} required</span> : null}
                            </span>
                            {progress.total ? (
                              <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--cc-text)_10%,transparent)]">
                                <span className="block h-full rounded-full bg-[var(--cc-accent)]" style={{ width: `${progress.ratio * 100}%` }} />
                              </span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>

            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-[var(--border)]">
                <div className="border-b border-[var(--border)] px-4 py-3">
                  <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Effort</p>
                  <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Share from the sections each person worked and how much they wrote. One long section does not outweigh the rest.</p>
                </div>
                {contributions.length ? (
                  <ul className="divide-y divide-[var(--border)]">
                    {contributions.map((row) => (
                      <li key={row.id} className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--cc-accent)_16%,transparent)] text-xs font-semibold text-[var(--cc-accent)]">
                            {activityInitials(row.name)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-3">
                              <p className={cn("truncate text-sm font-medium", PORTAL_TEXT)}>{row.name}</p>
                              <p className={cn("text-sm font-semibold tabular-nums", PORTAL_TEXT)}>{row.pct}%</p>
                            </div>
                            <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                              {row.words} word{row.words === 1 ? "" : "s"} · {row.items} field{row.items === 1 ? "" : "s"} · {row.sections} section{row.sections === 1 ? "" : "s"}
                            </p>
                            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--cc-text)_10%,transparent)]">
                              <div className="h-full rounded-full bg-[var(--cc-accent)]" style={{ width: `${row.pct}%` }} />
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={cn("px-4 py-6 text-sm", PORTAL_TEXT_MUTED)}>No saved writing yet.</p>
                )}
              </div>

              <div className="overflow-hidden rounded-xl border border-[var(--border)]">
                <div className="border-b border-[var(--border)] px-4 py-3">
                  <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>Before you submit</p>
                  <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{readyToSubmit ? "Checklist is complete." : "Finish the open items, then preview the report."}</p>
                </div>
                <ul className="divide-y divide-[var(--border)]">
                  {data.checklist.map((item) => (
                    <li key={item.id} className="flex items-start gap-2 px-4 py-2.5 text-sm">
                      {item.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cc-accent)]" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cc-text-muted)]" />}
                      <span className={PORTAL_TEXT}>{item.label}</span>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-[var(--border)] px-4 py-3">
                  <p className={cn("mb-2 text-xs", PORTAL_TEXT_MUTED)}>Each member confirms their part</p>
                  <ul className="space-y-1">
                    {data.members.map((member) => {
                      const leader = Number(member.id) === Number(data.leaderId)
                      return (
                        <li key={member.id} className={cn("flex items-center justify-between gap-2 text-sm", PORTAL_TEXT)}>
                          <span className="min-w-0 truncate">
                            {member.full_name}
                            {leader ? <span className={cn("ml-1 text-xs", PORTAL_TEXT_MUTED)}>Leader</span> : null}
                          </span>
                          <span className={cn("shrink-0 text-xs", confirmedIds.has(Number(member.id)) ? "text-[var(--cc-accent)]" : PORTAL_TEXT_MUTED)}>
                            {confirmedIds.has(Number(member.id)) ? "Confirmed" : "Not yet"}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>

            </div>
          </div>
        </section>}
      </StudentModuleMenu>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="grid h-[min(85vh,860px)] max-w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="border-b border-[var(--border)] px-5 py-4 pr-12">
            <DialogTitle>{data.project.title}</DialogTitle>
            <DialogDescription>Saved answers only. Empty fields stay blank until someone fills them in.</DialogDescription>
          </DialogHeader>
          {previewLoading ? (
            <p className={cn("px-5 py-8 text-sm", PORTAL_TEXT_MUTED)}>Building the report…</p>
          ) : previewHtml ? (
            <iframe title="Submission preview" className="h-full min-h-0 w-full bg-white" srcDoc={previewHtml} />
          ) : (
            <p className={cn("px-5 py-8 text-sm", PORTAL_TEXT_MUTED)}>The preview could not be built.</p>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={submitGate != null} onOpenChange={(open) => { if (!open) setSubmitGate(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {submitGate && submitGate.missing.length === 0 && submitGate.openItems.length === 0
                ? "Clear to submit"
                : "Not ready to submit"}
            </DialogTitle>
            <DialogDescription>
              {submitGate && submitGate.missing.length === 0 && submitGate.openItems.length === 0
                ? "Every group member has confirmed their part. Submit the report now?"
                : "Fix the items below, then come back to submit."}
            </DialogDescription>
          </DialogHeader>
          {submitGate && (submitGate.missing.length > 0 || submitGate.openItems.length > 0) ? (
            <div className="space-y-3 text-sm">
              {submitGate.missing.length ? (
                <div>
                  <p className={cn("font-medium", PORTAL_TEXT)}>Still need a confirmation</p>
                  <ul className={cn("mt-1 list-disc pl-5", PORTAL_TEXT_MUTED)}>
                    {submitGate.missing.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {submitGate.openItems.length ? (
                <div>
                  <p className={cn("font-medium", PORTAL_TEXT)}>Checklist still open</p>
                  <ul className={cn("mt-1 list-disc pl-5", PORTAL_TEXT_MUTED)}>
                    {submitGate.openItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSubmitGate(null)}>
              {submitGate && submitGate.missing.length === 0 && submitGate.openItems.length === 0 ? "Not yet" : "Close"}
            </Button>
            {submitGate && submitGate.missing.length === 0 && submitGate.openItems.length === 0 ? (
              <Button
                type="button"
                onClick={() => {
                  void (async () => {
                    const result = await confirmSubmit("submit")
                    if (!result.ok) {
                      setSubmitGate({ missing: result.missing.length ? result.missing : ["Submission was blocked"], openItems: [] })
                      return
                    }
                    setSubmitGate(null)
                  })()
                }}
              >
                Submit report
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
