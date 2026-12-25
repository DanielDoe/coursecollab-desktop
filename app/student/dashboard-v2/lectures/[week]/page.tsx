"use client"

import { Suspense, use, useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { readClientScope } from "@/lib/data/scope"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { StudentLectureShell } from "@/components/student-lecture-shell"
import { getStudentData } from "@/lib/auth"
import { getStudentLoginId, resolveStudentCourseIdForLectures } from "@/lib/student-session-ids"
import { ModulePageSkeleton } from "@/components/student/dashboard-v2/ModulePageSkeleton"

interface PageProps {
  params: Promise<{ week: string }>
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError"
}

function isTransientFetchError(err: unknown): boolean {
  if (isAbortError(err)) return true
  return err instanceof TypeError && /failed to fetch|networkerror|load failed/i.test(err.message)
}

async function waitForStudentSession(maxMs = 2500): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    if (getStudentLoginId() || sessionStorage.getItem("studentDatabaseId")) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

async function fetchLectureJson(url: string, signal: AbortSignal, attempt = 0): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as Record<string, unknown>
  } catch (err) {
    if (signal.aborted || isAbortError(err)) throw err
    if (attempt < 2 && isTransientFetchError(err)) {
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)))
      return fetchLectureJson(url, signal, attempt + 1)
    }
    throw err
  }
}

function LectureWeekContent({ week }: { week: string }) {
  const client = useQueryClient()
  const searchParams = useSearchParams()
  const lectureId = searchParams.get("lectureId")
  const [lecture, setLecture] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [studentId, setStudentId] = useState<number | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    const run = async () => {
      try {
        setLoading(true)
        setError(null)

        await waitForStudentSession()
        if (controller.signal.aborted) return

        const session = getStudentData()
        const fromSession =
          session?.databaseId != null && session.databaseId !== ""
            ? parseInt(String(session.databaseId), 10)
            : NaN
        if (Number.isFinite(fromSession)) {
          setStudentId(fromSession)
        } else {
          const legacy = sessionStorage.getItem("studentDatabaseId")
          if (legacy) {
            const n = parseInt(legacy, 10)
            if (Number.isFinite(n)) setStudentId(n)
          }
        }

        const sid = getStudentLoginId()

        if (lectureId && sid) {
          const data = await client.fetchQuery({
            queryKey: ["lecture-viewer", readClientScope(), sid, lectureId],
            queryFn: ({ signal }) => fetchLectureJson(
              `/api/student/lectures/${lectureId}/content?studentId=${encodeURIComponent(sid)}`,
              signal,
            ),
            staleTime: retry ? 0 : 60_000,
            gcTime: 120_000,
            retry: false,
          })
          if (!controller.signal.aborted) setLecture(data)
          return
        }

        const qs = new URLSearchParams()
        if (lectureId) qs.set("lectureId", lectureId)
        if (sid) qs.set("studentId", sid)
        const courseId = await resolveStudentCourseIdForLectures()
        if (courseId != null) qs.set("courseId", String(courseId))

        const data = await fetchLectureJson(
          `/api/lectures/by-week/${week}${qs.toString() ? `?${qs}` : ""}`,
          controller.signal,
        )
        if (!controller.signal.aborted) setLecture(data)
      } catch (err) {
        if (controller.signal.aborted || isAbortError(err)) return
        setError("Failed to load lecture. Please try again later.")
        setLecture(null)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void run()
    return () => controller.abort()
  }, [week, lectureId, retry, client])

  if (loading) return <ModulePageSkeleton label="Loading lecture" className="min-h-[60vh]" />

  if (error || !lecture) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[var(--background)] px-6">
        <div className="max-w-md text-center">
          <h2 className="text-xl font-semibold text-foreground mb-3">Couldn&apos;t load lecture</h2>
          <p className="text-muted-foreground mb-4">{error || "Lecture not found"}</p>
          <button className="rounded-xl bg-primary px-4 py-2 text-primary-foreground" onClick={() => setRetry((n) => n + 1)}>Try again</button>
          <Link
            href="/student/dashboard-v2/lectures"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-[var(--cc-accent)] hover:bg-[#eaaa00]/10 transition-colors"
          >
            ← Back to Lectures
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-0 min-h-0 flex-1 flex-col">
      <StudentLectureShell
        key={String(lecture.id)}
        lecture={lecture as Parameters<typeof StudentLectureShell>[0]["lecture"]}
        studentId={studentId || undefined}
        lecturesBasePath="/student/dashboard-v2/lectures"
      />
    </div>
  )
}

export default function LectureWeekPageV2({ params }: PageProps) {
  const { week } = use(params)
  return (
    <Suspense fallback={<ModulePageSkeleton label="Loading lecture" className="min-h-[60vh]" />}>
      <LectureWeekContent week={week} />
    </Suspense>
  )
}
