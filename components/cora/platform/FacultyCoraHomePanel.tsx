"use client"

import { ArrowUpRight, MessageSquarePlus, Sparkles } from "lucide-react"
import type { FacultyCoraCapability } from "@/lib/cora/faculty-capabilities"
import type { FacultyCoraInsight } from "@/lib/cora/faculty-cora-client"
import type { CoraChrome } from "@/lib/cora/cora-chrome-theme"

const tasks: Record<FacultyCoraCapability["id"], [string, string]> = {
  create: ["Create materials", "Draft quizzes, flashcards and lesson plans."],
  improve: ["Improve content", "Refine wording, difficulty and distractors."],
  analyze: ["Analyze results", "Find patterns in scores and attempts."],
  explain: ["Explain concepts", "Build examples for challenging topics."],
  automate: ["Automate tasks", "Set up reminders and recurring activities."],
  review: ["Review drafts", "Check accuracy, coverage and clarity."],
  assistant: ["Ask about course", "Find answers in your course materials."],
  insights: ["Course insights", "See where students may need support."],
}

type Props = {
  instructorName?: string
  courseCode?: string | null
  courseLabel?: string | null
  capabilities: FacultyCoraCapability[]
  insights: FacultyCoraInsight[]
  chrome: CoraChrome
  onOpenCapability: (capability: FacultyCoraCapability) => void
  onOpenInsights: () => void
  onOpenWorkspace: () => void
}

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

export function FacultyCoraHomePanel({
  instructorName,
  courseCode,
  courseLabel,
  capabilities,
  insights,
  chrome,
  onOpenCapability,
  onOpenInsights,
  onOpenWorkspace,
}: Props) {
  const displayName = instructorName?.trim().split(/\s+/)[0] || "there"
  const greeting = greetingForHour(new Date().getHours())
  const weekInsight = insights.find((insight) => insight.title?.trim() || insight.body?.trim())
  return (
    <div className="@container space-y-5 text-[var(--cc-text)]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-52">
          <h1 className="text-2xl font-semibold tracking-tight">{greeting}, {displayName}</h1>
          <p className="mt-1 text-sm text-[var(--cc-text-secondary)]">{courseLabel || courseCode || "Cora Copilot"}</p>
        </div>
        <button type="button" onClick={onOpenWorkspace}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition hover:brightness-95"
          style={{ backgroundColor: chrome.roles.cta.fill, color: chrome.roles.cta.icon }}>
          <MessageSquarePlus size={17} /> Open chat
        </button>
      </header>
      {weekInsight && (
        <button type="button" onClick={onOpenInsights}
          className="flex w-full items-start gap-3 rounded-2xl border border-[var(--border)] p-4 text-left hover:border-[var(--cc-accent)]"
          style={{ backgroundColor: chrome.soft, color: chrome.ink }}>
          <Sparkles className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{weekInsight.title}</span>
            <span className="mt-1 line-clamp-2 text-[13px] leading-5">{weekInsight.body}</span>
          </span>
          <ArrowUpRight className="size-4 shrink-0" />
        </button>
      )}
      <section aria-label="Teaching activities" className="grid auto-rows-fr gap-3 @[440px]:grid-cols-2 @[920px]:grid-cols-4">
        {capabilities.map(capability => {
          const Icon = capability.icon
          const [title, description] = tasks[capability.id]
          return (
            <button key={capability.id} type="button" onClick={() => onOpenCapability(capability)}
              className="group flex min-w-0 flex-col items-start rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-left transition-colors hover:border-[var(--cc-accent)] hover:bg-[var(--muted)] focus-visible:outline-[var(--cc-accent)]">
              <span className="mb-2 flex w-full items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: chrome.soft, color: chrome.ink }}>
                  <Icon size={20} strokeWidth={1.8} />
                </span>
                <span className="flex-1 text-[15px] font-semibold leading-5 tracking-tight">{title}</span>
                <ArrowUpRight size={17} className="text-[var(--cc-text-secondary)] group-hover:text-[var(--cc-accent)] motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" />
              </span>
              <span className="text-[13px] leading-5 text-[var(--cc-text-secondary)]">{description}</span>
            </button>
          )
        })}
      </section>
    </div>
  )
}
