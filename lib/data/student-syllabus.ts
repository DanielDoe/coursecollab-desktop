import { studentApiFetch } from "@/lib/auth"
import { scopeToken } from "@/lib/data/scope"
import type { ClientScope } from "@/lib/data/types"
import type { CourseSyllabus } from "@/lib/syllabus/types"
import type { SyllabusCourseInfo } from "@/lib/syllabus/syllabus-course-info"

export function studentSyllabusOptions(scope: ClientScope, studentId: string) {
  return {
    queryKey: ["student-syllabus", scopeToken(scope), studentId],
    staleTime: 60000,
    gcTime: 300000,
    retry: false,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const res = await studentApiFetch("/api/student/syllabus?studentId="+encodeURIComponent(studentId), {
        headers: {"x-student-id": studentId},
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      })
      if (res.status === 404) return null
      if (!res.ok) throw new Error("Could not load syllabus")
      return await res.json() as { syllabus: CourseSyllabus; courseInfo: SyllabusCourseInfo | null }
    },
  }
}
