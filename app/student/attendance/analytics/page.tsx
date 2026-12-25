import { Navigate } from "react-router-dom"

export default function LegacyStudentAttendanceAnalyticsPage() {
  return <Navigate replace to={"/student/dashboard-v2/attendance/analytics"} />
}
