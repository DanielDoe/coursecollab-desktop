"use client"
import { queryOptions, type QueryClient } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { readJson } from "@/lib/data/fetch-json"
import type { FlashcardDeck } from "@/lib/flashcards-types"

export function flashScope() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-flashcards",
    ...facultyOfferingsQuery().queryKey.slice(1),
    h["x-instructor-id"],
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function flashQuery<T>(path: string) {
  const scope = flashScope(),
    h = buildInstructorApiHeaders()
  return queryOptions({
    queryKey: [...scope, path],
    enabled: Boolean(h["x-instructor-id"] && h["x-course-id"]),
    retry: false,
    staleTime: path === "flashcards/decks" ? 90000 : 45000,
    gcTime: 300000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (JSON.stringify(scope) !== JSON.stringify(flashScope())) throw Error("The selected course changed.")
      return readJson<T>(
        await instructorApiFetch("/api/instructor/" + path, {
          cache: "no-store",
          signal: AbortSignal.timeout(25000),
        }),
      )
    },
  })
}
export const deckLibrary = (session = "") =>
  flashQuery<{ decks: FlashcardDeck[]; canManage: boolean; canAnalyze: boolean }>(
    "flashcards/decks" + (session ? "?session=" + encodeURIComponent(session) : ""),
  )
export function invalidateFlashcards(qc: QueryClient, scope: ReturnType<typeof flashScope>) {
  // Invalidate other sections of the same course too. A shared deck may appear in several libraries.
  return qc.invalidateQueries({
    queryKey: scope.slice(0, -3),
    predicate: (q) => String(q.queryKey.at(-1)).startsWith("flashcards/"),
  })
}
