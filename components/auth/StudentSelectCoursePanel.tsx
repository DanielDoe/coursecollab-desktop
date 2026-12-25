"use client"

import { useState } from "react"
import { ArrowRight, BookOpen, Loader2 } from "lucide-react"
import type { StudentSelectCourseOption } from "@/lib/student-select-course"
import { studentSelectCoursePickerKey } from "@/lib/student-select-course"
import { AuthStatusAlert } from "@/components/auth/AuthStatusAlert"

export function StudentSelectCoursePanel({
  enrollments,
  loading,
  error,
  onSelect,
}: {
  enrollments: StudentSelectCourseOption[]
  loading?: boolean
  error?: string
  onSelect: (course: StudentSelectCourseOption) => void
}) {
  const [query, setQuery] = useState("")
  const matches = enrollments.filter(course =>
    [course.courseTitle, course.courseCode, course.section, course.academicTermLabel]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <div className="space-y-5" aria-busy={loading}>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Choose a course</h1>
      <p className="text-sm text-[var(--cc-text-secondary)]">
        {enrollments.length > 1 ? "Check the section and term before continuing." : "Open your course dashboard."}
      </p>
      {enrollments.length > 4 && (
        <input type="search" aria-label="Search courses" placeholder="Search by course, section or term"
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--cc-background)] px-3"
          value={query} onChange={event => setQuery(event.target.value)} />
      )}
      <div className="max-h-[min(24rem,48dvh)] space-y-2 overflow-y-auto p-1">
        {!matches.length && <p role="status">No matching courses</p>}
        {matches.map(course => (
          <button key={[studentSelectCoursePickerKey(course),course.sessionId,course.academicTermId].join(":")}
            type="button" disabled={loading} onClick={() => onSelect(course)}
            className="group flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] p-3 text-left transition-colors hover:bg-[var(--cc-accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--cc-accent)] disabled:opacity-60">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent)]"><BookOpen size={19} aria-hidden /></span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className="block text-xs font-semibold text-[var(--cc-accent)]">{course.section || course.courseCode}</span>
              <span className="block font-semibold leading-snug">{course.courseTitle}</span>
              <span className="block text-sm text-[var(--cc-text-secondary)]">{[course.section?.includes(course.courseCode) ? null : course.courseCode, course.academicTermLabel].filter(Boolean).join(" · ")}</span>
            </span>
            <ArrowRight size={18} aria-hidden className="shrink-0 text-[var(--cc-accent)]" />
          </button>
        ))}
      </div>
      {error && <AuthStatusAlert tone="error" title="Couldn’t open course">{error}</AuthStatusAlert>}
      {loading && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" />Opening course…</p>}
    </div>
  )
}
