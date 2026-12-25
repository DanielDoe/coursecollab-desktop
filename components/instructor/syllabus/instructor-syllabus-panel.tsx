"use client"
import { useState } from "react"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { BookOpen, Building2, FileText, Search, Users, Layers, RefreshCw } from "lucide-react"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { SyllabusEditor, type SyllabusEditorPanel } from "@/components/syllabus/SyllabusEditor"
import { SyllabusAccentProvider } from "@/lib/syllabus/syllabus-accent"
import { syllabusQuery, type FacultySyllabusData } from "@/lib/data/faculty-syllabus"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import { facultyOfferingsQuery } from "@/lib/data/faculty-offerings"
import { useClientScope } from "@/lib/data/scope"
import { cn } from "@/lib/utils"
const loading = () => <ModuleListSkeleton rows={4} />
const Viewer = dynamic(() => import("@/components/syllabus/SyllabusViewer").then((m) => m.SyllabusViewer), {
  loading,
})
const Activity = dynamic(
  () =>
    import("@/components/instructor/module-activity/InstructorModuleStudentActivityView").then(
      (m) => m.InstructorModuleStudentActivityView,
    ),
  { loading },
)
const items = [
  ["structured", "Sections", BookOpen],
  ["exchange", "Templates", Search],
  ["canvas", "eCourses", Layers],
  ["pdf", "PDF", FileText],
  ["branding", "Branding", Building2],
  ["activity", "Student activity", Users],
] as const
export function InstructorSyllabusPanel() {
  useClientScope()
  const options = syllabusQuery()
  const h = buildInstructorApiHeaders()
  const needsChoice = !!options.enabled && !h["x-session-id"]
  const offerings = useQuery({ ...facultyOfferingsQuery(), enabled: needsChoice })
  if (needsChoice) {
    if (offerings.isPending) return loading()
    if (!offerings.data)
      return (
        <button className="underline" onClick={() => void offerings.refetch()}>
          Retry loading courses
        </button>
      )
    const matches = offerings.data.offerings.filter(
      (row) =>
        String(row.course_id) === h["x-course-id"] &&
        (!h["x-academic-term-id"] || String(row.academic_term_id) === h["x-academic-term-id"]),
    )
    if (!matches.some((row) => row.session_id == null) && matches.some((row) => row.session_id != null))
      return <p role="status">Select a course section in the course menu to load its syllabus.</p>
  }
  if (!options.enabled) return <p>Select a course to view its syllabus.</p>
  return <Workspace key={JSON.stringify(options.queryKey)} options={options} />
}
function Workspace({ options }: { options: ReturnType<typeof syllabusQuery> }) {
  const client = useQueryClient()
  const query = useQuery(options)
  const [panel, setPanel] = useState<SyllabusEditorPanel | "activity">("structured")
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const { data } = query
  if (!data)
    return query.isError ? (
      <div role="alert">
        Couldn’t load the syllabus.{" "}
        <button className="underline" onClick={() => void query.refetch()}>
          Retry
        </button>
      </div>
    ) : (
      loading()
    )
  const { courseInfo, syllabus: s, canEdit } = data
  const headers = () => {
    if (JSON.stringify(syllabusQuery().queryKey) !== JSON.stringify(options.queryKey))
      throw Error("Course changed. Reopen the syllabus.")
    return buildInstructorApiHeaders()
  }
  return (
    <div className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight">Syllabus</h1>
          <p className="mt-1 break-words text-xs !text-slate-600 dark:!text-slate-300">
            {s.sessionId
              ? buildInstructorApiHeaders()["x-session-code"] || courseInfo?.courseCode
              : (courseInfo?.courseCode || "Course") + " · All sections"}{" "}
            · {s.term || courseInfo?.semester} {dirty && " · Unsaved changes"}
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium",
            s.status === "published"
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
              : "bg-muted",
          )}
        >
          {s.status === "published" ? "Published" : "Draft"}
        </span>
        <button
          aria-label="Refresh syllabus"
          title={dirty ? "Save changes before refreshing" : "Refresh syllabus"}
          className="rounded-xl border border-[var(--border)] p-2 disabled:opacity-50"
          disabled={dirty || busy || query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw className={cn("size-4", query.isFetching && "animate-spin")} />
        </button>
      </header>
      {query.isError && <p role="alert">Refresh failed. Showing the last loaded syllabus.</p>}
      <nav
        aria-label="Syllabus tools"
        className="grid grid-cols-2 gap-1 border-b border-[var(--border)] min-[420px]:grid-cols-3 md:flex md:overflow-x-auto"
      >
        {items
          .filter(([id]) => canEdit || id === "structured" || id === "activity")
          .map(([id, label, Icon]) => (
            <button
              key={id}
              disabled={busy}
              aria-current={panel === id ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-1.5 border-b-2 px-1 py-2.5 text-xs font-medium md:gap-2 md:px-3 md:py-3 md:text-sm",
                panel === id
                  ? "border-current text-[var(--cc-accent-dark)] dark:text-violet-300"
                  : "border-transparent text-slate-600 hover:bg-muted dark:text-slate-300",
              )}
              onClick={() => setPanel(id)}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
      </nav>
      <div hidden={panel === "activity"}>
        <SyllabusAccentProvider accent="portal">
          {canEdit ? (
            <SyllabusEditor
              initial={s}
              courseId={s.courseId}
              courseInfo={courseInfo}
              saveUrl="/api/instructor/syllabus"
              buildHeaders={headers}
              activePanel={panel === "activity" ? "structured" : panel}
              onPanelChange={setPanel}
              onDirty={setDirty}
              onBusy={setBusy}
              onSaved={(syllabus) => {
                void client.cancelQueries({ queryKey: options.queryKey, exact: true })
                client.setQueryData<FacultySyllabusData>(options.queryKey, (old) =>
                  old ? { ...old, syllabus } : old,
                )
              }}
            />
          ) : (
            <Viewer syllabus={s} courseInfo={courseInfo} interactive={false} />
          )}
        </SyllabusAccentProvider>
      </div>
      {panel === "activity" && <Activity module="syllabus" moduleId="syllabus" />}
    </div>
  )
}
