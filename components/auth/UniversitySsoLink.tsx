"use client"

import { useEffect, useState } from "react"

export function UniversitySsoLink({ portal }: { portal: "admin" | "institution" }) {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    let cancelled = false
    void fetch("/api/auth/sso/status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return
        const body = (await response.json()) as { enabled?: boolean }
        if (!cancelled) setEnabled(Boolean(body.enabled))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])
  if (!enabled) return null
  return (
    <a
      href={`/api/auth/sso/start?portal=${portal}`}
      className="block text-center text-sm font-medium text-[var(--cc-accent)] underline-offset-2 hover:underline"
    >
      Sign in with university SSO
    </a>
  )
}
