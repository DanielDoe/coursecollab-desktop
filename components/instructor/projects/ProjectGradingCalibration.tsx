"use client"

import { useEffect, useState } from "react"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"
import type { CalibrationStats } from "@/lib/projects/project-grade-policy"

type Payload = {
  courseCode?: string
  stats: CalibrationStats
  penalized: Array<{ section: string; averagePercent: number; count: number }>
  instructorDifference: number | null
  pendingPreviews: number
}

export function ProjectGradingCalibration() {
  const [data, setData] = useState<Payload | null>(null)
  useEffect(() => {
    let cancelled = false
    instructorApiFetch("/api/instructor/projects/grading-calibration")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.stats) setData(json as Payload)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])
  if (!data || data.stats.count === 0) return null
  return (
    <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
      <p className={cn("text-sm font-medium", PORTAL_TEXT)}>Grading calibration</p>
      <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
        {data.courseCode}: {data.stats.count} section scores, mean {data.stats.mean}, median {data.stats.median}. Below 70: {data.stats.below70}. 80s: {data.stats.from80to89}. 90+: {data.stats.from90}. Low confidence: {data.stats.lowConfidence}. Pending regrade previews: {data.pendingPreviews}. This view does not change grades.
      </p>
      {data.instructorDifference != null ? (
        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Average instructor score minus AI score: {data.instructorDifference} points.</p>
      ) : null}
      {data.penalized.length ? (
        <ul className={cn("space-y-1 text-xs", PORTAL_TEXT_MUTED)}>
          {data.penalized.map((row) => (
            <li key={row.section}>{row.section}: {row.averagePercent}% across {row.count}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
