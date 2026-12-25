import { use } from "react"
import { StudentScheduleAdjustmentPanel } from "@/components/schedule-adjustment/StudentScheduleAdjustmentPanel"

export default function StudentScheduleAdjustmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  return <StudentScheduleAdjustmentPanel requestId={Number(id)} />
}
