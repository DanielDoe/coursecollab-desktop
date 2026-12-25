"use client"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format, addMonths } from "date-fns"
import { ChevronLeft, ChevronRight, ExternalLink, RefreshCw } from "lucide-react"
import { calendarQuery, campusNow, previewCoursesQuery } from "@/lib/data/faculty-calendar"
import type { Appointment } from "@/lib/data/faculty-office-hours"
import { centralDateISO, formatCentralDateTime, ensureUtcDate } from "@/lib/timezone"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty } from "@/components/ui/command"
import { ChevronsUpDown, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Pager } from "./OfficeControls"
export default function CanvasSchedule({ requests }: { requests: Appointment[] }) {
  const [date, setDate] = useState(campusNow),
    [source, setSource] = useState("linked"),
    [page, setPage] = useState(0)
  const courses = useQuery(previewCoursesQuery()),
    q = useQuery(calendarQuery(date, "selected", source))
  const [open, setOpen] = useState(false)
  const options = [
    { id: "linked", label: "Linked courses" },
    ...(courses.data ?? []).map((c) => ({
      id: String(c.canvasCourseId),
      label: [c.termName, c.name].filter(Boolean).join(" · "),
    })),
  ]
  const events = (q.data?.events ?? [])
    .filter((e) => (e.allDay ? e.startTime : centralDateISO(e.startTime)).startsWith(format(date, "yyyy-MM")))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  const current = Math.min(page, Math.max(0, Math.ceil(events.length / 8) - 1))
  const move = (n: number) => {
    setDate(addMonths(date, n))
    setPage(0)
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2 className="text-xl font-semibold">eCourses calendar</h2>
        <Button
          variant="outline"
          size="sm"
          disabled={q.isFetching || courses.isFetching}
          onClick={() => {
            setPage(0)
            void q.refetch()
            void courses.refetch()
          }}
        >
          <RefreshCw />
          Refresh
        </Button>
      </div>
      <p className="text-[var(--cc-text-secondary)]">
        Check Canvas events and due dates before scheduling. Times are Central. Previewing a course leaves Canvas
        unchanged.
      </p>
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="min-w-0 flex-1 basis-52">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-label="Canvas course"
                aria-expanded={open}
                className="w-full min-w-0 justify-between"
              >
                <span className="truncate">
                  {options.find((o) => o.id === source)?.label ?? "Choose a course"}
                </span>
                <ChevronsUpDown className="size-4 shrink-0" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="p-0 w-[min(90vw,30rem)]">
              <Command>
                <CommandInput placeholder="Find by course or term" />
                <CommandList className="max-h-[min(42dvh,18rem)] overflow-y-auto overscroll-contain">
                  <CommandEmpty>No matching courses</CommandEmpty>
                  {options.map((o) => (
                    <CommandItem
                      key={o.id}
                      value={o.id + " " + o.label}
                      onSelect={() => {
                        setSource(o.id)
                        setPage(0)
                        setOpen(false)
                      }}
                    >
                      <span className="min-w-0 break-words flex-1">{o.label}</span>
                      {source === o.id && <Check className="size-4 shrink-0 text-primary" />}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex gap-2 items-center">
          <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => move(-1)}>
            <ChevronLeft />
          </Button>
          <strong className="min-w-28 text-center">{format(date, "MMMM yyyy")}</strong>
          <Button variant="outline" size="icon" aria-label="Next month" onClick={() => move(1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      {courses.isError && (
        <p role="alert">Couldn’t load teaching courses. Check your Canvas connection and refresh.</p>
      )}
      {q.isError && <p role="alert">Unable to refresh the Canvas calendar.</p>}
      {q.isLoading ? (
        <p role="status">Loading events…</p>
      ) : !events.length && !q.isError ? (
        <p className="rounded-xl border border-[var(--border)] px-4 py-10 text-center">
          {source === "linked" && !q.data?.linkedCount
            ? "No linked course for this section. Select a teaching course to preview its calendar."
            : "No Canvas events this month."}
        </p>
      ) : (
        events.slice(current * 8, current * 8 + 8).map((e) => (
          <article key={e.id} className="rounded-xl p-4 border border-[var(--border)] space-y-1 break-words">
            <p className="text-xs text-[var(--cc-text-secondary)]">
              {e.courseCode} · {e.eventType === "canvas_assignment" ? "Due date" : "Event"}
            </p>
            <h3 className="font-semibold">
              {e.href?.startsWith("https://") ? (
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline text-primary"
                  href={e.href}
                >
                  {e.title} <ExternalLink className="inline size-4" />
                </a>
              ) : (
                e.title
              )}
            </h3>
            <p>
              {e.allDay ? e.startTime.slice(0, 10) : formatCentralDateTime(e.startTime)}
              {!e.allDay && e.endTime && e.endTime !== e.startTime
                ? " – " + formatCentralDateTime(e.endTime, "h:mm a z")
                : ""}{" "}
              {e.location}
            </p>
            {!e.allDay &&
              requests.some(
                (r) =>
                  r.status === "scheduled" &&
                  r.scheduled_date &&
                  ensureUtcDate(r.scheduled_date) >= ensureUtcDate(e.startTime) &&
                  ensureUtcDate(r.scheduled_date) < ensureUtcDate(e.endTime),
              ) && (
                <p className="text-amber-800 dark:text-amber-300">
                  An office hour appointment starts during this event.
                </p>
              )}
          </article>
        ))
      )}
      <Pager page={current} count={events.length} change={setPage} />
    </div>
  )
}
