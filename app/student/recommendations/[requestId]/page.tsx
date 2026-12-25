import { use } from "react"
import { Navigate } from "react-router-dom"

type PageProps = { params: Promise<{ requestId: string }> }

export default function LegacyStudentRecommendationDetailRedirect({ params }: PageProps) {
  const { requestId } = use(params)
  return <Navigate replace to={`/student/dashboard-v2/recommendations/${encodeURIComponent(requestId)}`} />
}
