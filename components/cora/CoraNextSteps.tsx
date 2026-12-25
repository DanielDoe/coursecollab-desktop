"use client"
import { useState } from "react"
import { ChevronRight, CopyCheck, Layers, NotebookPen, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { followUpsForCoraUi, type CoraUiPayload } from "@/lib/cora/models/ui-payloads"
import type { CoraWorkspaceActionIntent } from "@/lib/cora/workspace-actions"

export type StudyAction = Extract<
  CoraWorkspaceActionIntent,
  { type: "create_note" | "export_note" | "create_flashcards" | "create_practice_quiz" }
>
export function ReviewStudyAction({
  action,
  close,
  confirm,
}: {
  action: StudyAction
  close: () => void
  confirm: (action: StudyAction) => void
}) {
  const save = action.type === "export_note",
    quiz = action.type === "create_practice_quiz"
  const [value, setValue] = useState(action.type === "export_note" ? (action.title ?? "") : action.topic)
  const title = save
    ? "Save chat to My Notes"
    : quiz
      ? "Start a practice quiz"
      : action.type === "create_flashcards"
        ? "Create flashcards"
        : "Create study notes"
  return (
    <section
      role="group"
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === "Escape") close()
      }}
      className="my-4 flex flex-col gap-3 rounded-2xl border border-indigo-300/70 bg-indigo-500/[.045] p-4 sm:p-5"
    >
      <h3 className="flex items-center gap-2 font-semibold">
        <Sparkles size={17} className="text-indigo-500" />
        {title}
      </h3>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {save
          ? "Save a copy of this conversation, including text from files, to your personal notes."
          : quiz
            ? "This starts a new attempt in Practice Hub and may count toward your practice limit."
            : "Cora will use this chat and your topic to generate and save study materials in your account. This may use AI credits."}
      </p>
      <label className="text-sm font-medium">
        {save ? "Note title" : "Topic"}
        <input
          autoFocus
          maxLength={120}
          className="mt-2 h-11 w-full rounded-xl border bg-background px-3"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button
          disabled={!value.trim()}
          onClick={() =>
            confirm(
              action.type === "export_note"
                ? { ...action, title: value.trim() }
                : action.type === "create_note"
                  ? { ...action, topic: value.trim(), title: value.trim() }
                  : { ...action, topic: value.trim() },
            )
          }
        >
          {title}
        </Button>
      </div>
    </section>
  )
}

export function nextPrompts(text: string, ui?: CoraUiPayload) {
  if (
    ui &&
    ["walkthrough", "question_preview", "progress_summary", "code_patch", "lecture_pack"].includes(ui.type)
  )
    return followUpsForCoraUi(ui, "student")
  if (
    /Ask Cora is available for written|Ask Cora is turned off|unexpected error|connection timeout|usage limit reached|misconfigured|connection error|service unavailable|couldn.t complete|credits exhausted|confirm this large/i.test(
      text,
    )
  )
    return []
  if (/\?\s*[*_]*$/.test(text.trim()))
    return ["Give me a hint without the answer", "Rephrase the question more simply"]
  if (/```|\b(loop|array|compiler|function|variable|index|assignment operator|C\+\+)/i.test(text))
    return ["Trace one input step by step", "Show a boundary case", "Ask me to predict the output"]
  if (/\b(ohm|voltage|current flow|resistor|circuit)/i.test(text))
    return ["Walk through the units", "Change one value and quiz me", "Show a common wiring mistake"]
  if (/\b(schedule|deadline|study plan|due date)/i.test(text))
    return ["Break down the first task", "What should I prioritize and why?"]
  if (/\\frac|\d\s*[=+×]|equation|formula/i.test(text))
    return ["Explain each term", "Check the units", "Give me a similar problem"]
  return ["Show me a concrete example", "Explain it with an analogy", "Quiz me on the main idea"]
}
export function CoraNextSteps({
  question,
  answer,
  ui,
  draft,
  review,
}: {
  question: string
  answer: string
  ui?: CoraUiPayload
  draft: (s: string) => void
  review: (a: StudyAction) => void
}) {
  let prompts = nextPrompts(answer, ui)
  if (prompts.length && !ui) {
    if (/\+\+\s*\w|\w\+\+|post.increment|pre.increment/i.test(answer + " " + question))
      prompts = [
        "Compare x++ and ++x",
        "Let me predict the next output",
        "Trace the same code starting at zero",
      ]
    else if (/\b(why|confused|stuck|don.t understand)\b/i.test(question))
      prompts = [
        "Explain the tricky step another way",
        "Start with a simpler example",
        "Check my understanding",
      ]
    else if (/\b(i think|my answer|my reasoning)\b/i.test(question))
      prompts = ["Which step should I revisit?", "Give me a counterexample", "Test me with a similar problem"]
  }
  if (!prompts.length) return null
  const previous = question.trim().toLowerCase()
  prompts = prompts.filter((p) => p.trim().toLowerCase() !== previous)
  if (/quick check|your turn/i.test(answer))
    prompts = ["Help me reason it out without revealing the answer", ...prompts].slice(0, 3)
  const button =
    "inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 text-left text-xs font-medium hover:border-indigo-400 hover:bg-muted"
  return (
    <section className="mb-4 rounded-2xl border border-indigo-300/40 bg-indigo-500/[.035] p-4 text-foreground">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold">
        <Sparkles size={15} className="text-indigo-500" />
        Explore the next step
      </h3>
      <div className="mt-1 divide-y divide-indigo-400/15">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2.5 text-left text-sm text-indigo-800 hover:bg-indigo-500/10 dark:text-indigo-200"
            onClick={() => draft(prompt)}
          >
            {prompt}
            <ChevronRight className="shrink-0" size={14} />
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          onClick={() =>
            draft("Check my explanation for gaps and give me one hint. Here is how I understand it: ")
          }
        >
          <CopyCheck size={15} />
          Check my reasoning
        </button>
        <button
          type="button"
          className={button}
          onClick={() => review({ type: "create_flashcards", topic: "" })}
        >
          <Layers size={15} />
          Make flashcards
        </button>
        <button type="button" className={button} onClick={() => review({ type: "export_note" })}>
          <NotebookPen size={15} />
          Save chat
        </button>
      </div>
    </section>
  )
}
