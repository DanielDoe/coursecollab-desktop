"use client"

import { FileSpreadsheet, Presentation } from "lucide-react"
import { cn } from "@/lib/utils"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { formatByteSize, looksLikeSlideDeck } from "@/lib/projects/project-slide-limits"

export function isSlideDeckUrl(name: string, url: string) {
  return looksLikeSlideDeck(name, url) || /talk-slides|appendix-b|slides/i.test(`${name} ${url}`)
}

export function SlideDeckCard({
  name,
  url,
  bytes,
}: {
  name: string
  url: string
  bytes?: number | null
}) {
  const pdf = /\.pdf($|\?)/i.test(name) || /\.pdf($|\?)/i.test(url)
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2.5 hover:bg-[var(--muted)]/40"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]">
        {pdf ? <FileSpreadsheet className="h-5 w-5" /> : <Presentation className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm font-medium", PORTAL_TEXT)}>{name || "Slide deck"}</span>
        <span className={cn("block text-xs", PORTAL_TEXT_MUTED)}>
          {pdf ? "PDF slides" : "PowerPoint"}
          {bytes ? ` · ${formatByteSize(bytes)}` : ""}
          {" · Appendix B"}
        </span>
      </span>
      <span className={cn("shrink-0 text-xs font-medium", PORTAL_TEXT_MUTED)}>Open</span>
    </a>
  )
}
