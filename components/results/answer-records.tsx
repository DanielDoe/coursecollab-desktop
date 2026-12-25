import { useMemo, useState } from "react"
import { ChevronDown, Database } from "lucide-react"
import { inspectRecording } from "@/lib/assessment-replay"

type RecordRow = {
  answer_id?: number | null
  question_type: string
  question_text?: string
  answer_data?: unknown
  selected_answer?: unknown
  requires_review?: boolean
  ai_feedback?: unknown
}

export function AnswerRecords({ questions, jump }: { questions: RecordRow[]; jump: (index: number) => void }) {
  const [expanded, setExpanded] = useState(false)
  const rows = useMemo(
    () =>
      questions.map((q, i) => ({
        i,
        recorded: q.answer_id != null,
        replay: inspectRecording(q),
        review: q.requires_review && !q.ai_feedback,
        title: q.question_text,
      })),
    [questions],
  )
  const saved = rows.filter((r) => r.recorded).length
  const code = rows.filter((r) => r.replay && r.replay !== "No code")
  const full = code.filter((r) => r.replay === "Edit history").length
  const single = code.filter((r) => r.replay === "Single event").length
  const missing = code.length - full - single
  const pending = rows.filter((r) => r.review).length
  return (
    <section className=" rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
        className="flex w-full text-left cursor-pointer flex-wrap items-center gap-3 px-4 py-3 text-sm"
      >
        <span className="flex items-center gap-2 font-semibold">
          <Database className="size-4 text-[var(--primary)]" />
          Answer records
        </span>
        <span className="tabular-nums">
          {saved} of {rows.length} stored
        </span>
        <span className="ml-auto flex items-center gap-1 text-xs font-medium">
          Details <ChevronDown className={expanded ? "size-4 rotate-180" : "size-4"} />
        </span>
        {code.length > 0 && (
          <span className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--border)] pt-3 text-xs tabular-nums">
            <span>Code answers · {code.length}</span>
            <span>
              {full} edit {full === 1 ? "history" : "histories"}
            </span>
            {!!single && (
              <span>
                {single} single-event {single === 1 ? "recording" : "recordings"}
              </span>
            )}
            {!!missing && (
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                {missing} missing or inconsistent
              </span>
            )}
            {!!pending && <span>{pending} awaiting feedback</span>}
          </span>
        )}
      </button>
      {expanded && (
        <>
          <p className="px-4 pb-3 text-xs leading-5">
            A stored record can be blank. A single edit or missing recording cannot establish how code was entered.
          </p>
          <div className="max-h-72 overflow-y-auto overscroll-contain">
            {rows.map((r) => (
              <button
                key={r.i}
                type="button"
                onClick={() => jump(r.i)}
                className="flex w-full flex-wrap items-center gap-2 border-t border-[var(--border)] px-4 py-3 text-left text-xs hover:bg-[var(--muted)] focus-visible:outline-offset-[-2px]"
              >
                <strong>Q{r.i + 1}</strong>
                <span className="min-w-24 flex-1 truncate">{r.title}</span>
                <span>{r.recorded ? "Stored" : "No record"}</span>
                {r.replay && <span className="rounded-full bg-[var(--muted)] px-2 py-1">{r.replay}</span>}
                {r.review && <span>Review needed</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
