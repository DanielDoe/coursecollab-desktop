"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { practiceQuery } from "@/lib/data/faculty-practice"
import { PracticePagination } from "./practice-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Button } from "@/components/ui/button"
import { ExternalLink } from "lucide-react"
type Course = { id: number; label: string; linked: boolean }
type Quiz = { id: number; title: string; type: string; published: boolean; count: number; href: string }
export function PracticeCanvas() {
  const [choice, choose] = useState(""),
    [page, setPage] = useState(1)
  const courses = useQuery(practiceQuery<{ courses: Course[] }>("ecourses"))
  const list = courses.data?.courses ?? [],
    linked = list.filter((c) => c.linked)
  const source = list.find((c) => String(c.id) === choice) ?? (linked.length === 1 ? linked[0] : undefined)
  const quizzes = useQuery(
    practiceQuery<{ quizzes: Quiz[]; hasNext: boolean }>(
      "ecourses",
      "source=" + source?.id + "&page=" + page,
      !!source,
    ),
  )
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-56 text-sm font-medium">
          Canvas course
          <select
            aria-label="Canvas course"
            className="mt-2 block h-10 w-full min-w-0 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3"
            disabled={!list.length}
            value={source?.id ?? ""}
            onChange={(e) => {
              choose(e.target.value)
              setPage(1)
            }}
          >
            <option disabled value="">
              Select a teaching course
            </option>
            {list.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
                {c.linked ? " (linked)" : ""}
              </option>
            ))}
          </select>
        </label>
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
            <h2 className="font-semibold">Canvas quizzes</h2>
            <Button
              size="sm"
              variant="outline"
              disabled={quizzes.isFetching}
              onClick={() => void quizzes.refetch()}
            >
              {quizzes.isError ? "Retry" : "Refresh quizzes"}
            </Button>
          </div>
          {quizzes.isPending ? (
            <ModuleListSkeleton rows={3} />
          ) : quizzes.isError ? (
            <p role="alert">{quizzes.error.message}</p>
          ) : !quizzes.data.quizzes.length ? (
            <p className="rounded-xl border border-dashed p-6 text-center">
              No quizzes on this page for the selected Canvas course.
            </p>
          ) : null}
          {quizzes.data?.quizzes.map((q) => (
            <article
              key={q.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4"
            >
              <div className="min-w-0 flex-1 basis-48">
                <h3 className="break-words font-semibold">{q.title}</h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {q.type === "practice_quiz" ? "Practice quiz" : q.type?.replaceAll("_", " ") || "Quiz"} ·{" "}
                  {q.count ?? 0} questions · {q.published ? "Published" : "Unpublished"}
                </p>
              </div>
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
          <PracticePagination
            label="Quiz"
            size={10}
            page={page}
            change={setPage}
            hasNext={quizzes.data?.hasNext}
          />
        </>
      )}
    </div>
  )
}
