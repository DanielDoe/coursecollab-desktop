"use client"

import type { LucideIcon } from "lucide-react"
import {
  ArrowRight,
  BookOpen,
  Brain,
  CircuitBoard,
  Code2,
  Layers,
  NotebookPen,
  Target,
  Trophy,
} from "lucide-react"
import type { StudentCoraCapability } from "@/lib/cora/student-capabilities"

const CAPABILITY_ICONS: Record<string, LucideIcon> = {
  explain: Brain,
  circuit: CircuitBoard,
  "code-help": Code2,
  exam: Trophy,
  homework: NotebookPen,
  flashcards: Layers,
  lecture: BookOpen,
  plan: Target,
}

export function coraCapabilityIcon(id: string): LucideIcon {
  return CAPABILITY_ICONS[id] ?? Brain
}

const labels: Record<string, [string, string]> = {
  explain: ["Solve a problem", "Step-by-step hints"],
  circuit: ["Trace a circuit", "Follow current and voltage"],
  "code-help": ["Debug code", "Trace each line"],
  exam: ["Exam prep", "Practice weak topics"],
  homework: ["Check my work", "Get feedback on a draft"],
  flashcards: ["Make flashcards", "Turn notes into cards"],
  lecture: ["Recap a lecture", "Pull out key ideas"],
  plan: ["Plan my study", "Set a daily schedule"],
}

export function CoraCapabilityCard({
  capability,
  onClick,
}: {
  capability: StudentCoraCapability
  onClick: () => void
}) {
  const Icon = coraCapabilityIcon(capability.id)
  const [title, hint] = labels[capability.id] ?? [capability.title, capability.description]
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-w-0 flex-col rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:border-indigo-400 hover:bg-indigo-500/[.035] focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 sm:p-4"
    >
      <span className="mb-3 flex w-full items-center justify-between">
        <span className="grid size-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
          <Icon size={18} strokeWidth={1.8} aria-hidden />
        </span>
        <ArrowRight
          aria-hidden
          size={15}
          className="text-muted-foreground opacity-60 group-hover:opacity-100 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
        />
      </span>
      <span className="text-sm font-semibold leading-5 text-[var(--cc-text)] sm:text-base">{title}</span>
      <span className="mt-1 hidden text-xs leading-5 text-[var(--cc-text-secondary)] sm:block">{hint}</span>
    </button>
  )
}
