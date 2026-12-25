import { studentApiFetch } from "@/lib/auth"
import { cachedFetchJson } from "@/lib/student-client-cache"
import { scopeToken } from "./scope"
import type { ClientScope } from "./types"

export function readPolicies(scope: ClientScope) {
  return cachedFetchJson("policies:" + scopeToken(scope), async () => {
    const response = await studentApiFetch("/api/student/course-policies", {
      headers: {"x-student-id": String(scope.userId)},
      signal: AbortSignal.timeout(15000),
      cache:"no-store",
    })
    if (!response.ok) throw new Error("Policies unavailable")
    return response.json()
  }, 30000)
}
