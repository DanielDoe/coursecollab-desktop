import { Navigate } from "react-router-dom"

export default function LegacyStudentRecommendationsIndexRedirect() {
  return <Navigate replace to={"/student/dashboard-v2/recommendations"} />
}
