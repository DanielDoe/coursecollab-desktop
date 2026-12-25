"use client"
import { ArrowDown, ArrowUp, Check } from "lucide-react"
import type { PracticeTask } from "@/lib/practice-task"
export function PracticeTaskInput({
  task,
  answer,
  change,
  disabled,
}: {
  task: PracticeTask
  answer: string
  change: (s: string) => void
  disabled: boolean
}) {
  let values: string[] = []
  try {
    const saved = JSON.parse(answer)
    if (Array.isArray(saved)) values = saved
  } catch {
    /* New question */
  }
  const save = (next: string[]) => change(JSON.stringify(next))
  if (task.kind === "choice")
    return (
      <div className="space-y-2">
        {task.items.map((item, i) => (
          <button
            key={i}
            disabled={disabled}
            aria-pressed={values[0] === item}
            onClick={() => save([item])}
            className="flex w-full items-center gap-3 rounded-xl border p-4 text-left aria-pressed:border-indigo-500 aria-pressed:bg-indigo-500/10"
          >
            <strong>{String.fromCharCode(65 + i)}</strong>
            <code>{item}</code>
          </button>
        ))}
      </div>
    )
  if (task.kind === "match")
    return (
      <div className="space-y-3">
        {task.items.map((item, i) => (
          <label key={i} className="block rounded-xl border p-3">
            <code>{item}</code>
            <select
              className="mt-2 block min-h-11 w-full rounded-lg border bg-[var(--card)] pl-3 pr-9 text-sm"
              disabled={disabled}
              value={values[i] || ""}
              onChange={(e) => save(task.items.map((_, j) => (i === j ? e.target.value : values[j] || "")))}
            >
              <option value="">Choose a match</option>
              {task.choices.map((v, j) => (
                <option key={j}>{v}</option>
              ))}
            </select>
            {values[i] && <span className="mt-1 block text-sm">{values[i]}</span>}
          </label>
        ))}
      </div>
    )
  const lines = values.length ? values : [...task.items].reverse()
  function move(i: number, j: number) {
    const next = [...lines]
    next.splice(j, 0, ...next.splice(i, 1))
    save(next)
  }
  return (
    <div className="space-y-2">
      {lines.map((line, i) => (
        <div key={i} className="flex items-center gap-2 rounded-xl border p-2">
          <span className="pl-1 text-sm opacity-70">{i + 1}</span>
          <code className="min-w-0 flex-1 whitespace-pre-wrap">{line}</code>
          {[ArrowUp, ArrowDown].map((Icon, n) => {
            const j = i + (n ? 1 : -1)
            return (
              <button
                key={n}
                aria-label={"Move line " + (i + 1) + (n ? " down" : " up")}
                disabled={disabled || j < 0 || j >= lines.length}
                className="grid size-11 place-items-center rounded-lg bg-[var(--muted)] disabled:opacity-30"
                onClick={() => move(i, j)}
              >
                <Icon size={16} />
              </button>
            )
          })}
        </div>
      ))}
      {!values.length && !disabled && (
        <button
          className="flex min-h-11 items-center gap-2 text-sm font-semibold"
          onClick={() => save(lines)}
        >
          <Check size={16} />
          Use this order
        </button>
      )}
    </div>
  )
}
