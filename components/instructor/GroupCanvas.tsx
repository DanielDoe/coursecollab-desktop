"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { groupQuery } from "@/lib/data/faculty-groups"
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from "@/components/ui/command"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import { ChevronDown, Check } from "lucide-react"
import { LecturePagination } from "./lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Button } from "@/components/ui/button"
import { ExternalLink } from "lucide-react"
type Course = { id: number; label: string; linked: boolean }
type Group = { id: number; title: string; members: number | null; href: string }
export default function GroupCanvas({ limits }: { limits?: { min: number; max: number } } = {}) {
  const [open, setOpen] = useState(false)
  const section = buildInstructorApiHeaders()["x-session-code"]?.toUpperCase()
  const rank = (c: Course) => (c.linked ? 2 : section && c.label.toUpperCase().includes(section) ? 1 : 0)
  const [choice, choose] = useState(""),
    [page, setPage] = useState(1)
  const options = groupQuery<{ courses: Course[] }>("instructor/groups/ecourses", 120000)
  const courses = useQuery(options)
  const list = [...(courses.data?.courses ?? [])].sort(
      (a, b) => rank(b) - rank(a) || b.label.localeCompare(a.label),
    ),
    linked = list.filter((c) => c.linked)
  const source = choice ? list.find((c) => String(c.id) === choice) : linked.length === 1 ? linked[0] : undefined
  const groups = useQuery(
    groupQuery<{ groups: Group[]; hasNext: boolean }>(
      "instructor/groups/ecourses?source=" + source?.id + "&page=" + page,
      60000,
      !!source && !courses.isError,
    ),
  )
  if (!options.enabled) return <p>Select a course to access eCourses.</p>
  return (
    <div className="space-y-4 text-sm">
      <header className="space-y-1">
        <h2 className="text-lg font-semibold">eCourses groups</h2>
        <p className="text-xs leading-relaxed text-[#475569] dark:text-[#cbd5e1]">
          {limits
            ? "Compare this page with your " +
              limits.min +
              "–" +
              limits.max +
              " member rule. Canvas memberships stay unchanged."
            : "Review group sizes and open groups in Canvas. Membership changes stay in eCourses."}
        </p>
      </header>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor="group-course" className="font-medium">
            Canvas course
          </label>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                id="group-course"
                role="combobox"
                aria-label="Canvas course"
                aria-expanded={open}
                disabled={!list.length}
                variant="outline"
                className="mt-2 max-w-full w-full justify-between gap-2 rounded-xl shadow-none"
              >
                <span className="truncate">{source?.label ?? "Select a teaching course"}</span>
                <ChevronDown size={15} />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
              <Command>
                <CommandInput placeholder="Search by section or term" aria-label="Find Canvas course" />
                <CommandList className="max-h-60">
                  <CommandEmpty>No matching courses</CommandEmpty>
                  {list.map((c) => (
                    <CommandItem
                      key={c.id}
                      value={c.label + " " + c.id}
                      onSelect={() => {
                        choose(String(c.id))
                        setPage(1)
                        setOpen(false)
                      }}
                      className="gap-2 whitespace-normal text-sm"
                    >
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {c.label}
                        {c.linked ? " (linked)" : ""}
                      </span>
                      {c.id === source?.id && <Check size={14} />}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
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
      {source && !courses.isError && (
        <>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Canvas groups</h2>
            <Button size="sm" variant="outline" disabled={groups.isFetching} onClick={() => void groups.refetch()}>
              {groups.isError ? "Retry" : "Refresh groups"}
            </Button>
          </div>
          {groups.isPending ? (
            <ModuleListSkeleton rows={3} />
          ) : groups.isError ? (
            <p role="alert">{groups.error.message}</p>
          ) : !groups.data.groups.length ? (
            <p className="rounded-xl border border-dashed p-6 text-center">
              {page === 1 ? "This Canvas course has no groups." : "No more groups. Go back to the previous page."}
            </p>
          ) : null}
          {!groups.isError &&
            groups.data?.groups.map((q) => (
              <article
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4"
              >
                <div className="min-w-0 flex-1 basis-48">
                  <h3 className="[overflow-wrap:anywhere] font-semibold">{q.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {q.members == null
                      ? "Size unavailable"
                      : q.members + (q.members === 1 ? " member" : " members")}
                  </p>
                  {limits && q.members != null && (
                    <span
                      className={
                        "mt-2 inline-flex rounded-full px-2 py-1 text-xs font-medium " +
                        (q.members < limits.min || q.members > limits.max
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300")
                      }
                    >
                      {q.members < limits.min
                        ? "Below minimum"
                        : q.members > limits.max
                          ? "Above maximum"
                          : "Within range"}
                    </span>
                  )}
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
          <LecturePagination label="Group" size={10} page={page} change={setPage} hasNext={groups.data?.hasNext} />
        </>
      )}
    </div>
  )
}
