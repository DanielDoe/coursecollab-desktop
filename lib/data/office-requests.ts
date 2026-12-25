import { studentApiFetch } from "@/lib/auth"
import { scopeToken } from "@/lib/data/scope"
import type { ClientScope } from "@/lib/data/types"

export type OfficeHoursRequest = {
  id: number
  topic: string
  status: string
  priority: string
  area_of_concern: string | null
  description: string | null
  preferredDates: string[]
  scheduled_date: string | null
  instructor_notes?: string | null
  meeting_link: string | null
  meeting_venue: string | null
  attachments: { content: string | null }[]
}

export function officeRequests(scope: ClientScope) {
  return {
    queryKey:["student-office-hours",scopeToken(scope)],
    enabled: Boolean(scope.userId),
    staleTime: 10000,
    gcTime: 120000,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async ({signal}:{signal:AbortSignal}):Promise<OfficeHoursRequest[]> => {
      if (!scope.userId) throw new Error("Missing student")
      const res = await studentApiFetch("/api/student/office-hours?studentId="+encodeURIComponent(scope.userId), {
        cache:"no-store",signal:AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      })
      if (!res.ok) throw new Error("Requests unavailable")
      const data = await res.json()
      if (!Array.isArray(data.requests)) throw new Error("Requests unavailable")
      return data.requests
    },
  }
}
