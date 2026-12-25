import { getStudentData, studentApiFetch } from "@/lib/auth"
import type { ClientScope } from "@/lib/data/types"
import { getStudentCourseIdFromSession } from "@/lib/student-session-ids"

export function studentPracticeOptions(scope: ClientScope) {
  const student = getStudentData()
  const studentId = Number(student?.databaseId)
  const session = student?.section || ""
  const courseId = getStudentCourseIdFromSession()
  const address =
    "?studentId=" +
    studentId +
    "&session=" +
    encodeURIComponent(session) +
    (courseId ? "&courseId=" + courseId : "")
  const read = async (path: string) => {
    const response = await studentApiFetch("/api/practice/" + path + address, {
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw Error("Unable to load " + path)
    return response.json()
  }
  const topics = {
    queryKey: ["practice-topics", scope, address],
    queryFn: () => read("topics-progress"),
    enabled: !!studentId,
    staleTime: 30000,
    retry: 1,
  }
  const config = {
    queryKey: ["practice-config", scope, address],
    queryFn: () => read("config"),
    enabled: !!studentId,
    staleTime: 60000,
    retry: 1,
  }
  return { studentId, topics, config }
}
