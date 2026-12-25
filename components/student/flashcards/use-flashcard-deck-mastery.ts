"use client"

import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getStudentAuthHeaders, studentApiFetch } from "@/lib/auth"
import { readJson } from "@/lib/data/fetch-json"
import { useClientScope } from "@/lib/data/scope"
import { queryKeys } from "@/lib/data/query-keys"
import type {
  FlashcardDeckMastery,
  FlashcardGamificationProfile,
  FlashcardLeaderboardEntry,
} from "@/lib/flashcard-gamification"

export const FLASHCARD_MASTERY_INVALIDATE = "flashcard-mastery-invalidate"

type Stats = {
  profile: FlashcardGamificationProfile
  leaderboard: FlashcardLeaderboardEntry[]
  deckMastery: Record<string, FlashcardDeckMastery>
}

export function useDeckStats(topic = "all") {
  const scope = useClientScope()
  const client = useQueryClient()
  useEffect(() => {
    const invalidate = () =>
      void client.invalidateQueries(
        { queryKey: ["flashcard-stats"], refetchType: "active" },
        { cancelRefetch: false },
      )
    window.addEventListener(FLASHCARD_MASTERY_INVALIDATE, invalidate)
    return () => window.removeEventListener(FLASHCARD_MASTERY_INVALIDATE, invalidate)
  }, [client])
  return useQuery({
    queryKey: ["flashcard-stats", ...queryKeys.student.flashcards(scope), topic],
    enabled: Boolean(scope.userId),
    staleTime: 30000,
    retry: false,
    refetchOnMount: true,
    queryFn: async () => {
      const qs = topic === "all" ? "" : "?topic=" + encodeURIComponent(topic)
      return readJson<Stats>(
        await studentApiFetch("/api/student/flashcards/gamification" + qs, {
          headers: getStudentAuthHeaders(),
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        }),
      )
    },
  })
}

export function useFlashcardDeckMastery() {
  return useDeckStats().data?.deckMastery ?? {}
}

export function invalidateFlashcardMasteryCache() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(FLASHCARD_MASTERY_INVALIDATE))
}
