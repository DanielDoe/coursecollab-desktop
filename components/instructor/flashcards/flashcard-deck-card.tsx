"use client"
import { Layers, ChevronRight } from "lucide-react"
import type { FlashcardDeck } from "@/lib/flashcards-types"
export const FLASHCARD_DECK_PAGE_SIZE = 8
export function FlashcardDeckCard({ deck, grid, open }: { deck: FlashcardDeck; grid: boolean; open: () => void }) {
  const updated = new Date(deck.updatedAt)
  return (
    <button
      type="button"
      aria-label={"Open " + deck.title}
      onClick={open}
      className={
        "group flex min-w-0 w-full gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-left transition-colors hover:border-violet-400/60 hover:bg-violet-500/[.035] focus-visible:outline-violet-500 " +
        (grid ? "flex-col" : "items-center")
      }
    >
      <span
        className={
          "size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-300 " +
          (grid ? "flex" : "hidden @[410px]/decks:flex")
        }
      >
        <Layers size={19} />
      </span>
      <span className="flex flex-1 min-w-0 max-w-full flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={
              "rounded-full px-2 py-0.5 font-medium " +
              (deck.isPublished
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-500/10 text-amber-800 dark:text-amber-300")
            }
          >
            {deck.isPublished ? "Published" : "Draft"}
          </span>
          {deck.isPublished && deck.showInPracticeHub && (
            <span className="text-violet-700 dark:text-violet-300">Practice Hub</span>
          )}
          <span className="truncate text-muted-foreground">{deck.topic || "General"}</span>
        </span>
        <span className="text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]">{deck.title}</span>
        {deck.description && (
          <span className="line-clamp-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {deck.description}
          </span>
        )}
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
          <span>
            {deck.cardCount} {deck.cardCount === 1 ? "card" : "cards"}
          </span>
          <span>{deck.session || "All sections"}</span>
          {Number.isFinite(updated.getTime()) && (
            <span>Updated {updated.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          )}
        </span>
      </span>
      {!grid && <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-violet-500" />}
    </button>
  )
}
