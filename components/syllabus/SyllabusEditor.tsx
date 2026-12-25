"use client"

import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import dynamic from "next/dynamic"
import { useMemo, useEffect, useRef, useState } from "react"
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { BookOpen, Loader2, Plus, Save, Send } from "lucide-react"
import { toast } from "@/lib/app-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Eye, RotateCcw, Search } from "lucide-react"
const SyllabusCanvas = dynamic(
  () => import("@/components/syllabus/SyllabusCanvas").then((m) => m.SyllabusCanvas),
  { loading: () => <p role="status">Loading…</p> },
)
import { SyllabusSectionEditor } from "@/components/syllabus/SyllabusSectionEditor"
const SyllabusViewer = dynamic(
  () => import("@/components/syllabus/SyllabusViewer").then((m) => m.SyllabusViewer),
  { loading: () => <p role="status">Loading…</p> },
)
const SyllabusPdfUploadSection = dynamic(
  () => import("@/components/syllabus/SyllabusPdfUploadSection").then((m) => m.SyllabusPdfUploadSection),
  { loading: () => <p role="status">Loading…</p> },
)
const SyllabusLogoUploadSection = dynamic(
  () => import("@/components/syllabus/SyllabusLogoUploadSection").then((m) => m.SyllabusLogoUploadSection),
  { loading: () => <p role="status">Loading…</p> },
)
const SyllabusExchangePanel = dynamic(
  () => import("@/components/syllabus/SyllabusExchangePanel").then((m) => m.SyllabusExchangePanel),
  { loading: () => <p role="status">Loading…</p> },
)
import { SyllabusProvenanceBanner } from "@/components/syllabus/SyllabusProvenanceBanner"
import { FacultyIntegratedToolbar } from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { SyllabusAccentProvider } from "@/lib/syllabus/syllabus-accent"
import { PORTAL_CARD, PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"
import { resolveUniversityBranding } from "@/lib/syllabus/university-branding"
import type { CourseSyllabus, SyllabusContentMode, SyllabusSection } from "@/lib/syllabus/types"
import type { SyllabusCourseInfo } from "@/lib/syllabus/syllabus-course-info"
import { getDefaultSyllabusTemplate } from "@/lib/syllabus/default-template"

export type SyllabusEditorPanel = "structured" | "pdf" | "branding" | "exchange" | "canvas"

type SyllabusEditorProps = {
  courseId: number
  courseInfo?: SyllabusCourseInfo | null
  initial: CourseSyllabus
  onSaved?: (s: CourseSyllabus) => void
  onDirty?: (dirty: boolean) => void
  onBusy?: (busy: boolean) => void
  onPanelChange?: (panel: SyllabusEditorPanel) => void
  saveUrl: string
  buildHeaders: () => Record<string, string>
  activePanel?: SyllabusEditorPanel
  onStatusChange?: (status: CourseSyllabus["status"] | null) => void
}

function SortableSection({
  section,
  index,
  defaultExpanded,
  onChange,
  onRemove,
  imageUploading,
  onImageUpload,
  onImageRemove,
  documentUploading,
  onDocumentUpload,
  onDocumentRemove,
}: {
  section: SyllabusSection
  index: number
  defaultExpanded?: boolean
  onChange: (section: SyllabusSection) => void
  onRemove?: () => void
  imageUploading?: boolean
  onImageUpload?: (file: File, caption?: string) => Promise<void>
  onImageRemove?: () => Promise<void>
  documentUploading?: boolean
  onDocumentUpload?: (file: File) => Promise<void>
  onDocumentRemove?: () => Promise<void>
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.sectionId,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.85 : 1,
  }

  return (
    <div id={"syllabus-" + section.sectionId} ref={setNodeRef} style={style}>
      <SyllabusSectionEditor
        section={section}
        index={index}
        defaultExpanded={defaultExpanded}
        onChange={onChange}
        onRemove={onRemove}
        dragHandleProps={{ ...attributes, ...listeners }}
        imageUploading={imageUploading}
        onImageUpload={onImageUpload}
        onImageRemove={onImageRemove}
        documentUploading={documentUploading}
        onDocumentUpload={onDocumentUpload}
        onDocumentRemove={onDocumentRemove}
      />
    </div>
  )
}

export function SyllabusEditor({
  courseInfo,
  initial,
  onSaved,
  onDirty,
  onBusy,
  onPanelChange,
  saveUrl,
  buildHeaders,
  activePanel: controlledPanel,
  onStatusChange,
}: SyllabusEditorProps) {
  const [syllabus, setSyllabus] = useState(initial)
  const [title, setTitle] = useState(initial.title)
  const [term, setTerm] = useState(initial.term)
  const [sections, setSections] = useState(initial.sections)
  const [contentMode, setContentMode] = useState(initial.contentMode)
  const [pdfUrl, setPdfUrl] = useState(initial.pdfUrl)
  const [pdfFileName, setPdfFileName] = useState(initial.pdfFileName)
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl)
  const [logoFileName, setLogoFileName] = useState(initial.logoFileName)
  const [added, setAdded] = useState("")
  const [search, setSearch] = useState("")
  const [removal, setRemoval] = useState<{ name: string; remove: () => Promise<void> } | null>(null)
  const confirmRemoval = (name: string, remove: () => Promise<void>) => async () => setRemoval({ name, remove })
  const [pending, setPending] = useState<"reset" | "draft" | "publish" | null>(null)
  const savingRef = useRef(false)
  const changedSections = useMemo(
    () => sections !== syllabus.sections && JSON.stringify(sections) !== JSON.stringify(syllabus.sections),
    [sections, syllabus.sections],
  )
  const dirty =
    title !== syllabus.title || term !== syllabus.term || contentMode !== syllabus.contentMode || changedSections
  const [saving, setSaving] = useState(false)
  const [pdfUploading, setPdfUploading] = useState(false)
  const [logoUploading, setLogoUploading] = useState(false)
  const [imageUploadingSection, setImageUploadingSection] = useState<string | null>(null)
  const [documentUploadingSection, setDocumentUploadingSection] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState(false)
  const [internalPanel, setInternalPanel] = useState<SyllabusEditorPanel>("structured")
  const activePanel = controlledPanel ?? internalPanel
  const busy = !!(saving || pdfUploading || logoUploading || imageUploadingSection || documentUploadingSection)
  useEffect(() => onDirty?.(dirty), [onDirty, dirty])
  useEffect(() => onBusy?.(busy), [onBusy, busy])
  useEffect(() => {
    setRemoval(null)
    setPreviewMode(false)
    setPending(null)
  }, [activePanel])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => onStatusChange?.(syllabus.status), [onStatusChange, syllabus.status])
  const selectPanel = onPanelChange ?? setInternalPanel
  const visible = sections.filter((s) => s.title.toLowerCase().includes(search.trim().toLowerCase()))
  const reorderSections = (next: SyllabusSection[]) =>
    next.map((section, index) => ({ ...section, order: index + 1 }))

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (search.trim() || !over || active.id === over.id) return
    const oldIndex = sections.findIndex((s) => s.sectionId === active.id)
    const newIndex = sections.findIndex((s) => s.sectionId === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    setSections(reorderSections(arrayMove(sections, oldIndex, newIndex)))
  }

  const updateSection = (sectionId: string, updated: SyllabusSection) => {
    setSections((prev) => prev.map((s) => (s.sectionId === sectionId ? updated : s)))
  }

  const removeSection = (sectionId: string) => {
    setSections((prev) => reorderSections(prev.filter((s) => s.sectionId !== sectionId)))
  }

  const addOptionalSection = (text?: string) => {
    setSearch("")
    if (text) {
      selectPanel("structured")
      setContentMode("structured")
    }
    const id = `custom-${Date.now()}`
    setAdded(id)
    setSections((prev) =>
      reorderSections([
        ...prev,
        {
          sectionId: id,
          title: text ? "eCourses syllabus" : "Additional section",
          order: prev.length + 1,
          type: "text",
          content: { markdown: text ?? "" },
          isRequired: false,
          isVisible: true,
          isEditable: true,
        },
      ]),
    )
  }

  useEffect(() => {
    if (added) document.getElementById("syllabus-" + added)?.scrollIntoView?.({ block: "center" })
  }, [added])
  const resetToTemplate = () => {
    const template = getDefaultSyllabusTemplate()
    setSearch("")
    setSections(template.sections)
    toast.message("Template loaded", { description: "Review and save when ready." })
  }

  const save = async (action: "draft" | "publish") => {
    if (busy || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      const res = await instructorApiFetch(saveUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...buildHeaders() },
        body: JSON.stringify({
          title,
          term,
          contentMode,
          sections: reorderSections(sections),
          action: action === "publish" ? "publish" : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save syllabus")
      setSyllabus(data.syllabus)
      onSaved?.(data.syllabus)
      setTitle(data.syllabus.title)
      setTerm(data.syllabus.term)
      setSections(data.syllabus.sections)
      setContentMode(data.syllabus.contentMode ?? contentMode)
      setPdfUrl(data.syllabus.pdfUrl ?? pdfUrl)
      setPdfFileName(data.syllabus.pdfFileName ?? pdfFileName)
      toast.success(action === "publish" ? "Syllabus published" : "Draft saved")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save syllabus")
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const uploadPdf = async (file: File) => {
    setPdfUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await instructorApiFetch("/api/instructor/syllabus/document", {
        method: "POST",
        headers: buildHeaders(),
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to upload PDF")
      const s = data.syllabus as CourseSyllabus
      setSyllabus(s)
      onSaved?.(s)
      setContentMode(s.contentMode)
      setPdfUrl(s.pdfUrl ?? data.pdfUrl ?? null)
      setPdfFileName(s.pdfFileName ?? file.name)
      toast.success("PDF uploaded. Choose PDF in Student view to display it.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload PDF")
    } finally {
      setPdfUploading(false)
    }
  }

  const removePdf = async () => {
    setPdfUploading(true)
    try {
      const res = await instructorApiFetch("/api/instructor/syllabus/document", {
        method: "DELETE",
        headers: buildHeaders(),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to remove PDF")
      const s = data.syllabus as CourseSyllabus
      setSyllabus(s)
      onSaved?.(s)
      setContentMode("structured")
      setPdfUrl(null)
      setPdfFileName(null)
      toast.success("PDF removed")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove PDF")
    } finally {
      setPdfUploading(false)
    }
  }

  const applySyllabusFromServer = (s: CourseSyllabus) => {
    setSyllabus(s)
    setSections(s.sections)
    setTitle(s.title)
    setTerm(s.term)
    setContentMode(s.contentMode ?? "structured")
    setPdfUrl(s.pdfUrl ?? null)
    setPdfFileName(s.pdfFileName ?? null)
    setLogoUrl(s.logoUrl ?? null)
    setLogoFileName(s.logoFileName ?? null)
    setSearch("")
  }
  useEffect(() => {
    if (!dirty && !busy && initial !== syllabus && onSaved) applySyllabusFromServer(initial)
  }, [initial, syllabus, dirty, busy, onSaved])
  const mergeAssets = (s: CourseSyllabus) => {
    setSyllabus(s)
    onSaved?.(s)
    setLogoUrl(s.logoUrl)
    setLogoFileName(s.logoFileName)
    setSections((current) =>
      current.map((row) => {
        const remote = s.sections.find((other) => other.sectionId === row.sectionId)
        if (!remote) return row
        const { imageUrl, imageCaption, imageFileName, documentUrl, documentFileName } = remote.content
        const old = syllabus.sections.find((x) => x.sectionId === row.sectionId)
        return {
          ...row,
          content: {
            ...row.content,
            imageUrl,
            imageCaption,
            imageFileName,
            documentUrl,
            documentFileName,
            markdown:
              old && old.content.markdown === row.content.markdown
                ? remote.content.markdown
                : row.content.markdown,
          },
        }
      }),
    )
  }

  const uploadSectionImage = async (sectionId: string, file: File, caption?: string) => {
    setImageUploadingSection(sectionId)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("sectionId", sectionId)
      if (caption) fd.append("caption", caption)
      const res = await instructorApiFetch("/api/instructor/syllabus/section-image", {
        method: "POST",
        headers: buildHeaders(),
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to upload image")
      if (data.syllabus) mergeAssets(data.syllabus as CourseSyllabus)
      toast.success(sectionId === "instructor-info" ? "Instructor photo uploaded" : "Textbook image uploaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload image")
    } finally {
      setImageUploadingSection(null)
    }
  }

  const removeSectionImage = async (sectionId: string) => {
    setImageUploadingSection(sectionId)
    try {
      const res = await instructorApiFetch(
        `/api/instructor/syllabus/section-image?sectionId=${encodeURIComponent(sectionId)}`,
        { method: "DELETE", headers: buildHeaders() },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to remove image")
      if (data.syllabus) mergeAssets(data.syllabus as CourseSyllabus)
      toast.success("Image removed")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove image")
    } finally {
      setImageUploadingSection(null)
    }
  }

  const uploadSectionDocument = async (sectionId: string, file: File) => {
    setDocumentUploadingSection(sectionId)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("sectionId", sectionId)
      const res = await instructorApiFetch("/api/instructor/syllabus/section-document", {
        method: "POST",
        headers: buildHeaders(),
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to upload document")
      if (data.syllabus) mergeAssets(data.syllabus as CourseSyllabus)
      toast.success("Curriculum vitae uploaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload document")
    } finally {
      setDocumentUploadingSection(null)
    }
  }

  const removeSectionDocument = async (sectionId: string) => {
    setDocumentUploadingSection(sectionId)
    try {
      const res = await instructorApiFetch(
        `/api/instructor/syllabus/section-document?sectionId=${encodeURIComponent(sectionId)}`,
        { method: "DELETE", headers: buildHeaders() },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to remove document")
      if (data.syllabus) mergeAssets(data.syllabus as CourseSyllabus)
      toast.success("Curriculum vitae removed")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove document")
    } finally {
      setDocumentUploadingSection(null)
    }
  }

  const uploadLogo = async (file: File) => {
    setLogoUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await instructorApiFetch("/api/instructor/syllabus/logo", {
        method: "POST",
        headers: buildHeaders(),
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to upload logo")
      if (data.syllabus) mergeAssets(data.syllabus as CourseSyllabus)
      toast.success("University logo uploaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload logo")
    } finally {
      setLogoUploading(false)
    }
  }

  const removeLogo = async () => {
    setLogoUploading(true)
    try {
      const res = await instructorApiFetch("/api/instructor/syllabus/logo", {
        method: "DELETE",
        headers: buildHeaders(),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to remove logo")
      if (data.syllabus) mergeAssets(data.syllabus as CourseSyllabus)
      toast.success("Custom logo removed")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove logo")
    } finally {
      setLogoUploading(false)
    }
  }

  const universityBranding = resolveUniversityBranding(courseInfo?.university)
  const defaultLogoUrl = universityBranding.logoUrl

  const previewSyllabus: CourseSyllabus | null = syllabus
    ? {
        ...syllabus,
        title,
        term,
        sections: reorderSections(sections),
        contentMode,
        pdfUrl,
        pdfFileName,
        logoUrl,
        logoFileName,
      }
    : null

  const chrome = facultyEmbedChrome("syllabus")

  const saveActions = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        className={cn("rounded-lg", chrome.quiet)}
        onClick={() => (syllabus.status === "published" ? setPending("draft") : void save("draft"))}
        disabled={busy || !title.trim() || (contentMode === "pdf" && !pdfUrl)}
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
        Save draft
      </Button>
      <Button
        type="button"
        size="sm"
        className={cn("rounded-lg", chrome.solid)}
        onClick={() => setPending("publish")}
        disabled={busy || !title.trim() || (contentMode === "pdf" && !pdfUrl)}
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        Publish
      </Button>
    </div>
  )

  if (previewMode && previewSyllabus) {
    return (
      <div className="space-y-4">
        <FacultyIntegratedToolbar
          moduleId="syllabus"
          trailing={
            <Button
              type="button"
              size="sm"
              className={cn("rounded-lg", chrome.quiet)}
              onClick={() => setPreviewMode(false)}
            >
              Back to editor
            </Button>
          }
        />
        <SyllabusAccentProvider accent="portal">
          <SyllabusViewer syllabus={previewSyllabus} courseInfo={courseInfo} showStatusBadge />
        </SyllabusAccentProvider>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {activePanel === "canvas" && <SyllabusCanvas onCopy={addOptionalSection} />}
      {activePanel === "exchange" &&
        (dirty ? (
          <p>Save your changes before applying another template.</p>
        ) : (
          <SyllabusExchangePanel
            buildHeaders={buildHeaders}
            onApplied={(s) => {
              applySyllabusFromServer(s)
              onSaved?.(s)
              selectPanel(s.contentMode)
            }}
          />
        ))}
      {activePanel !== "exchange" && activePanel !== "canvas" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              Student view
              <select
                aria-label="Student view"
                className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-2 text-sm"
                value={contentMode}
                onChange={(e) => setContentMode(e.target.value as SyllabusContentMode)}
              >
                <option value="structured">Sections</option>
                <option value="pdf" disabled={!pdfUrl}>
                  PDF
                </option>
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={contentMode === "pdf" && !pdfUrl}
                onClick={() => setPreviewMode(true)}
              >
                <Eye size={15} />
                Preview
              </Button>
              {saveActions}
            </div>
          </div>
          {pending && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] p-3 text-sm"
            >
              <p className="min-w-0 flex-1 basis-52">
                {pending === "reset"
                  ? "Replace your sections with the default template?"
                  : pending === "draft"
                    ? "Saving as a draft will hide the published syllabus from students."
                    : "Publish this syllabus for students" +
                      (syllabus.sessionId ? " in this section?" : " in all sections?")}
              </p>
              <Button variant="outline" size="sm" onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setPending(null)
                  if (pending === "reset") resetToTemplate()
                  else void save(pending)
                }}
              >
                Confirm {pending === "reset" ? "reset" : pending}
              </Button>
            </div>
          )}
          <Dialog
            open={!!removal}
            onOpenChange={(v) => {
              if (!v) setRemoval(null)
            }}
          >
            <DialogContent>
              <DialogTitle>Remove attachment?</DialogTitle>
              <DialogDescription>
                This will immediately remove the {removal?.name} from the syllabus.
              </DialogDescription>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRemoval(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    setRemoval(null)
                    void removal?.remove()
                  }}
                >
                  Remove
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <fieldset disabled={busy || !!removal} className="min-w-0 space-y-4">
            {syllabus?.templateProvenance ? (
              <SyllabusProvenanceBanner provenance={syllabus.templateProvenance} />
            ) : null}

            <div className="space-y-4">
              <div className={cn("grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(7rem,25%)]")}>
                <div className="space-y-1.5">
                  <Label htmlFor="syllabus-title" className={cn("text-xs", PORTAL_TEXT)}>
                    Syllabus title
                  </Label>
                  <Input
                    id="syllabus-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="h-10 rounded-xl border border-[var(--border)] bg-transparent shadow-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="syllabus-term" className={cn("text-xs", PORTAL_TEXT)}>
                    Term
                  </Label>
                  <Input
                    id="syllabus-term"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    className="h-10 rounded-xl border border-[var(--border)] bg-transparent shadow-none"
                  />
                </div>
              </div>

              {activePanel === "structured" ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex h-10 min-w-0 flex-1 basis-48 items-center gap-2 rounded-xl border border-[var(--border)] px-3 focus-within:border-violet-500">
                      <Search size={16} />
                      <input
                        type="search"
                        aria-label="Find a section"
                        placeholder="Find a section"
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </label>
                    <Button variant="outline" size="sm" onClick={() => setPending("reset")}>
                      <RotateCcw size={14} />
                      Reset template
                    </Button>
                    <Button size="sm" className={chrome.quiet} onClick={() => addOptionalSection()}>
                      <Plus size={15} />
                      Add section
                    </Button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300" role="status">
                    {search.trim()
                      ? visible.length +
                        (visible.length === 1 ? " match" : " matches") +
                        " · Clear search to reorder"
                      : sections.length +
                        " sections · " +
                        sections.filter((s) => s.isVisible).length +
                        " visible to students"}
                  </p>
                  {!visible.length && search.trim() && (
                    <Button variant="outline" onClick={() => setSearch("")}>
                      Clear search
                    </Button>
                  )}
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext
                      items={sections.map((s) => s.sectionId)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-2">
                        {sections.length === 0 ? (
                          <div className={cn(PORTAL_CARD, "flex flex-col items-center px-6 py-14 text-center")}>
                            <div className={cn("mb-3", chrome.iconBadge())}>
                              <BookOpen className="h-5 w-5 !text-white" />
                            </div>
                            <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>No sections yet</p>
                            <p className={cn("mt-1 max-w-sm text-xs", PORTAL_TEXT_MUTED)}>
                              Add a custom section or load the course template to get started.
                            </p>
                          </div>
                        ) : (
                          visible.map((section) => (
                            <SortableSection
                              key={section.sectionId}
                              section={section}
                              index={sections.indexOf(section)}
                              defaultExpanded={section.sectionId === added}
                              onChange={(updated) => updateSection(section.sectionId, updated)}
                              onRemove={!section.isRequired ? () => removeSection(section.sectionId) : undefined}
                              imageUploading={imageUploadingSection === section.sectionId}
                              onImageUpload={
                                section.sectionId === "required-materials" ||
                                section.sectionId === "instructor-info"
                                  ? (file, caption) => uploadSectionImage(section.sectionId, file, caption)
                                  : undefined
                              }
                              onImageRemove={
                                section.sectionId === "required-materials" ||
                                section.sectionId === "instructor-info"
                                  ? confirmRemoval("image", () => removeSectionImage(section.sectionId))
                                  : undefined
                              }
                              documentUploading={documentUploadingSection === section.sectionId}
                              onDocumentUpload={
                                section.sectionId === "curriculum-vitae"
                                  ? (file) => uploadSectionDocument(section.sectionId, file)
                                  : undefined
                              }
                              onDocumentRemove={
                                section.sectionId === "curriculum-vitae"
                                  ? confirmRemoval("document", () => removeSectionDocument(section.sectionId))
                                  : undefined
                              }
                            />
                          ))
                        )}
                      </div>
                    </SortableContext>
                  </DndContext>
                </>
              ) : null}

              {activePanel === "pdf" ? (
                <>
                  <SyllabusPdfUploadSection
                    pdfUrl={pdfUrl}
                    pdfFileName={pdfFileName}
                    title={title}
                    uploading={pdfUploading}
                    onUpload={uploadPdf}
                    onRemove={pdfUrl ? confirmRemoval("PDF", removePdf) : undefined}
                  />
                </>
              ) : null}

              {activePanel === "branding" ? (
                <>
                  <SyllabusLogoUploadSection
                    logoUrl={logoUrl}
                    logoFileName={logoFileName}
                    fallbackLogoUrl={defaultLogoUrl}
                    universityName={universityBranding.displayName}
                    primaryColor={universityBranding.primaryColor}
                    secondaryColor={universityBranding.secondaryColor}
                    uploading={logoUploading}
                    onUpload={uploadLogo}
                    onRemove={logoUrl ? confirmRemoval("custom logo", removeLogo) : undefined}
                  />
                </>
              ) : null}
            </div>
          </fieldset>
        </>
      )}
    </div>
  )
}
