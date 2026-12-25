"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { benchQuery } from "@/lib/data/faculty-codebench"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LecturePagination } from "../lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Button } from "@/components/ui/button"
import { ExternalLink } from "lucide-react"
type Course = { id: number; label: string; linked: boolean }
type Assignment = { id: number; title: string; published: boolean; href: string }
export default function BenchCanvas({ onDraft }: { onDraft: (title: string) => void }) {
  const [choice, choose] = useState(""),
    [page, setPage] = useState(1)
  const courses = useQuery(benchQuery<{ courses: Course[] }>("instructor/codebench/ecourses", 120000))
  const list = courses.data?.courses ?? [],
    linked = list.filter((c) => c.linked)
  const source = list.find((c) => String(c.id) === choice) ?? (linked.length === 1 ? linked[0] : undefined)
  const assignments = useQuery(
    benchQuery<{ assignments: Assignment[]; hasNext: boolean }>(
      "instructor/codebench/ecourses?source=" + source?.id + "&page=" + page,
      60000,
      !!source,
    ),
  )
  return (
    <div className="space-y-4 text-sm">
      <header className="space-y-1">
        <h2 className="text-lg font-semibold">eCourses assignments</h2>
        <p className="text-[var(--cc-text-muted)]">
          Start a challenge with a Canvas title. Review the section and prompt before publishing in Classroom
          Points.
        </p>
      </header>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor="bench-course" className="font-medium">
            Canvas course
          </label>
          <Select
            disabled={!list.length}
            value={source ? String(source.id) : ""}
            onValueChange={(v) => {
              choose(v)
              setPage(1)
            }}
          >
            <SelectTrigger id="bench-course" className="mt-2 w-full min-w-0 shadow-none [&>span]:truncate">
              <SelectValue placeholder="Select a teaching course" />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72 w-[var(--radix-select-trigger-width)]">
              {list.map((c) => (
                <SelectItem key={c.id} value={String(c.id)} className="whitespace-normal [overflow-wrap:anywhere]">
                  {c.label}
                  {c.linked ? " (linked)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" disabled={courses.isFetching} onClick={() => void courses.refetch()}>
          Refresh courses
        </Button>
      </div>
      {courses.isPending ? (
        <ModuleListSkeleton rows={3} />
      ) : courses.isError ? (
        <p role="alert">{courses.error.message}</p>
      ) : !list.length ? (
        <p>No teaching courses found. Check your connection in My Courses.</p>
      ) : null}
      {source && (
        <>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Canvas assignments</h2>
            <Button
              size="sm"
              variant="outline"
              disabled={assignments.isFetching}
              onClick={() => void assignments.refetch()}
            >
              {assignments.isError ? "Retry" : "Refresh assignments"}
            </Button>
          </div>
          {assignments.isPending ? (
            <ModuleListSkeleton rows={3} />
          ) : assignments.isError ? (
            <p role="alert">{assignments.error.message}</p>
          ) : !assignments.data.assignments.length ? (
            <p className="rounded-xl border border-dashed p-6 text-center">
              No assignments on this page for the selected Canvas course.
            </p>
          ) : null}
          {assignments.data?.assignments.map((q) => (
            <article
              key={q.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4"
            >
              <div className="min-w-0 flex-1 basis-48">
                <h3 className="break-words font-semibold">{q.title}</h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {q.published ? "Published" : "Unpublished"}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => onDraft(q.title)}>
                Draft challenge
              </Button>
              <a
                href={q.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-xs font-medium hover:underline"
              >
                Open in eCourses <ExternalLink size={14} />
              </a>
            </article>
          ))}
          <LecturePagination
            label="Assignment"
            size={10}
            page={page}
            change={setPage}
            hasNext={assignments.data?.hasNext}
          />
        </>
      )}
    </div>
  )
}
