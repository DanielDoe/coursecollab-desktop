"use client"
import { PracticeLoading } from "@/components/student/dashboard-v2/PracticeHero"

import dynamic from "next/dynamic"

const PracticeQuizPage = dynamic(
  () => import("@/app/student/practice/quiz/route-content").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => <PracticeLoading />,
  },
)

export default function DashboardV2PracticeQuizPage() {
  return <PracticeQuizPage embedded />
}
