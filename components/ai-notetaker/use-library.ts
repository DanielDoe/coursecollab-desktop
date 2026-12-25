"use client"
import { useCallback } from "react"
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query"
import { scopeToken, useClientScope } from "@/lib/data/scope"
import { notetakerListUrl, notetakerAuthHeaders } from "@/lib/notetaker-client"
export type NoteRow = {
  id: number
  slug?: string
  title: string
  course_name: string | null
  lecture_date: string | null
  processing_status: string
  duration_seconds: number | null
  created_at: string
}

export type LimitsPayload = {
  tier: string
  maxNoteDurationMinutes: number
  transcriptionMinutes: number
  maxNotesPerMonth: number
  chatEnabled: boolean
  maxChatMessagesPerMonth: number
}

type Page = {
  notes: NoteRow[]
  limits?: LimitsPayload
  usage?: { notesThisMonth: number; transcriptionMinutesUsed: number }
  tierBlockedMessage?: string
}
const pageSize = 30
export function useRefreshLibrary(id: string | null) {
  const client = useQueryClient()
  return useCallback(() => client.invalidateQueries({ queryKey: ["notetaker-library", id] }), [client, id])
}
export function useLibrary(id: string | null, q = "") {
  const scope = useClientScope()
  return useInfiniteQuery({
    queryKey: ["notetaker-library", id, scopeToken(scope), q],
    enabled: !!id,
    initialPageParam: 0,
    staleTime: 30000,
    gcTime: 120000,
    retry: false,
    queryFn: async ({ pageParam, signal }): Promise<Page> => {
      if (!id) throw new Error("Missing student")
      const controller = new AbortController()
      const cancel = () => controller.abort()
      const timer = setTimeout(cancel, 15000)
      signal.addEventListener("abort", cancel)
      try {
        const res = await fetch(notetakerListUrl(id, q, { limit: pageSize, offset: pageParam }), {
          headers: notetakerAuthHeaders(id),
          cache: "no-store",
          signal: controller.signal,
        })
        const data = await res.json()
        if (res.status === 403 && data.code === "NOTETAKER_TIER")
          return { notes: [], tierBlockedMessage: data.error || "Membership required" }
        if (!res.ok) throw new Error(data.error || "Could not load lectures")
        return data
      } finally {
        clearTimeout(timer)
        signal.removeEventListener("abort", cancel)
      }
    },
    getNextPageParam: (last, pages) => (last.notes.length === pageSize ? pages.length * pageSize : undefined),
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) =>
        page.notes.some((n) => ["transcribing", "summarizing"].includes(n.processing_status)),
      )
        ? 10000
        : false,
  })
}
