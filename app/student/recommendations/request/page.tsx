import { Navigate } from "react-router-dom"

export default function LegacyStudentRecommendationsRequestRedirect() {
  return <Navigate replace to={"/student/dashboard-v2/recommendations/request"} />
}
