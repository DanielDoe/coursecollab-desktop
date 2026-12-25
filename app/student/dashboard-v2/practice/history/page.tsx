"use client"
import { PracticeLoading } from "@/components/student/dashboard-v2/PracticeHero"

import dynamic from "next/dynamic"

const PracticeHistoryPage = dynamic(
  () => import("@/app/student/practice/history/route-content").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => <PracticeLoading />,
  },
)

export default function DashboardV2PracticeHistoryPage() {
  return <PracticeHistoryPage embedded />
}
