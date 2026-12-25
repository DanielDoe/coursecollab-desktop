import { Navigate } from "react-router-dom"

export default function DashboardV2MyQuizzesPage() {
  return <Navigate replace to={"/student/dashboard-v2/quizzes"} />
}
