"use client"

import { useState, useRef } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import dynamic from "next/dynamic"
import { deckLibrary, flashScope, invalidateFlashcards } from "@/lib/data/faculty-flashcards"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import { InstructorFlashcardsAllView } from "@/components/instructor/flashcards/instructor-flashcards-all-view"
import { Layers, FolderOpen, SlidersHorizontal, Trash2, Library, Users } from "lucide-react"
import { toast } from "@/lib/app-toast"
import { useInstructorScopeKey } from "@/hooks/use-instructor-scope-key"

const items = [
  { id: "all", label: "All decks", icon: Layers, section: "Library" },
  { id: "topics", label: "Topics", icon: FolderOpen, section: "Library" },
  { id: "canvas", label: "eCourses", icon: Library, section: "Library" },
  { id: "deleted", label: "Deleted items", icon: Trash2, section: "Library" },
  { id: "configuration", label: "Study settings", icon: SlidersHorizontal, section: "Teaching" },
  { id: "student-activity", label: "Student activity", icon: Users, section: "Teaching" },
]
export type FlashcardMenu = (typeof items)[number]["id"]
export function InstructorFlashcardsPanel() {
  const scopeKey = useInstructorScopeKey()
  return <Workspace key={JSON.stringify([scopeKey, ...flashScope()])} />
}
function Workspace() {
  const [menu, select] = useState("all"),
    [selected, setSelected] = useState<number | null>(null)
  const [seed, setSeed] = useState<string | null>(null),
    [title, setTitle] = useState(""),
    [busy, setBusy] = useState(false)
  const pane = useRef<HTMLDivElement>(null)
  const options = deckLibrary(),
    scope = flashScope(),
    qc = useQueryClient(),
    library = useQuery(options)
  const decks = library.data?.decks ?? [],
    canManage = !!library.data?.canManage
  const reload = async () => {
    await invalidateFlashcards(qc, scope)
  }
  const navigate = (key: string, id: number | null = null) => {
    select(key)
    setSelected(id)
    pane.current?.scrollTo(0, 0)
  }
  const draft = async () => {
    if (!title.trim() || busy || !canManage || !seed || JSON.stringify(scope) !== JSON.stringify(flashScope()))
      return
    setBusy(true)
    try {
      const res = await instructorApiFetch("/api/instructor/flashcards/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), topic: seed, showInPracticeHub: false, isPublished: false }),
      })
      const data = await res.json()
      if (!res.ok || !data.deck?.id) throw Error(data.error || "Draft creation failed.")
      setSeed(null)
      navigate("all", data.deck.id)
      void reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Draft creation failed.")
    } finally {
      setBusy(false)
    }
  }
  const sidebar = (
    <FacultyModuleSideMenu
      moduleId="flashcards"
      title="Flashcards"
      {...facultyInnerMenuProps}
      activeId={menu}
      onSelect={(id) => navigate(id)}
      items={items
        .filter((i) =>
          i.id === "student-activity" ? !!library.data?.canAnalyze : canManage || ["all", "topics"].includes(i.id),
        )
        .map((i) => ({ ...i, badge: i.id === "all" && library.data ? decks.length : undefined }))}
    />
  )
  return (
    <FacultyModuleSplitLayout menu={sidebar} menuWidthClass="lg:w-48 xl:w-52" className="min-h-0 lg:gap-4">
      <div
        ref={pane}
        data-flash-pane
        className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 pb-2 @container/decks"
      >
        {!options.enabled ? (
          <p>Select a course to manage flashcards.</p>
        ) : library.isPending ? (
          <ModuleListSkeleton rows={5} />
        ) : !library.data ? (
          <div role="alert">
            Could not load decks.{" "}
            <Button variant="outline" onClick={() => void library.refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            {library.isError && <p role="alert">Showing cached decks. Refresh failed.</p>}
            {menu === "all" && (
              <InstructorFlashcardsAllView
                decks={decks}
                selectedDeckId={selected}
                topicFilter={null}
                onSelectDeck={(id) => navigate("all", id)}
                onClearTopicFilter={() => {}}
                onReload={reload}
                canManage={canManage}
                refreshing={library.isFetching}
              />
            )}
            {menu === "topics" && (
              <InstructorFlashcardsTopicsView decks={decks} onReload={reload} canManage={canManage} />
            )}
            {menu === "canvas" && canManage && (
              <LectureCanvas
                flashcards
                rows={decks}
                copy={(m) => {
                  setTitle(m.title)
                  setSeed(m.title)
                }}
              />
            )}
            {menu === "configuration" && canManage && <InstructorFlashcardsConfigView />}
            {menu === "deleted" && canManage && <InstructorFlashcardsDeletedView onRestored={reload} />}
            {menu === "student-activity" && library.data?.canAnalyze && (
              <InstructorModuleStudentActivityView module="flashcards" moduleId="flashcards" />
            )}
          </>
        )}
      </div>
      <Dialog
        open={seed !== null}
        onOpenChange={(open) => {
          if (!busy && !open) setSeed(null)
        }}
      >
        <DialogContent>
          <DialogTitle>New deck from eCourses</DialogTitle>
          <DialogDescription>
            Use the module name as the topic for an empty, unpublished deck. Canvas content stays in eCourses.
          </DialogDescription>
          <label className="space-y-2 text-sm">
            Deck title
            <Input value={title} maxLength={255} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setSeed(null)}>
              Cancel
            </Button>
            <Button disabled={!title.trim() || busy} onClick={() => void draft()}>
              {busy ? "Creating…" : "Create draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FacultyModuleSplitLayout>
  )
}
const InstructorFlashcardsTopicsView = dynamic(
  () =>
    import("@/components/instructor/flashcards/instructor-flashcards-topics-view").then(
      (m) => m.InstructorFlashcardsTopicsView,
    ),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)

const InstructorFlashcardsConfigView = dynamic(
  () =>
    import("@/components/instructor/flashcards/instructor-flashcards-config-view").then(
      (m) => m.InstructorFlashcardsConfigView,
    ),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)

const InstructorFlashcardsDeletedView = dynamic(
  () =>
    import("@/components/instructor/flashcards/instructor-flashcards-deleted-view").then(
      (m) => m.InstructorFlashcardsDeletedView,
    ),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)

const InstructorModuleStudentActivityView = dynamic(
  () =>
    import("@/components/instructor/module-activity/InstructorModuleStudentActivityView").then(
      (m) => m.InstructorModuleStudentActivityView,
    ),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)

const LectureCanvas = dynamic(
  () => import("@/components/instructor/lectures/lecture-canvas").then((m) => m.LectureCanvas),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
