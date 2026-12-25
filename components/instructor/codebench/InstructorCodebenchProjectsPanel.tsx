"use client"

import { useMemo, useState } from "react"
import { InstructorProjectCard } from "./InstructorProjectCard"
import type { useCodebenchIde } from "@/hooks/use-codebench-ide"
import { instructorCodebenchOwnerKey } from "@/lib/codebench-instructor-scope"
import { projectHistoryIndex } from "@/lib/codebench-instructor-version-history"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, Plus } from "lucide-react"
import { LecturePagination } from "../lectures/lecture-pagination"
import { CODEBENCH_LANGUAGES } from "@/lib/codebench-languages"
type Props = {
  ide: ReturnType<typeof useCodebenchIde>
  onOpenWorkspace?: () => void
}

export function InstructorCodebenchProjectsPanel({ ide, onOpenWorkspace }: Props) {
  const [q, search] = useState(""),
    [lang, setLang] = useState("all"),
    [sort, order] = useState("recent"),
    [page, go] = useState(1)
  const [name, setName] = useState(""),
    [adding, add] = useState(false)
  const history = useMemo(() => projectHistoryIndex(instructorCodebenchOwnerKey()), [])
  const languages = CODEBENCH_LANGUAGES.filter((l) =>
    ide.projects.some((p) => p.nodes.some((f) => f.languageId === l.id)),
  )
  const term = q.trim().toLowerCase()
  const projects = ide.projects
    .filter(
      (p) =>
        (lang === "all" || p.nodes.some((f) => f.languageId === lang)) &&
        [p.name, ...p.nodes.map((f) => f.name)].some((n) => n.toLowerCase().includes(term)),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "files"
          ? b.nodes.filter((n) => n.kind === "file").length - a.nodes.filter((n) => n.kind === "file").length
          : b.updatedAt - a.updatedAt,
    )
  const duplicate = ide.projects.some((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase())
  const current = Math.min(page, Math.max(1, Math.ceil(projects.length / 8)))
  return (
    <section data-lecture-pane="" className="min-h-0 space-y-4 overflow-y-auto pr-1">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Projects <span className="text-sm font-normal text-[var(--cc-text-muted)]">({projects.length})</span>
        </h2>
        <Button size="sm" onClick={() => add(!adding)} aria-expanded={adding}>
          <Plus size={16} />
          New project
        </Button>
      </header>
      {adding && (
        <form
          className="flex flex-wrap gap-2 rounded-xl border p-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim() || duplicate) return
            ide.createProject(name.trim())
            onOpenWorkspace?.()
          }}
        >
          <Input
            autoFocus
            aria-label="Project name"
            className="min-w-0 flex-1 basis-44"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              add(false)
              setName("")
            }}
          >
            Cancel
          </Button>
          <Button disabled={!name.trim() || duplicate}>Create and open</Button>
          {duplicate && (
            <p role="alert" className="w-full text-xs">
              Choose a unique project name.
            </p>
          )}
        </form>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search size={15} className="absolute left-3 top-3 text-[var(--cc-text-muted)]" />
          <Input
            type="search"
            aria-label="Search projects"
            placeholder="Search projects and files"
            className="h-10 pl-9 shadow-none"
            value={q}
            onChange={(e) => {
              search(e.target.value)
              go(1)
            }}
          />
        </div>
        <Select
          value={lang}
          onValueChange={(v) => {
            setLang(v)
            go(1)
          }}
        >
          <SelectTrigger aria-label="Project language" className="h-10 w-auto gap-3 shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All languages</SelectItem>
            {languages.map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={sort}
          onValueChange={(v) => {
            order(v)
            go(1)
          }}
        >
          <SelectTrigger aria-label="Sort projects" className="h-10 w-auto gap-3 shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Last updated</SelectItem>
            <SelectItem value="name">Name A–Z</SelectItem>
            <SelectItem value="files">Most files</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {!projects.length && (
        <div className="rounded-xl border border-dashed p-6 text-center text-sm">
          No matching projects.{" "}
          <Button
            variant="link"
            onClick={() => {
              search("")
              setLang("all")
              go(1)
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
      <div className="grid gap-3 @[680px]/codebench-panel:grid-cols-2">
        {projects.slice((current - 1) * 8, current * 8).map((p) => (
          <InstructorProjectCard
            key={p.id}
            project={p}
            snapshots={history.get(p.id) ?? []}
            isActive={ide.project.id === p.id}
            onOpen={(file) => {
              ide.switchProject(p.id)
              if (file) ide.openFile(file)
              onOpenWorkspace?.()
            }}
          />
        ))}
      </div>
      <LecturePagination count={projects.length} label="Project" size={8} page={current} change={go} />
    </section>
  )
}
