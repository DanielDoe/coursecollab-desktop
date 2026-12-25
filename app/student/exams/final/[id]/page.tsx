"use client"

import dynamic from "next/dynamic"
import { useParams } from "next/navigation"

const FinalExamTaker = dynamic(
  () => import("@/components/final-exam-taker").then((mod) => mod.FinalExamTaker),
  { ssr: false },
)

export default function FinalExamPage() {
  const params = useParams()
  const examId = params.id as string

  return (
    <div className="overflow-x-hidden">
      <FinalExamTaker examId={examId} assessmentType="final" />
    </div>
  )
}
