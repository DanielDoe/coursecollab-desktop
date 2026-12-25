"use client"

import { LoginBackdrop } from "./LoginBackdrop"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { BrandSurfaceChromeSync } from "@/components/brand-surface-chrome-sync"
import { CourseCollabLogo } from "@/components/course-collab-logo"
import { DesktopAuthShell } from "@/components/auth/DesktopAuthShell"
import { desktopAuth } from "@/components/auth/desktop-auth-styles"
import { useDesktopAppChrome } from "@/hooks/use-desktop-app-chrome"
import { cn } from "@/lib/utils"
import type { UniversityRecord } from "@/lib/universities-shared"

type AuthShellProps = {
  children: React.ReactNode
  university?: UniversityRecord | null
  showBack?: boolean
  showHeader?: boolean
  backHref?: string
  className?: string
  contentMaxWidth?: string
  brandLocked?: boolean
  tagline?: string
}

export const authCardClass =
  "rounded-3xl border border-white/80 bg-[var(--cc-surface)] text-[var(--cc-text)] shadow-[0_24px_72px_-20px_rgba(53,23,82,0.24),0_2px_6px_rgba(53,23,82,0.04)] p-5 sm:p-8"

export const authGhostBackButtonClass = desktopAuth.backLink

/**
 * Web auth chrome: centered card with inline navigation.
 * Desktop app keeps the Magnific panel via DesktopAuthShell.
 */
export function AuthShell({
  children,
  showBack = true,
  showHeader = true,
  backHref = "/",
  className,
  contentMaxWidth,
  brandLocked = true,
  tagline,
}: AuthShellProps) {
  const desktopChrome = useDesktopAppChrome()

  if (desktopChrome && showHeader) {
    return (
      <DesktopAuthShell sidebarTagline={tagline} className={className}>
        {children}
      </DesktopAuthShell>
    )
  }

  return (
    <div
      className={cn(
        "cc-brand-surface cc-brand-auth cc-desktop-welcome relative flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-[var(--cc-background)] text-[var(--cc-text)]",
        brandLocked && "cc-brand-surface cc-brand-auth",
        className,
      )}
    >
      <BrandSurfaceChromeSync />
      <LoginBackdrop />
      <main id="main-content"
        className={cn(
          "relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 sm:px-5 [scrollbar-gutter:stable_both-edges]",
          "pt-[max(0.75rem,env(safe-area-inset-top))]",
          "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          className,
        )}
      >
        <div className={cn("m-auto w-full shrink-0 py-2 sm:py-4", contentMaxWidth ?? "max-w-md")}>
          {showHeader ? (
            <div className="mb-4 flex justify-center">
              <Link href="/" aria-label="CourseCollab home" className="inline-flex items-center gap-2 rounded-xl px-3 py-1 text-sm font-semibold">
                <CourseCollabLogo size="sm" withWordmark />
              </Link>
            </div>
          ) : null}
          {showHeader && showBack ? (
            <Link href={backHref} className={cn(authGhostBackButtonClass, "mb-2 inline-flex min-h-10 items-center gap-2 px-2")}>
              <ArrowLeft size={16} aria-hidden /> Back
            </Link>
          ) : null}
          {tagline ? (
            <p className="mb-2 text-center text-sm text-[var(--cc-text-muted)]">{tagline}</p>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  )
}

export function AuthGlassCard({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <div className={cn(authCardClass, className)}>{children}</div>
}
