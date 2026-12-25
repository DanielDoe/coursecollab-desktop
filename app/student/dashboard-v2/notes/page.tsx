"use client"

import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import { dashboardV2PageRootClass } from "@/lib/dashboard-v2-layout"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { useNativeApp } from "@/hooks/use-native-app"

const StudentNotesUnifiedPage = dynamic(
  () => import("@/components/student/digital-notes/student-notes-native-page").then((m) => m.StudentNotesUnifiedPage),
  { ssr: false, loading: () => <ModuleListSkeleton rows={7} /> },
)

export default function DashboardV2NotesPage() {
  const isNativeApp = useNativeApp()
  const searchParams = useSearchParams()
  const initialNoteId = Number(searchParams.get("noteId") || "")
  const noteId =
    Number.isFinite(initialNoteId) && initialNoteId > 0 ? initialNoteId : null

  return (
    <div className={dashboardV2PageRootClass}>
      <StudentNotesUnifiedPage nativeLayout={isNativeApp} initialNoteId={noteId} />
    </div>
  )
}
