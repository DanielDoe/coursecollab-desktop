import { use } from "react"
import { QuizResults } from "@/components/quiz-results"
import { notFound } from "next/navigation"

export default function HistoryResult({params, searchParams}: {
  params: Promise<{id:string}>
  searchParams: Promise<{type?:string; from?:string}>
}) {
  const {id} = use(params)
  if (!/^\d+$/.test(id)) notFound()
  const {type,from} = use(searchParams)
  const assessment = type === "mid_semester" || type === "final" || type === "homework" ? type : "quiz"
  return <QuizResults key={id} attemptId={id} assessmentType={assessment} preferDashboardV2
    returnTo={from === "reports" ? "reports" : from === "history" ? "history" : "catalog"} />
}
