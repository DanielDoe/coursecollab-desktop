"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { setAdminSession } from "@/lib/auth"

export default function AdminSsoContinuePage() {
  const router = useRouter()
  const [message, setMessage] = useState("Finishing university sign-in…")

  useEffect(() => {
    let cancelled = false
    void fetch("/api/auth/sso/session", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("session")
        const body = (await response.json()) as { id: string; username: string; platformRole?: string }
        if (cancelled) return
        setAdminSession({ id: body.id, username: body.username, platformRole: body.platformRole })
        router.replace("/admin/dashboard-v2")
      })
      .catch(() => {
        if (!cancelled) setMessage("University sign-in did not create an administrative session.")
      })
    return () => {
      cancelled = true
    }
  }, [router])

  return <main className="mx-auto max-w-lg px-6 py-16 text-sm text-[var(--cc-text)]">{message}</main>
}
