"use client"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { useState, useEffect, useMemo } from "react"
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import {
  BookOpen,
  LayoutGrid,
  List,
  Search,
  Plus,
  Star,
  RefreshCw,
  ArrowRight,
  Eye,
  MessageSquare,
  FileText,
  Trash2,
} from "lucide-react"
import { filterLectures, lectureKey, type Lecture } from "@/lib/data/faculty-lectures"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "@/lib/data/fetch-json"
import { Button } from "@/components/ui/button"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { useAppConfirm } from "@/components/providers/app-confirm-provider"
import { cn } from "@/lib/utils"
type Seed = Pick<Lecture, "title" | "week" | "description">
type Props = {
  rows: Lecture[]
  mode: string
  open: (r: Lecture) => void
  create: () => void
  comments: (r: Lecture) => void
  copy: (r: Seed) => void
  label: (n: number) => string
  refresh: () => void
  fetching: boolean
  sections: { code: string; label: string }[]
  storageKey: string
}
const field =
  "order-3 min-w-0 max-w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2.5 text-sm shadow-none"
const muted = "text-xs !text-slate-600 dark:!text-slate-300"
export function LectureLibrary({
  rows,
  mode,
  open,
  create,
  comments,
  copy,
  label,
  refresh,
  fetching,
  sections,
  storageKey,
}: Props) {
  const [search, setSearch] = useState(""),
    [session, setSession] = useState("all"),
    [week, setWeek] = useState("all"),
    [status, setStatus] = useState("all"),
    [page, setPage] = useState(1)
  const [grid, setGrid] = useState(false),
    [saved, setSaved] = useState<number[]>([]),
    [warning, setWarning] = useState(false)
  const savedMode = mode === "saved",
    discussion = mode === "issues"
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey) || "[]")
      setSaved(Array.isArray(ids) ? ids.filter(Number.isSafeInteger) : [])
      setGrid(localStorage.getItem(storageKey + ".layout") === "grid")
    } catch {
      setWarning(true)
    }
  }, [storageKey])
  const toggle = (id: number) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]
    setSaved(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setWarning(true)
    }
  }
  const weeks = useMemo(() => Array.from(new Set(rows.map((r) => r.week))).sort((a, b) => a - b), [rows])
  const filtered = useMemo(
    () =>
      filterLectures(rows, search, session, week, status).filter((r) =>
        savedMode ? saved.includes(r.id) : discussion ? !!r.comments : true,
      ),
    [rows, search, session, week, status, savedMode, saved, discussion],
  )
  const total = Math.max(1, Math.ceil(filtered.length / 8)),
    current = Math.min(page, total)
  function reset() {
    setSearch("")
    setSession("all")
    setWeek("all")
    setStatus("all")
    setPage(1)
  }
  const filtering = !!search || session !== "all" || week !== "all" || status !== "all"
  const live = rows.filter((r) => r.is_published).length
  return (
    <div className="@container/library min-w-0 space-y-3 pb-1">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg @[465px]/library:text-[22px] leading-tight font-semibold tracking-tight">
            {savedMode ? "Saved templates" : discussion ? "Lecture comments" : "Lecture library"}
          </h1>
          <p className={cn(muted, "mt-1", !savedMode && !discussion && "hidden @[465px]/library:block")}>
            {savedMode
              ? "Reuse lecture details saved on this device."
              : discussion
                ? "Open a discussion to read student feedback."
                : "Manage course materials and student access."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            aria-label="Refresh lectures"
            disabled={fetching}
            onClick={refresh}
          >
            <RefreshCw className={cn("size-4", fetching && "animate-spin")} />
          </Button>
          {!discussion && (
            <Button
              className="gap-1.5 rounded-xl px-3 bg-[var(--cc-accent)] !text-white hover:opacity-90"
              aria-label="New lecture"
              onClick={create}
            >
              <Plus size={16} />
              <span className="hidden @[420px]/library:inline">New lecture</span>
              <span className="@[420px]/library:hidden">New</span>
            </Button>
          )}
        </div>
      </header>
      {!discussion && !savedMode && (
        <div
          className="grid grid-cols-2 @[300px]/library:flex @[300px]/library:flex-wrap gap-1 @[380px]/library:gap-1.5"
          role="group"
          aria-label="Publication and deck filters"
        >
          {(
            [
              ["all", "All", rows.length],
              ["published", "Published", live],
              ["draft", "Drafts", rows.length - live],
              ["deck", "With deck", rows.filter((r) => r.original_file_url || r.pdf_url).length],
            ] as const
          ).map(([value, text, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value)
                setPage(1)
              }}
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-full border px-2 @[380px]/library:px-3 py-1.5 text-[11px] @[380px]/library:text-xs font-medium transition-colors",
                status === value
                  ? "border-transparent bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] dark:text-violet-200"
                  : "border-[var(--border)] text-slate-600 dark:text-slate-300 hover:bg-muted",
              )}
            >
              <span className="hidden @[380px]/library:inline">{text}</span>
              <span className="@[380px]/library:hidden">{value === "deck" ? "Decks" : text}</span>
              <span className="tabular-nums">{count}</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <label
          className={cn(field, "flex order-1 flex-1 basis-36 items-center gap-2 focus-within:border-violet-500")}
        >
          <Search size={16} />
          <input
            type="search"
            className="w-full min-w-0 bg-transparent outline-none"
            aria-label="Search lectures"
            placeholder="Search lectures"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </label>
        {sections.length > 0 && (
          <Select
            value={session}
            onValueChange={(v) => {
              setSession(v)
              setPage(1)
            }}
          >
            <SelectTrigger
              className={cn(
                field,
                "max-w-[12rem] flex-1 basis-36 @[575px]/library:w-40 @[575px]/library:flex-none focus-visible:ring-1",
              )}
              aria-label="Section"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              collisionPadding={10}
              className="max-h-[min(18rem,var(--radix-select-content-available-height))] max-w-[min(22rem,90vw)] [&_[role=option]]:py-2 [&_[role=option]]:rounded-lg"
            >
              <SelectItem value="all">All sections</SelectItem>
              {sections.map((s) => (
                <SelectItem key={s.code} value={s.code}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select
          value={week}
          onValueChange={(v) => {
            setWeek(v)
            setPage(1)
          }}
        >
          <SelectTrigger
            className={cn(
              field,
              "flex-1 basis-36 @[575px]/library:w-36 @[575px]/library:flex-none focus-visible:ring-1",
            )}
            aria-label="Lecture number"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent
            position="popper"
            collisionPadding={10}
            className="max-h-[min(18rem,var(--radix-select-content-available-height))] max-w-[min(22rem,90vw)] [&_[role=option]]:py-2 [&_[role=option]]:rounded-lg"
          >
            <SelectItem value="all">All numbers</SelectItem>
            {weeks.map((w) => (
              <SelectItem key={w} value={String(w)}>
                {label(w)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(discussion || savedMode) && (
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
          >
            <SelectTrigger className={cn(field, "w-36 focus-visible:ring-1")} aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              collisionPadding={10}
              className="max-h-[min(18rem,var(--radix-select-content-available-height))] max-w-[min(22rem,90vw)] [&_[role=option]]:py-2 [&_[role=option]]:rounded-lg"
            >
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="draft">Drafts</SelectItem>
              <SelectItem value="deck">With deck</SelectItem>
            </SelectContent>
          </Select>
        )}
        <div
          role="group"
          aria-label="Lecture layout"
          className="order-2 @[575px]/library:order-last flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--card)] p-[3px]"
        >
          {[List, LayoutGrid].map((Icon, i) => (
            <button
              key={i}
              type="button"
              className={cn(
                "inline-flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[var(--cc-accent)]",
                grid === !!i
                  ? "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] dark:bg-violet-400/25 dark:text-violet-200"
                  : "text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10",
              )}
              aria-pressed={grid === !!i}
              aria-label={i ? "Grid view" : "List view"}
              onClick={() => {
                setGrid(!!i)
                try {
                  localStorage.setItem(storageKey + ".layout", i ? "grid" : "list")
                } catch {
                  setWarning(true)
                }
              }}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
      </div>
      {warning && <p role="status">Device preferences are unavailable. Changes will last for this visit.</p>}
      {filtering && (
        <div className="flex justify-between gap-2 text-xs">
          <span role="status" className={muted}>
            {filtered.length} matching {filtered.length === 1 ? "lecture" : "lectures"}
          </span>
          <button className="font-medium underline underline-offset-4" onClick={reset}>
            Clear filters
          </button>
        </div>
      )}
      {!filtered.length ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-12 text-center text-sm">
          {discussion ? (
            <MessageSquare className="mx-auto mb-3 text-muted-foreground" />
          ) : savedMode ? (
            <Star className="mx-auto mb-3 text-muted-foreground" />
          ) : (
            <BookOpen className="mx-auto mb-3 text-muted-foreground" />
          )}
          {filtering
            ? "No lectures match these filters."
            : discussion
              ? "No comments on these lectures."
              : savedMode
                ? "Star a lecture in the library to save it here."
                : "No lectures yet. Create your first lecture to get started."}
        </div>
      ) : null}
      {!!filtered.length && (
        <div
          className={
            grid
              ? "grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-3"
              : "divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)]"
          }
        >
          {filtered.slice((current - 1) * 8, current * 8).map((r) => {
            const deck = r.pdf_url || r.original_file_url,
              star = saved.includes(r.id)
            return (
              <article
                key={r.id}
                className={cn(
                  "relative min-w-0 bg-[var(--card)] hover:bg-muted/40 transition-colors focus-within:bg-muted/30",
                  grid && "rounded-2xl border border-[var(--border)]",
                )}
              >
                <button
                  className={cn(
                    !savedMode && "h-full",
                    "flex w-full items-start gap-3 rounded-xl p-3 text-left focus-visible:outline-offset-[-3px] sm:p-4",
                    grid && "flex-col bg-gradient-to-b from-muted/25 to-transparent",
                  )}
                  onClick={() => (discussion ? comments(r) : open(r))}
                  aria-label={(discussion ? "Comments for " : "Open ") + r.title}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] dark:text-violet-200">
                    {deck ? <FileText size={19} /> : <BookOpen size={19} />}
                  </span>
                  <span className="flex w-full min-w-0 flex-1 flex-col gap-1">
                    <span className={cn("flex flex-wrap items-center gap-2 pr-8", muted)}>
                      {label(r.week)}
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium",
                          r.is_published
                            ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                            : "bg-muted",
                        )}
                      >
                        {r.is_published ? "Published" : "Draft"}
                      </span>
                      {deck ? "Slide deck" : ""}
                    </span>
                    <span className="line-clamp-2 break-words pr-6 text-base font-semibold leading-snug">
                      {r.title.replace(/^.{1,45}?:\s*(?:Lecture|Week)\s*\d+\s*[—–-]\s*/i, "") || r.title}
                    </span>
                    {r.description && (
                      <span
                        className={cn(
                          grid ? "line-clamp-2" : "line-clamp-1",
                          muted,
                          "break-words leading-relaxed",
                        )}
                      >
                        {r.description}
                      </span>
                    )}
                    <span className={cn(muted, "mt-auto flex flex-wrap items-center gap-3 pt-1")}>
                      <span className="flex items-center gap-1">
                        <Eye size={14} />
                        {r.views ?? "–"} views
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare size={14} />
                        {r.comments ?? "–"} comments
                      </span>
                      <ArrowRight
                        className="ml-auto hidden @[365px]/library:block text-muted-foreground"
                        size={15}
                      />
                    </span>
                  </span>
                </button>
                {!discussion && (
                  <button
                    aria-label={(star ? "Unsave " : "Save as template ") + r.title}
                    aria-pressed={star}
                    onClick={() => toggle(r.id)}
                    className="absolute right-1 top-1 rounded-lg p-2.5 hover:bg-muted"
                  >
                    <Star
                      size={17}
                      className={star ? "fill-amber-400 text-amber-600" : "text-slate-500 dark:text-slate-300"}
                    />
                  </button>
                )}
                {savedMode && (
                  <Button className="mb-3 ml-4" variant="outline" size="sm" onClick={() => copy(r)}>
                    Use template
                  </Button>
                )}
              </article>
            )
          })}
        </div>
      )}
      <LecturePagination label="Lecture" size={8} count={filtered.length} page={current} change={setPage} />
    </div>
  )
}

export function DeletedLectures() {
  const [page, setPage] = useState(1)
  const key = lectureKey(),
    client = useQueryClient(),
    { confirm } = useAppConfirm()
  const list = useQuery({
    queryKey: [...key, "deleted"],
    staleTime: 60000,
    gcTime: 300000,
    retry: false,
    queryFn: async () =>
      readJson<{ lectures: Lecture[] }>(
        await instructorApiFetch("/api/instructor/lectures/library?view=deleted", { cache: "no-store" }),
      ),
  })
  const restore = useMutation({
    mutationFn: async (id: number) => {
      if (JSON.stringify(lectureKey()) !== JSON.stringify(key)) throw Error("Course changed.")
      return readJson(
        await instructorApiFetch("/api/instructor/lectures/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "restore", id }),
        }),
      )
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  if (!list.data)
    return list.isError ? (
      <Button onClick={() => void list.refetch()}>Retry deleted lectures</Button>
    ) : (
      <ModuleListSkeleton rows={3} />
    )
  return (
    <div className="space-y-3">
      <header>
        <h2 className="text-[22px] font-semibold tracking-tight">Deleted lectures</h2>
        <p className={muted}>Restored lectures stay in draft until you publish them.</p>
      </header>
      {restore.isError && <p role="alert">Couldn’t restore the lecture. Try again.</p>}
      {!list.data.lectures.length && (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm">
          No deleted lectures in this course.
        </p>
      )}
      {list.data.lectures
        .slice((Math.min(page, Math.ceil(list.data.lectures.length / 8)) - 1) * 8)
        .slice(0, 8)
        .map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3"
          >
            <Trash2 size={18} className="text-muted-foreground" />
            <span className="min-w-0 flex-1 basis-40 break-words text-sm font-medium">
              <span className="block text-xs font-normal text-muted-foreground">Lecture {r.week}</span>
              {r.title}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={restore.isPending}
              onClick={async () => {
                if (await confirm({ title: "Restore as draft?", description: r.title })) restore.mutate(r.id)
              }}
            >
              Restore as draft
            </Button>
          </div>
        ))}
      <LecturePagination
        label="Deleted lecture"
        count={list.data.lectures.length}
        page={page}
        size={8}
        change={setPage}
      />
    </div>
  )
}
