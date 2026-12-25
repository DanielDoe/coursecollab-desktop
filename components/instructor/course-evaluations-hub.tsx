"use client"

import type { CourseEvaluationNavSection } from "@/components/instructor/course-evaluation-shared"
import { CourseEvaluationOverviewPanel } from "@/components/instructor/course-evaluation-overview-panel"
import dynamic from "next/dynamic"
const CourseEvaluationEvaluationsPanel = dynamic(
  () => import("./course-evaluation-evaluations-panel").then((m) => m.CourseEvaluationEvaluationsPanel),
  { loading: () => <p role="status">Loading evaluations…</p> },
)
export type { CourseEvaluationNavSection } from "@/components/instructor/course-evaluation-shared"

export function InstructorCourseEvaluations({
  activeSection = "overview",
  onOpenEvaluations,
  onOpenPending,
}: {
  activeSection?: CourseEvaluationNavSection
  onOpenEvaluations?: () => void
  onOpenPending?: () => void
}) {
  if (activeSection !== "overview")
    return (
      <CourseEvaluationEvaluationsPanel
        key={activeSection}
        mode={activeSection}
        onOpenEvaluations={onOpenEvaluations}
      />
    )
  return <CourseEvaluationOverviewPanel onOpenPending={onOpenPending} onOpenEvaluations={onOpenEvaluations} />
}
