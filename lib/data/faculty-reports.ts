"use client"
import { facultyReadQuery, facultyReadScope } from "./faculty-read"
import type { QueryClient } from "@tanstack/react-query"

export const reportScope = () => facultyReadScope("faculty-reports")
export const reportQuery = <T>(path: string, ttl = 30000) => ({
  ...facultyReadQuery<T>("faculty-reports", path, ttl),
  gcTime: 90000,
  meta: { persist: false },
})
export function invalidateReports(client: QueryClient) {
  return client.invalidateQueries({ queryKey: ["faculty-reports"], refetchType: "none" })
}
