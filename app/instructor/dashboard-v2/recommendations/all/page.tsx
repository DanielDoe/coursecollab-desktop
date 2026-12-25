"use client"

import { Suspense } from "react"
import { InstructorRecommendationsList } from "@/components/instructor/recommendations/instructor-recommendations-list"

export default function InstructorRecommendationsAllPage() {
  return (
    <Suspense fallback={<p>Loading letters…</p>}>
      <InstructorRecommendationsList bucket="all" />
    </Suspense>
  )
}
