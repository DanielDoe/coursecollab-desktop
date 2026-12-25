import { facultyReadQuery } from "./faculty-read"
import type { EvaluationRow, Proof } from "@/components/instructor/course-evaluation-shared"
import type { CourseEvaluationAnalytics } from "@/lib/course-evaluation-analytics"
const base = "instructor/course-evaluations?"
const moduleKey = "faculty-evaluations"
export const evaluationOverview = () =>
  facultyReadQuery<{ analytics: CourseEvaluationAnalytics }>(moduleKey, base + "view=analytics", 45000)
export const evaluationRows = () =>
  facultyReadQuery<{ evaluations: EvaluationRow[] }>(moduleKey, base + "view=summary&status=all", 20000)
export const evaluationReport = (id: number) =>
  facultyReadQuery<{ evaluation: EvaluationRow & { proofs: Proof[] } }>(
    moduleKey,
    base + "id=" + id,
    15000,
    id > 0,
  )
export const evaluationCanvas = () =>
  facultyReadQuery<{ courses: { id: number; label: string; linked: boolean }[] }>(
    moduleKey,
    "instructor/practice/ecourses?purpose=evaluations",
    90000,
  )
