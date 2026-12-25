"use client"

import { Award, History, Layers, Lightbulb, Trophy } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

export const PRACTICE_HUB_BASE = "/student/dashboard-v2/practice"

export type PracticeBrowseId = "topics" | "history" | "leaderboard" | "badges" | "flashcards"

export function resolvePracticeBrowseId(pathname: string | null): PracticeBrowseId {
  const path = (pathname || "").replace(/\/$/, "")
  if (path.endsWith("/history")) return "history"
  if (path.endsWith("/leaderboard")) return "leaderboard"
  if (path.endsWith("/flashcards")) return "flashcards"
  if (path.endsWith("/badges")) return "badges"
  return "topics"
}

export type PracticeBrowseCounts = {
  topics?: number
  sessions?: number
  badges?: number
  flashcards?: number
}

/** Shared Practice Hub Browse rail (Notes / Flashcards / CodeBench / Cora pattern). */
export function PracticeBrowseNav({
  activeId,
  counts,
  className,
}: {
  activeId: PracticeBrowseId
  counts?: PracticeBrowseCounts
  className?: string
}) {
  const items = [
    {
      id: "topics",
      label: "Topics",
      icon: Lightbulb,
      href: PRACTICE_HUB_BASE,
      badge: counts?.topics && counts.topics > 0 ? counts.topics : undefined,
    },
    {
      id: "history",
      label: "History",
      icon: History,
      href: `${PRACTICE_HUB_BASE}/history`,
      badge: counts?.sessions && counts.sessions > 0 ? counts.sessions : undefined,
    },
    {
      id: "leaderboard",
      label: "Leaderboard",
      icon: Trophy,
      href: `${PRACTICE_HUB_BASE}/leaderboard`,
    },
    {
      id: "badges",
      label: "Badges",
      icon: Award,
      href: `${PRACTICE_HUB_BASE}/badges`,
      badge: counts?.badges && counts.badges > 0 ? counts.badges : undefined,
    },
    {
      id: "flashcards",
      label: "Flashcards",
      icon: Layers,
      href: `${PRACTICE_HUB_BASE}/flashcards`,
      badge: counts?.flashcards && counts.flashcards > 0 ? counts.flashcards : undefined,
    },
  ]
  return (
    <nav
      aria-label="Practice Hub"
      className={cn(
        "grid grid-cols-5 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1 shadow-sm sm:flex sm:flex-wrap sm:p-1.5",
        className,
      )}
    >
      {items.map(({ id, label, href, icon: Icon, badge }) => (
        <Link
          key={id}
          href={href}
          prefetch={false}
          aria-current={id === activeId ? "page" : undefined}
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold sm:flex-row sm:gap-2 sm:px-4 sm:text-sm",
            id === activeId ? "bg-[var(--cc-accent)] text-white" : "text-[var(--cc-text)] hover:bg-[var(--muted)]",
          )}
        >
          <Icon size={17} />
          <span className="sm:hidden">
            {id === "leaderboard" ? "Ranks" : id === "flashcards" ? "Cards" : label}
          </span>
          <span className="hidden sm:inline">{label}</span>
          {badge != null && (
            <span className="hidden rounded-md bg-black/10 px-1.5 text-xs sm:block">{badge}</span>
          )}
        </Link>
      ))}
    </nav>
  )
}
