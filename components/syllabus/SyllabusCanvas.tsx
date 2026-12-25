"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "@/lib/data/fetch-json"
import { syllabusQuery } from "@/lib/data/faculty-syllabus"
import { Button } from "@/components/ui/button"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
type Course = { id: number; label: string; linked: boolean }
type Source = { text: string; href: string; files: { name: string; href: string }[]; filesUnavailable: boolean }
export function SyllabusCanvas({ onCopy }: { onCopy: (text: string) => void }) {
  const [choice, setChoice] = useState("")
  const key = [...syllabusQuery().queryKey, "canvas"]
  const common = { staleTime: 120000, gcTime: 300000, retry: false, refetchOnWindowFocus: false }
  async function get<T>(url: string, signal: AbortSignal) {
    return readJson<T>(
      await instructorApiFetch("/api/instructor/syllabus/ecourses" + url, { signal, cache: "no-store" }),
    )
  }
  const courses = useQuery({
    ...common,
    queryKey: [...key, "courses"],
    queryFn: ({ signal }) => get<{ courses: Course[] }>("", signal),
  })
  const list = courses.data?.courses ?? [],
    linked = list.filter((c) => c.linked)
  const source = list.find((c) => String(c.id) === choice) ?? (linked.length === 1 ? linked[0] : undefined)
  const body = useQuery({
    ...common,
    queryKey: [...key, source?.id],
    enabled: !!source,
    queryFn: ({ signal }) => get<Source>("?source=" + source!.id, signal),
  })
  if (!courses.data)
    return courses.isError ? (
      <p role="alert">
        Check your eCourses connection in My Courses.{" "}
        <button className="underline" onClick={() => void courses.refetch()}>
          Retry courses
        </button>
      </p>
    ) : (
      <ModuleListSkeleton rows={2} />
    )
  if (!list.length) return <p>No eCourses teaching courses found.</p>
  const data = body.data
  return (
    <div className="min-w-0 space-y-4 text-sm">
      <label className="block font-medium">
        Canvas course
        <select
          aria-label="Canvas course"
          className="mt-2 block w-full min-w-0 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3"
          value={source?.id ?? ""}
          onChange={(e) => setChoice(e.target.value)}
        >
          <option value="" disabled>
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
      {source && (
        <>
          <Button variant="outline" disabled={body.isFetching} onClick={() => void body.refetch()}>
            {body.isError ? "Retry" : "Refresh from Canvas"}
          </Button>
          {body.isPending && <ModuleListSkeleton rows={3} />}
          {body.isError && <p role="alert">Unable to refresh the Canvas syllabus.</p>}
          {data && (
            <div className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
              <a className="font-medium underline" href={data.href} target="_blank" rel="noopener noreferrer">
                Open syllabus in eCourses ↗
              </a>
              {data.files.map((file) => (
                <a
                  key={file.href}
                  className="block break-all underline"
                  href={file.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {file.name} ↗
                </a>
              ))}
              {data.filesUnavailable && (
                <p>Canvas files could not be checked. Open eCourses to review attachments.</p>
              )}
              {data.text ? (
                <>
                  <div className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words leading-relaxed">
                    {data.text}
                  </div>
                  <p>Copy the text into a new, unsaved section. Files and formatting stay in Canvas.</p>
                  <Button onClick={() => onCopy(data.text)}>Add as section</Button>
                </>
              ) : (
                <p>No syllabus text in this Canvas course. You can upload a downloaded document in the PDF tab.</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
