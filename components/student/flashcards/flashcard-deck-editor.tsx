"use client"

import { useCallback, useEffect, useState, useRef } from "react"
import { ConfirmRemoval } from "./confirm-removal"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { FlashcardDifficultyBadge } from "@/components/student/flashcards/flashcard-difficulty-badge"
import { FlashcardDifficultyPicker } from "@/components/student/flashcards/flashcard-difficulty-picker"
import { getStudentAuthHeaders, studentApiFetch } from "@/lib/auth"
import type { FlashcardCard, FlashcardDeck, FlashcardDifficulty } from "@/lib/flashcards"
import { FlashcardWabiCard } from "./FlashcardWabiCard"
import { useQueryClient } from "@tanstack/react-query"
import { useClientScope } from "@/lib/data/scope"
import { queryKeys } from "@/lib/data/query-keys"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"

import { ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react"
import { toast } from "@/lib/app-toast"

type Props = {
  deckId: number
}

function EditorFlipPreview({
  frontText,
  backText,
  difficulty,
}: {
  frontText: string
  backText: string
  difficulty: FlashcardDifficulty
}) {
  const [flipped, setFlipped] = useState(false)
  useEffect(() => setFlipped(false), [frontText, backText, difficulty])
  return (
    <FlashcardWabiCard
      frontText={frontText || "Your question"}
      backText={backText || "Your answer"}
      difficulty={difficulty}
      flipped={flipped}
      onFlip={() => setFlipped(!flipped)}
      className="[&>button]:h-60"
    />
  )
}

export function FlashcardDeckEditor({ deckId }: Props) {
  const router = useRouter()
  const scope = useClientScope()
  const client = useQueryClient()
  const [editing, setEditing] = useState<number | null>(null)
  const question = useRef<HTMLInputElement>(null)
  const refresh = () => {
    void client.invalidateQueries({ queryKey: queryKeys.student.flashcards(scope) })
    void client.invalidateQueries({ queryKey: ["flashcard-stats", ...queryKeys.student.flashcards(scope)] })
  }
  const resetForm = () => {
    setFrontText("")
    setBackText("")
    setEditing(null)
    setCardDifficulty("medium")
  }
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deck, setDeck] = useState<FlashcardDeck | null>(null)
  const [cards, setCards] = useState<FlashcardCard[]>([])
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [topic, setTopic] = useState("")
  const [frontText, setFrontText] = useState("")
  const [backText, setBackText] = useState("")
  const [cardDifficulty, setCardDifficulty] = useState<FlashcardDifficulty>("medium")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await studentApiFetch(`/api/student/flashcards/decks/${deckId}`, {
        headers: getStudentAuthHeaders(),
        cache: "no-store",
        signal: AbortSignal.timeout(18000),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load deck")
      if (!data.deck?.canEdit) {
        toast.error("This deck cannot be edited")
        router.replace(`/student/dashboard-v2/flashcards/${deckId}`)
        return
      }
      setDeck(data.deck)
      setTitle(data.deck.title)
      setDescription(data.deck.description || "")
      setTopic(data.deck.topic || "")
      setCards(data.cards || [])
    } catch (err: unknown) {
      toast.error("Could not load deck", {
        description: err instanceof Error ? err.message : undefined,
      })
      router.push("/student/dashboard-v2/flashcards")
    } finally {
      setLoading(false)
    }
  }, [deckId, router])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void load()
    })
    return () => {
      active = false
    }
  }, [load])

  const saveDeckMeta = async () => {
    setSaving(true)
    try {
      const res = await studentApiFetch(`/api/student/flashcards/decks/${deckId}`, {
        method: "PATCH",
        signal: AbortSignal.timeout(20000),
        headers: { ...getStudentAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, topic }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Save failed")
      setDeck(data.deck)
      refresh()
      toast.success("Deck saved")
    } catch (err: unknown) {
      toast.error("Save failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  const addCard = async () => {
    if (!frontText.trim() || !backText.trim()) {
      toast.error("Enter front and back text")
      return
    }
    setSaving(true)
    try {
      const res = await studentApiFetch(
        editing
          ? "/api/student/flashcards/cards/" + editing
          : `/api/student/flashcards/decks/${deckId}/cards`,
        {
          signal: AbortSignal.timeout(20000),
          method: editing ? "PATCH" : "POST",
          headers: { ...getStudentAuthHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({
            frontText,
            backText,
            sortOrder: editing ? undefined : Math.max(-1, ...cards.map((c) => c.sortOrder)) + 1,
            difficulty: cardDifficulty,
          }),
        },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Add failed")
      setCards((prev) =>
        editing ? prev.map((c) => (c.id === editing ? data.card : c)) : [...prev, data.card],
      )
      resetForm()
      refresh()
      toast.success(editing ? "Card updated" : "Card added")
    } catch (err: unknown) {
      toast.error("Could not save card", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  const deleteCard = async (cardId: number) => {
    setSaving(true)
    try {
      const res = await studentApiFetch(`/api/student/flashcards/cards/${cardId}`, {
        method: "DELETE",
        signal: AbortSignal.timeout(20000),
        headers: getStudentAuthHeaders(),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Delete failed")
      setCards((prev) => prev.filter((c) => c.id !== cardId))
      refresh()
      if (editing === cardId) resetForm()
    } catch (err: unknown) {
      toast.error("Delete failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  const deleteDeck = async () => {
    setSaving(true)
    try {
      const res = await studentApiFetch(`/api/student/flashcards/decks/${deckId}`, {
        method: "DELETE",
        signal: AbortSignal.timeout(20000),
        headers: getStudentAuthHeaders(),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Delete failed")
      refresh()
      router.replace("/student/dashboard-v2/flashcards")
    } catch (err: unknown) {
      toast.error("Delete failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <ModuleListSkeleton rows={4} />
  if (!deck) return null

  return (
    <div className="mx-auto max-w-4xl space-y-4 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 -ml-2">
          <Link href="/student/dashboard-v2/flashcards">
            <ArrowLeft className="h-4 w-4" />
            Flashcards
          </Link>
        </Button>
        <div className="flex gap-2">
          {cards.length > 0 && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/student/dashboard-v2/flashcards/${deckId}`}>Study</Link>
            </Button>
          )}
          <ConfirmRemoval
            title="Delete this deck?"
            subject={deck.title + " · " + cards.length + (cards.length === 1 ? " card" : " cards")}
            onConfirm={deleteDeck}
          >
            <Button disabled={saving} variant="outline" size="sm" type="button">
              Delete deck
            </Button>
          </ConfirmRemoval>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm sm:p-6">
        <h1 className="text-lg font-bold tracking-tight">Deck details</h1>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <label className="block min-w-0 space-y-1.5 text-sm font-medium">
            <span>Deck title</span>
            <Input
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Deck title"
              placeholder="Give this deck a name"
              className="min-h-11 rounded-xl text-base font-normal sm:text-sm"
            />
          </label>
          <label className="block min-w-0 space-y-1.5 text-sm font-medium">
            <span>Topic (optional)</span>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              aria-label="Topic (optional)"
              placeholder="e.g. Circuits"
              className="min-h-11 rounded-xl text-base font-normal sm:text-sm"
            />
          </label>
        </div>
        <label className="block min-w-0 space-y-1.5 text-sm font-medium">
          <span>Description (optional)</span>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-label="Description (optional)"
            placeholder="What will you practice?"
            className="min-h-11 rounded-xl text-base font-normal sm:text-sm"
            rows={2}
          />
        </label>
        <Button
          className="h-11 w-full rounded-xl sm:w-auto"
          onClick={() => void saveDeckMeta()}
          disabled={saving || !title.trim()}
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Save deck info
        </Button>
      </div>

      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm sm:p-6">
        <h2 className="font-semibold">{editing ? "Edit card" : "New card"}</h2>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <label className="block min-w-0 space-y-1.5 text-sm font-medium">
              <span>Front · Question</span>
              <Input
                ref={question}
                disabled={saving}
                value={frontText}
                onChange={(e) => setFrontText(e.target.value)}
                aria-label="Front (question / term)"
                placeholder="Enter a question or term"
                className="min-h-11 rounded-xl text-base font-normal sm:text-sm"
              />
            </label>
            <label className="block min-w-0 space-y-1.5 text-sm font-medium">
              <span>Back · Answer</span>
              <Textarea
                disabled={saving}
                value={backText}
                onChange={(e) => setBackText(e.target.value)}
                aria-label="Back (answer / definition)"
                placeholder="Write the answer in your own words"
                className="min-h-11 rounded-xl text-base font-normal sm:text-sm"
                rows={3}
              />
            </label>
            <FlashcardDifficultyPicker value={cardDifficulty} onChange={setCardDifficulty} />
            <Button
              disabled={saving || !frontText.trim() || !backText.trim()}
              onClick={() => void addCard()}
              className="h-11 gap-1.5 rounded-xl"
            >
              <Plus className="h-4 w-4" />
              {editing ? "Save card" : "Add card"}
            </Button>
            {editing && (
              <Button disabled={saving} variant="ghost" onClick={resetForm}>
                Cancel edit
              </Button>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--cc-text)]/75">
              Live preview
            </p>
            <EditorFlipPreview frontText={frontText} backText={backText} difficulty={cardDifficulty} />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="font-semibold">Cards ({cards.length})</h2>
        {cards.length === 0 ? (
          <p className="text-sm text-[var(--cc-text)]/75">No cards yet. Add your first card above.</p>
        ) : (
          cards.map((card) => (
            <div
              key={card.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 flex gap-2 [overflow-wrap:anywhere]"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <FlashcardDifficultyBadge difficulty={card.difficulty} compact />
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] uppercase text-[var(--cc-text)]/75">Front</p>
                    <p className="text-sm whitespace-pre-wrap">{card.frontText}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[var(--cc-text)]/75">Back</p>
                    <p className="text-sm whitespace-pre-wrap">{card.backText}</p>
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  setEditing(card.id)
                  setFrontText(card.frontText)
                  setBackText(card.backText)
                  setCardDifficulty(card.difficulty)
                  question.current?.focus()
                }}
              >
                Edit
              </Button>
              <ConfirmRemoval
                title="Delete this card?"
                subject={card.frontText}
                onConfirm={() => deleteCard(card.id)}
              >
                <Button disabled={saving} type="button" variant="ghost" size="icon" aria-label="Delete card">
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </ConfirmRemoval>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
