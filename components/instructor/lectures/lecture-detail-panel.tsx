"use client"

import type { LucideIcon } from "lucide-react"
import {
  ArrowLeft,
  ChevronRight,
  Calendar,
  Edit,
  Eye,
  FileText,
  MessageSquare,
  PenLine,
  Presentation,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import type { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"

import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { formatLectureIndexLabel } from "@/lib/lecture-index-label"
import { cn } from "@/lib/utils"

export type LectureDetailData = {
  id: number
  week: number
  title: string
  views?: number
  comments?: number
  session_access?: string[] | null
  session: string | null
  description: string
  is_published: boolean
  pdf_url?: string | null
  original_file_url?: string | null
}

type LectureDetailPanelProps = {
  lecture: LectureDetailData
  chrome: ReturnType<typeof facultyEmbedChrome>
  onBack: () => void
  onPreview: () => void
  onSlideDeck: () => void
  onSlides: () => void
  onWorkspace: () => void
  onMaterials: () => void
  onComments: () => void
  onEdit: () => void
  onSamplePractice: () => void
  onDelete: () => void
}

type ActionTile = {
  hint: string
  label: string
  icon: LucideIcon
  onClick: () => void
}

function parseLectureTitle(title: string): { courseLine: string | null; lectureLine: string } {
  const dash = title.indexOf(" — ")
  if (dash <= 0) return { courseLine: null, lectureLine: title }
  return {
    courseLine: title.slice(0, dash).trim(),
    lectureLine: title.slice(dash + 3).trim(),
  }
}

function parseLectureDescription(description: string): {
  scheduledLabel: string | null
  body: string
} {
  const trimmed = description.trim()
  if (!trimmed) return { scheduledLabel: null, body: "" }
  const match = /^Scheduled:\s*([^.]+)\.\s*([\s\S]*)$/i.exec(trimmed)
  if (!match) return { scheduledLabel: null, body: trimmed }
  return {
    scheduledLabel: match[1].trim(),
    body: match[2].trim(),
  }
}

function StatusPill({ published }: { published: boolean }) {
  if (published) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
        Published
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" aria-hidden />
      Draft
    </span>
  )
}

export function LectureDetailPanel({
  lecture,
  chrome,
  onBack,
  onPreview,
  onSlideDeck,
  onSlides,
  onWorkspace,
  onMaterials,
  onComments,
  onEdit,
  onSamplePractice,
  onDelete,
}: LectureDetailPanelProps) {
  const { courseLine, lectureLine } = parseLectureTitle(lecture.title)
  const { scheduledLabel, body } = parseLectureDescription(lecture.description ?? "")
  const hasDeck = Boolean(lecture.pdf_url || lecture.original_file_url)

  const groups: { name: string; tools: ActionTile[] }[] = [
    {
      name: "Teaching materials",
      tools: [
        {
          label: "Slide deck",
          hint: hasDeck ? "View or replace the attached file" : "Attach a PDF or PowerPoint",
          icon: FileText,
          onClick: onSlideDeck,
        },
        { label: "Slides", hint: "Build interactive HTML slides", icon: Presentation, onClick: onSlides },
        { label: "Materials", hint: "Manage links and view counts", icon: Upload, onClick: onMaterials },
      ],
    },
    {
      name: "Class activities",
      tools: [
        { label: "Workspace", hint: "Set up in-class questions", icon: PenLine, onClick: onWorkspace },
        {
          label: "Sample practice",
          hint: "Add practice to individual slides",
          icon: Sparkles,
          onClick: onSamplePractice,
        },
        { label: "Comments", hint: "Read student discussions", icon: MessageSquare, onClick: onComments },
      ],
    },
  ]
  return (
    <section className="@container/detail min-w-0 space-y-5 pb-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button className="flex items-center gap-2 py-2 text-sm font-medium hover:underline" onClick={onBack}>
          <ArrowLeft size={16} />
          All lectures
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" className="rounded-xl shadow-none" size="sm" onClick={onEdit}>
            <Edit size={15} />
            Edit details
          </Button>
          <Button
            size="sm"
            className="rounded-xl bg-[var(--cc-accent)] !text-white hover:opacity-90"
            onClick={onPreview}
          >
            <Eye size={16} />
            Preview
          </Button>
        </div>
      </div>
      <header className="space-y-3 border-b border-[var(--border)] pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className={chrome.p.iconText}>
            {courseLine || formatLectureIndexLabel(lecture.week, { title: lecture.title })}
          </span>
          <StatusPill published={lecture.is_published} />
        </div>
        <h1 className={cn("break-words text-2xl font-semibold tracking-tight", PORTAL_TEXT)}>{lectureLine}</h1>
        {scheduledLabel && (
          <p className="flex items-center gap-2 text-sm">
            <Calendar size={15} />
            {scheduledLabel}
          </p>
        )}
        {body && <p className="break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">{body}</p>}
        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 text-xs", PORTAL_TEXT_MUTED)}>
          {lecture.views != null && (
            <span className="flex items-center gap-1.5">
              <Eye size={15} />
              {lecture.views} views
            </span>
          )}
          {lecture.comments != null && (
            <span className="flex items-center gap-1.5">
              <MessageSquare size={15} />
              {lecture.comments} comments
            </span>
          )}
          {hasDeck && (
            <span className="flex items-center gap-1.5">
              <FileText size={15} />
              Deck attached
            </span>
          )}
          {lecture.session_access?.length ? (
            <span className="break-words">Sections · {lecture.session_access.join(", ")}</span>
          ) : (
            lecture.session
          )}
        </div>
      </header>
      <div className="grid gap-4 @[590px]/detail:grid-cols-2">
        {groups.map((group) => (
          <div key={group.name} className="min-w-0">
            <h2 className="mb-3 text-sm font-semibold">{group.name}</h2>
            <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)]">
              {group.tools.map(({ label, hint, icon: Icon, onClick }) => (
                <button
                  key={label}
                  aria-label={label}
                  className="group flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-offset-[-3px]"
                  onClick={onClick}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl",
                      chrome.p.softBg,
                      chrome.p.iconText,
                    )}
                  >
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-300">{hint}</span>
                  </span>
                  <ChevronRight className="shrink-0 text-muted-foreground" size={16} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          className="text-red-700 hover:bg-red-500/10 dark:text-red-300"
          onClick={onDelete}
        >
          <Trash2 size={15} />
          Delete lecture
        </Button>
      </div>
    </section>
  )
}
