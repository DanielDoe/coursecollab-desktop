"use client"

import { announcementScope } from "@/hooks/data/use-faculty-announcements-query"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { AnnouncementAttachmentActions } from "@/components/announcements/AnnouncementAttachmentActions"
import { useEffect, useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Loader2, Upload, X } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { AnnouncementRichTextEditor } from "@/components/announcements/AnnouncementRichTextEditor"
import { isAnnouncementContentEmpty } from "@/lib/announcement-content"
import { isInvalidPersistedAttachmentUrl } from "@/lib/announcement-attachments"

interface AnnouncementFormProps {
  instructorId: string
  courseId?: string
  section?: string | null
  scopeKey?: string
  onBusy?: (busy: boolean) => void
  initialData?: {
    id?: number
    title: string
    content: string
    pinned: boolean
    allow_reactions?: boolean
    allow_comments?: boolean
    student_content_locked?: boolean
    ai_summary?: string | null
    attachments: Array<{ name: string; url: string; type: string; file?: File }>
  }
  onSuccess?: () => void
  onCancel?: () => void
}

type FormAttachment = {
  name: string
  url: string
  type: string
  file?: File
  uploading?: boolean
  uploadKey?: string
}

function sanitizeAttachmentsForSave(
  attachments: FormAttachment[],
): Array<{ name: string; url: string; type: string }> {
  return attachments
    .filter((att) => !att.uploading && !isInvalidPersistedAttachmentUrl(att.url))
    .map(({ name, url, type }) => ({ name, url, type }))
}

export function AnnouncementForm({
  instructorId,
  courseId,
  section,
  scopeKey,
  onBusy,
  initialData,
  onSuccess,
  onCancel,
}: AnnouncementFormProps) {
  const [target, setTarget] = useState(section || "all")
  const fileInput = useRef<HTMLInputElement>(null)
  const submitting = useRef(false)
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [aiSummaryPreview, setAiSummaryPreview] = useState(initialData?.ai_summary?.trim() ?? "")
  const [formData, setFormData] = useState({
    title: initialData?.title || "",
    content: initialData?.content || "",
    pinned: initialData?.pinned || false,
    allow_reactions: initialData?.allow_reactions !== undefined ? initialData.allow_reactions : true,
    allow_comments: initialData?.allow_comments !== undefined ? initialData.allow_comments : true,
    student_content_locked: initialData?.student_content_locked ?? false,
    attachments: (initialData?.attachments || []).filter(
      (att) => !isInvalidPersistedAttachmentUrl(att.url),
    ) as FormAttachment[],
  })

  useEffect(() => {
    if (!initialData?.attachments?.length) return
    const invalid = initialData.attachments.filter((att) => isInvalidPersistedAttachmentUrl(att.url))
    if (invalid.length > 0) {
      toast({
        title: "Attachments need re-upload",
        description: `${invalid.length} file(s) were not stored correctly. Add them again before saving.`,
        variant: "destructive",
      })
    }
  }, [initialData?.attachments, toast])

  useEffect(() => {
    setAiSummaryPreview(initialData?.ai_summary?.trim() ?? "")
  }, [initialData?.ai_summary, initialData?.id])

  const uploadFileToServer = async (file: File) => {
    if (!courseId) {
      throw new Error("Select a course before uploading files.")
    }
    const fd = new FormData()
    fd.append("file", file)
    const res = await instructorApiFetch("/api/announcements/upload", {
      method: "POST",
      headers: {
        "x-instructor-id": instructorId,
        "x-course-id": courseId,
      },
      body: fd,
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(data.error || `Failed to upload ${file.name}`)
    }
    return {
      name: data.name as string,
      url: data.url as string,
      type: data.type as string,
    }
  }

  const isEditing = !!initialData?.id

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.title.trim() || isAnnouncementContentEmpty(formData.content)) {
      toast({
        title: "Validation Error",
        description: "Title and content are required",
        variant: "destructive",
      })
      return
    }

    if (formData.attachments.some((att) => att.uploading)) {
      toast({
        title: "Upload in progress",
        description: "Wait for all files to finish uploading before saving.",
        variant: "destructive",
      })
      return
    }

    if (submitting.current) return
    if (scopeKey && JSON.stringify(announcementScope().key) !== scopeKey) {
      toast({
        title: "Course changed",
        description: "Reopen the composer for the current section.",
        variant: "destructive",
      })
      return
    }
    submitting.current = true
    onBusy?.(true)
    setLoading(true)

    try {
      const uploadAttachment = async (att: FormAttachment) => {
        if (att.file && isInvalidPersistedAttachmentUrl(att.url)) {
          return uploadFileToServer(att.file)
        }
        if (isInvalidPersistedAttachmentUrl(att.url)) {
          throw new Error(
            `Attachment "${att.name}" must be uploaded to the server. Remove it and add the file again.`,
          )
        }
        return { name: att.name, url: att.url, type: att.type }
      }

      const persistedAttachments = sanitizeAttachmentsForSave(
        await Promise.all(formData.attachments.map(uploadAttachment)),
      )

      const url = isEditing ? `/api/announcements/${initialData.id}` : "/api/announcements"

      const method = isEditing ? "PUT" : "POST"

      const response = await instructorApiFetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-instructor-id": instructorId,
          ...(courseId ? { "x-course-id": courseId } : {}),
        },
        body: JSON.stringify({
          ...formData,
          attachments: persistedAttachments,
          ...(!isEditing ? { target_session: target } : {}),
          ...(courseId ? { course_id: Number(courseId) } : {}),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to save announcement")
      }

      const savedSummary =
        typeof data.announcement?.ai_summary === "string" ? data.announcement.ai_summary.trim() : ""
      if (savedSummary) setAiSummaryPreview(savedSummary)

      toast({
        title: isEditing ? "Announcement Updated" : "Announcement Created",
        description: isEditing
          ? savedSummary
            ? "Changes saved. Review the mobile summary for accuracy."
            : "Your announcement has been updated successfully"
          : savedSummary
            ? "Published — students will see the AI summary on mobile and dashboard cards."
            : "Your announcement has been created and is now visible to students",
      })

      onSuccess?.()
    } catch (error) {
      console.error("Error saving announcement:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save announcement",
        variant: "destructive",
      })
    } finally {
      submitting.current = false
      onBusy?.(false)
      setLoading(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length) return

    if (!courseId) {
      toast({
        title: "Course required",
        description: "Select a course before uploading files.",
        variant: "destructive",
      })
      e.target.value = ""
      return
    }

    let uploadedCount = 0

    for (const file of Array.from(files)) {
      const uploadKey = `${file.name}-${file.size}-${Date.now()}`

      setFormData((prev) => ({
        ...prev,
        attachments: [
          ...prev.attachments,
          {
            name: file.name,
            url: "",
            type: file.type || "application/octet-stream",
            file,
            uploading: true,
            uploadKey,
          },
        ],
      }))

      try {
        const uploaded = await uploadFileToServer(file)
        uploadedCount += 1
        setFormData((prev) => ({
          ...prev,
          attachments: prev.attachments.map((att) => (att.uploadKey === uploadKey ? { ...uploaded } : att)),
        }))
      } catch (error) {
        setFormData((prev) => ({
          ...prev,
          attachments: prev.attachments.filter((att) => att.uploadKey !== uploadKey),
        }))
        toast({
          title: "Upload failed",
          description: error instanceof Error ? error.message : `Failed to upload ${file.name}`,
          variant: "destructive",
        })
      }
    }

    if (uploadedCount > 0) {
      toast({
        title: "Files uploaded",
        description: `${uploadedCount} file(s) saved to the server and ready to attach`,
      })
    }

    e.target.value = ""
  }

  const removeAttachment = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index),
    }))
  }

  const uploading = formData.attachments.some((a) => a.uploading)
  return (
    <form className="min-w-0 space-y-4" onSubmit={handleSubmit}>
      <label className="block space-y-1.5 text-sm font-medium">
        Title
        <Input
          required
          aria-label="Announcement title"
          className="mt-1.5 h-10 rounded-xl border shadow-none"
          placeholder="What should students know?"
          disabled={loading}
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
        />
      </label>
      {!isEditing && section && section !== "all" && (
        <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
          Audience
          <select
            aria-label="Audience"
            className="min-w-0 max-w-full rounded-lg border !bg-white p-2 dark:!bg-zinc-900 dark:[color-scheme:dark]"
            disabled={loading}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            <option value={section}>{section} only</option>
            <option value="all">All sections of this course</option>
          </select>
        </label>
      )}
      <div className="min-w-0 space-y-1.5">
        <p className="text-sm font-medium">Message</p>
        <AnnouncementRichTextEditor
          value={formData.content}
          onChange={(content) => setFormData((prev) => ({ ...prev, content }))}
          disabled={loading}
          placeholder="Write your announcement…"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.gif,.webp,.txt,.zip"
          multiple
          className="hidden"
          onChange={handleFileUpload}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || uploading}
          onClick={() => fileInput.current?.click()}
        >
          <Upload />
          Attach files
        </Button>
        <span className="text-xs text-[var(--cc-text-muted)]">25 MB per file</span>
      </div>
      {formData.attachments.map((a, i) => (
        <div
          key={a.uploadKey || a.url + i}
          className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border p-2 text-xs"
        >
          <span className="min-w-0 flex-1 truncate">{a.name}</span>
          {a.uploading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <AnnouncementAttachmentActions attachment={a} compact />
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={"Remove " + a.name}
            disabled={loading || a.uploading}
            onClick={() => removeAttachment(i)}
          >
            <X />
          </Button>
        </div>
      ))}
      <div className="grid gap-3 rounded-xl border p-3 text-sm sm:grid-cols-2">
        {(["pinned", "allow_comments", "allow_reactions", "student_content_locked"] as const).map((key, i) => {
          const label = ["Pin to top", "Allow comments", "Allow reactions", "Lock content for students"][i]
          return (
            <label key={key} className="flex items-center justify-between gap-2">
              {label}
              <Switch
                aria-label={label}
                checked={formData[key]}
                disabled={loading}
                onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, [key]: checked }))}
              />
            </label>
          )
        })}
      </div>
      {aiSummaryPreview && initialData?.title === formData.title && initialData.content === formData.content && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Current mobile summary</summary>
          <p className="pt-2">{aiSummaryPreview}</p>
        </details>
      )}
      <div className="sticky -bottom-4 flex flex-wrap items-center justify-end gap-2 border-t bg-[var(--card)] py-3 sm:-bottom-6">
        <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button
          className="!text-white"
          type="submit"
          disabled={loading || uploading || !formData.title.trim() || isAnnouncementContentEmpty(formData.content)}
        >
          {loading && <Loader2 className="animate-spin" />}
          {isEditing ? "Save changes" : "Publish announcement"}
        </Button>
      </div>
    </form>
  )
}
