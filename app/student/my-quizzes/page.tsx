import { Navigate } from "react-router-dom"

export default function MyQuizzesPage() {
  return <Navigate replace to={"/student/quizzes"} />
}
