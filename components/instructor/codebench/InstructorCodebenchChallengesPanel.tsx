"use client"
import { useBenchSections } from "@/hooks/use-instructor-classroom-assignments"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowUpRight, Code2, FolderOpen, Loader2, Plus, RefreshCw, Target } from "lucide-react"
import {
  ClassroomAssignmentAvailabilityFields,
  ClassroomAssignmentFormFields,
  classroomAssignmentFormToApiPayload,
  emptyClassroomAssignmentForm,
  type ClassroomAssignmentFormValues,
} from "@/components/classroom-assignment-editor"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useInstructorClassroomAssignments } from "@/hooks/use-instructor-classroom-assignments"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { defaultFacultySessionFilter } from "@/hooks/use-instructor-scope-key"
import { useToast } from "@/hooks/use-toast"
import {
  classroomAssignmentToHandoff,
  classroomAssignmentTopic,
  extractClassroomQuestionText,
  type ClassroomAssignmentRow,
  type InstructorClassroomHandoff,
} from "@/lib/codebench-instructor-classroom"
import { loadInstructorLibrary, type InstructorLibraryItem } from "@/lib/codebench-instructor-library"
import { CLASSROOM_SUBMISSION_KIND_CODE } from "@/lib/classroom-solution-submission"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"

import { InstructorClassroomAssignmentActions } from "@/components/instructor/InstructorClassroomAssignmentActions"
import {
  ClassroomAssignmentPager,
  CLASSROOM_ASSIGNMENT_PAGE_SIZE,
  classroomAssignmentPageCount,
  sliceClassroomAssignmentPage,
} from "@/components/instructor/codebench/classroom-assignment-pager"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

type Props = {
  active?: boolean
  seed?: string | null
  onSeedHandled: () => void
  onOpenClassroomInIde: (handoff: InstructorClassroomHandoff) => void
  onOpenLibraryInIde: (item: InstructorLibraryItem) => void
}

const CLASSROOM_POINTS_HREF = "/faculty/dashboard/assessments/classroom-points"

import { questionPreview } from "./question-preview"

function ChallengeCard({
  row,
  onOpen,
  sessions,
  onMutated,
}: {
  row: ClassroomAssignmentRow
  onOpen: (handoff: InstructorClassroomHandoff) => void
  sessions: string[]
  onMutated: () => void
}) {
  const chrome = facultyEmbedChrome("codebench")
  const handoff = classroomAssignmentToHandoff(row)
  const preview = questionPreview(extractClassroomQuestionText(row))

  return (
    <article className={cn(chrome.card, "instructor-lift-card flex flex-col gap-3 p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className={cn("text-sm font-semibold leading-snug", PORTAL_TEXT)}>{questionPreview(row.title)}</p>
          <p className={cn("line-clamp-3 text-xs leading-relaxed", PORTAL_TEXT_MUTED)}>{preview}</p>
        </div>
        <div className="flex shrink-0 items-start gap-1">
          <InstructorClassroomAssignmentActions submission={row} sessions={sessions} onMutated={onMutated} />
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--cc-accent)_12%,var(--card))] text-[var(--cc-accent)]">
            <Code2 className="h-4 w-4" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant="secondary" className="text-[10px]">
          Coding challenge
        </Badge>
        <Badge variant="outline" className="text-[10px]">
          {classroomAssignmentTopic(row)}
        </Badge>
        {row.session ? (
          <Badge variant="outline" className="text-[10px]">
            {row.session}
          </Badge>
        ) : null}
        <Badge
          variant="outline"
          className={cn(
            "text-[10px]",
            row.is_active ? "border-emerald-500/35 text-emerald-700 dark:text-emerald-300" : "",
          )}
        >
          {row.is_active ? "Active" : "Closed"}
        </Badge>
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => onOpen(handoff)}>
          <FolderOpen className="mr-1 h-3.5 w-3.5" />
          Teach in IDE
        </Button>
      </div>
    </article>
  )
}

function DraftChallengeCard({
  item,
  onOpen,
}: {
  item: InstructorLibraryItem
  onOpen: (item: InstructorLibraryItem) => void
}) {
  const chrome = facultyEmbedChrome("codebench")
  return (
    <article className={cn(chrome.card, "instructor-lift-card flex flex-col gap-3 p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className={cn("text-sm font-semibold leading-snug", PORTAL_TEXT)}>{item.title}</p>
          <p className={cn("line-clamp-2 text-xs leading-relaxed", PORTAL_TEXT_MUTED)}>
            {questionPreview(item.description ?? "")}
          </p>
        </div>
        <Badge variant="outline" className="shrink-0 text-[10px]">
          Draft
        </Badge>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="outline" className="text-[10px]">
          {item.languageId.toUpperCase()}
        </Badge>
        {item.topic ? (
          <Badge variant="outline" className="text-[10px]">
            {item.topic}
          </Badge>
        ) : null}
      </div>
      <Button type="button" size="sm" className="mt-auto w-full sm:w-auto" onClick={() => onOpen(item)}>
        Open draft in IDE
      </Button>
    </article>
  )
}

export function InstructorCodebenchChallengesPanel({
  active = true,
  seed,
  onSeedHandled,
  onOpenClassroomInIde,
  onOpenLibraryInIde,
}: Props) {
  const chrome = facultyEmbedChrome("codebench")
  const { toast } = useToast()
  const { courseScopeVersion } = useInstructorDashboardV2()
  const [sessionFilter, setSessionFilter] = useState<string>(defaultFacultySessionFilter)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const sessions = useBenchSections()
  const [formValues, setFormValues] = useState<ClassroomAssignmentFormValues>(() => ({
    ...emptyClassroomAssignmentForm(),
    session: sessionFilter === "all" ? null : sessionFilter,
    submissionKind: CLASSROOM_SUBMISSION_KIND_CODE,
    neverExpires: true,
  }))
  const [listPage, setListPage] = useState(1)

  const { submissions, loading, error, reload } = useInstructorClassroomAssignments(sessionFilter)
  const libraryDrafts = useMemo(
    () => (active ? loadInstructorLibrary().items.filter((item) => item.category === "challenges") : []),
    [active],
  )

  useEffect(() => {
    setSessionFilter(defaultFacultySessionFilter())
  }, [courseScopeVersion])

  const [query, setQuery] = useState("")
  useEffect(() => {
    if (!seed) return
    if (formValues.title.trim() || formValues.description.trim()) {
      setShowCreate(true)
      return
    }
    setFormValues((prev) => ({ ...prev, title: seed, session: sessionFilter === "all" ? null : sessionFilter }))
    setShowCreate(true)
    onSeedHandled()
  }, [seed, onSeedHandled, formValues.title, formValues.description, sessionFilter])
  const codeChallenges = useMemo(
    () =>
      submissions.filter(
        (row) =>
          (row.title ?? "").toLowerCase().includes(query.trim().toLowerCase()) &&
          String(row.submission_kind ?? CLASSROOM_SUBMISSION_KIND_CODE).toLowerCase() ===
            CLASSROOM_SUBMISSION_KIND_CODE,
      ),
    [submissions, query],
  )
  const listPageCount = classroomAssignmentPageCount(codeChallenges.length)
  const safeListPage = Math.min(listPage, listPageCount)
  const pagedChallenges = sliceClassroomAssignmentPage(codeChallenges, safeListPage)

  useEffect(() => {
    setListPage(1)
  }, [sessionFilter, submissions.length])

  const sessionOptions = useMemo(() => {
    const set = new Set<string>([...sessions, sessionFilter])
    for (const row of submissions) {
      if (row.session?.trim()) set.add(row.session.trim())
    }
    return Array.from(set)
  }, [submissions, sessions, sessionFilter])

  const handleCreate = useCallback(async () => {
    if (!formValues.title.trim()) {
      toast({
        title: "Title required",
        description: "Give the coding challenge a title students will recognize.",
        variant: "destructive",
      })
      return
    }

    if (!formValues.description.trim()) {
      toast({
        title: "Description required",
        description: "Describe what students should implement — this drives AI validation of submissions.",
        variant: "destructive",
      })
      return
    }

    if (!formValues.neverExpires && !formValues.dueAtLocal.trim()) {
      toast({
        title: "Due date required",
        description: "Set a due date or choose “No due date (never expires)”.",
        variant: "destructive",
      })
      return
    }

    const instructorId = typeof window !== "undefined" ? Number(window.localStorage.getItem("instructorId")) : NaN
    if (!Number.isSafeInteger(instructorId) || instructorId < 1) {
      toast({
        title: "Session error",
        description: "Could not resolve your instructor session. Sign in again and retry.",
        variant: "destructive",
      })
      return
    }

    try {
      setCreating(true)
      const response = await instructorApiFetch("/api/classroom-points/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildInstructorAuthorizedApiHeaders(),
        },
        body: JSON.stringify({
          ...classroomAssignmentFormToApiPayload({
            ...formValues,
            submissionKind: CLASSROOM_SUBMISSION_KIND_CODE,
          }),
          instructorId,
        }),
      })

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as { error?: string; details?: string }
        throw new Error(errorData.error || errorData.details || "Failed to create challenge")
      }

      toast({
        title: "Coding challenge published",
        description: "Students can submit from Classroom Points. Open it in the IDE to prepare starter code.",
      })
      setFormValues({
        ...emptyClassroomAssignmentForm(),
        session: sessionFilter === "all" ? null : sessionFilter,
        submissionKind: CLASSROOM_SUBMISSION_KIND_CODE,
        neverExpires: true,
      })
      setShowCreate(false)
      await reload()
    } catch (createError) {
      toast({
        title: "Could not create challenge",
        description: createError instanceof Error ? createError.message : "Try again from Classroom Points.",
        variant: "destructive",
      })
    } finally {
      setCreating(false)
    }
  }, [formValues, reload, toast, sessionFilter])

  return (
    <div className="instructor-challenges-panel flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden pr-1">
      <div className={cn(chrome.card, "space-y-3 p-4 sm:p-5")}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 shrink-0 text-[var(--cc-accent)]" />
              <h2 className={cn("text-base font-semibold", PORTAL_TEXT)}>Challenges</h2>
            </div>
            <p className={cn("max-w-2xl text-sm leading-relaxed", PORTAL_TEXT_MUTED)}>
              Create a coding challenge or open an existing assignment in the IDE.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => void reload()} disabled={loading}>
              {loading ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
              )}
              Refresh
            </Button>
            {!showCreate && (
              <Button type="button" size="sm" onClick={() => setShowCreate(true)} disabled={creating}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                New challenge
              </Button>
            )}
          </div>
        </div>

        <input
          type="search"
          aria-label="Search challenges"
          placeholder="Search challenges by title"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setListPage(1)
          }}
          className="w-full h-10 px-3 rounded-xl border bg-[var(--card)] text-sm focus-visible:outline-violet-500"
        />
        <Link
          href={CLASSROOM_POINTS_HREF}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--cc-accent)] hover:underline"
        >
          Manage submissions & approvals in Classroom Points
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {seed && (
        <section className="space-y-2 rounded-xl border border-[var(--border)] p-3 text-sm">
          <p>
            Keep this draft or replace its title with <strong>{seed}</strong> from Canvas.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                setFormValues((prev) => ({ ...prev, title: seed }))
                onSeedHandled()
                setShowCreate(true)
              }}
            >
              Replace title
            </Button>
            <Button size="sm" variant="outline" onClick={onSeedHandled}>
              Keep draft
            </Button>
          </div>
        </section>
      )}
      {showCreate ? (
        <div className={cn(chrome.card, "space-y-5 p-4 sm:p-5")}>
          <div>
            <p className={cn("text-sm font-semibold", PORTAL_TEXT)}>New coding challenge</p>
            <p className={cn("mt-1 text-xs", PORTAL_TEXT_MUTED)}>
              This creates a <strong>Code assignment</strong> in Classroom Points. Solution uploads use the
              Classroom Points module directly.
            </p>
          </div>

          <ClassroomAssignmentFormFields
            values={{ ...formValues, submissionKind: CLASSROOM_SUBMISSION_KIND_CODE }}
            onChange={(next) => setFormValues({ ...next, submissionKind: CLASSROOM_SUBMISSION_KIND_CODE })}
            showKindSelector={false}
          />

          <ClassroomAssignmentAvailabilityFields
            values={formValues}
            onChange={setFormValues}
            sessions={sessions}
          />

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void handleCreate()} disabled={creating || !!seed}>
              {creating ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              Publish challenge
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowCreate(false)} disabled={creating}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={cn("text-sm font-semibold", PORTAL_TEXT)}>Classroom questions</h3>
          {sessionOptions.length > 1 ? (
            <div className="flex flex-wrap gap-1.5">
              {sessionOptions.map((session) => (
                <Button
                  key={session}
                  type="button"
                  size="sm"
                  variant={sessionFilter === session ? "default" : "outline"}
                  className="h-7 text-xs"
                  aria-pressed={sessionFilter === session}
                  onClick={() => {
                    setSessionFilter(session)
                    if (!showCreate && !formValues.title && !formValues.description)
                      setFormValues((prev) => ({ ...prev, session: session === "all" ? null : session }))
                  }}
                >
                  {session === "all" ? "All sections" : session}
                </Button>
              ))}
            </div>
          ) : null}
        </div>

        {error ? (
          <div className={cn(chrome.card, "p-4 text-sm text-red-600 dark:text-red-400")}>{error}</div>
        ) : loading ? (
          <div className={cn(chrome.card, "flex items-center gap-2 p-6 text-sm", PORTAL_TEXT_MUTED)}>
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading course challenges…
          </div>
        ) : !codeChallenges.length && query.trim() ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm">
            No matching challenges
            <Button variant="outline" size="sm" onClick={() => setQuery("")}>
              Clear search
            </Button>
          </div>
        ) : codeChallenges.length === 0 ? (
          <div className={cn(chrome.card, "space-y-3 p-6 text-center")}>
            <p className={cn("text-sm font-medium", PORTAL_TEXT)}>No coding challenges yet</p>
            <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
              Create one above, or open Classroom Points to import existing assignments.
            </p>
            <Button type="button" size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              Create your first challenge
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="instructor-challenges-grid grid grid-cols-1 gap-4">
              {pagedChallenges.map((row) => (
                <ChallengeCard
                  key={row.id}
                  row={row}
                  onOpen={onOpenClassroomInIde}
                  sessions={sessions.length > 0 ? sessions : sessionOptions}
                  onMutated={() => void reload()}
                />
              ))}
            </div>
            <ClassroomAssignmentPager
              page={safeListPage}
              total={codeChallenges.length}
              pageSize={CLASSROOM_ASSIGNMENT_PAGE_SIZE}
              onPageChange={setListPage}
            />
          </div>
        )}
      </section>

      {libraryDrafts.length > 0 ? (
        <section className="space-y-3">
          <div>
            <h3 className={cn("text-sm font-semibold", PORTAL_TEXT)}>Teaching library drafts</h3>
            <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
              Local challenge templates saved under category “Challenges” in your teaching library.
            </p>
          </div>
          <div className="instructor-challenges-grid grid grid-cols-1 gap-4">
            {libraryDrafts.map((item) => (
              <DraftChallengeCard key={item.id} item={item} onOpen={onOpenLibraryInIde} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
