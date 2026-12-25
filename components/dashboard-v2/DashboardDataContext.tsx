"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { buildAdminApiHeaders } from "@/lib/admin-api-headers"
import { useQuery } from "@tanstack/react-query"
import { facultyStatsQuery } from "@/lib/dashboard-v2/faculty-queries"
import { getStudentData } from "@/lib/auth"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { fetchCurrentStudentDashboard, mapCamperHubToStats } from "@/lib/dashboard-v2/student-stats-client"
import type {
  AdminDashboardStats,
  CamperDashboardStats,
  DashboardActivityItem,
  DashboardPortal,
  FacultyDashboardStats,
  StudentDashboardStats,
} from "@/lib/dashboard-v2/types"

type CamperHubData = Record<string, unknown>

type DashboardDataContextValue = {
  loading: boolean
  retryStats?: () => void
  needsCourse?: boolean
  statsError?: boolean
  adminStats: AdminDashboardStats | null
  facultyStats: FacultyDashboardStats | null
  studentStats: StudentDashboardStats | null
  camperStats: CamperDashboardStats | null
  camperHub: CamperHubData | null
  recentActivity: DashboardActivityItem[]
  portal: DashboardPortal
}

const DashboardDataContext = createContext<DashboardDataContextValue | null>(null)

function getStudentSessionIds() {
  const student = getStudentData()
  const dbId =
    student?.databaseId ??
    (typeof window !== "undefined" ? sessionStorage.getItem("studentDatabaseId") : null)
  const displayId =
    student?.id ??
    (typeof window !== "undefined" ? sessionStorage.getItem("studentId") : null) ??
    dbId
  const section =
    student?.section ??
    (typeof window !== "undefined" ? sessionStorage.getItem("studentSection") : null) ??
    "ALL"
  return { dbId, displayId, section }
}

function FacultyData({ children }: { children: ReactNode }) {
  const options = facultyStatsQuery()
  const query = useQuery(options)
  const payload = query.data
  const facultyStats = payload ? {
    ...payload.stats,
    scopeTermLabel: payload.scope?.termLabel ?? null,
    scopeSessionCode: payload.scope?.sessionCode ?? null,
  } : null

  return (
    <DashboardDataContext.Provider value={{
      loading: query.isLoading, facultyStats, portal: "faculty",
      needsCourse: !options.enabled,
      statsError: query.isError,
      retryStats: () => void query.refetch(),
      studentStats: null, adminStats: null, camperHub: null, camperStats: null, recentActivity: [],
    }}>
      {children}
    </DashboardDataContext.Provider>
  )
}

export function DashboardDataProvider({ portal, children }: { portal: DashboardPortal; children: ReactNode }) {
  const { courseScopeVersion } = useInstructorDashboardV2()
  if (portal === "faculty") return <FacultyData key={courseScopeVersion}>{children}</FacultyData>
  return <OtherDashboardData portal={portal}>{children}</OtherDashboardData>
}

function OtherDashboardData({
  portal,
  children,
}: {
  portal: DashboardPortal
  children: ReactNode
}) {
  const instructorCtx = useInstructorDashboardV2()
  const courseScopeVersion =
    portal === "admin" || portal === "faculty" ? instructorCtx.courseScopeVersion : 0
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [adminStats, setAdminStats] = useState<AdminDashboardStats | null>(null)
  const [studentStats, setStudentStats] = useState<StudentDashboardStats | null>(null)
  const [camperStats, setCamperStats] = useState<CamperDashboardStats | null>(null)
  const [camperHub, setCamperHub] = useState<CamperHubData | null>(null)
  const [recentActivity, setRecentActivity] = useState<DashboardActivityItem[]>([])

  useEffect(() => {
    if (portal !== "student") return
    const refresh = () => {
      setStudentStats(null)
      setLoading(true)
      setRevision(value => value + 1)
    }
    window.addEventListener("cc-course-switched", refresh)
    window.addEventListener("student-data-refresh", refresh)
    return () => {
      window.removeEventListener("cc-course-switched", refresh)
      window.removeEventListener("student-data-refresh", refresh)
    }
  }, [portal])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        if (portal === "admin") {
          const [statsRes, activityRes] = await Promise.all([
            fetch("/api/admin/dashboard/stats", { headers: buildAdminApiHeaders() }),
            fetch("/api/admin/recent-activity", { headers: buildAdminApiHeaders() }),
          ])
          if (cancelled) return
          if (statsRes.ok) {
            const { stats } = await statsRes.json()
            setAdminStats(stats)
          }
          if (activityRes.ok) {
            const data = await activityRes.json()
            setRecentActivity(data.recentActivity ?? data.activities ?? [])
          }
          setStudentStats(null)
          setCamperStats(null)
          setCamperHub(null)
        } else if (portal === "student") {
          const stats = await fetchCurrentStudentDashboard()
          if (!cancelled) {
            setStudentStats(stats)
            setAdminStats(null)
            setCamperStats(null)
            setCamperHub(null)
            setRecentActivity([])
          }
        } else if (portal === "camper") {
          const { dbId } = getStudentSessionIds()
          if (!dbId) {
            setCamperStats(null)
            setCamperHub(null)
          } else {
            const res = await fetch(`/api/summer-camp/dashboard?studentDatabaseId=${encodeURIComponent(dbId)}`)
            if (res.ok) {
              const hub = await res.json()
              if (!cancelled) {
                setCamperHub(hub)
                setCamperStats(mapCamperHubToStats(hub))
              }
            } else if (!cancelled) {
              setCamperStats(null)
              setCamperHub(null)
            }
          }
          if (!cancelled) {
            setAdminStats(null)
            setStudentStats(null)
            setRecentActivity([])
          }
        }
      } catch {
        if (!cancelled) {
          setAdminStats(null)
          setStudentStats(null)
          setCamperStats(null)
          setCamperHub(null)
          setRecentActivity([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [portal, courseScopeVersion, revision])

  const value = useMemo(
    () => ({
      loading,
      adminStats,
      facultyStats: null,
      studentStats,
      camperStats,
      camperHub,
      recentActivity,
      portal,
    }),
    [loading, adminStats, studentStats, camperStats, camperHub, recentActivity, portal],
  )

  return <DashboardDataContext.Provider value={value}>{children}</DashboardDataContext.Provider>
}

export function useDashboardData() {
  const ctx = useContext(DashboardDataContext)
  if (!ctx) throw new Error("useDashboardData must be used within DashboardDataProvider")
  return ctx
}
