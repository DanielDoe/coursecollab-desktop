"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import { PracticeHero } from "@/components/student/dashboard-v2/PracticeHero"
import { Button } from "@/components/ui/button"
import { ModulePageSkeleton } from "@/components/student/dashboard-v2/ModulePageSkeleton"
import { usePracticeChrome } from "@/hooks/use-practice-chrome"

const FlashcardsHome = dynamic(
  () =>
    import("@/components/student/flashcards/flashcards-home").then((m) => ({
      default: m.FlashcardsHome,
    })),
  { loading: () => <ModulePageSkeleton className="min-h-[320px]" /> },
)

/** Practice Hub browse → flashcards (course decks flagged for Practice). */
export default function PracticeHubFlashcardsPage() {
  const { roles } = usePracticeChrome()

  return (
    <div className="min-w-0 space-y-4">
      <PracticeHero
        title="Course flashcards"
        detail="Review the decks your instructor selected for practice."
        label="Study"
        value="Aa"
        percent={0}
      />
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Practice decks</h2>
        <Button
          asChild
          size="sm"
          className="shrink-0 rounded-xl border-0 shadow-sm hover:opacity-90"
          style={{ backgroundColor: roles.cta.fill, color: roles.cta.icon }}
        >
          <Link href="/student/dashboard-v2/flashcards">All flashcards</Link>
        </Button>
      </div>
      <FlashcardsHome practiceHubOnly embedded />
    </div>
  )
}
