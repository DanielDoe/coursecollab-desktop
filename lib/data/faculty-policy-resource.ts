"use client"
import type { QueryClient } from "@tanstack/react-query"
import { facultyReadQuery } from "./faculty-read"

const fields = [
  "attendance_policy",
  "project_policy",
  "rewards_policy",
  "practice_hub_policy",
  "assessment_policy",
  "playground_policy",
] as const
type Policies = Record<(typeof fields)[number], unknown> & { updated_at?: string | null }
export async function readPolicies(client: QueryClient) {
  const options = facultyReadQuery<Policies>("faculty-policies", "instructor/courses/policies", 60000)
  if (!options.enabled) throw Error("Select a course first.")
  return client.fetchQuery({
    ...options,
    meta: { persist: false },
    retry: false,
    queryFn: async ({ signal }) => {
      const data = await options.queryFn({ signal })
      if (fields.some((key) => !data?.[key] || typeof data[key] !== "object" || Array.isArray(data[key])))
        throw Error("Incomplete course settings.")
      return data
    },
  })
}
export async function invalidatePolicies(client: QueryClient) {
  const queryKey = ["faculty-policies"]
  await client.cancelQueries({ queryKey })
  await client.invalidateQueries({ queryKey })
}
