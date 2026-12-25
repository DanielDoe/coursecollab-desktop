"use client"

import { FolderOpen, FileCode2, History, ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { IdeProject } from "@/lib/codebench-ide-workspace"
import { filePath } from "@/lib/codebench-ide-workspace"
import type { InstructorProjectSnapshot } from "@/lib/codebench-instructor-version-history"
type Props = {
  project: IdeProject
  snapshots: InstructorProjectSnapshot[]
  isActive: boolean
  onOpen: (file?: string) => void
}

function formatUpdatedAt(iso: number | string) {
  const date = new Date(iso)
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

export function InstructorProjectCard({ project, snapshots, isActive, onOpen }: Props) {
  const files = project.nodes.filter((n) => n.kind === "file")
  return (
    <article className="min-w-0 self-start rounded-2xl border border-[var(--border)] bg-[var(--card)]">
      <header className="flex flex-wrap items-center gap-3 p-4">
        <span className="grid size-10 place-items-center rounded-xl bg-[var(--sidebar-accent)] text-[var(--cc-accent)]">
          <FolderOpen size={20} />
        </span>
        <div className="min-w-0 flex-1 basis-32">
          <h3 className="font-semibold [overflow-wrap:anywhere]">{project.name}</h3>
          <p className="text-xs text-[var(--cc-text-muted)]">
            {isActive ? "Current · " : ""}
            {formatUpdatedAt(project.updatedAt)}
          </p>
        </div>
        <Button size="sm" onClick={() => onOpen()}>
          Open in IDE
          <ArrowUpRight size={14} />
        </Button>
      </header>
      <div className="border-t px-4 py-3">
        <h4 className="mb-2 text-xs font-medium text-[var(--cc-text-muted)]">Files ({files.length})</h4>
        <div className="max-h-48 overflow-auto">
          {files.map((f) => (
            <button
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-[var(--sidebar-accent)]"
              key={f.id}
              onClick={() => onOpen(f.id)}
            >
              <FileCode2 size={15} className="shrink-0 text-[var(--cc-accent)]" />
              <span className="flex-1 font-mono text-xs [overflow-wrap:anywhere]">{filePath(project, f.id)}</span>
              {f.content !== f.lastSavedContent && <span className="text-xs">Edited</span>}
            </button>
          ))}
        </div>
      </div>
      <details className="border-t p-4 text-sm">
        <summary className="cursor-pointer">
          <History className="mr-2 inline" size={15} />
          Version history ({snapshots.length})
        </summary>
        {!snapshots.length && (
          <p className="mt-2 text-xs text-[var(--cc-text-muted)]">Save in the IDE to record a version.</p>
        )}
        {snapshots.map((s) => (
          <details key={s.id} className="mt-3 text-xs">
            <summary className="cursor-pointer [overflow-wrap:anywhere]">
              {s.label} · {formatUpdatedAt(s.createdAt)}
            </summary>
            {s.files.map((f) => (
              <div key={f.path} className="mt-2">
                <p className="break-all">{f.path}</p>
                <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-muted p-3">{f.content}</pre>
              </div>
            ))}
          </details>
        ))}
      </details>
    </article>
  )
}
