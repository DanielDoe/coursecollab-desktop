"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Beaker,
  RefreshCw,
  CalendarPlus,
  Layers,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  calendarQuery,
  campusNow,
  storedScope,
  scopeKey,
  zone,
  previewCoursesQuery,
} from "@/lib/data/faculty-calendar"
import { toZonedTime } from "date-fns-tz"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { portalListStripe } from "@/lib/portal-module-themes"
import { cn } from "@/lib/utils"
import { CalendarFeedSettingsCard } from "@/components/calendar/CalendarFeedSettingsCard"
import {
  INSTRUCTOR_CALENDAR_INVALIDATE_EVENT,
  instructorEventCourseLabel,
  type InstructorCalendarEvent,
  type InstructorCalendarView,
} from "@/lib/calendar/instructor-calendar-events"

const chrome = facultyEmbedChrome("calendar")
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const
const UPCOMING_PAGE_SIZE = 5
function isCanvas(event: InstructorCalendarEvent) {
  return event.eventType === "canvas_assignment" || event.eventType === "canvas_event"
}
function timeLabel(event: InstructorCalendarEvent) {
  if (event.allDay) return "All day"
  if (event.startTime === event.endTime) return formatTime(event.startTime)
  return formatRange(event.startTime, event.endTime)
}
function typeIndex(event: InstructorCalendarEvent) {
  if (isCanvas(event)) return 4
  if (event.eventType === "regular_office_hours") return 1
  if (event.eventType === "booked_office_hours") return 2
  if (event.meetingType === "laboratory") return 3
  if (event.meetingType === "structured") return 1
  if (event.meetingType === "instructor_led") return 2
  return 0
}

function EventIcon({ event, className }: { event: InstructorCalendarEvent; className?: string }) {
  if (isCanvas(event)) return <Layers className={className} />
  if (event.eventType === "regular_office_hours") return <Clock className={className} />
  if (event.eventType === "booked_office_hours") return <Users className={className} />
  if (event.meetingType === "laboratory") return <Beaker className={className} />
  if (event.meetingType === "structured") return <Sparkles className={className} />
  return <GraduationCap className={className} />
}

function cleanTitle(event: InstructorCalendarEvent) {
  if (isCanvas(event)) return event.title
  if (event.eventType === "regular_office_hours") return "Office hours"
  if (event.eventType === "booked_office_hours") {
    return event.studentName ? event.studentName : "Booked office hours"
  }
  if (event.meetingType === "laboratory") return "Laboratory"
  if (event.meetingType === "structured") return "Structured session"
  if (event.meetingType === "instructor_led") return "Instructor-led"
  return event.title.replace(/\s*\(schedule pending\)\s*/gi, "").replace(/^.*? — /, "") || "Lecture"
}

function shortLabel(event: InstructorCalendarEvent) {
  if (isCanvas(event)) return event.title
  if (event.eventType === "regular_office_hours") return "Hours"
  if (event.eventType === "booked_office_hours") return "Booked"
  if (event.meetingType === "laboratory") return "Lab"
  if (event.meetingType === "structured") return "Session"
  if (event.meetingType === "instructor_led") return "Led"
  return "Lecture"
}

function kindLabel(event: InstructorCalendarEvent) {
  if (isCanvas(event)) return event.eventType === "canvas_assignment" ? "eCourses · Due" : "eCourses · Event"
  if (event.eventType === "regular_office_hours") return "Office hours"
  if (event.eventType === "booked_office_hours") return "Booked"
  if (event.meetingType === "laboratory") return "Laboratory"
  if (event.meetingType === "structured") return "Structured"
  if (event.meetingType === "instructor_led") return "Instructor-led"
  return "Lecture"
}

function parseWallClock(iso: string): Date {
  if (/Z$/i.test(iso) || /[+-]\d{2}:\d{2}$/.test(iso)) return toZonedTime(new Date(iso), zone)
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!match) return new Date(iso)
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]))
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function formatTime(iso: string) {
  return parseWallClock(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
}

function formatRange(startIso: string, endIso: string) {
  return `${formatTime(startIso)} – ${formatTime(endIso)}`
}

function startOfWeek(date: Date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  next.setDate(next.getDate() - next.getDay())
  return next
}

function addDays(date: Date, amount: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

function getDaysInMonth(date: Date) {
  const year = date.getFullYear()
  const month = date.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startingDayOfWeek = firstDay.getDay()
  const days: { date: Date; isCurrentMonth: boolean }[] = []

  const prevMonthLastDay = new Date(year, month, 0).getDate()
  for (let i = startingDayOfWeek - 1; i >= 0; i--) {
    days.push({ date: new Date(year, month - 1, prevMonthLastDay - i), isCurrentMonth: false })
  }
  for (let day = 1; day <= lastDay.getDate(); day++) {
    days.push({ date: new Date(year, month, day), isCurrentMonth: true })
  }
  const remaining = Math.ceil(days.length / 7) * 7 - days.length
  for (let day = 1; day <= remaining; day++) {
    days.push({ date: new Date(year, month + 1, day), isCurrentMonth: false })
  }
  return days
}

function groupByDate(events: InstructorCalendarEvent[]) {
  const groups: { key: string; date: Date; items: InstructorCalendarEvent[] }[] = []
  for (const event of events) {
    const date = parseWallClock(event.startTime)
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
    const existing = groups.find((group) => group.key === key)
    if (existing) existing.items.push(event)
    else groups.push({ key, date, items: [event] })
  }
  return groups
}

export function InstructorCalendar() {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return <CalendarWorkspace key={courseScopeVersion} />
}
function CalendarWorkspace() {
  const client = useQueryClient()
  const [today, setToday] = useState(campusNow)
  const [selectedDate, setSelectedDate] = useState(today)
  const currentDate = selectedDate
  const [canvas, setCanvas] = useState(false)
  const [source, setSource] = useState("linked")
  const [feed, setFeed] = useState(false)
  const [viewing, setViewing] = useState<InstructorCalendarEvent | null>(null)
  const [viewMode, setViewMode] = useState<"month" | "week">("month")
  const [calendarScope, setCalendarScope] = useState<InstructorCalendarView>(() => storedScope())
  const [upcomingPage, setUpcomingPage] = useState(1)
  // The final day anchors the whole week, including dates in the previous month.
  const anchor = viewMode === "week" ? addDays(startOfWeek(currentDate), 6) : currentDate
  const year = anchor.getFullYear()
  const month = anchor.getMonth()
  const scheduleOptions = useMemo(
    () => calendarQuery(new Date(year, month, 1), calendarScope),
    [year, month, calendarScope],
  )
  const schedule = useQuery(scheduleOptions)
  const overlayOptions = useMemo(
    () => calendarQuery(new Date(year, month, 1), calendarScope, source),
    [year, month, calendarScope, source],
  )

  const overlay = useQuery({ ...overlayOptions, enabled: canvas && !!overlayOptions.enabled })
  const courseOptions = useMemo(previewCoursesQuery, [])
  const choices = useQuery({ ...courseOptions, enabled: canvas })
  const loading =
    (schedule.isLoading || (canvas && overlay.isLoading)) &&
    !schedule.data?.events.length &&
    !(canvas && overlay.data?.events.length)
  const { scheduleText, openAdjustments = [] } = schedule.data ?? {}
  const refreshing = schedule.isFetching || (canvas && (overlay.isFetching || choices.isFetching))
  function refresh() {
    void schedule.refetch()
    if (canvas) {
      void overlay.refetch()
      void choices.refetch()
    }
  }
  function changeCalendarScope(next: InstructorCalendarView) {
    if (calendarScope === next) return
    setCalendarScope(next)
    setSource("linked")
    setUpcomingPage(1)
    try {
      window.localStorage.setItem(scopeKey, next)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const tick = window.setInterval(
      () =>
        setToday((old) => {
          const now = campusNow()
          return sameDay(old, now) ? old : now
        }),
      60000,
    )
    const invalidate = () => void client.invalidateQueries({ queryKey: ["faculty-calendar"] })
    window.addEventListener(INSTRUCTOR_CALENDAR_INVALIDATE_EVENT, invalidate)
    return () => {
      window.clearInterval(tick)
      window.removeEventListener(INSTRUCTOR_CALENDAR_INVALIDATE_EVENT, invalidate)
    }
  }, [client])
  const calendarDays = useMemo(() => getDaysInMonth(currentDate), [currentDate])
  const monthLabel = currentDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })
  const weekStart = useMemo(() => startOfWeek(selectedDate), [selectedDate])
  const weekDays = useMemo(() => WEEKDAYS.map((_, index) => addDays(weekStart, index)), [weekStart])

  const byDay = useMemo(() => {
    const map = new Map<string, InstructorCalendarEvent[]>()
    const items = [...(schedule.data?.events ?? []), ...(canvas ? (overlay.data?.events ?? []) : [])].map(
      (event) => ({ event, date: parseWallClock(event.startTime) }),
    )
    items.sort((a, b) => a.date.getTime() - b.date.getTime())
    for (const { date, event } of items) {
      const key = date.toDateString()
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(event)
    }
    return map
  }, [schedule.data, canvas, overlay.data])
  const eventsForDate = (date: Date) => byDay.get(date.toDateString()) ?? []
  const agendaEvents = eventsForDate(selectedDate)
  const upcoming = useMemo(
    () =>
      Array.from(byDay.values())
        .filter(
          (group) =>
            parseWallClock(group[0].startTime) > today && !sameDay(parseWallClock(group[0].startTime), today),
        )
        .flat(),
    [byDay, today],
  )
  const upcomingPageCount = Math.max(1, Math.ceil(upcoming.length / UPCOMING_PAGE_SIZE))
  const upcomingPageClamped = Math.min(upcomingPage, upcomingPageCount)
  const upcomingSlice = upcoming.slice(
    (upcomingPageClamped - 1) * UPCOMING_PAGE_SIZE,
    upcomingPageClamped * UPCOMING_PAGE_SIZE,
  )
  const upcomingGroups = groupByDate(upcomingSlice)
  const upcomingStart = upcoming.length === 0 ? 0 : (upcomingPageClamped - 1) * UPCOMING_PAGE_SIZE + 1
  const upcomingEnd = Math.min(upcomingPageClamped * UPCOMING_PAGE_SIZE, upcoming.length)
  const primaryAdjustment = openAdjustments[0] ?? null
  const isTodaySelected = sameDay(selectedDate, today)

  useEffect(() => {
    setUpcomingPage((page) => Math.min(page, upcomingPageCount))
  }, [upcomingPageCount])

  function goToday() {
    setSelectedDate(campusNow())
    setUpcomingPage(1)
  }
  function shift(direction: -1 | 1) {
    if (viewMode === "week") {
      const next = addDays(selectedDate, direction * 7)
      setSelectedDate(next)

      return
    }
    const next = new Date(currentDate.getFullYear(), currentDate.getMonth() + direction, 1)

    const keepDay = Math.min(
      selectedDate.getDate(),
      new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate(),
    )
    setSelectedDate(new Date(next.getFullYear(), next.getMonth(), keepDay))
  }

  return (
    <div className="space-y-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "hidden sm:flex size-10 shrink-0 items-center justify-center rounded-xl",
              chrome.p.softBg,
              chrome.p.iconText,
            )}
          >
            <CalendarDays className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() => shift(-1)}
                aria-label={"Previous " + viewMode}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <h2 className="min-w-0 truncate text-lg font-semibold tracking-tight text-[var(--cc-text)]">
                {viewMode === "week"
                  ? weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
                    " – " +
                    addDays(weekStart, 6).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : monthLabel}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() => shift(1)}
                aria-label={"Next " + viewMode}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            {calendarScope === "selected" && scheduleText && !scheduleText.includes("[Meeting Time]") ? (
              <p className="truncate pl-1 text-xs text-[var(--cc-text-muted)]">{scheduleText}</p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className={chrome.viewOrganizer.container}>
            <Button
              type="button"
              variant="ghost"
              aria-pressed={calendarScope === "all"}
              className={cn(
                "h-8 px-3 text-xs",
                calendarScope === "all" ? cn(chrome.solid, "!text-white") : chrome.quiet,
              )}
              onClick={() => changeCalendarScope("all")}
            >
              All courses
            </Button>
            <Button
              type="button"
              variant="ghost"
              aria-pressed={calendarScope === "selected"}
              className={cn(
                "h-8 px-3 text-xs",
                calendarScope === "selected" ? cn(chrome.solid, "!text-white") : chrome.quiet,
              )}
              onClick={() => changeCalendarScope("selected")}
            >
              This course
            </Button>
          </div>
          <Button type="button" className={cn(chrome.quiet, "h-9 px-3")} onClick={goToday}>
            Today
          </Button>
          <div className={chrome.viewOrganizer.container}>
            <Button
              type="button"
              variant="ghost"
              aria-pressed={viewMode === "month"}
              className={cn(
                "h-8 px-3 text-xs",
                viewMode === "month" ? cn(chrome.solid, "!text-white") : chrome.quiet,
              )}
              onClick={() => setViewMode("month")}
            >
              Month
            </Button>
            <Button
              type="button"
              variant="ghost"
              aria-pressed={viewMode === "week"}
              className={cn(
                "h-8 px-3 text-xs",
                viewMode === "week" ? cn(chrome.solid, "!text-white") : chrome.quiet,
              )}
              onClick={() => setViewMode("week")}
            >
              Week
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3 text-xs">
        <Button
          size="sm"
          variant={canvas ? "default" : "outline"}
          aria-expanded={canvas}
          className={cn(canvas ? cn(chrome.solid, "!text-white") : chrome.outline, "h-8 gap-2")}
          onClick={() => {
            setCanvas(!canvas)
            setUpcomingPage(1)
          }}
        >
          <Layers className="size-4" />
          eCourses
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-expanded={feed}
          className={cn(chrome.outline, "h-8 gap-2")}
          onClick={() => setFeed(!feed)}
        >
          <CalendarPlus className="size-4" />
          Subscribe & alerts
        </Button>
        <span role="status" className="ml-auto text-[var(--cc-text-muted)]">
          {schedule.isLoading ? "Loading schedule…" : "Central time"}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Refresh calendar"
          disabled={refreshing}
          onClick={refresh}
          className="size-8"
        >
          <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
        </Button>
      </div>
      {feed && (
        <CalendarFeedSettingsCard
          portal="faculty"
          description="Subscribe to CourseCollab meetings and office hours across your sections. eCourses previews are excluded."
          switchClass={chrome.switchChecked}
          ctaClass={cn(chrome.cta, "!text-white")}
          quietClass={chrome.outline}
        />
      )}
      {canvas && (
        <div className={cn("flex flex-wrap items-center gap-3 rounded-xl p-3 text-sm", chrome.p.softBg)}>
          <select
            aria-label="eCourses overlay"
            value={source}
            onChange={(e) => {
              setSource(e.target.value)
              setUpcomingPage(1)
            }}
            className="min-w-0 max-w-full rounded-lg border !bg-white !text-slate-900 dark:!bg-zinc-900 dark:!text-zinc-100 dark:[color-scheme:dark] px-2 py-2 text-xs"
          >
            <option value="linked">Linked sections</option>
            {choices.data?.map((c) => (
              <option key={c.canvasCourseId} value={c.canvasCourseId}>
                Preview · {c.termName} · {c.name}
              </option>
            ))}
          </select>
          <span role="status" className="text-xs">
            {overlay.isError
              ? "Cannot refresh eCourses."
              : overlay.isPending
                ? "Loading eCourses…"
                : overlay.data?.linkedCount === 0
                  ? "No linked sections in this view."
                  : (overlay.data?.events.length ?? 0) + " items through next month · Read only"}
          </span>
          {choices.isError && <span>Check your eCourses connection.</span>}
          {(overlay.isError || choices.isError) && (
            <Button variant="outline" size="sm" onClick={refresh}>
              Retry eCourses
            </Button>
          )}
        </div>
      )}
      {(schedule.isError || !!schedule.data?.unavailableCount) && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border p-3 text-sm">
          {schedule.isError
            ? "Couldn’t refresh your schedule."
            : schedule.data?.unavailableCount + " sections unavailable."}
          <Button size="sm" variant="outline" onClick={() => void schedule.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {primaryAdjustment ? (
        <div
          className={cn(
            "flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between",
            chrome.p.softBg,
            "rounded-xl",
          )}
        >
          <p className="text-sm text-[var(--cc-text)]">
            Schedule adjustment is open
            {primaryAdjustment.sessionCode || primaryAdjustment.courseCode
              ? ` · ${primaryAdjustment.sessionCode || primaryAdjustment.courseCode}`
              : ""}
            {primaryAdjustment.reason ? (
              <span className="text-[var(--cc-text-muted)]"> — {primaryAdjustment.reason}</span>
            ) : null}
          </p>
          <Button asChild className={cn(chrome.solid, "h-9 shrink-0 !text-white")}>
            <Link href={`/faculty/dashboard/administration/schedule-adjustment?id=${primaryAdjustment.id}`}>
              Adjust schedule
            </Link>
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(255px,30%)] lg:items-start">
        <section aria-busy={schedule.isFetching} className={cn(chrome.card, "@container min-w-0 overflow-hidden")}>
          {viewMode === "week" ? (
            <WeekBoard
              weekDays={weekDays}
              today={today}
              selectedDate={selectedDate}
              eventsForDate={eventsForDate}
              onSelectDate={setSelectedDate}
              onOpen={setViewing}
            />
          ) : (
            <MonthBoard
              days={calendarDays}
              today={today}
              selectedDate={selectedDate}
              eventsForDate={eventsForDate}
              onSelectDate={setSelectedDate}
              onOpen={setViewing}
            />
          )}
        </section>

        <section className={cn(chrome.card, "flex min-w-0 flex-col overflow-hidden")}>
          <div className="border-b border-[var(--border)] px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cc-text-muted)]">
              {isTodaySelected ? "Today" : selectedDate.toLocaleDateString(undefined, { weekday: "long" })}
            </p>
            <h3 className="text-sm font-semibold text-[var(--cc-text)]">
              {selectedDate.toLocaleDateString(undefined, { month: "long", day: "numeric" })}
            </h3>
          </div>
          <div className="max-h-[36rem] overflow-y-auto">
            {loading ? (
              <div className="space-y-0 divide-y divide-[var(--border)]">
                <Skeleton className="h-16 rounded-none" />
                <Skeleton className="h-16 rounded-none" />
                <Skeleton className="h-16 rounded-none" />
              </div>
            ) : agendaEvents.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                <span
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl",
                    chrome.p.softBg,
                    chrome.p.iconText,
                  )}
                >
                  <CalendarDays className="h-4 w-4" />
                </span>
                <p className="text-sm text-[var(--cc-text-muted)]">
                  {schedule.isError ? "Schedule unavailable." : "No events on this day."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {agendaEvents.map((event) => (
                  <AgendaRow key={event.id} event={event} onOpen={setViewing} />
                ))}
              </div>
            )}
            {isTodaySelected && upcoming.length > 0 ? (
              <div className="border-t border-[var(--border)]">
                <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cc-text-muted)]">
                    After today
                  </p>
                  <p className="text-[11px] tabular-nums text-[var(--cc-text-muted)]">
                    {upcomingStart}–{upcomingEnd} of {upcoming.length}
                  </p>
                </div>
                {upcomingGroups.map((group) => (
                  <div key={group.key}>
                    <p className="px-4 pt-2 text-xs font-medium text-[var(--cc-text-muted)]">
                      {group.date.toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <div className="divide-y divide-[var(--border)]">
                      {group.items.map((event) => (
                        <AgendaRow key={event.id} event={event} compact onOpen={setViewing} />
                      ))}
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-2.5">
                  <Button
                    type="button"
                    className={cn(chrome.quiet, "h-8 gap-1 px-2.5")}
                    disabled={upcomingPageClamped <= 1}
                    onClick={() => setUpcomingPage((page) => Math.max(1, page - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <p className="text-xs tabular-nums text-[var(--cc-text-muted)]">
                    {upcomingPageClamped} / {upcomingPageCount}
                  </p>
                  <Button
                    type="button"
                    className={cn(chrome.quiet, "h-8 gap-1 px-2.5")}
                    disabled={upcomingPageClamped >= upcomingPageCount}
                    onClick={() => setUpcomingPage((page) => Math.min(upcomingPageCount, page + 1))}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <EventDialog event={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}

function MonthBoard({
  days,
  today,
  selectedDate,
  eventsForDate,
  onSelectDate,
  onOpen,
}: {
  days: { date: Date; isCurrentMonth: boolean }[]
  today: Date
  selectedDate: Date
  eventsForDate: (date: Date) => InstructorCalendarEvent[]
  onSelectDate: (date: Date) => void
  onOpen: (event: InstructorCalendarEvent) => void
}) {
  return (
    <>
      <div className="grid grid-cols-7 border-b border-[var(--border)]">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--cc-text-muted)]"
          >
            <span className="sm:hidden">{day.slice(0, 1)}</span>
            <span className="hidden sm:inline">{day}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, index) => {
          const dayEvents = eventsForDate(day.date)
          const isTodayDate = sameDay(day.date, today)
          const isSelected = sameDay(day.date, selectedDate)
          return (
            <div
              key={index}
              className={cn(
                "relative min-w-0 min-h-12 border-b border-r border-[var(--border)] p-1 text-left transition-colors @md:min-h-[5rem] @md:p-1.5",
                "hover:bg-muted/40 [&:nth-child(7n)]:border-r-0",
                !day.isCurrentMonth && "bg-[var(--muted)]/25",
                isSelected && "bg-[var(--cc-accent-soft)] ring-1 ring-inset ring-[var(--cc-accent)]",
              )}
            >
              <button
                type="button"
                className="static block w-full before:absolute before:inset-0 focus-visible:before:ring-2"
                aria-label={
                  day.date.toDateString() +
                  ", " +
                  dayEvents.length +
                  (dayEvents.length === 1 ? " event" : " events")
                }
                aria-pressed={isSelected}
                onClick={() => onSelectDate(day.date)}
              >
                <span className="pointer-events-none mb-1 flex items-center justify-center @md:justify-end">
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums sm:size-7 sm:text-sm",
                      isTodayDate && "bg-[var(--cc-accent)] !text-white",
                      !isTodayDate && day.isCurrentMonth && "text-[var(--cc-text)]",
                      !isTodayDate && !day.isCurrentMonth && "text-[var(--cc-text-muted)]",
                    )}
                  >
                    {day.date.getDate()}
                  </span>
                </span>
              </button>
              {dayEvents.length > 0 && (
                <div className="pointer-events-none flex justify-center gap-0.5 @md:hidden">
                  {dayEvents.slice(0, 3).map((e) => (
                    <span key={e.id} className="size-1 rounded-full bg-[var(--cc-accent)]" />
                  ))}
                </div>
              )}
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map((event) => {
                  const stripe = portalListStripe(typeIndex(event), chrome.theme.family)
                  return (
                    <button
                      key={event.id}
                      type="button"
                      aria-label={[instructorEventCourseLabel(event), cleanTitle(event), timeLabel(event)].join(
                        " ",
                      )}
                      title={[instructorEventCourseLabel(event), cleanTitle(event), timeLabel(event)].join(" · ")}
                      onClick={() => {
                        onSelectDate(day.date)
                        onOpen(event)
                      }}
                      className={cn(
                        "relative hidden @md:flex w-full min-w-0 items-center gap-1 truncate rounded-md px-1 py-0.5 text-[10px] font-medium leading-tight sm:text-[11px]",
                        stripe.iconBg,
                        stripe.iconText,
                      )}
                    >
                      <span className="shrink-0 tabular-nums">
                        {event.allDay ? "All day" : formatTime(event.startTime)}
                      </span>
                      <span className="hidden @3xl:block truncate">{shortLabel(event)}</span>
                    </button>
                  )
                })}
                {dayEvents.length > 3 ? (
                  <span className="hidden @md:block px-1 text-[10px] text-[var(--cc-text-muted)]">
                    +{dayEvents.length - 3}
                  </span>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function WeekBoard({
  weekDays,
  today,
  selectedDate,
  eventsForDate,
  onSelectDate,
  onOpen,
}: {
  weekDays: Date[]
  today: Date
  selectedDate: Date
  eventsForDate: (date: Date) => InstructorCalendarEvent[]
  onSelectDate: (date: Date) => void
  onOpen: (event: InstructorCalendarEvent) => void
}) {
  return (
    <div className="overflow-x-auto">
      <div className="grid grid-cols-1 @lg:grid-cols-7">
        {weekDays.map((date, index) => {
          const dayEvents = eventsForDate(date)
          const isTodayDate = sameDay(date, today)
          const isSelected = sameDay(date, selectedDate)
          return (
            <div
              key={index}
              className={cn(
                "min-w-0 @lg:min-h-[22rem] border-b border-r border-[var(--border)] [&:nth-child(7n)]:border-r-0",
                isSelected && "bg-[var(--cc-accent-soft)]/40",
              )}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectDate(date)}
                className="flex w-full @lg:flex-col items-center gap-1 border-b border-[var(--border)] px-1 py-2 hover:bg-muted/40"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cc-text-muted)]">
                  {WEEKDAYS[date.getDay()]}
                </span>
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                    isTodayDate && "bg-[var(--cc-accent)] !text-white",
                    !isTodayDate && "text-[var(--cc-text)]",
                  )}
                >
                  {date.getDate()}
                </span>
              </button>
              <div className="space-y-1 p-1">
                {dayEvents.map((event) => {
                  const stripe = portalListStripe(typeIndex(event), chrome.theme.family)
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => {
                        onSelectDate(date)
                        onOpen(event)
                      }}
                      className={cn("w-full rounded-lg px-1.5 py-1.5 text-left", stripe.iconBg)}
                    >
                      <p className={cn("text-[10px] font-semibold tabular-nums", stripe.iconText)}>
                        {event.allDay ? "All day" : formatTime(event.startTime)}
                      </p>
                      <p className={cn("truncate text-xs font-medium", stripe.iconText)}>{shortLabel(event)}</p>
                      <p className={cn("truncate text-[10px]", stripe.iconText)}>
                        {instructorEventCourseLabel(event)}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AgendaRow({
  event,
  compact = false,
  onOpen,
}: {
  event: InstructorCalendarEvent
  compact?: boolean
  onOpen: (event: InstructorCalendarEvent) => void
}) {
  const stripe = portalListStripe(typeIndex(event), chrome.theme.family)
  return (
    <button
      type="button"
      onClick={() => onOpen(event)}
      className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-muted/40"
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl",
          stripe.iconBg,
          stripe.iconText,
        )}
      >
        <EventIcon event={event} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium text-[var(--cc-text)]">{cleanTitle(event)}</span>
          {event.pendingScheduleChange ? (
            <span
              className={cn(
                "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                chrome.p.softBg,
                chrome.p.iconText,
              )}
            >
              Pending
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 block break-words text-xs text-[var(--cc-text-muted)]">
          {instructorEventCourseLabel(event) ? `${instructorEventCourseLabel(event)} · ` : ""}
          {cleanTitle(event) !== kindLabel(event) ? kindLabel(event) + " · " : null}
          {timeLabel(event)}
          {!compact && event.location ? ` · ${event.location}` : ""}
        </span>
      </span>
    </button>
  )
}

function EventDialog({ event, onClose }: { event: InstructorCalendarEvent | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(event)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{event ? cleanTitle(event) : "Event"}</DialogTitle>
          <DialogDescription>
            {event
              ? [instructorEventCourseLabel(event), kindLabel(event)].filter(Boolean).join(" · ")
              : "Calendar event"}
          </DialogDescription>
        </DialogHeader>
        {event ? (
          <div className="space-y-3 text-sm">
            <p className="flex items-center gap-2 text-[var(--cc-text)]">
              <Clock className="h-4 w-4 text-[var(--cc-text-muted)]" />
              {parseWallClock(event.startTime).toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
              {" · "}
              {timeLabel(event)}
            </p>
            {event.location ? (
              <p className="flex items-center gap-2 text-[var(--cc-text)]">
                <MapPin className="h-4 w-4 text-[var(--cc-text-muted)]" />
                {event.location}
              </p>
            ) : null}
            {event.studentName ? <p className="text-[var(--cc-text)]">Student: {event.studentName}</p> : null}
            {event.topic && event.eventType === "booked_office_hours" ? (
              <p className="text-[var(--cc-text-muted)]">{event.topic}</p>
            ) : null}
            {event.pendingScheduleChange ? (
              <p className={cn("rounded-lg px-3 py-2 text-xs", chrome.p.softBg, chrome.p.iconText)}>
                A schedule adjustment is in progress. This meeting time may change.
              </p>
            ) : null}
            {event.href && isCanvas(event) ? (
              <Button asChild className={chrome.solid}>
                <a href={event.href} target="_blank" rel="noopener noreferrer">
                  Open in eCourses
                </a>
              </Button>
            ) : event.href ? (
              <Button asChild className={cn(chrome.solid, "!text-white")}>
                <Link href={event.href}>
                  {event.eventType === "class_meeting" ? "Open schedule adjustment" : "Open office hours"}
                </Link>
              </Button>
            ) : null}
            {event.eventType === "class_meeting" ? (
              <Button asChild variant="outline" className={cn(chrome.outline, "w-full")}>
                <Link href="/faculty/dashboard/administration/course-settings">Calendar alerts</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
