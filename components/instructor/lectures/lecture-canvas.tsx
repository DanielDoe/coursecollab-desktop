"use client"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { lectureKey, type Lecture } from "@/lib/data/faculty-lectures"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "@/lib/data/fetch-json"
import { Button } from "@/components/ui/button"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
type Choice = { id: number; label: string; linked: boolean }
type Module = { id: number; title: string; items: number; week: number; published: boolean; href: string }
async function get<T>(query: string, signal: AbortSignal) {
  return readJson<T>(
    await instructorApiFetch("/api/instructor/lectures/ecourses" + query, { cache: "no-store", signal }),
  )
}
export function LectureCanvas({
  flashcards = false,
  notes = false,
  camp = false,
  rows,
  copy,
}: {
  flashcards?: boolean
  notes?: boolean
  camp?: boolean
  rows: Pick<Lecture, "title">[]
  copy: (seed: Pick<Lecture, "title" | "week" | "description">) => void
}) {
  const [choice, setChoice] = useState(""),
    [page, setPage] = useState(1)
  const key = [...lectureKey(), "canvas", flashcards ? "flashcards" : "lectures"]
  const opts = { retry: false, staleTime: 120000, gcTime: 300000, refetchOnWindowFocus: false }
  const courses = useQuery({
    ...opts,
    queryKey: [...key, "courses"],
    queryFn: ({ signal }) => get<{ courses: Choice[] }>(flashcards ? "?purpose=flashcards" : "", signal),
  })
  const list = courses.data?.courses ?? [],
    linked = list.filter((c) => c.linked)
  const source = list.find((c) => String(c.id) === choice) ?? (linked.length === 1 ? linked[0] : undefined)
  const feed = useQuery({
    ...opts,
    queryKey: [...key, source?.id, page],
    enabled: !!source,
    queryFn: ({ signal }) =>
      get<{ modules: Module[]; hasNext: boolean }>(
        (flashcards ? "?purpose=flashcards&source=" : "?source=") + source!.id + "&page=" + page,
        signal,
      ),
  })
  if (!courses.data)
    return courses.isError ? (
      <div role="alert">
        Check your Canvas connection in My Courses.{" "}
        <Button variant="outline" onClick={() => void courses.refetch()}>
          Retry courses
        </Button>
      </div>
    ) : (
      <ModuleListSkeleton rows={3} />
    )
  if (!list.length) return <p>No teaching courses found in eCourses.</p>
  return (
    <div className="space-y-4 text-sm">
      <header>
        <h2 className="text-[22px] font-semibold tracking-tight">eCourses modules</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          {camp
            ? "Use a Canvas module title to start a draft track. Files, grades and enrollments stay in Canvas."
            : notes
              ? "Start an unsaved course note from a Canvas module title. Files and student records stay in Canvas."
              : flashcards
                ? "Start a draft deck using a Canvas module title. Files and student records stay in Canvas."
                : "Create an unpublished draft from a module title and number. Files and student records stay in Canvas."}
        </p>
      </header>
      <div className="space-y-2">
        <label htmlFor="lecture-course" className="block font-medium">
          Canvas course
        </label>
        <Select
          value={source ? String(source.id) : ""}
          onValueChange={(v) => {
            setChoice(v)
            setPage(1)
          }}
        >
          <SelectTrigger id="lecture-course" className="shadow-none focus-visible:ring-1">
            <SelectValue placeholder="Select a teaching course" />
          </SelectTrigger>
          <SelectContent
            position="popper"
            collisionPadding={12}
            className="w-[var(--radix-select-trigger-width)] max-h-[min(19rem,var(--radix-select-content-available-height))]"
          >
            {list.map((c) => (
              <SelectItem
                className="py-2.5 rounded-lg [overflow-wrap:anywhere] whitespace-normal"
                key={c.id}
                value={String(c.id)}
                textValue={c.label}
              >
                {c.label}
                {c.linked ? " · Linked" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {source && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Modules</h3>
            <Button variant="outline" size="sm" disabled={feed.isFetching} onClick={() => void feed.refetch()}>
              {feed.isError ? "Retry" : "Refresh modules"}
            </Button>
          </div>
          {feed.isPending ? (
            <ModuleListSkeleton rows={3} />
          ) : feed.isError ? (
            <p role="alert">Unable to load modules.</p>
          ) : !feed.data.modules.length ? (
            <p>No modules found in this course.</p>
          ) : null}
          {feed.data?.modules.map((m) => {
            const duplicate = rows.some((r) => r.title.trim().toLowerCase() === m.title.toLowerCase())
            return (
              <article
                key={m.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] p-4"
              >
                <div className="min-w-0 flex-1 basis-52">
                  <h3 className="break-words font-semibold">{m.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {m.items ?? 0} items · {m.published ? "Published" : "Unpublished"} in Canvas
                    {duplicate ? " · Title already in library" : ""}
                  </p>
                </div>
                <a
                  href={m.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[var(--cc-accent-dark)] dark:text-violet-300 hover:underline"
                >
                  Open in eCourses ↗
                </a>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copy({ title: m.title, week: m.week || 1, description: "" })}
                >
                  {camp ? "Start track" : notes ? "Start note" : flashcards ? "Start deck" : "Start draft"}
                </Button>
              </article>
            )
          })}
          <LecturePagination label="Module" page={page} size={10} change={setPage} hasNext={feed.data?.hasNext} />
        </>
      )}
    </div>
  )
}
