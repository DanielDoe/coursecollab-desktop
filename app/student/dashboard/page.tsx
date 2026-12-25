import { Navigate } from "react-router-dom"

/** Classic dashboard retired — send all traffic to Dashboard V2. */
export default function StudentDashboardPage() {
  return <Navigate replace to={"/student/dashboard-v2"} />
}
