"use client"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import { facultyReadScope, facultyReadQuery } from "./faculty-read"
export function projectScope() {
  return facultyReadScope("faculty-projects")
}
export function projectQuery<T>(path: string, ttl = 30000, enabled = true) {
  return facultyReadQuery<T>("faculty-projects", path, ttl, enabled)
}
import type { CourseProjectAssignmentRecord } from "@/lib/projects/project-grading-types"
import type { Project } from "@/lib/types/project"
export const setupsQuery = () =>
  projectQuery<{ assignments: CourseProjectAssignmentRecord[] }>(
    "instructor/project-assignments?session=" +
      encodeURIComponent(buildInstructorApiHeaders()["x-session-code"] || "all"),
  )
export const projectsQuery = (enabled = true) =>
  projectQuery<{ projects: Project[] }>("projects/list", 20000, enabled)
export const progressQuery = <T>(id: number | null) =>
  projectQuery<T>("instructor/projects/report-progress?assignmentId=" + id, 15000, !!id)
