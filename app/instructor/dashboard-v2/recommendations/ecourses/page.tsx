"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ExternalLink, RefreshCw } from "lucide-react"
import { previewCoursesQuery } from "@/lib/data/faculty-calendar"
import { ECOURSES_ORIGIN } from "@/lib/canvas/ecourses-public"
import { letterLinksQuery, useLetterInbox } from "@/components/instructor/recommendations/use-letter-inbox"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { normalizeDirectoryText as normalize } from "@/lib/directory-search"
import Link from "next/link"
export default function LetterCourses() {
  const courses = useQuery(previewCoursesQuery()),
    links = useQuery(letterLinksQuery()),
    inbox = useLetterInbox()
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1)
  const queries = [courses, links, inbox]
  const busy = queries.some((q) => q.isFetching)
  const counts = new Map<number, number>()
  const ids = new Set(inbox.data?.map((r) => Number(r.id)))
  for (const link of links.data?.links ?? []) {
    const id = Number(link.canvas_course_id)
    if (ids.has(Number(link.request_id))) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const rows = (courses.data ?? [])
    .filter((c) => normalize(c.termName + " " + c.name).includes(normalize(search)))
    .sort((a, b) => (counts.get(b.canvasCourseId) ?? 0) - (counts.get(a.canvasCourseId) ?? 0))
  const pages = Math.max(1, Math.ceil(rows.length / 8)),
    current = Math.min(page, pages)
  return (
    <div className="space-y-4 text-sm">
      <header className="flex flex-wrap items-center gap-2 justify-between">
        <h1 className="text-lg font-semibold">eCourses references</h1>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => queries.forEach((q) => void q.refetch())}
        >
          <RefreshCw className={busy ? "animate-spin" : ""} />
          Refresh
        </Button>
      </header>
      <p className="text-[var(--cc-text-secondary)]">
        Review coursework in Canvas before writing a letter. Counts use saved section links. Letters, drafts and
        student information stay in CourseCollab.
      </p>
      <Input
        type="search"
        aria-label="Search teaching courses"
        placeholder="Search by course or term"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(1)
        }}
      />
      {courses.isError && (
        <p role="alert">Unable to load teaching courses. Check your eCourses connection and refresh.</p>
      )}
      {(links.isError || inbox.isError) && (
        <p role="alert">Letter counts are unavailable. Refresh to try again.</p>
      )}
      {queries.some((q) => q.isLoading) ? (
        <p role="status">Loading eCourses…</p>
      ) : !rows.length ? (
        <div className="p-6 text-center">
          {search ? (
            <Button variant="outline" onClick={() => setSearch("")}>
              Clear search
            </Button>
          ) : !courses.isError ? (
            "No teaching courses found."
          ) : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border)]">
          {rows.slice((current - 1) * 8, current * 8).map((c) => (
            <div
              key={c.canvasCourseId}
              className="flex items-center gap-3 flex-wrap border-b border-[var(--border)] last:border-0 p-4"
            >
              <div className="min-w-0 flex-1 basis-44 space-y-1">
                <p className="text-xs text-[var(--cc-text-secondary)]">{c.termName}</p>
                <h2 className="font-semibold break-all">{c.name}</h2>
              </div>
              {!links.isError && !inbox.isError && counts.has(c.canvasCourseId) && (
                <Link
                  className="text-primary hover:underline"
                  href={"/faculty/dashboard/recommendations/all?canvas=" + c.canvasCourseId}
                >
                  {counts.get(c.canvasCourseId)} linked request{counts.get(c.canvasCourseId) === 1 ? "" : "s"}
                </Link>
              )}
              <Button size="sm" variant="outline" asChild>
                <a
                  href={ECOURSES_ORIGIN + "/courses/" + Number(c.canvasCourseId)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Canvas
                  <ExternalLink />
                </a>
              </Button>
            </div>
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav className="flex justify-between items-center text-xs">
          <Button size="sm" variant="outline" disabled={current === 1} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          Page {current} of {pages}
          <Button size="sm" variant="outline" disabled={current === pages} onClick={() => setPage(current + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  )
}
