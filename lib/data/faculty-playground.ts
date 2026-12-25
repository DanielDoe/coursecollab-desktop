"use client"
import { queryOptions } from "@tanstack/react-query"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "./faculty-offerings"
import { readJson } from "./fetch-json"
export function playgroundScope() {
  const h = buildInstructorApiHeaders()
  return [
    "faculty-playground",
    ...facultyOfferingsQuery().queryKey.slice(1),
    h["x-course-id"],
    h["x-academic-term-id"],
    h["x-session-id"],
    h["x-session-code"],
  ]
}
export function playgroundQuery<T>(resource: string, enabled = true, ttl = 45000) {
  const scope = playgroundScope(),
    h = buildInstructorApiHeaders()
  return queryOptions({
    queryKey: [...scope, resource],
    enabled: enabled && !!h["x-instructor-id"] && !!h["x-course-id"],
    staleTime: ttl,
    gcTime: 300000,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async ({ signal }) => {
      if (JSON.stringify(scope) !== JSON.stringify(playgroundScope())) throw Error("The course changed.")
      return readJson<T>(
        await instructorApiFetch("/api/instructor/" + resource, {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
        }),
      )
    },
  })
}
type Page<T> = { sessions: T[]; total: number; canManage: boolean; canAnalyze: boolean }
export function playgroundLibrary<T = { id: number }>() {
  const first = playgroundQuery<Page<T>>("playground/sessions?limit=200", true, 15000)
  return queryOptions({
    ...first,
    queryFn: async (ctx) => {
      const data = await first.queryFn!(ctx)
      const sessions = [...data.sessions]
      for (let page = 2; sessions.length < data.total; page++) {
        if (JSON.stringify(first.queryKey.slice(0, -1)) !== JSON.stringify(playgroundScope()))
          throw Error("The course changed.")
        const next = await playgroundQuery<Page<T>>("playground/sessions?limit=200&page=" + page).queryFn!(ctx)
        if (!next.sessions.length) break
        sessions.push(...next.sessions)
      }
      return { ...data, sessions }
    },
  })
}

export function drawQuestions(ids: number[], count: number) {
  const pool = ids.slice()
  for (let i = 0; i < Math.min(count, pool.length); i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}
