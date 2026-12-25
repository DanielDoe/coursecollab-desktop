"use client"
import { ArrowUpRight, BookOpen, Braces, Lightbulb, Route, Target, Zap } from "lucide-react"
import type { CoraLearningGoal } from "@/lib/cora/learning-goals"

export function CoraWorkspaceWelcome({
  studentFirstName,
  focus,
  onSelectGoal,
  onImport,
  onCode,
}: {
  studentFirstName?: string
  focus?: string
  onSelectGoal: (goal: CoraLearningGoal, prompt: string) => void
  onImport: () => void
  onCode: () => void
}) {
  const topic = focus || "the topic I’m studying"
  const tasks = [
    {
      title: "Teach me",
      detail: "A quick lesson with an example",
      icon: Lightbulb,
      tint: "bg-amber-400/15 text-amber-700 dark:text-amber-300",
      act: () =>
        onSelectGoal(
          "understand",
          focus
            ? "Teach me " + topic + " with a simple analogy, a worked example and one checkpoint."
            : "Teach me with an analogy and a worked example. My topic is ",
        ),
    },
    {
      title: "Course question",
      detail: "Import a problem for guided hints",
      icon: BookOpen,
      tint: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
      act: onImport,
    },
    {
      title: "Review code",
      detail: "Trace variables and spot mistakes",
      icon: Braces,
      tint: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
      act: onCode,
    },
    {
      title: "Plan a session",
      detail: "Turn a goal into a study plan",
      icon: Route,
      tint: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
      act: () =>
        onSelectGoal(
          "prepare",
          "Help me study " +
            topic +
            " in 20 minutes. Give me a timed plan with an exercise and a self-check.",
        ),
    },
  ]
  return (
    <section className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-4 px-3 py-4 sm:gap-5 sm:px-6">
      <div className="relative isolate overflow-hidden rounded-2xl bg-[#151735] p-5 text-white sm:p-7">
        <svg
          aria-hidden="true"
          viewBox="0 0 310 230"
          className="pointer-events-none absolute -right-9 top-1/2 -z-10 h-[120%] -translate-y-1/2 opacity-25 sm:opacity-100"
        >
          <defs>
            <radialGradient id="cora-core" cx=".35" cy=".3" r=".75">
              <stop stopColor="#e2fffe" />
              <stop offset=".3" stopColor="#64e6d0" />
              <stop offset=".68" stopColor="#7475ff" />
              <stop offset="1" stopColor="#35296d" />
            </radialGradient>
          </defs>
          <g transform="translate(155 115)">
            {Array.from({ length: 19 }, (_, n) => (
              <ellipse
                key={n}
                rx="128"
                ry="55"
                transform={"rotate(" + n * 10 + ")"}
                fill="none"
                stroke={n % 3 ? "#9493ff" : "#6af1df"}
                strokeOpacity=".36"
              />
            ))}
            <circle r="40" fill="url(#cora-core)" />
            <circle cx="-92" cy="-38" r="5" fill="#83f7df" />
            <circle cx="78" cy="48" r="4" fill="#ffc995" />
          </g>
        </svg>
        <p className="flex items-center gap-2 text-xs font-semibold tracking-widest text-teal-200">
          <Zap size={15} /> STUDY SESSION
        </p>
        <h1 className="my-3 max-w-[75%] text-2xl font-semibold tracking-tight sm:text-3xl">
          {studentFirstName ? studentFirstName + ", let’s practice." : "Let’s practice."}
        </h1>
        <p className="mb-4 max-w-[75%] text-sm leading-5 text-indigo-100">
          {focus ? "Suggested review · " + focus : "Try one question at a time with feedback."}
        </p>
        <button
          type="button"
          onClick={() =>
            onSelectGoal(
              "prepare",
              "Ask me one original question about " +
                topic +
                ". Wait for my answer before giving feedback. If you need a topic, ask me first.",
            )
          }
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-200 px-4 text-sm font-semibold text-slate-950 hover:bg-teal-100"
        >
          <Target size={17} /> Quiz me <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {tasks.map(({ title, detail, icon: Icon, tint, act }) => (
          <button
            type="button"
            key={title}
            onClick={act}
            className="group flex min-w-0 flex-col items-start gap-2 rounded-2xl border bg-card p-3 text-left text-card-foreground transition hover:border-indigo-400 hover:shadow-sm sm:flex-row sm:items-center sm:gap-3 sm:p-4"
          >
            <span className={"grid size-10 shrink-0 place-items-center rounded-xl " + tint}>
              <Icon size={21} />
            </span>
            <span>
              <strong className="block text-sm font-semibold">{title}</strong>
              <span className="hidden text-xs text-muted-foreground sm:block">{detail}</span>
            </span>
            <ArrowUpRight
              size={16}
              className="ml-auto hidden shrink-0 text-muted-foreground group-hover:text-indigo-500 md:block"
            />
          </button>
        ))}
      </div>
    </section>
  )
}
