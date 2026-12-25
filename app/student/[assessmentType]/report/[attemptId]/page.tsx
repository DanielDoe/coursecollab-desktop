import { use } from "react"
import { Navigate } from "react-router-dom"

export default function AssessmentReportPage({params}: {
  params: Promise<{assessmentType:string; attemptId:string}>
}) {
  const {assessmentType,attemptId} = use(params)
  const type = assessmentType === "mid-semester-exams" ? "mid_semester" : assessmentType === "final-exams" ? "final" : assessmentType
  return <Navigate replace to={"/student/dashboard-v2/quiz-history/"+encodeURIComponent(attemptId)+"?type="+encodeURIComponent(type)} />
}
