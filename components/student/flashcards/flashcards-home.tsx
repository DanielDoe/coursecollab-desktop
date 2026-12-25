"use client"

import { DeckCover } from "./deck-art"
import { useMemo, useState } from "react"
import { studentApiFetch, getStudentAuthHeaders } from "@/lib/auth"
import { ConfirmRemoval } from "./confirm-removal"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { FlashcardDeck } from "@/lib/flashcards"
import { useStudentFlashcardsQuery } from "@/hooks/data/use-student-flashcards-query"
import { ModuleListSkeleton, StaleRefreshHint } from "@/components/data/module-list-skeleton"
import { FlashcardDeckCard } from "@/components/student/flashcards/flashcard-deck-card"
import { FlashcardGamificationBanner } from "@/components/student/flashcards/FlashcardGamificationBanner"
import { useDeckStats } from "@/components/student/flashcards/use-flashcard-deck-mastery"
import { CreateDeckDialog, type CreateDeckDraft } from "@/components/student/flashcards/create-deck-dialog"
import { cn } from "@/lib/utils"
import {
  LayoutGrid,
  Layers,
  List,
  Flame,
  Plus,
  Search,
  Trophy,
  Medal,
  X,
  SlidersHorizontal,
  ArrowRight,
} from "lucide-react"
import { toast } from "@/lib/app-toast"

type Props = {
  externalSearch?: string
  practiceHubOnly?: boolean
  embedded?: boolean
}

type DeckFilter = "all" | "course" | "mine"
type DeckSort = "ready" | "recent" | "title" | "cards"
type CardsFilter = "all" | "with-cards" | "empty"

function applyDeckFilters(
  decks: FlashcardDeck[],
  {
    search,
    sort,
    cardsFilter,
    topicFilter,
  }: {
    search: string
    sort: DeckSort
    cardsFilter: CardsFilter
    topicFilter: string
  },
) {
  const q = search.trim().toLowerCase()
  let next = decks.filter((deck) => {
    if (cardsFilter === "with-cards" && deck.cardCount <= 0) return false
    if (cardsFilter === "empty" && deck.cardCount > 0) return false
    if (topicFilter !== "all" && (deck.topic?.trim() ?? "") !== topicFilter) return false
    if (!q) return true
    return (
      deck.title.toLowerCase().includes(q) ||
      deck.description.toLowerCase().includes(q) ||
      (deck.topic?.toLowerCase().includes(q) ?? false)
    )
  })

  next = [...next].sort((a, b) => {
    if (sort === "ready" && Boolean(a.cardCount) !== Boolean(b.cardCount)) return a.cardCount ? -1 : 1
    if (sort === "title") return a.title.localeCompare(b.title)
    if (sort === "cards") return b.cardCount - a.cardCount || a.title.localeCompare(b.title)
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  })

  return next
}

export function FlashcardsHome({ practiceHubOnly = false, embedded = false, externalSearch }: Props) {
  const router = useRouter()
  const [createOpen, setCreateOpen] = useState(false)
  const {
    courseDecks,
    myDecks,
    isLoading: loading,
    failed,
    refreshFailed,
    refetch,
    createDeck,
  } = useStudentFlashcardsQuery(practiceHubOnly)
  const creating = createDeck.isPending
  const [menuView, setMenuView] = useState<DeckFilter>(practiceHubOnly ? "course" : "all")
  const [showStats, setShowStats] = useState(false)
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [localSearch, setSearch] = useState("")
  const search = externalSearch ?? localSearch
  const [sort, setSort] = useState<DeckSort>("ready")
  const [cardsFilter, setCardsFilter] = useState<CardsFilter>("all")
  const [topicFilter, setTopicFilter] = useState("all")
  const stats = useDeckStats()
  const { profile, deckMastery = {} } = stats.data ?? {}
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [cleaning, setCleaning] = useState(false)
  const drafts = myDecks.filter(
    (deck) =>
      deck.canEdit && deck.title === "Untitled deck" && !deck.cardCount && !deck.description && !deck.topic,
  )
  const cleanDrafts = async () => {
    setCleaning(true)
    try {
      for (const deck of drafts) {
        const response = await studentApiFetch(
          "/api/student/flashcards/decks/" + deck.id + "?emptyDraft=true",
          {
            method: "DELETE",
            signal: AbortSignal.timeout(20000),
            headers: getStudentAuthHeaders(),
          },
        )
        if (!response.ok) throw new Error()
      }
      toast.success("Empty drafts deleted")
    } catch {
      toast.error("Some drafts could not be deleted. Check the refreshed list.")
    } finally {
      await refetch()
      setCleaning(false)
    }
  }

  const handleCreateDeck = async (draft: CreateDeckDraft) => {
    try {
      const deck = await createDeck.mutateAsync(draft)
      setCreateOpen(false)
      router.push(`/student/dashboard-v2/flashcards/${deck.id}/edit`)
    } catch (err: unknown) {
      toast.error("Could not create deck", {
        description: err instanceof Error ? err.message : undefined,
      })
    }
  }

  const allDecks = useMemo(() => [...courseDecks, ...myDecks], [courseDecks, myDecks])

  const decksForFilter = useMemo(() => {
    if (menuView === "course") return courseDecks
    if (menuView === "mine") return myDecks
    return allDecks
  }, [menuView, courseDecks, myDecks, allDecks])

  const topicOptions = useMemo(() => {
    const topics = new Set<string>()
    for (const deck of decksForFilter) {
      const topic = deck.topic?.trim()
      if (topic) topics.add(topic)
    }
    return [...topics].sort((a, b) => a.localeCompare(b))
  }, [decksForFilter])

  const filteredDecks = useMemo(
    () =>
      applyDeckFilters(decksForFilter, {
        search,
        sort,
        cardsFilter,
        topicFilter,
      }),
    [decksForFilter, search, sort, cardsFilter, topicFilter],
  )

  const cardTotal = filteredDecks.reduce((n, deck) => n + deck.cardCount, 0)
  const deckCounts: Record<DeckFilter, number> = {
    all: allDecks.length,
    course: courseDecks.length,
    mine: myDecks.length,
  }

  const activeToolbarFilters = (cardsFilter !== "all" ? 1 : 0) + (topicFilter !== "all" ? 1 : 0)

  const renderDeckGrid = (decks: FlashcardDeck[], mode: "grid" | "list" = viewMode) => {
    if (decks.length === 0) {
      return (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/30 px-4 py-10 text-center">
          <Layers className="mx-auto h-8 w-8 text-[var(--cc-accent)]" />
          <p className="mt-2 text-sm font-medium text-[var(--cc-text)]">
            {search.trim() || activeToolbarFilters > 0
              ? "No decks match"
              : practiceHubOnly
                ? "No Practice Hub decks yet"
                : "No decks here yet"}
          </p>
          <p className="mt-1 text-xs text-[var(--cc-text)]/75">
            {search.trim() || activeToolbarFilters > 0
              ? "Try another search or filter."
              : practiceHubOnly
                ? "Your instructor can publish decks from Content → Flashcards."
                : "Create a deck or wait for course materials."}
          </p>
        </div>
      )
    }

    if (practiceHubOnly || embedded)
      return (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {decks.map((deck) => (
            <FlashcardDeckCard
              key={deck.id}
              deck={deck}
              mastery={deckMastery[deck.id]}
              studyHref={"/student/dashboard-v2/flashcards/" + deck.id}
              compact
            />
          ))}
        </div>
      )
    return (
      <div
        className={cn(
          "grid gap-3",
          mode === "grid" && "grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))]",
        )}
      >
        {decks.map((deck) => {
          const path = "/student/dashboard-v2/flashcards/" + deck.id
          const progress = deckMastery[deck.id]
          const pct = Math.min(100, progress?.pct ?? 0)
          const personal = deck.deckKind === "student"
          const lecture = deck.title.match(/^Lecture (\d+):\s*/i)

          const list = mode === "list"
          return (
            <article
              key={deck.id}
              className={cn(
                "group relative flex min-w-0 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-[var(--cc-text)] shadow-sm motion-safe:transition motion-safe:duration-200 motion-safe:hover:-translate-y-1 hover:shadow-lg hover:border-[var(--cc-accent)]/30 focus-within:ring-2 focus-within:ring-primary",
                list ? "flex-wrap items-center" : "flex-col",
              )}
            >
              <DeckCover
                title={deck.title}
                personal={personal}
                number={lecture?.[1]}
                count={deck.cardCount}
                list={list}
              />
              <h2
                className={cn(
                  "text-lg font-bold tracking-tight leading-snug [overflow-wrap:anywhere]",
                  list ? "min-w-40 flex-1" : "grow",
                )}
              >
                {deck.title.slice(lecture?.[0].length ?? 0) || deck.title}
              </h2>
              {deck.description && !list && !deck.description.startsWith("Flashcards for Lecture") && (
                <p className="line-clamp-2 break-words text-sm text-[var(--cc-text)]/75">
                  {deck.description}
                </p>
              )}
              <div
                className={cn(
                  "flex items-center gap-3",
                  list ? "grow sm:max-w-xs" : "border-t border-[var(--border)] pt-3",
                )}
              >
                <div className="min-w-16 flex-1 text-xs text-[var(--cc-text)]/75">
                  {deck.cardCount ? (
                    <>
                      {stats.isLoading
                        ? "Loading progress…"
                        : !stats.data
                          ? "Progress unavailable"
                          : pct
                            ? pct + "% mastered"
                            : "Not started"}
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--muted)]">
                        <div className="h-full rounded-full bg-teal-500" style={{ width: pct + "%" }} />
                      </div>
                    </>
                  ) : (
                    "Draft"
                  )}
                </div>
                {deck.canEdit && deck.cardCount > 0 && (
                  <Link className="relative z-10 p-2 text-sm" href={path + "/edit"}>
                    Edit
                  </Link>
                )}
                {(deck.canEdit || deck.cardCount > 0) && (
                  <Link
                    prefetch={false}
                    href={deck.cardCount ? path : path + "/edit"}
                    aria-label={(deck.cardCount ? "Study " : "Add cards to ") + deck.title}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--cc-accent)] px-4 text-sm font-semibold text-white after:absolute after:z-[2] after:inset-0 after:rounded-2xl hover:bg-[var(--cc-accent-hover)] dark:bg-indigo-500"
                  >
                    {!deck.cardCount ? "Add cards" : pct === 100 ? "Review" : pct ? "Resume" : "Study"}
                    <ArrowRight
                      size={16}
                      className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                    />
                  </Link>
                )}
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  if (loading) return <ModuleListSkeleton rows={5} />
  if (failed)
    return (
      <div role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
        Couldn’t load decks. <Button onClick={() => void refetch()}>Retry</Button>
      </div>
    )
  const refreshHint = <StaleRefreshHint visible={refreshFailed} onRetry={() => void refetch()} />
  if (practiceHubOnly || embedded)
    return (
      <div>
        {refreshHint}
        {renderDeckGrid(courseDecks)}
      </div>
    )

  return (
    <div className="min-w-0 space-y-4 text-[var(--cc-text)]">
      {refreshHint}
      <h1 className="sr-only">Flashcards</h1>
      <section className="grid grid-cols-2 items-center gap-5 rounded-2xl bg-[#191938] p-5 text-white shadow-sm lg:grid-cols-[1.3fr_1fr_1fr_auto] lg:px-6">
        {profile ? (
          <>
            <div className="col-span-2 flex items-center gap-4 lg:col-span-1">
              <div className="relative grid size-16 shrink-0 place-items-center">
                <svg aria-hidden className="absolute inset-0 -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r="28" stroke="#393955" strokeWidth="6" fill="none" />
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    stroke="#68e0c6"
                    strokeWidth="6"
                    strokeLinecap="round"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={
                      100 - Math.min(100, (100 * profile.dailyProgress) / Math.max(1, profile.dailyGoal))
                    }
                    fill="none"
                    className="motion-safe:transition-all motion-safe:duration-700"
                  />
                </svg>
                <span className="text-lg font-bold tabular-nums">{profile.dailyProgress}</span>
              </div>
              <div>
                <p className="text-xs font-medium text-[#94efde]">Daily goal</p>
                <strong className="text-base">
                  {profile.dailyProgress >= profile.dailyGoal
                    ? "Goal reached!"
                    : profile.dailyGoal - profile.dailyProgress + " to go"}
                </strong>
                <p className="text-xs text-[#d0cfe9]">
                  {profile.dailyProgress} of {profile.dailyGoal} cards
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#393361]">
                <Medal className="text-[#cfc3ff]" />
              </span>
              <div>
                <p className="text-xs text-[#d0cfe9]">Level {profile.level.level}</p>
                <strong className="text-sm">{profile.level.title}</strong>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#493138]">
                <Flame className="text-[#ffad68]" fill="#c35132" />
              </span>
              <div>
                <p className="text-xs text-[#d0cfe9]">Daily streak</p>
                <strong className="text-sm">
                  {profile.dailyStreakDays} {profile.dailyStreakDays === 1 ? "day" : "days"}
                </strong>
              </div>
            </div>
          </>
        ) : stats.isLoading ? (
          <div className="col-span-full h-10 rounded-lg bg-[var(--muted)] motion-safe:animate-pulse lg:col-span-3" />
        ) : (
          <button className="col-span-full text-sm lg:col-span-3" onClick={() => void stats.refetch()}>
            Retry stats
          </button>
        )}
        <div className="col-span-full flex flex-wrap items-center gap-2 lg:col-span-1 lg:flex-col lg:items-stretch min-[1450px]:flex-row">
        <button
          aria-label={showStats ? "Hide stats" : "Stats & leaderboard"} aria-expanded={showStats}
          className="inline-flex flex-1 lg:flex-none h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-medium hover:bg-white/20"
          onClick={() => setShowStats(!showStats)}
        >
          <Trophy size={17} className="text-[#ffd186]" />
          {showStats ? "Hide stats" : "Leaderboard"}
        </button>
        <Button
          className="h-11 gap-1.5 rounded-xl border-0 !bg-indigo-50 px-3 !text-indigo-950 hover:!bg-indigo-100"
          onClick={() => setCreateOpen(true)}
        >
          <Plus size={17} /> New deck
        </Button>
        </div>
      </section>
      {showStats && <FlashcardGamificationBanner topicFilter={topicFilter} />}
      <section aria-label="Deck library controls" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full gap-1 rounded-xl bg-[var(--muted)] p-1 sm:w-auto">
          {(["all", "course", "mine"] as const).map((id, i) => (
            <button
              key={id}
              aria-pressed={id === menuView}
              onClick={() => {
                setMenuView(id)
                setTopicFilter("all")
              }}
              className={cn(
                "flex min-h-10 grow items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold sm:px-3 sm:text-sm",
                id === menuView && "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
              )}
            >
              {["All", "Course", "My decks"][i]}{" "}
              <span className="tabular-nums opacity-80">{deckCounts[id]}</span>
            </button>
          ))}
        </div>
        <div className="flex w-full items-center gap-1 sm:w-auto">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 focus-within:ring-2 focus-within:ring-primary">
            <Search size={16} />
            <input
              aria-label="Search decks"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search decks"
              className="w-full min-w-0 bg-transparent text-base outline-none sm:text-sm"
            />
          </label>
          <button
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--card)]"
            aria-label="Sort and filter"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontal size={18} />
          </button>
          <button
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--card)]"
            aria-label={viewMode === "grid" ? "List view" : "Grid view"}
            onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")}
          >
            {viewMode === "grid" ? <List size={18} /> : <LayoutGrid size={18} />}
          </button>
        </div>
      </div>
      {filtersOpen && (
        <div className="grid min-w-0 gap-2 sm:grid-cols-3">
          <Select value={sort} onValueChange={(value) => setSort(value as DeckSort)}>
            <SelectTrigger
              aria-label="Sort decks"
              className="h-11 min-w-0 w-full rounded-xl [&>span]:truncate"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ready">Study first</SelectItem>
              <SelectItem value="recent">Recent</SelectItem>
              <SelectItem value="title">Title A–Z</SelectItem>
              <SelectItem value="cards">Most cards</SelectItem>
            </SelectContent>
          </Select>
          <Select value={cardsFilter} onValueChange={(value) => setCardsFilter(value as CardsFilter)}>
            <SelectTrigger
              aria-label="Card filter"
              className="h-11 min-w-0 w-full rounded-xl [&>span]:truncate"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any size</SelectItem>
              <SelectItem value="with-cards">Has cards</SelectItem>
              <SelectItem value="empty">Empty</SelectItem>
            </SelectContent>
          </Select>
          {topicOptions.length > 0 ? (
            <Select value={topicFilter} onValueChange={setTopicFilter}>
              <SelectTrigger aria-label="Topic" className="h-11 min-w-0 w-full rounded-xl [&>span]:truncate">
                <SelectValue placeholder="Topic" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All topics</SelectItem>
                {topicOptions.map((topic) => (
                  <SelectItem key={topic} value={topic}>
                    {topic}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--cc-text)]/75">
        <span aria-live="polite">
          {filteredDecks.length} {filteredDecks.length === 1 ? "deck" : "decks"} · {cardTotal}{" "}
          {cardTotal === 1 ? "card" : "cards"}
        </span>
        {(search || activeToolbarFilters > 0 || sort !== "ready") && (
          <button
            className="flex items-center gap-1"
            onClick={() => {
              setSearch("")
              setCardsFilter("all")
              setTopicFilter("all")
              setSort("ready")
            }}
          >
            <X size={14} />
            Reset filters
          </button>
        )}
        {menuView === "mine" && !search && !activeToolbarFilters && drafts.length > 0 && (
          <ConfirmRemoval
            title="Delete empty decks?"
            subject={drafts.length + " personal drafts named Untitled deck · 0 cards"}
            onConfirm={cleanDrafts}
          >
            <button disabled={cleaning} className="min-h-10 text-red-700 dark:text-red-300" type="button">
              {cleaning ? "Removing…" : "Remove " + drafts.length + " empty untitled drafts"}
            </button>
          </ConfirmRemoval>
        )}
      </div>
      </section>
      {renderDeckGrid(filteredDecks)}
      {allDecks.length > 0 ? (
        <p className="text-xs text-[var(--cc-text)]/75">
          Also available in{" "}
          <Link
            href="/student/dashboard-v2/practice"
            className="underline underline-offset-2 text-[var(--cc-accent)]"
          >
            Practice Hub
          </Link>{" "}
          when your instructor publishes decks there.
        </p>
      ) : null}

      <CreateDeckDialog
        open={createOpen}
        creating={creating}
        onOpenChange={setCreateOpen}
        onSubmit={handleCreateDeck}
      />
    </div>
  )
}
