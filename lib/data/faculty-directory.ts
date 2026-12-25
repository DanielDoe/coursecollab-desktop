import { facultyReadQuery } from "./faculty-read"
import type { DirectoryStudent } from "@/lib/directory-search"
import type { StudentPlatformRecord } from "@/lib/student-platform-record"
export const directoryKey = "faculty-directory"
export const directoryQuery = () =>
  facultyReadQuery<{
    students: DirectoryStudent[]
    sessions: { id: number; code: string; academic_term_id: number; description: null }[]
  }>(directoryKey, "instructor/students?directory=1", 45000)
export const profileQuery = (id: string) =>
  facultyReadQuery<{ record: StudentPlatformRecord }>(
    directoryKey,
    "instructor/students/" + encodeURIComponent(id) + "/record",
    30000,
    !!id,
  )
