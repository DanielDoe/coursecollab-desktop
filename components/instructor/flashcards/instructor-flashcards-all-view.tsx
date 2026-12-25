"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import type { FlashcardDeck } from "@/lib/flashcards-types"
import dynamic from "next/dynamic"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Dialog, DialogContent, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
const InstructorFlashcardDeckEditor = dynamic(
  () => import("./instructor-flashcard-deck-editor").then((m) => m.InstructorFlashcardDeckEditor),
  { loading: () => <ModuleListSkeleton rows={4} /> },
)
import {
  FacultyIntegratedToolbar,
  facultyToolbarSelectTriggerClass,
} from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { pageForContentIndex } from "@/components/instructor/dashboard-v2/FacultyContentNavigator"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { FlashcardDeckCard, FLASHCARD_DECK_PAGE_SIZE } from "./flashcard-deck-card"
import { cn } from "@/lib/utils"
import { InstructorFlashcardGenerateDialog } from "@/components/instructor/flashcards/instructor-flashcard-generate-dialog"
import { ChevronLeft, Layers, Plus, Sparkles, RefreshCw } from "lucide-react"
import { toast } from "@/lib/app-toast"

const MODULE_ID = "flashcards"

type Props = {
  canManage: boolean
  session?: string
  refreshing?: boolean
  decks: FlashcardDeck[]
  selectedDeckId: number | null
  topicFilter: string | null
  onSelectDeck: (id: number | null) => void
  onClearTopicFilter: () => void
  onReload: () => Promise<void>
}

export function InstructorFlashcardsAllView({
  decks,
  canManage,
  session,
  refreshing,
  selectedDeckId,
  topicFilter,
  onSelectDeck,
  onClearTopicFilter,
  onReload,
}: Props) {
  const chrome = facultyEmbedChrome(MODULE_ID)
  const [creating, setCreating] = useState(false),
    [newTitle, setNewTitle] = useState(""),
    [dialog, setDialog] = useState(false)
  useEffect(() => {
    try {
      if (localStorage.getItem("faculty.flashcards.layout") === "grid") setViewMode("grid")
    } catch {}
  }, [])
  const [search, setSearch] = useState("")
  const [topicSelect, setTopicSelect] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all")

  const [listPage, setListPage] = useState(1)
  const [viewMode, setViewMode] = useState<"grid" | "list">("list")
  const [generateOpen, setGenerateOpen] = useState(false)

  const headers = () => buildInstructorAuthorizedApiHeaders({ "Content-Type": "application/json" })

  const filteredDecks = useMemo(() => {
    const term = search.trim().toLowerCase()
    return decks.filter((deck) => {
      const deckTopic = deck.topic?.trim() || "General"
      if (topicFilter && deckTopic !== topicFilter) return false
      if (topicSelect !== "all" && deckTopic !== topicSelect) return false
      if (statusFilter === "published" && !deck.isPublished) return false
      if (statusFilter === "draft" && deck.isPublished) return false
      if (!term) return true
      return (
        deck.title.toLowerCase().includes(term) ||
        deckTopic.toLowerCase().includes(term) ||
        (deck.description ?? "").toLowerCase().includes(term)
      )
    })
  }, [decks, search, topicFilter, topicSelect, statusFilter])

  const orderedDecks = useMemo(
    () =>
      [...filteredDecks].sort(
        (a, b) =>
          (a.topic || "General").localeCompare(b.topic || "General", undefined, { numeric: true }) ||
          a.title.localeCompare(b.title, undefined, { numeric: true }) ||
          a.id - b.id,
      ),
    [filteredDecks],
  )

  const totalListPages = Math.max(1, Math.ceil(orderedDecks.length / FLASHCARD_DECK_PAGE_SIZE))
  const pageDecks = useMemo(() => {
    const start = (listPage - 1) * FLASHCARD_DECK_PAGE_SIZE
    return orderedDecks.slice(start, start + FLASHCARD_DECK_PAGE_SIZE)
  }, [orderedDecks, listPage])

  const selectedIndex = useMemo(
    () => (selectedDeckId ? orderedDecks.findIndex((deck) => deck.id === selectedDeckId) : -1),
    [orderedDecks, selectedDeckId],
  )

  useEffect(() => {
    setListPage(1)
  }, [search, topicSelect, statusFilter, topicFilter, viewMode])

  useEffect(() => {
    if (listPage > totalListPages) setListPage(totalListPages)
  }, [listPage, totalListPages])

  useEffect(() => {
    if (selectedIndex >= 0) setListPage(pageForContentIndex(selectedIndex, FLASHCARD_DECK_PAGE_SIZE))
  }, [selectedIndex])

  const goToPreviousDeck = useCallback(() => {
    if (selectedIndex > 0) onSelectDeck(orderedDecks[selectedIndex - 1]!.id)
  }, [orderedDecks, onSelectDeck, selectedIndex])

  const goToNextDeck = useCallback(() => {
    if (selectedIndex >= 0 && selectedIndex < orderedDecks.length - 1) {
      onSelectDeck(orderedDecks[selectedIndex + 1]!.id)
    }
  }, [orderedDecks, onSelectDeck, selectedIndex])

  const createDeck = async () => {
    if (creating || !newTitle.trim()) return
    setCreating(true)
    try {
      const res = await instructorApiFetch("/api/instructor/flashcards/decks", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          session,
          title: newTitle.trim(),
          topic:
            topicFilter && topicFilter !== "General"
              ? topicFilter
              : topicSelect !== "all" && topicSelect !== "General"
                ? topicSelect
                : null,
          showInPracticeHub: false,
          isPublished: false,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Create failed")
      setDialog(false)
      setNewTitle("")
      void onReload()
      onSelectDeck(data.deck.id)
    } catch (err: unknown) {
      toast.error("Create failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setCreating(false)
    }
  }

  const topicOptions = useMemo(() => {
    const names = new Set<string>()
    for (const deck of decks) names.add(deck.topic?.trim() || "General")
    return [...names].sort()
  }, [decks])

  if (selectedDeckId) {
    return (
      <div className="space-y-3 min-w-0">
        <button
          type="button"
          onClick={() => onSelectDeck(null)}
          className={cn("inline-flex items-center gap-1.5 text-sm font-medium", chrome.p.iconText)}
        >
          <ChevronLeft className="h-4 w-4" />
          All flashcards
        </button>
        <InstructorFlashcardDeckEditor
          deckId={selectedDeckId}
          key={selectedDeckId}
          topicNames={topicOptions}
          readOnly={!canManage}
          onReload={onReload}
          onDeleted={() => onSelectDeck(null)}
          navigation={
            selectedIndex >= 0 && orderedDecks.length > 1
              ? {
                  currentIndex: selectedIndex,
                  total: orderedDecks.length,
                  onPrevious: goToPreviousDeck,
                  onNext: goToNextDeck,
                }
              : undefined
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-3 min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] tracking-tight font-semibold [overflow-wrap:anywhere]">
            {topicFilter || "Flashcard library"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {filteredDecks.length} of {decks.length} decks ·{" "}
            {filteredDecks.reduce((sum, d) => sum + d.cardCount, 0).toLocaleString()} cards
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            aria-label="Refresh decks"
            disabled={refreshing}
            onClick={() => void onReload()}
          >
            <RefreshCw className={refreshing ? "animate-spin" : ""} />
          </Button>
          {topicFilter && (
            <Button variant="outline" onClick={onClearTopicFilter}>
              All topics
            </Button>
          )}
          {canManage && (
            <>
              <Button size="sm" variant="outline" onClick={() => setGenerateOpen(true)}>
                <Sparkles className="hidden @[360px]/decks:inline" />
                From bank
              </Button>
              <Button size="sm" className={chrome.cta} onClick={() => setDialog(true)}>
                <Plus className="hidden @[360px]/decks:inline" />
                New deck
              </Button>
            </>
          )}
        </div>
      </header>
      <FacultyIntegratedToolbar
        wrapControls
        moduleId={MODULE_ID}
        search={search}
        onSearchChange={setSearch}
        onSearchClear={() => setSearch("")}
        searchPlaceholder="Search decks…"
        filters={
          <>
            {!topicFilter && (
              <Select value={topicSelect} onValueChange={setTopicSelect}>
                <SelectTrigger
                  aria-label="Topic"
                  className={facultyToolbarSelectTriggerClass(topicSelect !== "all")}
                >
                  <SelectValue placeholder="Topic" />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  className="max-h-[min(18rem,var(--radix-select-content-available-height))] max-w-[min(24rem,90vw)] [&_[role=option]]:py-2"
                >
                  <SelectItem value="all">All topics</SelectItem>
                  {topicOptions.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
              <SelectTrigger
                aria-label="Publication status"
                className={facultyToolbarSelectTriggerClass(statusFilter !== "all")}
              >
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent
                position="popper"
                className="max-h-[min(18rem,var(--radix-select-content-available-height))] max-w-[min(24rem,90vw)] [&_[role=option]]:py-2"
              >
                <SelectItem value="all">Any status</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
        viewMode={viewMode}
        onViewModeChange={(v) => {
          setViewMode(v)
          try {
            localStorage.setItem("faculty.flashcards.layout", v)
          } catch {}
        }}
      />
      {!filteredDecks.length ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm">
          <Layers className="mx-auto mb-3" />
          {decks.length ? "No decks match your filters." : "No decks in this section yet."}
        </div>
      ) : (
        <div
          className={
            viewMode === "grid" ? "grid gap-3 @[525px]/decks:grid-cols-2 @[960px]/decks:grid-cols-3" : "grid gap-2"
          }
        >
          {pageDecks.map((deck) => (
            <FlashcardDeckCard
              key={deck.id}
              deck={deck}
              grid={viewMode === "grid"}
              open={() => onSelectDeck(deck.id)}
            />
          ))}
        </div>
      )}
      <LecturePagination
        label="Deck"
        count={orderedDecks.length}
        size={FLASHCARD_DECK_PAGE_SIZE}
        page={listPage}
        change={(n) => {
          setListPage(n)
          document.querySelector("[data-flash-pane]")?.scrollTo(0, 0)
        }}
      />
      <Dialog
        open={dialog}
        onOpenChange={(open) => {
          if (!creating) setDialog(open)
        }}
      >
        <DialogContent>
          <DialogTitle>New flashcard deck</DialogTitle>
          <DialogDescription>Start an unpublished draft for the selected course.</DialogDescription>
          <label className="space-y-2 text-sm">
            Deck title
            <Input maxLength={255} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          </label>
          <DialogFooter>
            <Button variant="outline" disabled={creating} onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button disabled={!newTitle.trim() || creating} onClick={() => void createDeck()}>
              {creating ? "Creating…" : "Create draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <InstructorFlashcardGenerateDialog
        session={session}
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onGenerated={async (deckId) => {
          await onReload()
          onSelectDeck(deckId)
        }}
      />
    </div>
  )
}
