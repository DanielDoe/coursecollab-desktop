"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { PracticeHero, PracticeLoading } from "./PracticeHero"
import { studentApiFetch, getStudentData } from "@/lib/auth"
import { getStudentCourseIdFromSession } from "@/lib/student-session-ids"
import { mergePracticeBadges, type PracticeEarnedBadge } from "@/lib/practice-badge-catalog"
import { PracticeBadgeCard } from "@/components/student/dashboard-v2/PracticeBadgeCard"

export function PracticeBadgesDashboardV2() {
  const router = useRouter()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [earned, setEarned] = useState<PracticeEarnedBadge[]>([])

  useEffect(() => {
    const studentData = getStudentData()
    if (!studentData?.databaseId) {
      router.push("/student/login")
      return
    }

    const studentDbId = Number.parseInt(studentData.databaseId)
    const courseId = getStudentCourseIdFromSession()
    const session = studentData.section || ""
    const courseQs = courseId != null ? `&courseId=${courseId}` : ""

    void studentApiFetch(
      `/api/practice/leaderboard?studentId=${studentDbId}&session=${encodeURIComponent(session)}&limit=1${courseQs}`,
      { signal: AbortSignal.timeout(15000) },
    )
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data = await res.json()
        setEarned(Array.isArray(data.badges) ? data.badges : [])
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [router])

  const badges = useMemo(() => mergePracticeBadges(earned), [earned])
  const unlockedCount = badges.filter((b) => b.unlocked).length

  if (error)
    return (
      <button className="rounded-xl border p-4" onClick={() => location.reload()}>
        Couldn’t load badges. Retry
      </button>
    )
  if (loading) return <PracticeLoading />
  return (
    <div className="space-y-4">
      <PracticeHero
        title="Badge collection"
        detail={unlockedCount + " of " + badges.length + " unlocked · Explore the next challenge below."}
        value={String(unlockedCount)}
        label="Unlocked"
        percent={(100 * unlockedCount) / Math.max(1, badges.length)}
      />
      {/* pt compensates for floating crest -mt-5 so header and grid don’t collide */}
      <div className="grid grid-cols-1 gap-x-4 gap-y-10 pt-8 sm:grid-cols-2 xl:grid-cols-3">
        {badges.map((badge, index) => (
          <PracticeBadgeCard key={badge.id} badge={badge} colorIndex={index} />
        ))}
      </div>
    </div>
  )
}
