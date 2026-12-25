"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  MapPin,
  CheckCircle,
  Circle,
  Trash2,
  Edit,
  Bell,
  Sparkles,
  Target,
  Brain,
  Loader2,
  AlertCircle,
  TrendingUp,
  Zap,
  GraduationCap,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Switch } from "@/components/ui/switch"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { calendarQueries } from "@/lib/data/student-calendar"
import { scopeToken, useClientScope } from "@/lib/data/scope"
import { centralDateISO, centralTime24, scheduleInstant, ensureUtcDate, CENTRAL_TIMEZONE } from "@/lib/timezone"
import { studentApiFetch } from "@/lib/auth"
import { PORTAL_CTA, PORTAL_OUTLINE_BTN } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"
import { CalendarFeedSettingsCard } from "@/components/calendar/CalendarFeedSettingsCard"
import { SyllabusAddToCalendarMenu } from "@/components/syllabus/SyllabusAddToCalendarMenu"
import { importSyllabusDeadlinesToCalendar } from "@/lib/calendar/import-syllabus-deadlines-client"
import type {
  ParsedClassSchedule,
  SyllabusCalendarContext,
} from "@/lib/syllabus/calendar-export"

interface CalendarEvent {
  related_type?: string | null
  id: number
  title: string
  description?: string
  event_type: string
  start_time: string
  end_time?: string
  all_day: boolean
  location?: string
  color: string
  is_completed: boolean
  reminder_minutes: number
  isClassMeeting?: boolean
  scheduleLocked?: boolean
}

interface StudyGoal {
  id: number
  title: string
  description?: string
  target_date: string
  is_completed: boolean
  progress: number
  priority: string
}

interface StudentCalendarProps {
  studentId: string
  embedInDashboard?: boolean
}

const EVENT_CONFIG = {
  study_session: {
    color: "var(--cc-accent)",
    icon: Clock,
    label: "Study session",
  },
  quiz: {
    color: "var(--cc-warning)",
    icon: Edit,
    label: "Quiz",
  },
  exam: {
    color: "var(--cc-danger)",
    icon: AlertCircle,
    label: "Exam",
  },
  assignment: {
    color: "var(--cc-warning)",
    icon: Edit,
    label: "Assignment",
  },
  office_hours: {
    color: "var(--cc-success)",
    icon: MapPin,
    label: "Office hours",
  },
  group_study: {
    color: "var(--cc-accent)",
    icon: Brain,
    label: "Group study",
  },
  ai_reminder: {
    color: "var(--cc-accent)",
    icon: Bell,
    label: "Reminder",
  },
  class_meeting: {
    color: "var(--cc-accent)",
    icon: GraduationCap,
    label: "Class",
  },
}

const THEMED_EVENT_ROW =
  "rounded-lg border border-[var(--border)] bg-[var(--muted)]/40 hover:bg-[var(--cc-accent-soft)]/50 transition-colors cursor-pointer"
const THEMED_EVENT_PILL =
  "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]"
const THEMED_EVENT_ICON_WRAP = "p-1.5 rounded-lg shrink-0 bg-[var(--cc-accent-soft)]"
const THEMED_EVENT_ICON = "w-4 h-4 text-[var(--cc-accent-dark)]"
const THEMED_EVENT_TYPE_BADGE =
  "text-xs font-medium border-[var(--cc-accent-border)] text-[var(--cc-accent-dark)] bg-[var(--cc-accent-soft)]"

function isClassMeetingEvent(event: CalendarEvent): boolean {
  return event.isClassMeeting === true || event.event_type === "class_meeting"
}

function isScheduleLockedEvent(event: CalendarEvent): boolean {
  return isClassMeetingEvent(event) || event.scheduleLocked === true
}

const courseDate = new Intl.DateTimeFormat("en-CA", { timeZone: CENTRAL_TIMEZONE, year:"numeric", month:"2-digit",day:"2-digit" })
const dayKey = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-")
const centralToday = () => new Date(centralDateISO(Date.now())+"T12:00")
const inputTime = (date: Date | string) => centralDateISO(date)+"T"+centralTime24(date)

export function StudentCalendar({ studentId, embedInDashboard = false }: StudentCalendarProps) {
  const { toast } = useToast()
  const [currentDate, setCurrentDate] = useState(centralToday)
  const [selected, setSelected] = useState("")
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [planning, setPlanning] = useState(false)
  const [examDate, setExamDate] = useState("")
  const [hours, setHours] = useState(2)
  const [showEventDialog, setShowEventDialog] = useState(false)
  const [showGoalDialog, setShowGoalDialog] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [generatingPlan, setGeneratingPlan] = useState(false)
  const [importingSyllabusDeadlines, setImportingSyllabusDeadlines] = useState(false)
  const scope = scopeToken(useClientScope())
  const client = useQueryClient()
  const month = dayKey(currentDate).slice(0,7)
  const queries = useMemo(() => calendarQueries(scope,studentId,month), [scope,studentId,month])
  const { base, from, to } = queries
  const eventsQuery = useQuery(queries.events)
  const classes = useQuery(queries.classes)
  const goals = useQuery(queries.goals)
  const loading = eventsQuery.isPending && classes.isPending
  const partial = eventsQuery.isPending || classes.isPending
  const hasError = eventsQuery.isError || classes.isError || goals.isError
  const fetchEvents = () => client.invalidateQueries({queryKey:[...base,"events"]})
  // Apply confirmed rows immediately. Other cached months may overlap this range.
  const syncEvent = async (id: number, event?: CalendarEvent) => syncEvents([id],event ? [event] : [])
  const syncEvents = async (ids: number[], events: CalendarEvent[]) => {
    const key = queries.events.queryKey
    await client.cancelQueries({queryKey:key})
    client.setQueryData(key, (old: {events: CalendarEvent[]} | undefined) => {
      if (!old) return old
      const replaced = new Set(ids.map(String))
      const rows = old.events.filter(row => !replaced.has(String(row.id)))
      for (const event of events) {
        const date = centralDateISO(event.start_time)
        if (date >= from && date <= to) rows.push(event)
      }
      return {...old,events:rows}
    })
    void client.invalidateQueries({
      queryKey:[...base,"events"],
      predicate: query => query.queryKey[3] !== key[3] || !query.state.data,
    })
  }
  const syncGoal = async (goal: StudyGoal) => {
    const key = queries.goals.queryKey
    await client.cancelQueries({queryKey:key})
    client.setQueryData(key, (old: {goals: StudyGoal[]} | undefined) =>
      old && {...old, goals:[goal,...old.goals.filter(row => String(row.id)!==String(goal.id))]})
    if (!client.getQueryData(key)) void client.invalidateQueries({queryKey:key})
  }
  const studyGoals: StudyGoal[] = goals.data?.goals ?? []
  const classScheduleInfo: {
    hasSchedule?: boolean
    scheduleText?: string
    location?: string
    schedule?: ParsedClassSchedule
    context?: SyllabusCalendarContext
  } = classes.data ?? {}
  const [showClassMeetingDialog, setShowClassMeetingDialog] = useState(false)
  const [viewingClassMeeting, setViewingClassMeeting] = useState<CalendarEvent | null>(null)

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    event_type: 'study_session',
    start_time: '',
    end_time: '',
    all_day: false,
    location: '',
    reminder_minutes: 30
  })

  const [goalFormData, setGoalFormData] = useState({
    title: '',
    description: '',
    target_date: '',
    priority: 'medium'
  })

  const createEvent = async () => {
    if (!formData.title.trim() || !formData.start_time) {
      toast({
        title: "Missing Information",
        description: "Please provide a title and start time",
        variant: "destructive"
      })
      return
    }

    if (saving) return
    setSaving(true)
    try {
      const start = scheduleInstant(formData.all_day ? formData.start_time.slice(0,10) : formData.start_time,"open")
      const end = scheduleInstant(formData.all_day ? (formData.end_time || formData.start_time).slice(0,10) : formData.end_time,"close")
      if (!start || (end && end <= start)) throw new Error("Choose an end after the start.")
      const response = await studentApiFetch("/api/calendar/events", {
        method: editingEvent ? "PUT" : "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify({
          studentId, ...formData, title: formData.title.trim(),
          start_time:start, end_time:end,
          ...(editingEvent && { eventId:editingEvent.id, startTime:start, endTime:end }),
          color: EVENT_CONFIG[formData.event_type as keyof typeof EVENT_CONFIG]?.color ?? "#635bff"
        })
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || "Could not save your event.")
      toast({title:editingEvent ? "Event updated" : "Event created",description:formData.title})
      setSelected(formData.start_time.slice(0,10))
      setCurrentDate(new Date(formData.start_time.slice(0,10)+"T12:00"))
      setShowEventDialog(false)
      resetForm()
      await syncEvent(data.event.id, data.event)
    } catch (error) {
      toast({title:"Event not saved",description:error instanceof Error ? error.message : "Please try again.",variant:"destructive"})
    } finally {
      setSaving(false)
    }
  }

  const toggleEventComplete = async (eventId: number, isCompleted: boolean) => {
    try {
      const result = await studentApiFetch('/api/calendar/events', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, isCompleted: !isCompleted })
      })
      const data = await result.json()
      if (!result.ok || !data.success) throw new Error()
      await syncEvent(eventId, data.event)
    } catch {
      toast({ title: "Error", description: "Failed to update event", variant: "destructive" })
    }
  }

  const deleteEvent = async (eventId: number) => {
    try {
      setSaving(true)
      const result = await studentApiFetch(`/api/calendar/events?eventId=${eventId}`, { method: 'DELETE' })
      if (!result.ok || !(await result.json()).success) throw new Error()
      setShowEventDialog(false)
      resetForm()
      toast({ title: "Event deleted" })
      await syncEvent(eventId)
    } catch {
      toast({ title: "Error", description: "Failed to delete event", variant: "destructive" })
    } finally { setSaving(false) }
  }

  const importSyllabusDeadlines = async () => {
    setImportingSyllabusDeadlines(true)
    try {
      const result = await importSyllabusDeadlinesToCalendar({
        studentId,
        importAll: true,
      })
      if (!result.success) {
        toast({
          title: "Import failed",
          description: result.error || "Could not import syllabus due dates.",
          variant: "destructive",
        })
        return
      }
      toast({
        title: result.imported ? "Syllabus due dates added" : "Already up to date",
        description: result.message,
      })
      if (result.imported) fetchEvents()
    } catch {
      toast({title:"Could not import syllabus dates", variant:"destructive"})
    } finally {
      setImportingSyllabusDeadlines(false)
    }
  }

  const openStudyPlanner = () => {
    setPlanning(true)
    // Compile the local POST handler while choosing a date, without running it.
    if (process.env.NODE_ENV === "development") {
      void fetch("/api/calendar/study-plan", {method:"OPTIONS",credentials:"omit"}).catch(() => undefined)
    }
  }

  const generateStudyPlan = async () => {
    if (generatingPlan || examDate <= centralDateISO(Date.now())) return
    setGeneratingPlan(true)
    try {
      const response = await studentApiFetch('/api/calendar/study-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          examDate,
          availableHoursPerDay: hours
        })
      })

      const data = await response.json()

      if (data.success) {
        setPlanning(false)
        toast({
          title: "Study plan created",
          description: `${data.eventsCreated} study session${data.eventsCreated === 1 ? "" : "s"} added to your calendar`
        })
        const added: CalendarEvent[] = data.events
        if (Array.isArray(added) && added.length) {
          await syncEvents(added.map(event=>event.id),added)
          const day = centralDateISO(added[0].start_time)
          setSelected(day)
          setCurrentDate(new Date(day+"T12:00"))
        } else {
          void fetchEvents()
        }
      } else {
        toast({
          title: "Plan not created",
          description: data.error || "Please try again.",
          variant: "destructive"
        })
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to generate study plan",
        variant: "destructive"
      })
    } finally {
      setGeneratingPlan(false)
    }
  }

  const createGoal = async () => {
    if (!goalFormData.title.trim()) {
      toast({ title: "Missing Information", description: "Please provide a goal title", variant: "destructive" })
      return
    }

    try {
      setSaving(true)
      const response = await studentApiFetch('/api/calendar/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, ...goalFormData, goalType: 'custom', targetDate: goalFormData.target_date })
      })

      const data = await response.json()

      if (data.success) {
        toast({ title: "🎯 Goal Created!", description: goalFormData.title })
        setShowGoalDialog(false)
        setGoalFormData({ title: '', description: '', target_date: '', priority: 'medium' })
        await syncGoal(data.goal)
      } else throw new Error()
    } catch {
      toast({ title: "Error", description: "Failed to create goal", variant: "destructive" })
    } finally { setSaving(false) }
  }

  const toggleGoalComplete = async (goalId: number, isCompleted: boolean) => {
    try {
      const result = await studentApiFetch('/api/calendar/goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goalId, isCompleted: !isCompleted, progress: !isCompleted ? 100 : 0 })
      })
      const data = await result.json()
      if (!result.ok || !data.success) throw new Error()
      await syncGoal(data.goal)
    } catch {
      toast({ title: "Error", description: "Failed to update goal", variant: "destructive" })
    }
  }

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      event_type: 'study_session',
      start_time: '',
      end_time: '',
      all_day: false,
      location: '',
      reminder_minutes: 30
    })
    setConfirmDelete(false)
    setEditingEvent(null)
  }

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()

    const days = []
    
    const prevMonthLastDay = new Date(year, month, 0).getDate()
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      days.push({ date: new Date(year, month - 1, prevMonthLastDay - i), isCurrentMonth: false })
    }

    for (let day = 1; day <= daysInMonth; day++) {
      days.push({ date: new Date(year, month, day), isCurrentMonth: true })
    }

    const remainingDays = 42 - days.length
    for (let day = 1; day <= remainingDays; day++) {
      days.push({ date: new Date(year, month + 1, day), isCurrentMonth: false })
    }

    return days
  }

  const calendarDays = getDaysInMonth(currentDate)
  const monthNames = ["January", "February", "March", "April", "May", "June",
                      "July", "August", "September", "October", "November", "December"]
  const todayKey = centralDateISO(Date.now())
  const isToday = (date: Date) => centralDateISO(date) === todayKey
  const {allEvents,byDay} = useMemo(() => {
    // Recurring meetings use Central wall clocks. Bookings already include an offset.
    const meeting = (e: CalendarEvent): CalendarEvent => ({
      ...e, scheduleLocked:true,
      start_time: scheduleInstant(e.start_time,"open")!,
      end_time: scheduleInstant(e.end_time,"close") ?? undefined,
    })
    const allEvents: CalendarEvent[] = [
      ...(eventsQuery.data?.events ?? []).filter((e: CalendarEvent) => e.event_type !== "class_meeting" && e.related_type !== "class_meeting"),
      ...(classes.data?.events ?? []).map((e: CalendarEvent) => meeting({...e,isClassMeeting:true})),
      ...(classes.data?.officeHoursEvents ?? []).map((e: CalendarEvent) => meeting(e)),
    ].sort((a,b) => +ensureUtcDate(a.start_time) - +ensureUtcDate(b.start_time))
    const byDay = new Map<string, CalendarEvent[]>()
    for (const event of allEvents) {
      const parts = courseDate.formatToParts(ensureUtcDate(event.start_time))
      const key = ["year","month","day"].map(type => parts.find(part => part.type === type)?.value).join("-")
      if (!byDay.has(key)) byDay.set(key,[])
      byDay.get(key)!.push(event)
    }
    return {allEvents,byDay}
  },[eventsQuery.data,classes.data])
  const getEventsForDate = (date: Date) => byDay.get(dayKey(date)) ?? []
  const todayEvents = (byDay.get(todayKey) ?? []).filter(e => !e.is_completed)
  const upcomingEvents = useMemo(() => [...byDay].filter(([date]) => date > todayKey).flatMap(([,rows]) => rows.filter(e => !e.is_completed)),[byDay,todayKey])
  const agendaKey = selected || (todayKey.startsWith(from.slice(0,7)) ? todayKey : from)
  const agendaEvents = byDay.get(agendaKey) ?? []
  const afterDay = [...byDay].filter(([key]) => key > agendaKey).flatMap(([,rows]) => rows).slice(0,5)
  const activeGoals = studyGoals.filter(g => !g.is_completed)
  const completedToday = (byDay.get(todayKey) ?? []).filter(e => e.is_completed).length
  const totalEvents = allEvents.filter(e => !e.is_completed).length

  const openEventEditor = (event: CalendarEvent) => {
    if (isScheduleLockedEvent(event)) {
      setViewingClassMeeting(event)
      setShowClassMeetingDialog(true)
      return
    }
    setEditingEvent(event)
    setFormData({
      title: event.title,
      description: event.description || "",
      event_type: event.event_type,
      start_time: inputTime(event.start_time),
      end_time: event.end_time ? inputTime(event.end_time) : "",
      all_day: event.all_day,
      location: event.location || "",
      reminder_minutes: event.reminder_minutes,
    })
    setShowEventDialog(true)
  }

  const monthLabel = `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`

  const renderCalendarGrid = (compact = false) => {
    if (loading) {
      return (
        <div role="status" className="grid min-h-[320px] grid-cols-7 gap-1">
          <span className="sr-only">Loading calendar</span>
          {Array.from({ length: 35 }, (_, i) => (
            <span key={i} className="rounded-lg bg-[var(--muted)] motion-safe:animate-pulse" />
          ))}
        </div>
      )
    }
    return (
      <>
        <div className="mb-2 grid grid-cols-7 gap-1">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div key={day} className="text-center text-[10px] font-medium uppercase tracking-wide text-[var(--cc-text-muted)]">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((day, index) => {
            const dayEvents = getEventsForDate(day.date)
            const isTodayDate = dayKey(day.date) === todayKey
            return (
              <button
                key={index}
                type="button"
                disabled={!day.isCurrentMonth}
                aria-label={dayKey(day.date)+" · "+dayEvents.length+" events"}
                aria-pressed={dayKey(day.date) === agendaKey}
                onClick={() => setSelected(dayKey(day.date))}
                className={cn(
                  "min-h-[52px] rounded-lg p-1 text-left transition-colors sm:min-h-[58px] sm:p-1.5",
                  !day.isCurrentMonth && "cursor-default opacity-35",
                  dayKey(day.date) === agendaKey
                    ? "bg-[var(--cc-accent-soft)] ring-1 ring-[var(--cc-accent-border)]"
                    : "hover:bg-[var(--muted)]/80",
                )}
              >
                <div
                  className={cn(
                    "mb-0.5 flex items-center justify-center text-xs font-semibold sm:text-sm",
                    isTodayDate ? "text-[var(--cc-accent)]" : "text-[var(--cc-text)]",
                  )}
                >
                  {day.date.getDate()}
                </div>
                <div className="flex flex-wrap justify-center gap-0.5">
                  {dayEvents.slice(0, compact ? 3 : 4).map((event) => {
                    const tone =
                      EVENT_CONFIG[event.event_type as keyof typeof EVENT_CONFIG]?.color ??
                      "var(--cc-accent)"
                    return (
                      <span
                        key={event.id}
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: tone }}
                        title={event.title}
                      />
                    )
                  })}
                  {dayEvents.length > (compact ? 3 : 4) && (
                    <span className="text-[9px] font-medium text-[var(--cc-text-muted)]">
                      +{dayEvents.length - (compact ? 3 : 4)}
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </>
    )
  }

  const renderAgendaItem = (event: CalendarEvent) => {
    const config = EVENT_CONFIG[event.event_type as keyof typeof EVENT_CONFIG]
    const IconComponent = config?.icon || Clock
    const start = ensureUtcDate(event.start_time)
    const isTodayEvent = isToday(start)
    return (
      <div className="flex items-center border-b border-[var(--border)]" key={event.event_type+":"+event.id}>
        {!isScheduleLockedEvent(event) && <button className="grid size-11 shrink-0 place-items-center" aria-label={(event.is_completed ? "Reopen " : "Complete ")+event.title} onClick={()=>void toggleEventComplete(event.id,event.is_completed)}>{event.is_completed ? <CheckCircle className="size-5 text-teal-500" /> : <Circle className="size-5" />}</button>}
      <button
        type="button"
        onClick={() => openEventEditor(event)}
        className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left hover:bg-[var(--muted)]/40"
      >
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: "color-mix(in srgb, var(--cc-accent-soft) 80%, transparent)",
            color: config?.color ?? "var(--cc-accent)",
          }}
        >
          <IconComponent className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[var(--cc-text)]">{event.title}</p>
          <p className="mt-0.5 text-xs text-[var(--cc-text-muted)]">
            {config?.label ?? "Event"}
            {" · "}
            {isTodayEvent ? "Today" : start.toLocaleDateString("en-US", { timeZone: CENTRAL_TIMEZONE, weekday: "short", month: "short", day: "numeric" })}
            {" · "}
            {event.all_day ? "All day" : start.toLocaleTimeString("en-US", { timeZone: CENTRAL_TIMEZONE, hour: "numeric", minute: "2-digit" })}
          </p>
        </div>
      </button></div>
    )
  }

  return (
    <div className={cn(embedInDashboard ? "min-w-0 space-y-4 rounded-2xl bg-[var(--card)] p-3 sm:p-5" : "space-y-6 sm:space-y-8")}>
      {embedInDashboard ? (
        <>
          <header className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#191b39] p-4 text-white sm:p-6">
            <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10"><CalendarIcon className="size-6 text-teal-200" /></div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Calendar</h1>
                <p className="mt-1 text-sm text-slate-300">Central Time{!partial && !hasError && todayKey >= from && todayKey <= to ? ` · ${todayEvents.length} today` : ""}</p>
              </div>
            </div>
            <Button className="h-11 grow rounded-xl sm:grow-0 bg-indigo-600 text-white hover:bg-indigo-500" onClick={() => {
              setFormData({...formData,start_time:agendaKey===todayKey ? inputTime(new Date()) : agendaKey+"T14:00"})
              setShowEventDialog(true)
            }}><Plus className="size-4"/> Add event</Button>
          </header>
          <div className="flex flex-wrap gap-2 [&>button]:inline-flex [&>button]:min-h-11 [&>button]:items-center [&>button]:justify-center [&>button]:gap-2 [&>button]:rounded-xl [&>button]:border [&>button]:border-[var(--border)] [&>button]:bg-[var(--card)] [&>button]:px-3 [&>button]:text-sm [&>button]:font-medium">
            <button onClick={() => setShowGoalDialog(true)}><Target className="size-4 text-teal-600 dark:text-teal-300"/>New goal</button>
            <button onClick={openStudyPlanner}><Brain className="size-4 text-[var(--cc-accent)]"/>Study plan</button>
            <button disabled={importingSyllabusDeadlines} onClick={() => void importSyllabusDeadlines()}><GraduationCap className="size-4"/>{importingSyllabusDeadlines ? "Importing…" : "Import syllabus dates"}</button>
          </div>
          {hasError && <div role="alert" className="rounded-xl bg-[var(--muted)] p-3 text-sm">Some calendar data is unavailable. <button className="font-semibold underline" onClick={() => void client.invalidateQueries({queryKey:base})}>Retry</button></div>}
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)] xl:items-stretch">
            <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
                <h3 className="text-sm font-semibold text-[var(--cc-text)]">{monthLabel}</h3>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label="Previous month" onClick={() => { setSelected(""); setCurrentDate(p => new Date(p.getFullYear(), p.getMonth() - 1)) }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-10 px-2 text-xs"
                    onClick={() => {setSelected(""); setCurrentDate(centralToday())}}
                  >
                    Today
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label="Next month" onClick={() => { setSelected(""); setCurrentDate(p => new Date(p.getFullYear(), p.getMonth() + 1)) }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="p-3 sm:p-4">{renderCalendarGrid(true)}</div>
            </section>

            <section className="flex min-h-[360px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              <div className="border-b border-[var(--border)] px-4 py-3">
                <h3 className="text-base font-semibold" aria-live="polite">{new Date(agendaKey+"T12:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</h3>
                <p className="text-xs text-[var(--cc-text-muted)]">Select a day to see its events</p>
              </div>
              <div className="max-h-[26rem] flex-1 overflow-y-auto">
                {partial && !loading && <p role="status" className="px-4 py-2 text-xs text-[var(--cc-text-muted)]">{classes.isPending ? "Loading class schedule…" : "Loading personal events…"}</p>}
                {partial && !agendaEvents.length ? <div className="m-4 h-24 rounded-xl bg-[var(--muted)] motion-safe:animate-pulse" /> :
                  agendaEvents.length ? agendaEvents.map(renderAgendaItem) :
                  <p className="px-4 py-5 text-sm text-[var(--cc-text-muted)]">{hasError ? "Schedule incomplete" : "Nothing scheduled for this day."}</p>}
                {!loading && afterDay.length > 0 && <>
                  <p className="bg-[var(--muted)]/50 px-4 py-2 text-xs font-semibold">After this day</p>
                  {afterDay.map(renderAgendaItem)}
                </>}
                <div className="border-t border-[var(--border)] px-4 py-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cc-text-muted)]">
                      Goals
                    </p>
                    <button
                      type="button"
                      className="text-xs font-medium text-[var(--cc-accent)]"
                      onClick={() => setShowGoalDialog(true)}
                    >
                      Add
                    </button>
                  </div>
                  {activeGoals.length === 0 ? (
                    <p className="text-sm text-[var(--cc-text-muted)]">{goals.isPending ? "Loading goals…" : goals.isError ? "Goals unavailable" : "No active goals."}</p>
                  ) : (
                    <ul className="space-y-2">
                      {activeGoals.map((goal) => (
                        <li key={goal.id} className="flex items-center gap-2 text-sm">
                          <button
                            type="button"
                            aria-label={"Complete "+goal.title} className="grid size-10 shrink-0 place-items-center"
                            onClick={() => toggleGoalComplete(goal.id, goal.is_completed)}
                          >
                            <Circle className="h-4 w-4 text-[var(--cc-accent)]" />
                          </button>
                          <span className="line-clamp-2 text-[var(--cc-text)]">{goal.title}{goal.target_date && <small className="block">{String(goal.target_date).slice(0,10)}</small>}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </div>
        </>
      ) : (
      <>
      {/* Legacy layout (non dashboard-v2 embed) */}
      <div className="space-y-6">
        {/* Quick Stats */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm text-[var(--cc-text-muted)] mb-1">Today</p>
                <p className="text-2xl sm:text-3xl font-bold text-[var(--cc-accent-dark)] tabular-nums">{todayEvents.length}</p>
              </div>
              <Clock className="w-8 h-8 text-[var(--cc-accent-dark)] shrink-0" />
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm text-[var(--cc-text-muted)] mb-1">Upcoming</p>
                <p className="text-2xl sm:text-3xl font-bold text-[var(--cc-accent-dark)] tabular-nums">{upcomingEvents.length}</p>
              </div>
              <Bell className="w-8 h-8 text-[var(--cc-accent-dark)] shrink-0" />
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm text-[var(--cc-text-muted)] mb-1">Completed</p>
                <p className="text-2xl sm:text-3xl font-bold text-[var(--cc-accent-dark)] tabular-nums">{completedToday}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-[var(--cc-accent-dark)] shrink-0" />
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm text-[var(--cc-text-muted)] mb-1">Goals</p>
                <p className="text-2xl sm:text-3xl font-bold text-[var(--cc-accent-dark)] tabular-nums">{activeGoals.length}</p>
              </div>
              <Target className="w-8 h-8 text-[var(--cc-accent-dark)] shrink-0" />
            </div>
          </div>
        </motion.div>

        {/* Main Content */}
        <div className="grid lg:grid-cols-3 gap-4 sm:gap-5 md:gap-6">
          {/* Calendar - Enhanced Design */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2"
          >
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden min-h-[480px] sm:min-h-[600px] lg:h-[780px] max-h-[calc(100dvh-10rem)] flex flex-col">
              <div className="sticky top-0 z-10 bg-[var(--cc-accent)] text-white p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-xl">
                      <CalendarIcon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl sm:text-2xl font-bold">
                        {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                      </h3>
                      <p className="text-sm text-white mt-0.5">{totalEvents} active events</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1))}
                      className="text-white hover:bg-white/20 rounded-xl"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {setSelected(""); setCurrentDate(centralToday())}}
                      className="text-white hover:bg-white/20 px-4 rounded-xl"
                    >
                      Today
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1))}
                      className="text-white hover:bg-white/20 rounded-xl"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </Button>
                    <div className="w-px h-6 bg-white/30 mx-2" />
                    <Button
                      size="sm"
                      onClick={() => {
                        setFormData({ ...formData, start_time: inputTime(new Date()) })
                        setShowEventDialog(true)
                      }}
                      className="bg-white/95 text-[var(--cc-accent-dark)] hover:bg-white rounded-xl font-semibold"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Event
                    </Button>
                  </div>
                </div>
              </div>

              {/* Scrollable Calendar Content */}
              <div className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6">
                {loading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 animate-spin text-[var(--cc-accent-dark)] mx-auto mb-3 sm:mb-4" />
                      <p className="text-xs sm:text-sm text-[var(--cc-text-muted)] break-words">Loading your calendar...</p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Day Headers */}
                    <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 sm:mb-3 sticky top-0 bg-[var(--card)]/95 py-1.5 sm:py-2 backdrop-blur-sm">
                      {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => (
                        <div key={day} className="text-center text-[10px] sm:text-xs font-bold text-[var(--cc-text-muted)] uppercase tracking-wide break-words">
                          {day.slice(0, 3)}
                        </div>
                      ))}
                    </div>

                    {/* Calendar Grid */}
                    <div className="grid grid-cols-7 gap-1 sm:gap-2">
                      {calendarDays.map((day, index) => {
                        const dayEvents = getEventsForDate(day.date)
                        const isTodayDate = dayKey(day.date) === todayKey
                        const hasEvents = dayEvents.length > 0

                        return (
                          <motion.div
                            key={index}
                            whileHover={{ scale: day.isCurrentMonth ? 1.03 : 1 }}
                            whileTap={{ scale: day.isCurrentMonth ? 0.98 : 1 }}
                            className={`
                              min-h-[60px] sm:min-h-[70px] md:min-h-[75px] p-1.5 sm:p-2 rounded-lg sm:rounded-xl border-2 cursor-pointer transition-all
                              ${isTodayDate 
                                ? 'bg-[var(--cc-accent-soft)] border-[var(--cc-accent)] ring-2 ring-[var(--cc-accent-border)]' 
                                : hasEvents
                                ? 'bg-[var(--card)] border-[var(--border)] hover:shadow-md hover:border-[var(--cc-accent-border)]'
                                : 'bg-[var(--muted)] border-[var(--border)] hover:bg-[var(--muted)]'
                              }
                              ${!day.isCurrentMonth ? 'opacity-40' : ''}
                            `}
                            onClick={() => {
                              if (day.isCurrentMonth) {
                                setFormData({
                                  ...formData,
                                  start_time: dayKey(day.date)+"T14:00"
                                })
                                setShowEventDialog(true)
                              }
                            }}
                          >
                            <div className={`
                              text-xs sm:text-sm font-bold mb-1 sm:mb-1.5 flex items-center justify-center
                              ${isTodayDate 
                                ? 'text-[var(--cc-accent-dark)]' 
                                : day.isCurrentMonth 
                                ? 'text-[var(--cc-text)]'
                                : 'text-[var(--cc-text-muted)]'
                              }
                            `}>
                              {isTodayDate && <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-[var(--cc-accent)] rounded-full mr-1 sm:mr-1.5 shrink-0" />}
                              {day.date.getDate()}
                            </div>

                            <div className="space-y-0.5 sm:space-y-1">
                              {dayEvents.slice(0, 3).map(event => (
                                  <div
                                    key={event.id}
                                    className={`text-[10px] sm:text-xs px-1 sm:px-1.5 py-0.5 sm:py-1 rounded sm:rounded-md flex items-center gap-1 sm:gap-1.5 cursor-pointer hover:scale-105 transition-transform ${THEMED_EVENT_PILL}`}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      openEventEditor(event)
                                    }}
                                  >
                                    <div className="w-0.5 h-0.5 sm:w-1 sm:h-1 rounded-full shrink-0 bg-[var(--cc-accent)]" />
                                    <span className="font-medium truncate text-[10px] sm:text-xs break-words text-[var(--cc-accent-dark)]">
                                      {event.title}
                                    </span>
                                  </div>
                              ))}
                              
                              {dayEvents.length > 3 && (
                                <div className="text-[10px] sm:text-xs text-[var(--cc-accent-dark)] font-semibold pl-0.5 sm:pl-1 break-words">
                                  +{dayEvents.length - 3} <span className="hidden sm:inline">more</span>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </motion.div>

          {/* Enhanced Sidebar */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="space-y-6"
          >
            {/* Class Schedule */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden">
              <div className="bg-[var(--cc-accent)] text-white p-5">
                <div className="flex items-center gap-2 mb-1">
                  <GraduationCap className="w-5 h-5" />
                  <h3 className="text-lg font-bold">Class Schedule</h3>
                </div>
                <p className="text-sm text-white">
                  {classScheduleInfo.hasSchedule
                    ? "Synced from your course syllabus"
                    : "No published class schedule found"}
                </p>
              </div>
              <div className="p-4 space-y-3">
                {classScheduleInfo.hasSchedule ? (
                  <>
                    <div className="rounded-xl border border-[var(--cc-accent-border)] bg-[var(--cc-accent-soft)] p-3 space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-4 h-4 text-[var(--cc-accent-dark)] mt-0.5 shrink-0" />
                        <p className="text-[var(--cc-text)] font-medium leading-snug">
                          {classScheduleInfo.scheduleText}
                        </p>
                      </div>
                      {classScheduleInfo.location && (
                        <div className="flex items-start gap-2 text-sm text-[var(--cc-text-muted)]">
                          <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                          <p>{classScheduleInfo.location}</p>
                        </div>
                      )}
                      <p className="text-xs text-[var(--cc-text-muted)]">
                        {(classes.data?.events?.length ?? 0)} class meeting{(classes.data?.events?.length ?? 0) !== 1 ? "s" : ""} shown on your calendar
                      </p>
                    </div>
                    {classScheduleInfo.schedule && classScheduleInfo.context && (
                      <SyllabusAddToCalendarMenu
                        mode="class-schedule"
                        schedule={classScheduleInfo.schedule}
                        context={classScheduleInfo.context}
                        variant="button"
                      />
                    )}
                  </>
                ) : (
                  <div className="text-center py-6">
                    <GraduationCap className="w-10 h-10 text-[var(--cc-text-muted)] mx-auto mb-2" />
                    <p className="text-sm text-[var(--cc-text-muted)]">
                      Class times appear here once your instructor publishes meeting days and times in the syllabus.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* AI Study Assistant */}
            <div className="rounded-xl overflow-hidden bg-[var(--cc-accent)] text-white shadow-sm">
              <div className="p-5 sm:p-6 space-y-4">
                <div className="text-white">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-2 bg-white/20 rounded-xl">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-bold">AI Study Assistant</h3>
                  </div>
                  <p className="text-sm text-white">Powered by GPT-4 • Personalized for you</p>
                </div>
                <div className="space-y-3">
                  <Button
                    className="w-full bg-white/95 text-[var(--cc-accent-dark)] hover:bg-white font-semibold rounded-xl"
                    onClick={openStudyPlanner}
                    disabled={generatingPlan}
                    size="lg"
                  >
                    {generatingPlan ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Brain className="w-5 h-5 mr-2" />
                        Generate Study Plan
                      </>
                    )}
                  </Button>
                  
                  <Button
                    variant="outline"
                    className="w-full bg-white/10 hover:bg-white/20 border-2 border-white/30 text-white font-semibold rounded-xl"
                    onClick={() => setShowGoalDialog(true)}
                    size="lg"
                  >
                    <Target className="w-5 h-5 mr-2" />
                    Set Study Goal
                  </Button>
                </div>
                
                <div className="pt-3 border-t border-white/20">
                  <p className="text-xs text-white text-center">
                    ✨ AI analyzes your progress to create the perfect study schedule
                  </p>
                </div>
              </div>
            </div>

            {/* Today's Schedule */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden">
              <div className="bg-[var(--cc-accent)] text-white p-5">
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="w-5 h-5" />
                  <h3 className="text-lg font-bold">Today&apos;s Schedule</h3>
                </div>
                {todayEvents.length > 0 && (
                  <p className="text-sm text-white">{todayEvents.length} event{todayEvents.length > 1 ? 's' : ''} planned</p>
                )}
              </div>
              <div className="p-4">
                {todayEvents.length === 0 ? (
                  <div className="text-center py-10">
                    <div className="w-16 h-16 bg-[var(--muted)] rounded-full flex items-center justify-center mx-auto mb-3">
                      <Clock className="w-8 h-8 text-[var(--cc-text-muted)]" />
                    </div>
                    <p className="text-sm font-medium text-[var(--cc-text)] mb-1">No events today</p>
                    <p className="text-xs text-[var(--cc-text-muted)]">Perfect time to relax or get ahead!</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[280px]">
                    <div className="space-y-2.5 pr-4">
                      <AnimatePresence>
                        {todayEvents.map((event, idx) => {
                          const config = EVENT_CONFIG[event.event_type as keyof typeof EVENT_CONFIG]
                          const IconComponent = config?.icon || Clock
                          return (
                            <motion.div
                              key={event.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              transition={{ delay: idx * 0.05 }}
                              className={`group p-3 ${THEMED_EVENT_ROW}`}
                            >
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                  <div className={THEMED_EVENT_ICON_WRAP}>
                                    <IconComponent className={THEMED_EVENT_ICON} />
                                  </div>
                                  <span className="font-semibold text-sm text-[var(--cc-text)] truncate">{event.title}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  {!isScheduleLockedEvent(event) && (
                                    <>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                        onClick={() => toggleEventComplete(event.id, event.is_completed)}
                                      >
                                        <CheckCircle className="w-4 h-4 text-[var(--cc-accent-dark)]" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                        onClick={() => deleteEvent(event.id)}
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </div>
                              
                              <div className="space-y-1 ml-9">
                                <div className="flex items-center gap-2 text-xs font-medium text-[var(--cc-accent-dark)]">
                                  <Clock className="w-3 h-3" />
                                  {new Date(event.start_time).toLocaleTimeString("en-US", { timeZone: CENTRAL_TIMEZONE, hour: '2-digit', minute: '2-digit' })}
                                  {event.end_time && ` - ${new Date(event.end_time).toLocaleTimeString("en-US", { timeZone: CENTRAL_TIMEZONE, hour: '2-digit', minute: '2-digit' })}`}
                                </div>
                                {event.location && (
                                  <div className="flex items-center gap-2 text-xs text-[var(--cc-text-muted)]">
                                    <MapPin className="w-3 h-3" />
                                    {event.location}
                                  </div>
                                )}
                                {event.description && (
                                  <p className="text-xs text-[var(--cc-text-muted)] line-clamp-2">
                                    {event.description}
                                  </p>
                                )}
                              </div>
                            </motion.div>
                          )
                        })}
                      </AnimatePresence>
                    </div>
                  </ScrollArea>
                )}
              </div>
            </div>

            {/* Study Goals */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden">
              <div className="bg-[var(--cc-accent)] text-white p-5">
                <div className="flex items-center gap-2 mb-1">
                  <Target className="w-5 h-5" />
                  <h3 className="text-lg font-bold">Study Goals</h3>
                </div>
                {activeGoals.length > 0 && (
                  <p className="text-sm text-white">{activeGoals.length} active goal{activeGoals.length > 1 ? 's' : ''}</p>
                )}
              </div>
              <div className="p-4">
                {activeGoals.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 bg-[var(--cc-accent-soft)] rounded-full flex items-center justify-center mx-auto mb-3">
                      <Target className="w-8 h-8 text-[var(--cc-accent-dark)]" />
                    </div>
                    <p className="text-sm font-medium text-[var(--cc-text)] mb-2">No active goals</p>
                    <Button
                      size="sm"
                      onClick={() => setShowGoalDialog(true)}
                      className="bg-[var(--cc-accent)] hover:bg-[var(--cc-accent-hover)] rounded-xl text-white"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Create Your First Goal
                    </Button>
                  </div>
                ) : (
                  <ScrollArea className="h-[250px]">
                    <div className="space-y-2 pr-4">
                      {activeGoals.map((goal, idx) => {
                        const priorityColors = {
                          urgent: "bg-[var(--cc-accent)]/15 text-[var(--cc-accent-dark)] border-[var(--cc-accent-border)]",
                          high: "bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)] border-[var(--cc-accent-border)]",
                          medium: "bg-[var(--muted)] text-[var(--cc-text)] border-[var(--border)]",
                          low: "bg-[var(--muted)] text-[var(--cc-text-muted)] border-[var(--border)]",
                        }
                        
                        return (
                          <motion.div
                            key={goal.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="p-3 rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)]/50 transition-colors"
                          >
                            <div className="flex items-start gap-3">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-5 w-5 p-0 mt-0.5 shrink-0"
                                onClick={() => toggleGoalComplete(goal.id, goal.is_completed)}
                              >
                                <Circle className="w-5 h-5 text-[var(--cc-accent)] hover:text-[var(--cc-accent-dark)]" />
                              </Button>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-[var(--cc-text)] mb-2">
                                  {goal.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge 
                                    className={`text-xs font-bold border ${priorityColors[goal.priority as keyof typeof priorityColors]}`}
                                  >
                                    {goal.priority.toUpperCase()}
                                  </Badge>
                                  {goal.target_date && (
                                    <span className="text-xs text-[var(--cc-text-muted)] flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {new Date(goal.target_date).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )
                      })}
                    </div>
                  </ScrollArea>
                )}
              </div>
            </div>

            {/* Coming Up */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-sm overflow-hidden">
              <div className="bg-[var(--cc-accent)] text-white p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Bell className="w-5 h-5" />
                      <h3 className="text-lg font-bold">Coming Up</h3>
                    </div>
                    <p className="text-sm text-white">{upcomingEvents.length} upcoming event{upcomingEvents.length !== 1 ? 's' : ''}</p>
                  </div>
                  {upcomingEvents.length > 0 && (
                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                  )}
                </div>
              </div>
              <div className="p-4">
                {upcomingEvents.length === 0 ? (
                  <div className="text-center py-10">
                    <div className="w-16 h-16 bg-[var(--cc-accent-soft)] rounded-full flex items-center justify-center mx-auto mb-3">
                      <Bell className="w-8 h-8 text-[var(--cc-accent-dark)]" />
                    </div>
                    <p className="text-sm font-medium text-[var(--cc-text)] mb-1">All caught up!</p>
                    <p className="text-xs text-[var(--cc-text-muted)]">No upcoming events</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-2 pr-4">
                      {upcomingEvents.map((event, idx) => {
                        const config = EVENT_CONFIG[event.event_type as keyof typeof EVENT_CONFIG]
                        const IconComponent = config?.icon || Bell
                        const daysUntil = Math.ceil((new Date(event.start_time).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
                        
                        return (
                          <motion.div
                            key={event.id}
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.03 }}
                            className={`p-3 ${THEMED_EVENT_ROW}`}
                            onClick={() => openEventEditor(event)}
                          >
                            <div className="flex items-start gap-2.5">
                              <div className={THEMED_EVENT_ICON_WRAP}>
                                <IconComponent className={THEMED_EVENT_ICON} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                  <Badge variant="outline" className={THEMED_EVENT_TYPE_BADGE}>
                                    {event.event_type.replace("_", " ")}
                                  </Badge>
                                  {daysUntil === 0 && (
                                    <Badge className="bg-[var(--cc-accent)] text-xs text-white">Today</Badge>
                                  )}
                                  {daysUntil === 1 && (
                                    <Badge className="bg-[var(--cc-accent-dark)] text-xs text-white">Tomorrow</Badge>
                                  )}
                                  {daysUntil > 1 && daysUntil <= 7 && (
                                    <Badge variant="outline" className="text-xs border-[var(--border)] text-[var(--cc-text-muted)]">
                                      In {daysUntil} days
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm font-semibold text-[var(--cc-text)] mb-1">{event.title}</p>
                                <div className="flex items-center gap-3 text-xs text-[var(--cc-text-muted)]">
                                  <span className="flex items-center gap-1">
                                    <CalendarIcon className="w-3 h-3" />
                                    {new Date(event.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {new Date(event.start_time).toLocaleTimeString("en-US", { timeZone: CENTRAL_TIMEZONE, hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )
                      })}
                    </div>
                  </ScrollArea>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
      </>
      )}

      <CalendarFeedSettingsCard
        portal="student"
        description="Subscribe so Google, Outlook, or Apple Calendar stay updated when class times or agreed office hours change."
        switchClass="data-[state=checked]:bg-[var(--cc-accent)]"
        ctaClass={PORTAL_CTA}
        quietClass={PORTAL_OUTLINE_BTN}
      />

      {/* Class Meeting Detail Dialog */}
      <Dialog
        open={showClassMeetingDialog}
        onOpenChange={(open) => {
          setShowClassMeetingDialog(open)
          if (!open) setViewingClassMeeting(null)
        }}
      >
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[var(--cc-accent-dark)]" />
              {viewingClassMeeting?.event_type === "office_hours" ? "Office hours" : "Class Meeting"}
            </DialogTitle>
            <DialogDescription>
              {viewingClassMeeting?.event_type === "office_hours"
                ? "From your course office hours. Your instructor updates the time and details."
                : "From your course syllabus — edit the syllabus to change meeting times."}
            </DialogDescription>
          </DialogHeader>
          {viewingClassMeeting && (
            <div className="space-y-4 py-2">
              <div>
                <p className="font-semibold text-lg">{viewingClassMeeting.title}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {ensureUtcDate(viewingClassMeeting.start_time).toLocaleDateString("en-US", { timeZone: CENTRAL_TIMEZONE,
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Clock className="w-4 h-4 text-[var(--cc-accent-dark)]" />
                {ensureUtcDate(viewingClassMeeting.start_time).toLocaleTimeString("en-US", { timeZone: CENTRAL_TIMEZONE, hour: "2-digit", minute: "2-digit" })}
                {viewingClassMeeting.end_time &&
                  ` – ${ensureUtcDate(viewingClassMeeting.end_time).toLocaleTimeString("en-US", { timeZone: CENTRAL_TIMEZONE, hour: "2-digit", minute: "2-digit" })}`}
                {" CT"}
              </div>
              {viewingClassMeeting.location && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="w-4 h-4 text-[var(--cc-accent-dark)]" />
                  {viewingClassMeeting.location}
                </div>
              )}
              {viewingClassMeeting.description && (
                <p className="whitespace-pre-wrap text-sm text-[var(--cc-text)]">
                  {viewingClassMeeting.description}
                </p>
              )}
              {viewingClassMeeting.event_type !== "office_hours" && classScheduleInfo.schedule && classScheduleInfo.context && (
                <SyllabusAddToCalendarMenu
                  mode="class-schedule"
                  schedule={classScheduleInfo.schedule}
                  context={classScheduleInfo.context}
                  variant="button"
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={planning} onOpenChange={open => { if (!generatingPlan) setPlanning(open) }}>
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Plan your study sessions</DialogTitle>
            <DialogDescription>Cora schedules one-hour blocks in free time between 8 a.m. and 9 p.m. Central. Choose an exam within the next year.</DialogDescription>
          </DialogHeader>
          <Label htmlFor="exam-date">Exam date</Label>
          <Input id="exam-date" type="date" min={dayKey(new Date(new Date(todayKey+"T12:00").getTime()+86400000))} value={examDate} onChange={e=>setExamDate(e.target.value)} />
          <Label htmlFor="study-hours">Maximum hours per day</Label>
          <Input id="study-hours" type="number" min={1} max={8} value={hours || ""} onChange={e=>setHours(Number(e.target.value))} />
          <Button disabled={generatingPlan || examDate <= todayKey || !Number.isInteger(hours) || hours<1 || hours>8} onClick={generateStudyPlan}>{generatingPlan?"Planning…":"Generate and add sessions"}</Button>
        </DialogContent>
      </Dialog>
      {/* Enhanced Event Dialog */}
      <Dialog open={showEventDialog} onOpenChange={(open) => {
        setShowEventDialog(open)
        if (!open) resetForm()
      }}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              {editingEvent ? (
                <>
                  <div className="p-2 bg-[var(--cc-accent-soft)] rounded-lg">
                    <Edit className="w-5 h-5 text-[var(--cc-accent-dark)]" />
                  </div>
                  Edit Event
                </>
              ) : (
                <>
                  <div className="p-2 bg-[var(--cc-accent-soft)] rounded-lg">
                    <Plus className="w-5 h-5 text-[var(--cc-accent-dark)]" />
                  </div>
                  Create New Event
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-base">
              Times are shown in Central Time.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="calendar-field-1" className="text-sm font-semibold">Event Title *</Label>
              <Input id="calendar-field-1"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., Study Session: Pointers"
                className="text-base"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Event Type *</Label>
              <Select
                value={formData.event_type}
                onValueChange={(value) => setFormData({ ...formData, event_type: value })}
              >
                <SelectTrigger aria-label="Event type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="study_session">Study Session</SelectItem>
                  <SelectItem value="assignment">Assignment</SelectItem>
                  <SelectItem value="group_study">Group Study</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="calendar-field-2" className="text-sm font-semibold">Start Time *</Label>
                <Input id="calendar-field-2"
                  type="datetime-local" className="min-w-0 w-full"
                  value={formData.start_time}
                  onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="calendar-field-3" className="text-sm font-semibold">End Time</Label>
                <Input id="calendar-field-3"
                  type="datetime-local" className="min-w-0 w-full"
                  value={formData.end_time}
                  onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="calendar-field-4" className="text-sm font-semibold">Description</Label>
              <Textarea id="calendar-field-4"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="What will you work on?"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="calendar-field-5" className="text-sm font-semibold">Location</Label>
              <Input id="calendar-field-5"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Library, Online, Room 301..."
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-[var(--muted)] rounded-xl">
              <div>
                <Label className="text-sm font-semibold">All Day Event</Label>
                <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">No specific time required</p>
              </div>
              <Switch
                aria-label="All day event" checked={formData.all_day}
                onCheckedChange={(checked) => setFormData({ ...formData, all_day: checked })}
              />
            </div>

            <div className="flex flex-wrap gap-3 pt-4">
              {editingEvent && (
                <Button 
                  variant="destructive" 
                  disabled={saving}
                  onClick={() => confirmDelete ? void deleteEvent(editingEvent.id) : setConfirmDelete(true)}
                  size="lg"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  {confirmDelete ? "Confirm delete" : "Delete"}
                </Button>
              )}
              <Button
                disabled={saving} onClick={confirmDelete ? () => setConfirmDelete(false) : createEvent}
                className="flex-1 bg-[var(--cc-accent)] hover:bg-[var(--cc-accent-hover)] text-white"
                size="lg"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                {confirmDelete ? 'Cancel' : editingEvent ? 'Update Event' : 'Create Event'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Enhanced Goal Dialog */}
      <Dialog open={showGoalDialog} onOpenChange={setShowGoalDialog}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <div className="p-2 bg-[var(--cc-accent-soft)] rounded-lg">
                <Target className="w-5 h-5 text-[var(--cc-accent-dark)]" />
              </div>
              Set Study Goal
            </DialogTitle>
            <DialogDescription className="text-base">
              Create a goal to track your progress and stay motivated
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="calendar-field-6" className="text-sm font-semibold">Goal Title *</Label>
              <Input id="calendar-field-6"
                value={goalFormData.title}
                onChange={(e) => setGoalFormData({ ...goalFormData, title: e.target.value })}
                placeholder="e.g., Master pointers and references"
                className="text-base"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="calendar-field-7" className="text-sm font-semibold">Description</Label>
              <Textarea id="calendar-field-7"
                value={goalFormData.description}
                onChange={(e) => setGoalFormData({ ...goalFormData, description: e.target.value })}
                placeholder="What do you want to achieve?"
                rows={3}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="calendar-field-8" className="text-sm font-semibold">Target Date</Label>
                <Input id="calendar-field-8"
                  type="date"
                  value={goalFormData.target_date}
                  onChange={(e) => setGoalFormData({ ...goalFormData, target_date: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">Priority</Label>
                <Select
                  value={goalFormData.priority}
                  onValueChange={(value) => setGoalFormData({ ...goalFormData, priority: value })}
                >
                  <SelectTrigger aria-label="Priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              disabled={saving} onClick={createGoal}
              className="w-full bg-[var(--cc-accent)] hover:bg-[var(--cc-accent-hover)] text-white"
              size="lg"
            >
              <Zap className="w-4 h-4 mr-2" />
              Create Goal
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
