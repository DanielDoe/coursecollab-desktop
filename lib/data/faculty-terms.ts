"use client"

import { queryOptions } from "@tanstack/react-query"
import { facultyOfferingsQuery } from "./faculty-offerings"
import { instructorApiFetch } from "@/lib/instructor-api-headers"

export type Section = { id: number; code: string; description: string | null; students: number; linked: boolean }
export type Course = {
  id: number
  code: string
  title: string
  sections: Section[]
  usesSections: boolean
  students: number
  linked: boolean
}
export type Term = {
  id: number
  label: string
  active: boolean
  archived: boolean
  start: string | null
  end: string | null
  courses: Course[]
}
export type Workspace = { terms: Term[]; catalog: Pick<Course, "id" | "code" | "title">[] }

export function termWorkspaceQuery() {
  const scope = facultyOfferingsQuery()
  return queryOptions({
    queryKey: ["faculty-terms", ...scope.queryKey.slice(1)],
    enabled: Boolean(scope.queryKey[1]),
    staleTime: 90_000,
    gcTime: 600_000,
    retry: false,
    queryFn: async ({ signal }): Promise<Workspace> => {
      const res = await instructorApiFetch("/api/instructor/academic-terms/workspace", {
        signal,
        cache: "no-store",
      })
      if (!res.ok) throw new Error("Could not load academic terms.")
      return res.json()
    },
  })
}
