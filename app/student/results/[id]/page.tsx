import { use } from "react"
import { Navigate } from "react-router-dom"

export default function ResultsPage({ params, searchParams }: {
  params: Promise<{id:string}>
  searchParams: Promise<{type?:string}>
}) {
  const {id} = use(params)
  const {type} = use(searchParams)
  return <Navigate replace to={"/student/dashboard-v2/quiz-history/"+encodeURIComponent(id)+(type ? "?type="+encodeURIComponent(type) : "")} />
}
