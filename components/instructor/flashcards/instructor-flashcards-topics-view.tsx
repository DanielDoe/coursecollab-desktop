"use client"

import { useEffect, useMemo, useState } from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FacultyIntegratedToolbar } from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { InstructorFlashcardsAllView } from "./instructor-flashcards-all-view"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import type { FlashcardDeck } from "@/lib/flashcards-types"
import { useQuery } from "@tanstack/react-query"
import { deckLibrary } from "@/lib/data/faculty-flashcards"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { FlashcardTopicCard } from "@/components/instructor/flashcards/flashcard-topic-card"
import { useInstructorFlashcardSessions } from "@/components/instructor/flashcards/use-instructor-flashcard-sessions"
import { Button } from "@/components/ui/button"
type Props = { decks: FlashcardDeck[]; canManage: boolean; onReload: () => Promise<void> }
export function InstructorFlashcardsTopicsView({ decks, onReload, canManage }: Props) {
  const [session, setSession] = useState("SCOPED"),
    [term, search] = useState(""),
    [selected, open] = useState<string | null>(null),
    [id, pick] = useState<number | null>(null),
    [page, setPage] = useState(1),
    [mode, layout] = useState<"grid" | "list">("grid")
  const { sessions, failed, retry } = useInstructorFlashcardSessions()
  const library = useQuery(deckLibrary(session === "SCOPED" ? "" : session))
  const rows = useMemo(
    () => library.data?.decks ?? (session === "SCOPED" ? decks : []),
    [library.data, session, decks],
  )
  const topics = useMemo(() => {
    const grouped = new Map<string, { name: string; deck_count: number; card_count: number }>()
    for (const deck of rows) {
      const name = deck.topic?.trim() || "General"
      const entry = grouped.get(name) ?? { name, deck_count: 0, card_count: 0 }
      entry.deck_count++
      entry.card_count += deck.cardCount
      grouped.set(name, entry)
    }
    return Array.from(grouped.values())
      .filter((t) => t.name.toLowerCase().includes(term.trim().toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  }, [rows, term])
  const current = Math.min(page, Math.max(1, Math.ceil(topics.length / 9)))
  useEffect(() => {
    document.querySelector("[data-flash-pane]")?.scrollTo(0, 0)
  }, [page, id, selected])
  if (selected)
    return (
      <InstructorFlashcardsAllView
        session={session === "SCOPED" ? undefined : session}
        decks={rows}
        selectedDeckId={id}
        topicFilter={selected}
        onSelectDeck={pick}
        canManage={canManage}
        refreshing={library.isFetching}
        onClearTopicFilter={() => open(null)}
        onReload={onReload}
      />
    )
  return (
    <div className="space-y-3">
      <h1 className="text-[22px] font-semibold">Topics</h1>
      <FacultyIntegratedToolbar
        wrapControls
        moduleId="flashcards"
        search={term}
        onSearchChange={(v) => {
          search(v)
          setPage(1)
        }}
        onSearchClear={() => search("")}
        searchPlaceholder="Search topics…"
        filters={
          <Select
            value={session}
            onValueChange={(v) => {
              setSession(v)
              setPage(1)
            }}
          >
            <SelectTrigger aria-label="Topic section" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SCOPED">Selected section</SelectItem>
              <SelectItem value="ALL">All sections</SelectItem>
              {sessions
                .filter((s) => s.code !== "ALL" && s.code !== "SCOPED")
                .map((s) => (
                  <SelectItem key={s.code} value={s.code}>
                    {s.code}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        }
        viewMode={mode}
        onViewModeChange={layout}
      />
      {failed && (
        <Button variant="outline" onClick={() => void retry()}>
          Retry sections
        </Button>
      )}
      {library.isPending ? (
        <ModuleListSkeleton rows={4} />
      ) : library.isError ? (
        <Button onClick={() => void library.refetch()}>Retry topics</Button>
      ) : !topics.length ? (
        <p>No matching topics.</p>
      ) : (
        <div
          className={
            mode === "grid" ? "grid gap-3 @[510px]/decks:grid-cols-2 @[860px]/decks:grid-cols-3" : "grid gap-2"
          }
        >
          {topics.slice((current - 1) * 9, current * 9).map((topic) => (
            <FlashcardTopicCard key={topic.name} topic={topic} viewMode={mode} onOpen={() => open(topic.name)} />
          ))}
        </div>
      )}
      <LecturePagination label="Topic" count={topics.length} size={9} page={current} change={setPage} />
    </div>
  )
}
