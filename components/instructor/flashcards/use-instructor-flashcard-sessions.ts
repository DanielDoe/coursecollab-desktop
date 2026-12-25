"use client"

import { useQuery } from "@tanstack/react-query"
import { flashQuery } from "@/lib/data/faculty-flashcards"
export type FlashcardSessionOption = {
  id: number
  code: string
  studentCount: number
}

function dedupeSessionsByCode(
  rows: { id?: number; code: string; student_count?: number }[],
): FlashcardSessionOption[] {
  const map = new Map<string, FlashcardSessionOption>()
  for (const row of rows) {
    const code = String(row.code).trim()
    if (!code) continue
    const count = Number(row.student_count) || 0
    const existing = map.get(code)
    if (existing) {
      existing.studentCount += count
    } else {
      map.set(code, {
        id: Number(row.id) || 0,
        code,
        studentCount: count,
      })
    }
  }
  return [...map.values()].sort((a, b) => a.code.localeCompare(b.code))
}

export function useInstructorFlashcardSessions() {
  const query = useQuery(
    flashQuery<{ sessions: { id: number; code: string; student_count: number }[] }>("sessions"),
  )
  return {
    sessions: dedupeSessionsByCode(query.data?.sessions ?? []),
    loading: query.isPending,
    failed: query.isError,
    retry: query.refetch,
  }
}
