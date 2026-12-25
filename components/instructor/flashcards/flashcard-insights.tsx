import type { summarizeStudy } from "@/lib/flashcard-insights"
import { Users, Layers, Brain, BookOpen } from "lucide-react"
import { PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"

const panel = "min-w-0 rounded-2xl border border-[var(--border)] p-4 space-y-3"
const label = "flex items-center gap-2 font-semibold text-sm"
const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) + "%" : "—")
export function FlashcardInsights({
  data,
  total,
  engaged,
}: {
  data: ReturnType<typeof summarizeStudy>
  total: number
  engaged: number
}) {
  const { known, learning, improved, attempts, decks, challenges } = data
  const results = known + learning
  return (
    <section
      aria-label="Flashcard insights"
      className="grid gap-3 text-sm tabular-nums @[620px]/activity:grid-cols-2"
    >
      <div className={panel}>
        <h3 className={label}>
          <Users size={16} />
          Participation
        </h3>
        <div className="flex flex-wrap items-center gap-4">
          <div
            className="grid size-20 shrink-0 place-items-center rounded-full bg-violet-500/10"
            style={{
              backgroundImage: total
                ? "conic-gradient(var(--primary) " + pct(engaged, total) + ", transparent 0)"
                : undefined,
            }}
          >
            <strong className="grid size-16 place-items-center rounded-full bg-[var(--card)] text-lg">
              {pct(engaged, total)}
            </strong>
          </div>
          <div>
            <p>
              {engaged} of {total} studied
            </p>
            <p className={PORTAL_TEXT_MUTED}>{total - engaged} haven’t started</p>
          </div>
        </div>
      </div>
      <div className={panel}>
        <h3 className={label}>
          <Brain size={16} />
          Latest recall
        </h3>
        {results ? (
          <>
            <div className="flex h-2 overflow-hidden rounded-full bg-amber-400">
              <div className="bg-teal-500" style={{ width: pct(known, results) }} />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span>
                <i className="inline-block size-2 rounded-full bg-teal-500" /> {known} known
              </span>
              <span>
                <i className="inline-block size-2 rounded-full bg-amber-400" /> {learning} still learning
              </span>
            </div>
            <p className={PORTAL_TEXT_MUTED}>
              {improved} moved from learning to known across {attempts.toLocaleString()} attempts.
            </p>
          </>
        ) : (
          <p>Recall appears after the first card response.</p>
        )}
      </div>
      {results > 0 && (
        <>
          <div className={panel}>
            <h3 className={label}>
              <Layers size={16} />
              Deck reach
            </h3>
            <p className={PORTAL_TEXT_MUTED}>Students who answered a card in each deck</p>
            {decks.map((d) => (
              <div key={d.deck_id} className="space-y-1.5">
                <div className="flex justify-between gap-3">
                  <span className="[overflow-wrap:anywhere]">{d.title}</span>
                  <span className="shrink-0">
                    {d.learners} / {total}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-violet-500/10">
                  <div className="h-full rounded-full bg-violet-500" style={{ width: pct(d.learners, total) }} />
                </div>
              </div>
            ))}
          </div>
          <div className={panel}>
            <h3 className={label}>
              <BookOpen size={16} />
              Cards to revisit
            </h3>
            <p className={PORTAL_TEXT_MUTED}>Up to five cards with the most students still learning</p>
            {challenges.length ? (
              challenges.map((c) => (
                <div
                  key={c.card_id}
                  className="space-y-1 border-t border-[var(--border)] pt-3 [overflow-wrap:anywhere]"
                >
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                    {c.learning} of {c.learners} still learning
                  </p>
                  <p>{c.prompt}</p>
                  <p className={PORTAL_TEXT_MUTED}>{c.title}</p>
                </div>
              ))
            ) : (
              <p>No cards currently marked as learning.</p>
            )}
          </div>
          <p className={"col-span-full text-xs " + PORTAL_TEXT_MUTED}>
            Recall counts the latest response per student and card on current decks. It combines self-ratings and
            quiz results and doesn’t establish mastery. Roster filters below only affect the table.
          </p>
        </>
      )}
    </section>
  )
}
