"use client"
import { readCodebenchStats } from "@/lib/codebench-student-stats"
import { resolveStudentDatabaseId } from "@/lib/auth"

import { useState, useEffect, useMemo } from "react"
import {
  Award,
  Repeat2,
  Bug,
  Sparkles,
  Boxes,
  MousePointer2,
  Orbit,
  Library,
  Braces,
  Rocket,
  TrendingUp,
  Crosshair,
  Star,
  Flag,
  Trophy,
  Dumbbell,
  Flame,
  Zap,
  CheckCircle2,
  LockKeyhole,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { BadgeCard } from "./BadgeCard"
import { EMBED_MATERIAL_PANEL } from "@/components/student/dashboard-v2/embed-module-ui"
import { SolidListThumbTile } from "@/components/student/dashboard-v2/SignatureListCard"
import { useCodebenchChrome } from "@/hooks/use-codebench-chrome"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { getCodebenchBadgeCatalog } from "@/lib/codebench-badge-catalog"
import { CodebenchBadgesSkeleton } from "@/components/codebench/CodebenchSkeletons"

interface BadgesTabProps {
  embedInDashboard?: boolean
}

interface Badge {
  id: string
  name: string
  description: string
  icon: string
  unlocked: boolean
  unlockedAt?: string
}

export function BadgesTab({ embedInDashboard }: BadgesTabProps = {}) {
  const { roles } = useCodebenchChrome()
  const catalog = useMemo(
    () =>
      getCodebenchBadgeCatalog().map((b) => ({
        ...b,
        unlocked: false,
        unlockedAt: undefined as string | undefined,
      })),
    [],
  )
  const [badges, setBadges] = useState<Badge[]>(catalog)
  const [filter, setFilter] = useState("All")
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setFailed(false)
    const fetchBadges = async () => {
      if (typeof window !== "undefined") {
        const saved = localStorage.getItem(`codebench_badges:${resolveStudentDatabaseId()}`)
        if (saved) {
          try {
            const unlockedIds = JSON.parse(saved)
            setBadges((prev) =>
              prev.map((badge) => ({
                ...badge,
                unlocked: unlockedIds.includes(badge.id),
              })),
            )
            setLoading(false)
          } catch (e) {
            console.error("Failed to parse badges:", e)
          }
        }
      }

      try {
        const studentId = resolveStudentDatabaseId()
        if (!studentId) {
          return
        }

        const response = await readCodebenchStats(`/api/codebench/badges?studentId=${studentId}`)
        if (!response.ok) throw Error("Badges unavailable")
        if (response.ok) {
          const data = await response.json()
          if (!active) return
          const unlockedIds = Object.keys(data.badges || {}).filter((id) => data.badges[id])
          const badgeDetails = data.badgeDetails || {}

          setBadges((prev) =>
            prev.map((badge) => {
              const isUnlocked = unlockedIds.includes(badge.id)
              const details = badgeDetails[badge.id]
              return {
                ...badge,
                unlocked: isUnlocked,
                unlockedAt:
                  details?.earnedAt && Number.isFinite(Date.parse(details.earnedAt))
                    ? new Date(details.earnedAt).toISOString()
                    : undefined,
              }
            }),
          )

          if (typeof window !== "undefined") {
            localStorage.setItem(
              `codebench_badges:${resolveStudentDatabaseId()}`,
              JSON.stringify(unlockedIds),
            )
          }
        }
      } catch (error) {
        if (active) setFailed(true)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchBadges()
    return () => {
      active = false
    }
  }, [attempt])

  const unlockedCount = badges.filter((b) => b.unlocked).length
  const totalCount = badges.length

  if (loading) {
    return <CodebenchBadgesSkeleton />
  }

  if (embedInDashboard) {
    const icons = [
      Repeat2,
      Bug,
      Sparkles,
      Boxes,
      MousePointer2,
      Orbit,
      Library,
      Braces,
      Rocket,
      TrendingUp,
      Crosshair,
      Star,
      Flag,
      Trophy,
      Dumbbell,
      Flame,
      Flame,
      Flame,
      Flame,
      Zap,
    ]
    const pct = Math.round((100 * unlockedCount) / Math.max(1, totalCount))
    const visible = badges
      .map((b, i) => ({ ...b, i }))
      .filter((b) => filter === "All" || (filter === "Earned") === b.unlocked)
      .sort((a, b) => Number(b.unlocked) - Number(a.unlocked))
    return (
      <div className="space-y-5">
        <header className="cb-banner">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-indigo-200">
              <Award size={17} />
              Achievements
            </div>
            <h2>Badge collection</h2>
            <p>
              {unlockedCount} of {totalCount} earned · {totalCount - unlockedCount} left to unlock
            </p>
          </div>
          <div className="cb-ring" style={{ background: `conic-gradient(#5eead4 ${pct}%,#373b59 0)` }}>
            <b>{pct}%</b>
          </div>
        </header>
        {failed && (
          <div role="alert">
            Couldn’t refresh your badges.{" "}
            <button className="underline" onClick={() => retry((n) => n + 1)}>
              Retry
            </button>
          </div>
        )}
        <div className="cb-toolbar" aria-label="Filter badges">
          {["All", "Earned", "Locked"].map((v, i) => (
            <button key={v} aria-pressed={filter === v} onClick={() => setFilter(v)}>
              {v} · {[totalCount, unlockedCount, totalCount - unlockedCount][i]}
            </button>
          ))}
        </div>
        <div className="cb-shelf">
          {visible.map(({ i, ...badge }) => {
            const Icon = icons[i] ?? Award
            return (
              <article className="cb-award" key={badge.id} data-tone={i % 4} data-locked={!badge.unlocked}>
                <span className="cb-medal" aria-hidden="true">
                  <svg viewBox="0 0 64 76" fill="currentColor">
                    <path d="M18 40 9 73l13-6 8 8 6-32M46 40l9 33-13-6-8 8-6-32" opacity=".72" />
                    <path d="M32 1 47 6 60 18 62 34 55 50 41 60 23 60 9 50 2 34 4 18 17 6Z" />
                    <circle cx="32" cy="32" r="24" fill="#101934" opacity=".32" />
                    <circle cx="32" cy="32" r="24" fill="none" stroke="#fff" opacity=".55" strokeWidth="2" />
                    <path d="M7 25Q32 -10 57 25Q32 12 7 25Z" fill="white" opacity=".17" />
                  </svg>
                  <Icon size={25} strokeWidth={2.1} />
                </span>
                <div className="min-w-0">
                  <h3>{badge.name}</h3>
                  <p>{badge.description}</p>
                  <span
                    className="flex items-center gap-1 text-xs font-medium"
                    style={{ color: badge.unlocked ? "var(--tone)" : "var(--quiet)" }}
                  >
                    {badge.unlocked ? (
                      <>
                        <CheckCircle2 size={13} />
                        Earned{" "}
                        {badge.unlockedAt &&
                          new Date(badge.unlockedAt).toLocaleDateString("en-US", {
                            timeZone: "America/Chicago",
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                      </>
                    ) : (
                      <>
                        <LockKeyhole size={12} />
                        Locked
                      </>
                    )}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
        {!visible.length && (
          <p className="cb-panel">
            {filter === "Locked" ? "You’ve earned every badge." : "Your first earned badge will appear here."}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-700 bg-slate-800/50">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-slate-400">Badges Earned</div>
              <div className="bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-3xl font-bold text-transparent">
                {unlockedCount} / {totalCount}
              </div>
            </div>
            <Award className="h-12 w-12 text-yellow-400/50" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-10 pt-6 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((badge, index) => (
          <BadgeCard key={badge.id} badge={badge} colorIndex={index} />
        ))}
      </div>
    </div>
  )
}
