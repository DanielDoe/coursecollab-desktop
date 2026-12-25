import { useQuery, queryOptions } from "@tanstack/react-query"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import type { InstructorRequestBundle } from "./instructor-request-workspace"

import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"

export type Row = {
  id: number
  status: string
  student_name: string
  student_external_id?: string
  purpose: string
  deadline: string | null
  course_code: string
  created_at: string
  latest_pdf_url?: string | null
  latest_download_at?: string | null
  student_request_description?: string | null
}

const ACTIVE_STATUSES = [
  "student_form_pending",
  "approved",
  "info_requested",
  "ai_generated",
  "student_selected",
  "instructor_review_pending",
  "revision_requested",
] as const

const DONE_STATUSES = ["finalized", "downloaded", "rejected", "delivered", "expired", "withdrawn"] as const

export function groupLetters(rows: Row[]) {
  return {
    all: rows,
    pending: rows.filter((r) => r.status === "requested"),
    active: rows.filter((r) => ACTIVE_STATUSES.some((s) => s === r.status)),
    done: rows.filter((r) => DONE_STATUSES.some((s) => s === r.status)),
  }
}

export const letterScope = () => ["faculty-letters", ...facultyOfferingsQuery().queryKey.slice(1)]
function letterRead<T>(path: string, ms: number, enabled = true) {
  const scope = letterScope()
  return queryOptions({
    queryKey: [...scope, path],
    enabled: enabled && !!scope[1],
    staleTime: ms,
    gcTime: 120000,
    retry: false,
    refetchOnWindowFocus: path === "",
    queryFn: async ({ signal }): Promise<T> => {
      if (JSON.stringify(scope) !== JSON.stringify(letterScope()))
        throw Error("Instructor changed. Reload this page.")
      const res = await instructorApiFetch("/api/instructor/recommendations" + path, {
        headers: buildInstructorAuthorizedApiHeaders({ "x-instructor-id": String(scope[1]) }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
        cache: "no-store",
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error || "Could not load recommendations.")
      if (path === "" && !Array.isArray(data?.requests)) throw Error("Invalid recommendation inbox.")
      if (/^\/\d+/.test(path) && !data?.request) throw Error("Request no longer available.")
      return data
    },
  })
}
export const letterInboxQuery = () => letterRead<{ requests: Row[] }>("", 20000)
export function useLetterInbox(enabled = true) {
  const query = letterInboxQuery()
  return useQuery({ ...query, enabled: enabled && query.enabled, select: selectRows })
}
const selectRows = (d: { requests: Row[] }) => d.requests
export const letterDetailQuery = (id: number, preview = false) =>
  letterRead<InstructorRequestBundle>(
    "/" + id + (preview ? "?view=preview" : ""),
    15000,
    Number.isSafeInteger(id) && id > 0,
  )
export const letterSettingsQuery = () => letterRead<{ settings: Record<string, unknown> }>("/settings", 60000)
export const letterLinksQuery = () =>
  letterRead<{ links: { request_id: number; canvas_course_id: number }[] }>("?view=links", 60000)
