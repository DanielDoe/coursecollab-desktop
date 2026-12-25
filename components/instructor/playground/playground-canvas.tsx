"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { playgroundQuery } from "@/lib/data/faculty-playground"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LecturePagination } from "../lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Button } from "@/components/ui/button"
import { ExternalLink } from "lucide-react"
type Course = { id: number; label: string; linked: boolean }
type Quiz = { id: number; title: string; type: string; published: boolean; count: number; href: string }
export default function PlaygroundCanvas({
  onUseCount,
  purpose = "playground",
  targetLabel,
}: {
  targetLabel?: string
  purpose?: "playground" | "assessments" | "homework"
  onUseCount: (q: { title: string; count: number }) => void
}) {
  const [choice, choose] = useState(""),
    [page, setPage] = useState(1)
  const courses = useQuery(
    playgroundQuery<{ courses: Course[] }>("practice/ecourses?purpose=" + purpose, true, 120000),
  )
  const list = courses.data?.courses ?? [],
    linked = list.filter((c) => c.linked)
  const source = list.find((c) => String(c.id) === choice) ?? (linked.length === 1 ? linked[0] : undefined)
  const quizzes = useQuery(
    playgroundQuery<{ quizzes: Quiz[]; hasNext: boolean }>(
      "practice/ecourses?purpose=" + purpose + "&source=" + source?.id + "&page=" + page,
      !!source,
      60000,
    ),
  )
  return (
    <div className="space-y-4 text-sm">
      {targetLabel ? (
        <header className="space-y-1">
          <h2 className="text-lg font-semibold">eCourses · Canvas quizzes</h2>
          <p className="text-[var(--muted-foreground)]">
            Use a Canvas title and question count to draft{" "}
            {targetLabel === "homework" ? "homework" : "a " + targetLabel} with your local question bank.
            Questions, answers and grades stay in Canvas.
          </p>
        </header>
      ) : (
        <p>Match a quiz length with questions from your local bank. Answers and grades stay in Canvas.</p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor="pg-course" className="font-medium">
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
            <SelectTrigger id="pg-course" className="mt-2 w-full min-w-0 shadow-none [&>span]:truncate">
              <SelectValue placeholder="Select a teaching course" />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72 w-[var(--radix-select-trigger-width)]">
              {[...linked, ...list.filter((c) => !c.linked)].map((c) => (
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
              <Button
                size="sm"
                variant="outline"
                disabled={purpose === "playground" && !q.count}
                onClick={() => onUseCount({ title: q.title, count: q.count })}
              >
                {purpose === "playground"
                  ? "Use quiz length"
                  : targetLabel
                    ? "Draft " + targetLabel
                    : "Start from title & count"}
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
          <LecturePagination label="Quiz" size={10} page={page} change={setPage} hasNext={quizzes.data?.hasNext} />
        </>
      )}
    </div>
  )
}
