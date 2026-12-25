"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ExternalLink, RefreshCw } from "lucide-react"
import { tradeRead } from "@/lib/data/faculty-trades"
import { ECOURSES_ORIGIN } from "@/lib/canvas/ecourses-public"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { normalizeDirectoryText as normalize } from "@/lib/directory-search"
export default function TradeCourses() {
  const courses = useQuery(
    tradeRead<{ courses: { label: string; id: number; linked: boolean }[] }>(
      "instructor/practice/ecourses?purpose=trades",
      90000,
    ),
  )
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1)
  const busy = courses.isFetching
  const rows = (courses.data?.courses ?? [])
    .filter((c) => normalize(c.label).includes(normalize(search)))
    .sort((a, b) => Number(b.linked) - Number(a.linked))
  const pages = Math.max(1, Math.ceil(rows.length / 8)),
    current = Math.min(page, pages)
  return (
    <div className="space-y-4 text-sm">
      <header className="flex flex-wrap items-center gap-2 justify-between">
        <h1 className="text-lg font-semibold">eCourses gradebooks</h1>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => courses.refetch()}>
          <RefreshCw className={busy ? "animate-spin" : ""} />
          Refresh
        </Button>
      </header>
      <p className="text-[var(--cc-text-secondary)]">
        Review engagement credits alongside Canvas grades. Linked courses for the selected section appear first.
        Opening a gradebook does not transfer points or change grades.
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
      {courses.isLoading ? (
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
              key={c.id}
              className="flex items-center gap-3 flex-wrap border-b border-[var(--border)] last:border-0 p-4"
            >
              <div className="min-w-0 flex-1 basis-44 space-y-1">
                {c.linked && (
                  <span className="text-[var(--cc-accent-dark)] dark:text-[var(--cc-accent)] text-xs font-medium">
                    Linked section
                  </span>
                )}
                <h2 className="font-medium break-words">{c.label}</h2>
              </div>
              <Button size="sm" variant="outline" asChild>
                <a
                  href={ECOURSES_ORIGIN + "/courses/" + Number(c.id) + "/gradebook"}
                  target="_blank"
                  rel="noreferrer"
                >
                  Gradebook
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
