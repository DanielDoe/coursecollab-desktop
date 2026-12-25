"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import {
  PracticeBrowseNav,
  resolvePracticeBrowseId,
  type PracticeBrowseCounts,
} from "@/components/student/dashboard-v2/PracticeBrowseNav"

/** Browse rail shared by Practice Hub pages (matches Notes / Flashcards / CodeBench / Cora). */
export function PracticeHubBrowseShell({
  children,
  menuExtra,
  counts,
}: {
  children: ReactNode
  /** Optional list pane under Browse (e.g. topic list on Topics). */
  menuExtra?: ReactNode
  counts?: PracticeBrowseCounts
  menuWidthClass?: string
}) {
  const pathname = usePathname()
  const activeId = resolvePracticeBrowseId(pathname)

  return (
    <div className="min-w-0 space-y-4 text-[var(--cc-text)]">
      <PracticeBrowseNav activeId={activeId} counts={counts} />
      {menuExtra}
      {children}
    </div>
  )
}
