import { Navigate } from "react-router-dom"

export default function CreateQuizPage() {
  return <Navigate replace to={"/student/quizzes"} />
}
