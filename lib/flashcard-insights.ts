export type StudyGroup = {
  deck_id: number
  title: string
  card_id: number | null
  prompt: string | null
  learners: number
  known: number
  learning: number
  improved: number
  attempts: number
}
export function summarizeStudy(groups: StudyGroup[]) {
  const decks = groups
    .filter((g) => g.card_id === null)
    .sort((a, b) => b.learners - a.learners || b.attempts - a.attempts || a.deck_id - b.deck_id)
  const challenges = groups
    .filter((g) => g.card_id !== null && g.learning > 0)
    .sort(
      (a, b) =>
        b.learning - a.learning ||
        b.learning / b.learners - a.learning / a.learners ||
        Number(a.card_id) - Number(b.card_id),
    )
    .slice(0, 5)
  let known = 0,
    learning = 0,
    improved = 0,
    attempts = 0
  for (const deck of decks) {
    known += deck.known
    learning += deck.learning
    improved += deck.improved
    attempts += deck.attempts
  }
  return { known, learning, improved, attempts, decks, challenges }
}
