"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw, Layers, BookOpenCheck } from "lucide-react"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { flashQuery } from "@/lib/data/faculty-flashcards"
import type { ModuleStudentActivityRow } from "@/lib/instructor-module-student-activity"
import { LecturePagination } from "../lectures/lecture-pagination"

const count = (n: number, label: string) => n + " " + label + (n === 1 ? "" : "s")
type Deck = {
  id: number
  title: string
  visits: number
  opened: string | null
  studied: string | null
  sessions: number
  completed: number
  points: number
}
type Card = {
  id: number
  deck: number
  prompt: string
  last: string
  latest: "known" | "learning"
  known: number
  learning: number
  correct: number
  incorrect: number
  confident: number
  unsure: number
}
type History = { decks: Deck[]; cards: Card[] }
const muted = "text-xs leading-relaxed text-slate-600 dark:text-slate-300"
const panel = "rounded-2xl border border-[var(--border)] p-4 space-y-3"
const date = (v: string) => new Date(v).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
const filters = ["All cards", "Still learning", "Now known", "Quiz misses"] as const
export function studySummary(cards: Card[]) {
  let known = 0,
    improved = 0,
    correct = 0,
    incorrect = 0,
    confident = 0,
    unsure = 0,
    attempts = 0
  for (const c of cards) {
    if (c.latest === "known") {
      known++
      if (c.learning) improved++
    }
    correct += c.correct
    incorrect += c.incorrect
    confident += c.confident
    unsure += c.unsure
    attempts += c.known + c.learning
  }
  return {
    known,
    learning: cards.length - known,
    improved,
    correct,
    incorrect,
    confident,
    unsure,
    attempts,
    unclassified: attempts - correct - incorrect - confident - unsure,
  }
}
export function StudentStudyDrawer({ student, close }: { student: ModuleStudentActivityRow; close: () => void }) {
  const q = useQuery({
    ...flashQuery<History>("flashcards/student?student=" + student.studentDbId),
    gcTime: 90000,
    staleTime: 20000,
  })
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <SheetContent
        onCloseAutoFocus={(e) => e.preventDefault()}
        className="w-full gap-0 overflow-hidden sm:max-w-[560px] !bg-[var(--background)] text-[var(--foreground)]"
      >
        <header className="shrink-0 border-b px-5 py-4 pr-12">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-violet-700 dark:text-violet-300">
            Flashcard activity
          </p>
          <SheetTitle className="text-xl [overflow-wrap:anywhere]">{student.fullName}</SheetTitle>
          <SheetDescription className={muted}>
            {student.sessionCode || student.section} · {count(student.pointsAwarded, "point")} earned
          </SheetDescription>
        </header>
        <div className="scrollbar-themed min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 text-sm tabular-nums sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className={muted}>Course decks · All time</p>
            <Button size="sm" variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}>
              <RefreshCw className={q.isFetching ? "animate-spin" : ""} />
              {q.isError ? "Retry" : "Refresh"}
            </Button>
          </div>
          {q.isError && (
            <p role="alert">
              {q.data ? "Refresh failed. Showing previous results." : "Unable to load study history."}
            </p>
          )}
          {q.isPending ? <ModuleListSkeleton rows={4} /> : q.data ? <Breakdown data={q.data} /> : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
function Breakdown({ data }: { data: History }) {
  const [choice, select] = useState<number | null>(null),
    [filter, setFilter] = useState<(typeof filters)[number]>("All cards"),
    [page, go] = useState(1)
  const deck = data.decks.find((d) => d.id === choice)
  const cards = deck ? data.cards.filter((c) => c.deck === deck.id) : data.cards
  const summary = studySummary(cards)
  const { known, learning, improved, attempts, correct, incorrect, confident, unsure, unclassified } = summary
  const visible = cards.filter(
    (c) =>
      filter === "All cards" ||
      (filter === "Still learning"
        ? c.latest === "learning"
        : filter === "Now known"
          ? c.latest === "known" && c.learning > 0
          : c.incorrect > 0),
  )
  const current = Math.min(page, Math.max(1, Math.ceil(visible.length / 6)))
  if (!data.decks.length)
    return (
      <section className={panel}>
        <BookOpenCheck className="text-violet-500" />
        <h3 className="font-semibold">No recorded activity</h3>
        <p className={muted}>
          No course deck opens or study events have been recorded for this student. Earlier visits without
          responses are unavailable.
        </p>
      </section>
    )
  return (
    <>
      <section className={panel}>
        <h3 className="flex items-center gap-2 font-semibold">
          <Layers size={16} />
          Deck history
        </h3>
        <p className={muted}>
          Select a deck to narrow the results. Open counts start when visit tracking was added.
        </p>
        <div className="max-h-56 space-y-2 overflow-y-auto">
          {data.decks.map((d) => (
            <button
              key={d.id}
              aria-pressed={deck?.id === d.id}
              onClick={() => {
                select(d.id === choice ? null : d.id)
                go(1)
                setFilter("All cards")
              }}
              className="block w-full space-y-1 rounded-xl border border-[var(--border)] p-3 text-left hover:bg-violet-500/5 aria-pressed:border-violet-500 aria-pressed:bg-violet-500/10"
            >
              <span className="block font-medium [overflow-wrap:anywhere]">{d.title}</span>
              <span className={"block " + muted}>
                {count(d.sessions, "study session")} · {d.completed} completed · {count(d.points, "point")}
              </span>
              {d.studied && <span className={"block " + muted}>Last studied {date(d.studied)}</span>}
              <span className={"block " + muted}>
                {d.opened
                  ? count(d.visits, "recorded open") + " · Last " + date(d.opened)
                  : "No separate open recorded"}
              </span>
            </button>
          ))}
        </div>
        {deck && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              select(null)
              go(1)
              setFilter("All cards")
            }}
          >
            Show all decks
          </Button>
        )}
      </section>
      {!cards.length ? (
        <p className={muted}>No answers recorded on current cards.</p>
      ) : (
        <>
          <section className={panel}>
            <h3 className="font-semibold [overflow-wrap:anywhere]">{deck?.title || "All decks"}</h3>
            <div className="grid grid-cols-3 gap-2">
              {[
                [cards.length, "Cards"],
                [attempts, "Attempts"],
                [improved, "Now known"],
              ].map(([n, l]) => (
                <div key={l} className="rounded-xl bg-violet-500/5 p-2">
                  <strong className="block text-xl">{n}</strong>
                  <span className={muted}>{l}</span>
                </div>
              ))}
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-amber-400">
              <div className="bg-teal-500" style={{ width: (100 * known) / cards.length + "%" }} />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span>
                <i className="inline-block size-2 rounded-full bg-teal-500" /> {known} known
              </span>
              <span>
                <i className="inline-block size-2 rounded-full bg-amber-400" /> {learning} still learning
              </span>
            </div>
            <p className={muted}>
              Latest response per card. “Now known” means a student previously marked learning or missed the card
              and later recorded known.
            </p>
            <div className="space-y-2 border-t pt-3">
              <p className="font-medium">Quiz answers</p>
              {correct + incorrect ? (
                <p>
                  {correct} correct · {incorrect} incorrect · {Math.round((100 * correct) / (correct + incorrect))}
                  % correct
                </p>
              ) : (
                <p className={muted}>No separately recorded quiz answers.</p>
              )}
              {confident + unsure > 0 && (
                <p>
                  Self-ratings · {confident} known · {unsure} learning
                </p>
              )}
              {unclassified > 0 && (
                <p className={muted}>
                  Quiz accuracy excludes {count(unclassified, "response")} with no recorded answer type.
                </p>
              )}
            </div>
          </section>
          <section className="space-y-3" aria-label="Card history">
            <h3 className="font-semibold">Card history · {visible.length}</h3>
            <div className="flex flex-wrap gap-1.5">
              {filters.map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  className="rounded-full border border-[var(--border)] px-3 py-2 text-xs font-medium aria-pressed:border-violet-500 aria-pressed:bg-violet-500/10 aria-pressed:text-violet-700 dark:aria-pressed:text-violet-300"
                  onClick={() => {
                    setFilter(f)
                    go(1)
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
            {!visible.length && <p className={muted}>No matching cards.</p>}
            {visible.slice((current - 1) * 6, current * 6).map((c) => (
              <article
                key={c.id}
                className="space-y-2 rounded-xl border border-[var(--border)] p-3 [overflow-wrap:anywhere]"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <strong
                    className={
                      c.latest === "learning"
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-teal-700 dark:text-teal-300"
                    }
                  >
                    {c.latest === "learning" ? "Still learning" : c.learning ? "Now known" : "Known"}
                  </strong>
                  <span className={muted}>{date(c.last)}</span>
                </div>
                <h4 className="font-medium">{c.prompt}</h4>
                {!deck && <p className={muted}>{data.decks.find((d) => d.id === c.deck)?.title}</p>}
                <p className={muted}>
                  {count(c.known + c.learning, "attempt")} · {c.known} known · {c.learning} learning
                </p>
                {c.correct + c.incorrect > 0 && (
                  <p className={muted}>
                    Quiz · {c.correct} correct · {c.incorrect} incorrect
                  </p>
                )}
                {c.confident + c.unsure > 0 && (
                  <p className={muted}>
                    Self-rated · {c.confident} known · {c.unsure} learning
                  </p>
                )}
              </article>
            ))}
            <LecturePagination
              label="Card"
              size={6}
              count={visible.length}
              page={current}
              change={(v) => {
                go(v)
                document.querySelector('[aria-label="Card history"]')?.scrollIntoView({ block: "start" })
              }}
            />
          </section>
        </>
      )}
    </>
  )
}
