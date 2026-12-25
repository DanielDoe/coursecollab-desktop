import { studentApiFetch } from "@/lib/auth"
import { scheduleInstant } from "@/lib/timezone"

export function calendarQueries(scope: string, studentId: string, month: string) {
  const [year, index] = month.split("-").map(Number)
  const from = month + "-01"
  const to = new Date(Date.UTC(year, index + 2, 0)).toISOString().slice(0, 10)
  const range = new URLSearchParams({
    studentId, startDate: scheduleInstant(from, "open")!, endDate: scheduleInstant(to, "close")!,
  }).toString()
  const base = ["student-calendar", scope, studentId]
  function options(resource: string, params: string) {
    return {
      queryKey: [...base, resource, params],
      staleTime: 30_000,
      gcTime: 300_000,
      enabled: Boolean(studentId),
      retry: (count: number, error: Error) => count === 0 && (error instanceof TypeError || error.name === "TimeoutError" || error.name === "TemporaryFailure"),
      retryDelay: 350,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const response = await studentApiFetch("/api/calendar/"+resource+"?"+params, {
          cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        })
        if (response.status >= 500) throw new DOMException("Calendar temporarily unavailable", "TemporaryFailure")
        if (!response.ok) throw new Error("Calendar data unavailable")
        const data = await response.json()
        if (!data.success) throw new Error("Calendar data unavailable")
        return data
      },
    }
  }
  return {
    base, from, to,
    events: options("events", range),
    classes: options("class-schedule", range),
    goals: options("goals", "studentId="+encodeURIComponent(studentId)),
  }
}
