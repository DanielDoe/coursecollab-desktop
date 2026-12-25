"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ChevronRight } from "lucide-react"
import { DesktopAuthLoading } from "@/components/auth/DesktopAuthLoading"
import { persistLastDesktopPortal, resumeDesktopSession } from "@/lib/desktop-session-resume"
import { DesktopAuthShell } from "@/components/auth/DesktopAuthShell"
import { PortalSignIn } from "@/components/auth/PortalSignIn"
import { DESKTOP_VISIBLE_PORTALS, LOGIN_PORTAL_OPTIONS } from "@/lib/login-portals"

export default function AuthWelcomePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [ready, setReady] = useState(false)
  const picked = useRef(false)
  const primaryPortal = LOGIN_PORTAL_OPTIONS.find((option) => option.primary) ?? LOGIN_PORTAL_OPTIONS[0]
  const signedOut = searchParams.get("signed_out") === "1" || searchParams.get("change") === "1"

  useEffect(() => {
    if (signedOut) {
      setReady(true)
      return
    }
    let cancelled = false
    // Let users pick a workspace if restoring the previous session takes time.
    const reveal = window.setTimeout(() => setReady(true), 700)
    void resumeDesktopSession().catch(() => null).then((path) => {
      window.clearTimeout(reveal)
      if (cancelled || picked.current) return
      if (path) {
        router.replace(path)
        return
      }
      setReady(true)
    })
    return () => {
      window.clearTimeout(reveal)
      cancelled = true
    }
  }, [router, signedOut])

  if (!ready) {
    return (
      <DesktopAuthShell>
        <DesktopAuthLoading label="Signing you back in" />
      </DesktopAuthShell>
    )
  }

  return (
    <PortalSignIn portal="welcome">
      <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mb-6 mt-2 text-sm text-[var(--cc-text-secondary)]">Choose your workspace to continue.</p>
      <nav aria-label="Sign-in options" className="space-y-2">
        {[primaryPortal, ...DESKTOP_VISIBLE_PORTALS].map(portal => {
          const Icon = portal.icon
          const warm = () => router.prefetch(portal.href)
          return (
            <button type="button" key={portal.id} onPointerEnter={warm} onFocus={warm}
              onClick={() => {
                picked.current = true
                persistLastDesktopPortal(portal.id === "faculty" ? "faculty" : "student")
                router.push(portal.href)
              }}
              className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] p-3 text-left transition-colors hover:bg-[var(--cc-accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--cc-accent)]">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{background:portal.iconBg,color:portal.id === "summer" ? "#995500" : portal.accent}}>
                <Icon size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{portal.primary ? "Student" : portal.label}</span>
                <span className="block text-sm text-[var(--cc-text-secondary)]">{portal.description}</span>
              </span>
              <ChevronRight size={18} aria-hidden />
            </button>
          )
        })}
      </nav>
    </PortalSignIn>
  )
}
