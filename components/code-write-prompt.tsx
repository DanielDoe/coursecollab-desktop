"use client"

import { Braces, ListOrdered, Terminal } from "lucide-react"
import { QuestionTextRenderer } from "@/components/question-text-renderer"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { cn } from "@/lib/utils"

type SectionKind = "inputs" | "rules" | "sample" | "formula"

type PromptSection = {
  kind: SectionKind
  lines: string[]
}

const HEADINGS: Record<string, SectionKind> = {
  inputs: "inputs",
  input: "inputs",
  read: "inputs",
  rules: "rules",
  requirements: "rules",
  sample: "sample",
  example: "sample",
  formula: "formula",
  formulas: "formula",
}

const LABELS: Record<SectionKind, string> = {
  inputs: "Inputs",
  rules: "Rules",
  sample: "Sample",
  formula: "Formula",
}

function parseCodeWritePrompt(text: string): { task: string; sections: PromptSection[] } | null {
  const lines = String(text || "")
    .replace(/\\n/g, "\n")
    .replace(/\r/g, "")
    .split("\n")
  const sections: PromptSection[] = []
  const task: string[] = []
  let current: PromptSection | null = null
  let sawHeading = false

  for (const line of lines) {
    const key = line.trim().toLowerCase().replace(/:$/, "")
    const kind = HEADINGS[key]
    if (kind && line.trim().length <= 14) {
      sawHeading = true
      current = { kind, lines: [] }
      sections.push(current)
      continue
    }
    if (current) current.lines.push(line)
    else task.push(line)
  }

  if (!sawHeading) return null
  return {
    task: task.join("\n").trim(),
    sections: sections.filter((section) => section.lines.some((line) => line.trim())),
  }
}

function cleanItem(line: string): string {
  return line.trim().replace(/^[-*]\s+/, "").replace(/^\d+[.)]\s+/, "")
}

function sampleRows(lines: string[]): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = []
  for (const line of lines) {
    const match = line.trim().match(/^(input|output)\s*:\s*(.*)$/i)
    if (match) rows.push({ label: match[1][0].toUpperCase() + match[1].slice(1).toLowerCase(), value: match[2] })
  }
  return rows
}

const SECTION_TONE: Record<SectionKind, { shell: string; chip: string; mark: string; icon: typeof Braces }> = {
  inputs: {
    shell: "border-sky-200 bg-sky-50/80 dark:border-sky-900 dark:bg-sky-950/35",
    chip: "bg-sky-600 text-white",
    mark: "bg-sky-600",
    icon: Braces,
  },
  rules: {
    shell: "border-amber-200 bg-amber-50/80 dark:border-amber-900 dark:bg-amber-950/30",
    chip: "bg-amber-600 text-white",
    mark: "bg-amber-600 text-white",
    icon: ListOrdered,
  },
  sample: {
    shell: "border-[var(--border)] bg-[var(--card)]",
    chip: "bg-emerald-600 text-white",
    mark: "bg-emerald-600",
    icon: Terminal,
  },
  formula: {
    shell: "border-violet-200 bg-violet-50/80 dark:border-violet-900 dark:bg-violet-950/30",
    chip: "bg-violet-600 text-white",
    mark: "bg-violet-600",
    icon: Braces,
  },
}

function sectionItems(section: PromptSection): string[] {
  return section.lines.map(cleanItem).filter(Boolean)
}

function sectionSummary(section: PromptSection): string {
  if (section.kind === "sample") {
    return sampleRows(section.lines)
      .map((row) => row.value.trim())
      .filter(Boolean)
      .join(" → ")
  }
  const items = sectionItems(section)
  if (section.kind === "rules") return items.length === 1 ? "1 rule" : `${items.length} rules`
  return items.join(" · ")
}

function SectionBody({ section }: { section: PromptSection }) {
  const tone = SECTION_TONE[section.kind]
  if (section.kind === "sample") {
    const rows = sampleRows(section.lines)
    return (
      <div className="grid gap-1.5 sm:grid-cols-2">
        {rows.map((row, index) => {
          const isOutput = row.label.toLowerCase() === "output"
          return (
            <div
              key={`${row.label}-${index}`}
              className={cn(
                "rounded-lg border px-2.5 py-1.5",
                isOutput
                  ? "border-emerald-200 bg-emerald-100/80 dark:border-emerald-800 dark:bg-emerald-950/50"
                  : "border-sky-200 bg-sky-100/80 dark:border-sky-800 dark:bg-sky-950/50",
              )}
            >
              <p
                className={cn(
                  "text-[10px] font-semibold uppercase tracking-wide",
                  isOutput ? "text-emerald-800 dark:text-emerald-200" : "text-sky-800 dark:text-sky-200",
                )}
              >
                {row.label}
              </p>
              <p className="font-mono text-sm leading-snug text-[var(--cc-text)]">{row.value}</p>
            </div>
          )
        })}
      </div>
    )
  }

  const items = sectionItems(section)
  if (section.kind === "rules") {
    return (
      <ol className="space-y-1">
        {items.map((item, index) => (
          <li key={item} className="flex gap-2 text-sm leading-snug text-[var(--cc-text)]">
            <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold", tone.mark)}>
              {index + 1}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    )
  }

  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li
          key={item}
          className="rounded-md bg-white/80 px-2 py-1 text-sm leading-snug text-[var(--cc-text)] dark:bg-slate-950/40"
        >
          {item}
        </li>
      ))}
    </ul>
  )
}

export function CodeWritePrompt({ text, className = "" }: { text: string; className?: string }) {
  const parsed = parseCodeWritePrompt(text)
  if (!parsed) return <QuestionTextRenderer text={text} className={className} />

  return (
    <div className={`space-y-3 font-normal ${className}`}>
      {parsed.task ? (
        <p className="text-[15px] font-medium leading-relaxed text-[var(--cc-text)] sm:text-base">
          {parsed.task}
        </p>
      ) : null}
      <Accordion type="multiple" className="space-y-2">
        {parsed.sections.map((section) => {
          const tone = SECTION_TONE[section.kind]
          const Icon = tone.icon
          const summary = sectionSummary(section)
          return (
            <AccordionItem
              key={section.kind}
              value={section.kind}
              className={cn("overflow-hidden rounded-xl border last:border-b", tone.shell)}
            >
              <AccordionTrigger className="items-center gap-2 px-3 py-2 hover:no-underline">
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", tone.chip)}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-[var(--cc-text)]">
                    {LABELS[section.kind]}
                  </span>
                  {summary ? (
                    <span className="truncate text-xs font-normal text-muted-foreground">
                      {summary}
                    </span>
                  ) : null}
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-3 pb-3">
                <SectionBody section={section} />
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </div>
  )
}
