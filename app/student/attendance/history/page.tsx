import { Navigate } from "react-router-dom"

export default function LegacyStudentAttendanceHistoryPage() {
  return <Navigate replace to={"/student/dashboard-v2/attendance/history"} />
}
