import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { LecturesDashboardV2 } from "@/components/student/dashboard-v2/LecturesDashboardV2"

export default function DashboardV2LecturesPage() {
  return (
    <div className={dashboardV2PageRootClass}>
      <LecturesDashboardV2 />
    </div>
  )
}
