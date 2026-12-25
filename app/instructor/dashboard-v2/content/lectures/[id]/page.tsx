"use client"

import { use, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { lectureKey } from "@/lib/data/faculty-lectures"
import { useClientScope } from "@/lib/data/scope"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import { StudentLectureShell } from "@/components/student-lecture-shell"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { facultyModuleSpinnerClass } from "@/lib/faculty-module-themes"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"
import { Loader2, ArrowLeft } from "lucide-react"

type LecturePayload = Parameters<typeof StudentLectureShell>[0]["lecture"]

export default function InstructorLecturePreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const routeParams =
    params && typeof (params as Promise<{ id: string }>).then === "function"
      ? use(params)
      : (params as { id?: string } | undefined)
  const id = routeParams?.id ?? ""
  const router = useRouter()
  const pathname = usePathname()
  const lecturesBasePath = pathname?.startsWith(FACULTY_DASHBOARD_BASE)
    ? `${FACULTY_DASHBOARD_BASE}/content/lectures`
    : "/instructor/dashboard-v2/content/lectures"
  useClientScope()
  useEffect(() => {
    if (!localStorage.getItem("instructorId")) router.push("/faculty/login")
  }, [router])
  const lectureId = Number(id)
  const {
    data: lecture,
    isPending: loading,
    error: failure,
  } = useQuery({
    queryKey: [...lectureKey(), "preview", id],
    staleTime: 60000,
    gcTime: 300000,
    retry: false,
    enabled: typeof window !== "undefined" && !!localStorage.getItem("instructorId"),
    queryFn: async () => {
      if (!Number.isSafeInteger(lectureId) || lectureId < 1) throw Error("Invalid lecture id")
      const res = await instructorApiFetch(`/api/instructor/lectures/${lectureId}/content`, {
        headers: buildInstructorApiHeaders(),
        cache: "no-store",
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        throw new Error(body?.error ?? "Failed to load lecture")
      }
      const data = (await res.json()) as LecturePayload
      return data
    },
  })
  const error = failure?.message

  if (loading) {
    return (
      <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className={cn("h-10 w-10 animate-spin", facultyModuleSpinnerClass("lectures"))} />
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Loading lecture preview...</p>
        </div>
      </div>
    )
  }

  if (error || !lecture) {
    return (
      <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h2 className={cn("mb-3 text-xl font-semibold", PORTAL_TEXT)}>Preview unavailable</h2>
          <p className={cn("mb-4", PORTAL_TEXT_MUTED)}>{error || "Lecture not found"}</p>
          <Link
            href={lecturesBasePath}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-[var(--cc-accent-dark)] transition-colors hover:bg-[var(--cc-accent-soft)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to lectures
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <StudentLectureShell
        lecture={lecture}
        lecturesBasePath={lecturesBasePath + "?lecture=" + lectureId}
        isInstructor
        useInstructorPdfProxy
      />
    </div>
  )
}
