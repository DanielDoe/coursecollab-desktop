"use client"
import { AiFeedbackMarkdown } from "@/components/ai-feedback-markdown"
import { type PracticeCoaching } from "@/lib/practice-coaching"
import { Lightbulb, ArrowRight } from "lucide-react"
export function PracticeCoachingPanel({ data }: { data: PracticeCoaching }) {
  return (
    <div className="space-y-3 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <Lightbulb size={18} className="text-indigo-500 dark:text-indigo-300" />
          Grader feedback
        </h3>
        {data.pending ? (
          <span className="text-sm font-semibold text-amber-800 dark:text-amber-200">
            {data.preview != null ? "AI estimate " + data.preview + "% · " : ""}Pending instructor review
          </span>
        ) : data.percent != null ? (
          <strong className="rounded-lg bg-indigo-500/10 px-3 py-1 text-indigo-800 dark:text-indigo-200">
            {data.percent}%
          </strong>
        ) : null}
      </div>
      {data.explanation && <AiFeedbackMarkdown text={data.explanation} className="text-base leading-7" />}
      {data.fixes.length > 0 && (
        <div className="space-y-2 rounded-xl bg-[var(--muted)] p-4">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <ArrowRight size={16} />
            What to try next
          </h4>
          {data.fixes.map((fix) => (
            <AiFeedbackMarkdown key={fix} text={fix} className="text-sm leading-6" />
          ))}
        </div>
      )}
    </div>
  )
}
