import { studentApiFetch } from "@/lib/auth"
import { readClientScope, scopeToken } from "@/lib/data/scope"

export function studentSettingsOptions(studentId: string) {
  const scope = scopeToken(readClientScope())
  return {
    queryKey: ["student-settings", studentId, scope] as const,
    staleTime: 10_000,
    gcTime: 30_000,
    retry: false,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const controller = new AbortController()
      const cancel = () => controller.abort()
      const timer = setTimeout(cancel, 12_000)
      signal.addEventListener("abort", cancel, { once: true })
      try {
        const res = await studentApiFetch(`/api/student/profile?studentId=${encodeURIComponent(studentId)}`, {
          cache: "no-store",
          signal: controller.signal,
        })
        if (!res.ok) throw new Error("Could not load profile")
        const data = await res.json()
        const profile = data.student ?? data.profile
        if (!profile || String(profile.id) !== studentId || scope !== scopeToken(readClientScope())) {
          throw new Error("Profile unavailable")
        }
        return profile
      } finally {
        signal.removeEventListener("abort", cancel)
        clearTimeout(timer)
      }
    },
  }
}
