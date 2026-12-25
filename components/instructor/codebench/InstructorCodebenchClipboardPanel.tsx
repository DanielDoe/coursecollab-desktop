"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { FileCode2, Plus, History, Loader2, Trash2 } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { LightCodeViewer } from "@/components/light-code-viewer"
import { useAppearance } from "@/components/appearance/AppearanceProvider"
import { CODEBENCH_LANGUAGES, getCodebenchLanguage, normalizeCodebenchLanguageId } from "@/lib/codebench-languages"
import { CLIPBOARD_SYNC_MS, type CodebenchClipboardItem } from "@/lib/codebench-clipboard-shared"
import { instructorApiFetch, readInstructorApiJson } from "@/lib/instructor-api-headers"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

const AUTOSAVE_MS = 700

type Draft = { title: string; language: string; code: string }

export function InstructorCodebenchClipboardPanel({ active = true }: { active?: boolean }) {
  const [term, search] = useState("")
  const { isDark } = useAppearance()
  const [items, setItems] = useState<CodebenchClipboardItem[]>([])
  const [title, setTitle] = useState("")
  const [language, setLanguage] = useState("cpp")
  const [code, setCode] = useState(() => getCodebenchLanguage("cpp").defaultCode)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draftId, setDraftId] = useState<number | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const draftIdRef = useRef<number | null>(null)
  const skipAutosaveRef = useRef(false)
  const readyRef = useRef(false)
  const dirtyRef = useRef(false)
  const revision = useRef(0),
    busy = useRef(false)
  const lastSavedRef = useRef("")

  const load = useCallback(async (mode: "open" | "sync" = "open") => {
    const ticket = revision.current
    const res = await instructorApiFetch("/api/instructor/codebench/clipboard")
    const parsed = await readInstructorApiJson<{ items: CodebenchClipboardItem[] }>(res, "Clipboard")
    if (!parsed.ok) throw new Error(parsed.error)
    const next = parsed.data.items ?? []
    if (revision.current !== ticket || busy.current) return
    setItems(next)
    if (dirtyRef.current || skipAutosaveRef.current) return
    const openId = draftIdRef.current
    const current =
      mode === "sync" && openId != null ? (next.find((item) => item.id === openId) ?? next[0]) : next[0]
    if (current) {
      const nextTitle = current.title === "Class snippet" ? "" : current.title
      const key = JSON.stringify({ title: nextTitle, language: current.language, code: current.code })
      if (mode === "sync" && key === lastSavedRef.current && draftIdRef.current === current.id) return
      draftIdRef.current = current.id
      setDraftId(current.id)
      setTitle(nextTitle)
      setLanguage(current.language)
      setCode(current.code)
      lastSavedRef.current = key
      setSaved(true)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    load()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the clipboard.")
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
          readyRef.current = true
        }
      })
    return () => {
      cancelled = true
    }
  }, [load])
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => {
      if (document.hidden || !readyRef.current || dirtyRef.current) return
      void load("sync").catch(() => undefined)
    }, CLIPBOARD_SYNC_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [load, active])

  const persist = useCallback(async (draft: Draft) => {
    if (!draft.code.trim() || busy.current) return
    const ticket = revision.current
    const key = JSON.stringify(draft)
    if (key === lastSavedRef.current) {
      dirtyRef.current = false
      setSaved(true)
      return
    }
    busy.current = true
    setSaving(true)
    setSaved(false)
    setError(null)
    try {
      const payload = { title: draft.title, language: draft.language, code: draft.code }
      const res = draftIdRef.current
        ? await instructorApiFetch("/api/instructor/codebench/clipboard", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: draftIdRef.current, ...payload }),
          })
        : await instructorApiFetch("/api/instructor/codebench/clipboard", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
      const parsed = await readInstructorApiJson<{ item: CodebenchClipboardItem }>(res, "Clipboard")
      if (!parsed.ok) throw new Error(parsed.error)
      draftIdRef.current = parsed.data.item.id
      setDraftId(parsed.data.item.id)
      lastSavedRef.current = key
      setItems((current) => [parsed.data.item, ...current.filter((item) => item.id !== parsed.data.item.id)])
      if (ticket === revision.current) {
        dirtyRef.current = false
        setSaved(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.")
    } finally {
      busy.current = false
      setSaving(false)
    }
  }, [])

  useEffect(() => {
    if (saving || error || !readyRef.current || !dirtyRef.current || skipAutosaveRef.current) return
    const timer = window.setTimeout(() => {
      void persist({ title, language, code })
    }, AUTOSAVE_MS)
    return () => window.clearTimeout(timer)
  }, [title, language, code, persist, saving, error])

  const markDirty = () => {
    revision.current++
    setError(null)
    skipAutosaveRef.current = false
    dirtyRef.current = true
    setSaved(false)
  }

  const fileName = getCodebenchLanguage(normalizeCodebenchLanguageId(language)).fileName
  const lineCount = code ? code.split("\n").length : 0
  const status = error ? "Save unavailable" : saving ? "Saving…" : saved ? "Saved for students" : "Autosave on"

  const openItem = (item: CodebenchClipboardItem) => {
    setError(null)
    draftIdRef.current = item.id
    setDraftId(item.id)
    const nextTitle = item.title === "Class snippet" ? "" : item.title
    setTitle(nextTitle)
    setLanguage(item.language)
    setCode(item.code)
    dirtyRef.current = false
    skipAutosaveRef.current = false
    lastSavedRef.current = JSON.stringify({ title: nextTitle, language: item.language, code: item.code })
    setSaved(true)
  }

  const reuseItem = (item: CodebenchClipboardItem) => {
    const nextTitle = item.title === "Class snippet" ? "" : item.title
    openItem(item)
    draftIdRef.current = null
    setDraftId(null)
    markDirty()
    lastSavedRef.current = ""
    void persist({ title: nextTitle, language: item.language, code: item.code })
    setHistoryOpen(false)
  }

  const saveSnapshot = () => {
    if (!code.trim()) return
    const key = JSON.stringify({ title, language, code })
    if (draftIdRef.current && key === lastSavedRef.current) {
      setError(null)
      setSaved(true)
      dirtyRef.current = false
      return
    }
    markDirty()
    if (draftIdRef.current) {
      draftIdRef.current = null
      setDraftId(null)
      lastSavedRef.current = ""
    }
    void persist({ title, language, code })
  }

  const startNew = () => {
    setError(null)
    draftIdRef.current = null
    revision.current++
    setDraftId(null)
    setTitle("")
    setCode(getCodebenchLanguage(normalizeCodebenchLanguageId(language)).defaultCode)
    dirtyRef.current = false
    skipAutosaveRef.current = true
    lastSavedRef.current = ""
    setSaved(false)
    setHistoryOpen(false)
  }

  const removeItem = async (id: number) => {
    if (busy.current || dirtyRef.current) return
    if (!window.confirm("Delete this shared snippet from the class clipboard?")) return
    revision.current++
    busy.current = true
    setSaving(true)
    try {
      const res = await instructorApiFetch(`/api/instructor/codebench/clipboard?id=${id}`, { method: "DELETE" })
      const parsed = await readInstructorApiJson<{ ok?: boolean }>(res, "Clipboard")
      if (!parsed.ok) {
        setError(parsed.error)
        return
      }
      const remaining = items.filter((item) => item.id !== id)
      setItems(remaining)
      if (draftId !== id) return
      const next = remaining[0]
      if (next) openItem(next)
      else startNew()
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  const matches = items.filter((i) =>
    [i.title, i.language].join(" ").toLowerCase().includes(term.trim().toLowerCase()),
  )
  if (loading)
    return (
      <p role="status" className="p-4 text-sm">
        Loading clipboard…
      </p>
    )
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Class clipboard</h2>
          <p className="mt-1 text-sm text-[var(--cc-text-muted)]">
            Edits autosave and are visible to students in this course.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={saving || (dirtyRef.current && !!code.trim())}
            onClick={startNew}
          >
            <Plus size={15} />
            New
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              search("")
              setHistoryOpen(true)
            }}
          >
            <History size={15} />
            History ({items.length})
          </Button>
        </div>
      </header>
      <div className="flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <Input
            aria-label="Snippet title"
            placeholder="Snippet title"
            className="h-9 min-w-0 flex-1 basis-48 shadow-none"
            value={title}
            onChange={(e) => {
              markDirty()
              setTitle(e.target.value)
            }}
          />
          <Select
            value={language}
            onValueChange={(v) => {
              const next = normalizeCodebenchLanguageId(v)
              markDirty()
              setLanguage(next)
              if (code === getCodebenchLanguage(normalizeCodebenchLanguageId(language)).defaultCode)
                setCode(getCodebenchLanguage(next).defaultCode)
            }}
          >
            <SelectTrigger aria-label="Language" className="h-9 w-auto gap-3 shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CODEBENCH_LANGUAGES.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" disabled={saving || !code.trim() || (saved && !error)} onClick={saveSnapshot}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {saving ? "Saving" : "Save now"}
          </Button>
        </div>
        <div className="relative min-h-48 flex-1">
          <div className="absolute inset-0">
            <LightCodeViewer
              value={code}
              height="100%"
              language={language}
              theme={isDark ? "dark" : "light"}
              className="h-full overflow-hidden"
              editable
              onChange={(value) => {
                markDirty()
                setCode(value)
              }}
            />
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-[var(--cc-text-muted)]">
          <span className="inline-flex items-center gap-2">
            <FileCode2 size={14} />
            {fileName} · {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>
          <span role="status" className="inline-flex items-center gap-2">
            <span
              className={cn(
                "size-2 rounded-full",
                error ? "bg-red-500" : saved ? "bg-emerald-500" : "bg-amber-500",
              )}
            />
            {status}
          </span>
        </footer>
        {error && (
          <p role="alert" className="px-4 pb-3 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent
          side="right"
          className="flex h-full w-full flex-col gap-0 overflow-hidden border-l border-[var(--border)] bg-[var(--cc-modal-surface)] p-0 sm:max-w-md [&>button]:size-9 [&>button]:grid [&>button]:place-items-center"
        >
          <SheetHeader className="space-y-1 border-b border-[var(--border)] px-5 pb-4 pt-5 text-left">
            <SheetTitle className={cn("text-lg font-semibold", PORTAL_TEXT)}>Clipboard history</SheetTitle>
            <SheetDescription className={cn("text-sm", PORTAL_TEXT_MUTED)}>
              Snippets saved for this course. Use one again to put it back on the clipboard.
            </SheetDescription>
            <Input
              type="search"
              aria-label="Search clipboard history"
              value={term}
              onChange={(e) => search(e.target.value)}
              className="mt-3 shadow-none"
              placeholder="Search snippets or languages"
            />
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {matches.length === 0 ? (
              <p className={cn("px-5 py-6 text-sm", PORTAL_TEXT_MUTED)}>
                {term ? "No matching snippets." : "Your saved snippets will appear here."}
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {matches.map((item) => {
                  const preview = item.code.split("\n").slice(0, 4).join("\n")
                  const when = new Date(item.updatedAt)
                  const whenLabel = Number.isNaN(when.getTime())
                    ? ""
                    : when.toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                  const isCurrent = item.id === draftId
                  return (
                    <div key={item.id} className="px-5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className={cn("truncate text-sm font-semibold", PORTAL_TEXT)}>
                            {item.title || "Class snippet"}
                            {isCurrent ? (
                              <span className={cn("ml-2 text-xs font-normal", PORTAL_TEXT_MUTED)}>Current</span>
                            ) : null}
                          </p>
                          <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
                            {item.language}
                            {whenLabel ? ` · ${whenLabel}` : ""}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 shrink-0"
                          aria-label="Remove from history"
                          disabled={saving || dirtyRef.current}
                          onClick={() =>
                            void removeItem(item.id).catch(() => setError("Could not remove this snippet."))
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <pre className="mt-2 max-h-24 overflow-hidden whitespace-pre-wrap rounded-md bg-[var(--muted)] px-2 py-1.5 font-mono text-[11px] leading-relaxed text-[var(--cc-text-muted)]">
                        {preview}
                      </pre>
                      <Button
                        type="button"
                        size="sm"
                        className="mt-2 h-9 px-3 text-xs"
                        variant={isCurrent ? "outline" : "default"}
                        disabled={saving || dirtyRef.current || isCurrent}
                        onClick={() => reuseItem(item)}
                      >
                        {isCurrent ? "Already open" : "Use again"}
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  )
}
