import { Navigate } from "react-router-dom"

export default function StudentAiNotetakerRedirectPage() {
  return <Navigate replace to={"/student/dashboard-v2/ai-notetaker"} />
}
