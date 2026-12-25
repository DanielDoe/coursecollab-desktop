"use client"

import { use } from "react"
import { FlashcardStudySession } from "@/components/student/flashcards/flashcard-study-session"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"

export default function FlashcardStudyPage({ params }: { params: Promise<{ deckId: string }> }) {
  const { deckId } = use(params)
  const id = Number(deckId)

  return (
    <PageEnter className={dashboardV2PageRootClass}>
      {Number.isSafeInteger(id) && id > 0 ? <FlashcardStudySession key={id} deckId={id} /> : <p role="alert">Invalid flashcard deck.</p>}
    </PageEnter>
  )
}
