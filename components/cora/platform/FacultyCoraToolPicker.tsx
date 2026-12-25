"use client"

import { useEffect, useState } from "react"
import { ArrowUpRight, ChevronLeft, ChevronRight, Search } from "lucide-react"
import { listFacultyTeachingTools } from "@/lib/cora/faculty-cora-client"

const prompts: Record<string, string> = {
  "academic-terms": "Help me map the term dates to a weekly course schedule.",
  practice: "Suggest practice exercises for the topics students find most difficult.",
  "summer-camp": "Plan a hands-on workshop with a materials list and checkpoints.",
  campers: "Draft a welcome guide for new campers and their first activity.",
  "mid-semester-exams": "Build a midterm blueprint with topic weights and sample questions.",
  "final-exams": "Plan a cumulative final using existing topics and a balanced difficulty mix.",
  "course-evaluations": "Suggest anonymous course evaluation questions that lead to actionable feedback.",
  "trade-center": "Help me describe a teaching resource for exchange with another instructor.",
  reports: "Prepare a course activity report. Identify gaps in the available data.",
  notifications: "Help me prioritize course notifications by urgency and next step.",
  "student-support": "Draft a support plan with resources and follow-up questions.",
  "course-settings": "Walk me through a readiness check before opening this course.",
  "assessment-governance": "Review assessment rules for inconsistent exceptions and deadlines.",
  "assessment-defaults": "Propose default attempt limits, timing and feedback for weekly quizzes.",
  "grading-policies": "Check my grading policy for ambiguous weights and rounding rules.",
  "attendance-policies": "Draft attendance rules that address late arrivals and excused absences.",
  "classroom-points-rules": "Propose point limits and examples of qualifying participation.",
  "playground-rules": "Draft coding practice rules for retries, hints and collaboration.",
  "ai-assistant-settings": "Suggest Cora guidance settings that encourage independent practice.",
  "team-project-policies": "Draft a team agreement covering roles, milestones and peer feedback.",
  "project-settings": "Suggest project submission requirements and review checkpoints.",
  "submission-issues": "Help me triage reported submission issues and identify missing evidence.",
  "submit-ticket": "Draft a support ticket with steps to reproduce and expected behavior.",
  "report-bug": "Help me describe a bug with a minimal example and no student information.",
  "feature-requests": "Turn my idea into a feature request with acceptance criteria.",
  dashboard: "Summarize course activity and suggest three priorities for this week.",
  announcements: "Check recent announcements and draft a weekly update without repeating them.",
  syllabus: "Draft a syllabus section with learning outcomes and assessment criteria.",
  lectures: "Outline a lecture with a worked example and a short knowledge check.",
  "course-notes": "Turn my material into course notes with definitions and worked examples.",
  flashcards: "Suggest a flashcard topic from the question bank and preview five cards.",
  "question-bank": "Draft five questions with answer explanations for my review.",
  quizzes: "Propose a quiz from existing question bank topics, balancing difficulty.",
  homework: "Plan a homework assignment with a grading rubric and point totals.",
  results: "Analyze assessment results and suggest a focused review session.",
  messages: "Draft a message inviting students to office hours.",
  students: "Check open course access requests and summarize what needs review.",
  "course-exchange": "Find discoverable courses with related teaching material.",
  groups: "Suggest a group structure for a collaborative assignment.",
  projects: "Draft a project brief with milestones and a rubric.",
  attendance: "Help me prepare the next attendance session.",
  discussions: "Draft a discussion prompt that invites different approaches.",
  "office-hours": "Help me plan office hours around the next assessment.",
  playground: "Design a practice exercise with sample inputs and expected outputs.",
  "progress-reviews": "Prepare a progress review template with specific next steps.",
  "classroom-points": "Suggest fair participation criteria for classroom points.",
  recommendations: "Draft a recommendation outline using only the evidence I provide.",
}

export function FacultyCoraToolPicker({ onPick }: { onPick: (prompt: string) => void }) {
  const [tools, setTools] = useState<Awaited<ReturnType<typeof listFacultyTeachingTools>>["tools"]>()
  const [page, setPage] = useState(1)
  const pageSize = 8
  const [filter, setFilter] = useState("")
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    setFailed(false)
    void listFacultyTeachingTools().then(result => {
      if (current) setTools(result.tools)
    }).catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [attempt])
  const matches = tools?.filter(t => [t.label, prompts[t.id], ...t.actions].join(" ").toLowerCase().includes(filter.trim().toLowerCase()))
  const total = matches?.length ?? 0
  const pages = Math.ceil(total / pageSize)
  const first = (page - 1) * pageSize
  return (
    <div className="min-w-0 space-y-3">
      <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 focus-within:ring-2 focus-within:ring-[var(--cc-accent)]">
        <Search size={16} aria-hidden />
        <input type="search" aria-label="Search teaching tools" placeholder="Search teaching tools" value={filter}
          onChange={e => { setFilter(e.target.value); setPage(1) }} className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      {total > 0 && <nav aria-label="Teaching tools pages" className="flex flex-wrap items-center justify-between gap-1 text-xs text-[var(--cc-text-secondary)]">
        <span>{first + 1}–{Math.min(first + pageSize, total)} of {total} {total === 1 ? "tool" : "tools"}</span>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous tools page" disabled={page === 1} onClick={() => setPage(page - 1)}
            className="grid size-9 place-items-center rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] disabled:opacity-40"><ChevronLeft size={16} /></button>
          <span aria-live="polite" className="tabular-nums">Page {page} of {pages}</span>
          <button type="button" aria-label="Next tools page" disabled={page === pages} onClick={() => setPage(page + 1)}
            className="grid size-9 place-items-center rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] disabled:opacity-40"><ChevronRight size={16} /></button>
        </div>
      </nav>}
      {failed ? <button className="min-h-11 underline" onClick={() => setAttempt(n => n + 1)}>Couldn’t load tools. Retry</button>
        : !matches ? <p role="status">Loading tools…</p>
        : !matches.length ? <p role="status">No matching tools</p>
        : <div className="@container"><div className="grid gap-2 @[480px]:grid-cols-2">
          {matches.slice(first, first + pageSize).map(({ id, label }) => {
            const prompt = prompts[id] ?? ("Explain how to use " + label + " with this course.")
            return <button key={id} type="button" className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-left hover:bg-[var(--muted)] focus-visible:ring-2" onClick={() => onPick(label + " — " + prompt)}>
              <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold">{label}<ArrowUpRight size={15} aria-hidden /></span>
              <span className="text-xs leading-5 text-[var(--cc-text-secondary)]">{prompt}</span>
            </button>
          })}
        </div></div>}
    </div>
  )
}
