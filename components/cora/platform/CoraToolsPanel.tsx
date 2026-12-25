"use client"

import { useEffect, useMemo, useState } from "react"
import { Search, Star, ArrowUpRight, Sparkles, Layers, Clock3 } from "lucide-react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
const AIToolsSlidePanel = dynamic(
  () => import("@/components/ai-tutor/AIToolsSlidePanel").then((m) => m.AIToolsSlidePanel),
  {
    loading: () => (
      <div role="status" className="fixed right-0 top-16 z-50 h-screen w-96 max-w-full bg-card p-5 shadow-xl">
        Opening tool…
      </div>
    ),
  },
)
import type { CoraStudentContextPayload } from "@/lib/cora/fetch-student-context"
import type { CoraPlatformTab } from "@/lib/cora/platform-nav"
import {
  searchStudioTools,
  loadStudioIdList,
  saveStudioIdList,
  resolveStudioDrawerToolId,
  STUDIO_FAVORITES_KEY,
  STUDIO_TOOLS,
  STUDIO_RECENT_KEY,
  STUDIO_TEMPLATES,
  STUDIO_TOOL_ICONS,
  STUDIO_WORKFLOWS,
  STUDIO_WORKSPACES,
  type StudioLaunch,
  type StudioTool,
  type StudioWorkspaceId,
} from "@/lib/cora/studio-workspace"
import { isStudioToolChat } from "@/lib/cora/studio-tool-chat"

type Props = {
  onDraft?: (text: string, files?: import("@/lib/cora/chat-attachments").ChatAttachment[]) => void
  studentId: string
  studentDatabaseId?: number | null
  studentFirstName?: string
  studentContext?: CoraStudentContextPayload | null
  initialToolId?: string | null
  onNavigate?: (tab: CoraPlatformTab) => void
}

export function CoraToolsPanel({
  onDraft,
  studentId,
  studentDatabaseId,
  studentFirstName,
  studentContext = null,
  initialToolId = null,
  onNavigate,
}: Props) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<StudioWorkspaceId | "all" | "saved" | "recent">("all")
  const [selectedTool, select] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<string[]>([])
  const [recent, setRecent] = useState<string[]>([])
  const scope = studentId + "." + (studentContext?.account?.courseCode ?? "")
  const savedKey = STUDIO_FAVORITES_KEY + "." + scope
  const recentKey = STUDIO_RECENT_KEY + "." + scope
  useEffect(() => {
    setFavorites(loadStudioIdList(savedKey))
    setRecent(loadStudioIdList(recentKey))
  }, [savedKey, recentKey])
  useEffect(() => {
    if (!initialToolId) return
    if (isStudioToolChat(initialToolId)) select(initialToolId)
    else setQuery(initialToolId.replaceAll("-", " "))
  }, [initialToolId])
  const tools = useMemo(() => {
    const results = searchStudioTools(query)
    if (filter === "recent") return recent.flatMap((id) => results.filter((t) => t.id === id))
    return results.filter(
      (t) => filter === "all" || (filter === "saved" ? favorites.includes(t.id) : filter === t.workspace),
    )
  }, [filter, query, recent, favorites])
  function launch(intent: StudioLaunch, tool?: StudioTool) {
    if (tool) {
      const next = [tool.id, ...recent.filter((id) => id !== tool.id)].slice(0, 8)
      setRecent(next)
      saveStudioIdList(recentKey, next)
    }
    if (intent.kind === "tab") return onNavigate?.(intent.tab)
    if (intent.kind === "href") return router.push(intent.href)
    const drawer = resolveStudioDrawerToolId(intent)
    if (drawer && isStudioToolChat(drawer)) return select(drawer)
    onDraft?.(
      intent.kind === "prompt"
        ? intent.prompt
        : "Help me use " + (tool?.title ?? intent.toolId) + " for my course.",
    )
  }
  const topic = studentContext?.strugglingTopics?.[0]
  const filters = [
    { id: "all", label: "All tools" },
    ...STUDIO_WORKSPACES,
    { id: "saved", label: "Saved" },
    { id: "recent", label: "Recent" },
  ] as const
  return (
    <div className="@container/studio space-y-5 pb-6">
      <header className="relative isolate overflow-hidden rounded-2xl bg-[#171933] p-5 text-white sm:p-7">
        <svg
          viewBox="0 0 300 190"
          aria-hidden
          className="pointer-events-none absolute right-0 top-0 -z-10 h-full w-1/3 opacity-15 @[560px]/studio:opacity-90"
        >
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <path
              key={n}
              d="M40 58 155 8 270 58 155 108Z"
              transform={"translate(0 " + n * 15 + ")"}
              fill={n === 0 ? "#7971ff" : "none"}
              stroke={n < 3 ? "#a49cff" : "#66e6d2"}
              strokeWidth="2"
            />
          ))}
        </svg>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-teal-200">
          <Layers size={16} />
          Cora Studio
        </p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight @[560px]/studio:w-2/3 @[700px]/studio:text-3xl">What will you create?</h2>
        <p className="mt-2 max-w-[32rem] text-sm text-slate-200 @[560px]/studio:w-2/3">
          {topic
            ? studentFirstName + ", try a short review of " + topic + "."
            : "Build study guides, explore concepts or prepare a practice session."}
        </p>
        <button
          type="button"
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-200 px-4 text-sm font-semibold text-slate-950 hover:bg-teal-100"
          onClick={() =>
            onDraft?.(
              topic
                ? "Give me a short practice question on " + topic + " and wait for my answer."
                : "Help me choose a topic for a short study session.",
            )
          }
        >
          <Sparkles size={16} />
          Plan a review
        </button>
      </header>
      <div className="flex flex-col gap-2 @[460px]/studio:flex-row">
        <label className="flex h-12 min-w-0 @[460px]/studio:flex-1 items-center gap-3 rounded-xl border bg-background px-4 focus-within:ring-2 focus-within:ring-indigo-400">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search Studio tools"
            className="min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setFilter("all")
            }}
            placeholder={"Search " + STUDIO_TOOLS.length + " tools"}
          />
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {tools.length} found
          </span>
        </label>
        <select
          aria-label="Filter Studio tools"
          value={filter}
          onChange={event => setFilter(event.target.value as typeof filter)}
          className="h-12 rounded-xl border bg-background px-3 text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {filters.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {!tools.length && (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <p>
            {filter === "saved"
              ? "Use the star to save a tool here."
              : filter === "recent"
                ? "Tools you open will appear here."
                : "No matching tools."}
          </p>
          <button
            type="button"
            className="mt-3 underline"
            onClick={() => {
              setFilter("all")
              setQuery("")
            }}
          >
            Browse all tools
          </button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => {
          const Icon = STUDIO_TOOL_ICONS[tool.id] ?? Sparkles
          const saved = favorites.includes(tool.id)
          const tint = {
            learn: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
            practice: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
            create: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300",
            analyze: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
            plan: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
          }[tool.workspace]
          return (
            <article
              key={tool.id}
              className="group relative flex min-w-0 flex-col rounded-2xl border bg-card p-4 transition hover:border-indigo-400 hover:shadow-sm"
            >
              <span className={"mb-3 grid size-10 place-items-center rounded-xl " + tint}>
                <Icon size={20} />
              </span>
              <h3 className="text-base font-semibold">
                <button
                  type="button"
                  className="text-left after:absolute after:inset-0 after:rounded-2xl"
                  onClick={() => launch(tool.launch, tool)}
                >
                  {tool.title}
                </button>
              </h3>
              <p className="mb-4 mt-1 flex-1 text-sm text-muted-foreground">{tool.description}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock3 size={14} />
                {tool.eta}
                <ArrowUpRight className="ml-auto text-indigo-500" size={17} />
              </div>
              <button
                type="button"
                aria-pressed={saved}
                aria-label={(saved ? "Unsave " : "Save ") + tool.title}
                className="absolute right-2 top-2 grid size-10 place-items-center rounded-xl hover:bg-muted"
                onClick={() => {
                  const next = saved ? favorites.filter((x) => x !== tool.id) : [tool.id, ...favorites]
                  setFavorites(next)
                  saveStudioIdList(savedKey, next)
                }}
              >
                <Star
                  size={17}
                  className={saved ? "fill-amber-400 text-amber-500" : "text-muted-foreground"}
                />
              </button>
            </article>
          )
        })}
      </div>
      <details className="rounded-2xl border p-4">
        <summary className="cursor-pointer font-semibold">Workflows and templates</summary>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {STUDIO_WORKFLOWS.map((w) => (
            <button
              type="button"
              key={w.id}
              onClick={() => launch(w.launch)}
              className="rounded-xl bg-muted p-3 text-left text-sm"
            >
              <strong>{w.title}</strong>
              <p>{w.steps.join(" → ")}</p>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {STUDIO_TEMPLATES.map((t) => (
            <button
              type="button"
              className="rounded-xl border px-3 py-2 text-sm"
              key={t}
              onClick={() => onDraft?.("Help me create a " + t + " for my course.")}
            >
              {t}
            </button>
          ))}
        </div>
      </details>
      {selectedTool && (
        <AIToolsSlidePanel
          key={selectedTool}
          toolId={selectedTool}
          onClose={() => select(null)}
          studentId={studentId}
          studentDatabaseId={studentDatabaseId}
          studentFirstName={studentFirstName}
          studentContext={studentContext}
          onNavigate={onNavigate}
          autoStart={false}
        />
      )}
    </div>
  )
}
