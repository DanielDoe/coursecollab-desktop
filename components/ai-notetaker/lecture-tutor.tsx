"use client"
import { useEffect, useRef, useState } from "react"
import {
  ArrowUp,
  BookOpen,
  ChevronRight,
  Expand,
  Lightbulb,
  ListChecks,
  Minimize2,
  Sparkles,
} from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import type { NotetakerKeyPoints } from "@/lib/ai-notetaker-process"

const prompts = [
  { label: "Explain the main idea", text: "Explain the main idea in simple terms", Icon: Lightbulb },
  { label: "Show a worked example", text: "Walk me through the example", Icon: BookOpen },
  { label: "Quiz me", text: "Quiz me one question at a time", Icon: ListChecks },
]
type Props = {
  title: string
  enabled: boolean
  ready: boolean
  planUrl: string
  outline: NotetakerKeyPoints | null
  summary?: string | null
  messages: { role: "user" | "assistant"; text: string }[]
  input: string
  setInput: (text: string) => void
  sending: boolean
  onSend: () => void
}
export function LectureTutor({
  title,
  enabled,
  ready,
  planUrl,
  outline,
  summary,
  messages,
  input,
  setInput,
  sending,
  onSend,
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const [tab, setTab] = useState("chat")
  const composer = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (tab === "chat" && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages, sending, tab, expanded])
  const sections = outline
    ? ([
        ["Key concepts", outline.keyConcepts],
        ["Definitions", outline.importantDefinitions],
        ["Action items", outline.actionItems],
        ["Quiz questions", outline.possibleQuizQuestions],
      ] as const)
    : []
  return (
    <aside
      aria-label="Cora lecture tutor"
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--cc-text)] shadow-sm",
        expanded
          ? "h-[max(310px,calc(100dvh-8rem))] lg:h-[max(320px,calc(100dvh-11rem))]"
          : messages.length || tab === "outline"
            ? "h-[clamp(310px,calc(100dvh-13rem),620px)]"
            : "h-[clamp(310px,calc(100dvh-13rem),460px)]",
      )}
    >
      <header className="flex shrink-0 items-center gap-3 bg-[#191938] px-4 py-3 text-white">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#83e2d1]">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold tracking-tight">Cora</h2>
          <p title={title} className="truncate text-xs opacity-75">
            {title}
          </p>
        </div>
        <button
          type="button"
          aria-label={expanded ? "Compact tutor" : "Expand tutor"}
          aria-pressed={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-white/15"
        >
          {expanded ? <Minimize2 size={17} /> : <Expand size={17} />}
        </button>
      </header>
      <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col gap-0 p-3">
        <TabsList className="grid h-12 w-full shrink-0 grid-cols-2 rounded-xl bg-[var(--muted)] p-1">
          {["Chat", "Outline"].map((name) => (
            <TabsTrigger
              key={name}
              value={name.toLowerCase()}
              className="h-10 w-full rounded-lg text-sm data-[state=active]:bg-[var(--card)] data-[state=active]:text-indigo-700 data-[state=active]:shadow-sm dark:data-[state=active]:text-indigo-300"
            >
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="chat" className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
          {!enabled ? (
            <p className="p-4 text-sm">
              Lecture chat is included with Trailblazer.{" "}
              <a className="underline" href={planUrl}>
                View plans
              </a>
            </p>
          ) : !ready ? (
            <p className="p-4 text-sm">Chat opens when your study guide is ready.</p>
          ) : (
            <>
              <div
                role="log"
                ref={log}
                aria-label="Lecture conversation"
                className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-1 py-4 text-sm leading-relaxed [overflow-wrap:anywhere]"
              >
                {!messages.length && (
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-base font-semibold">What would you like to explore?</h3>
                      <p className="mt-1 text-xs leading-relaxed opacity-75">
                        Cora answers using this lecture’s transcript.
                      </p>
                    </div>
                    <div className="grid auto-rows-fr gap-2">
                      {prompts.map(({ label, text, Icon }) => (
                        <button
                          key={label}
                          type="button"
                          className="flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-left text-sm font-medium transition-colors hover:border-indigo-400 hover:bg-indigo-500/5"
                          onClick={() => {
                            setInput(text)
                            composer.current?.focus()
                          }}
                        >
                          <Icon className="size-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
                          {label}
                          <ChevronRight className="ml-auto size-4 shrink-0 opacity-60" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {messages.map((m, i) =>
                  m.role === "user" ? (
                    <div
                      key={i}
                      className="ml-auto w-fit max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2.5 text-white"
                    >
                      {m.text}
                    </div>
                  ) : (
                    <div key={i} className="space-y-1.5">
                      <strong className="flex items-center gap-1.5 text-xs text-indigo-700 dark:text-indigo-300">
                        <Sparkles size={14} />
                        Cora
                      </strong>
                      <p className="whitespace-pre-wrap">{m.text}</p>
                    </div>
                  ),
                )}
                {sending && (
                  <p role="status" className="text-xs font-medium motion-safe:animate-pulse">
                    Cora is reviewing the transcript…
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-end gap-2 rounded-2xl border border-[var(--border)] bg-[var(--muted)] p-2 focus-within:ring-2 focus-within:ring-indigo-500">
                <textarea
                  ref={composer}
                  aria-label="Ask Cora about this lecture"
                  placeholder="Ask about this lecture…"
                  rows={1}
                  maxLength={4000}
                  className="max-h-28 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 outline-none [field-sizing:content] sm:text-sm sm:leading-6"
                  value={input}
                  disabled={sending}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      if (input.trim() && !sending) onSend()
                    }
                  }}
                />
                <button
                  type="button"
                  aria-label="Send message"
                  disabled={sending || !input.trim()}
                  onClick={onSend}
                  className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#83e2d1] hover:bg-indigo-700 disabled:opacity-50"
                >
                  <ArrowUp size={19} />
                </button>
              </div>
            </>
          )}
        </TabsContent>
        <TabsContent
          value="outline"
          className="mt-0 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2 py-4 text-sm leading-relaxed [overflow-wrap:anywhere]"
        >
          {sections.some(([, items]) => items?.length) ? (
            sections.map(([heading, items]) =>
              items?.length ? (
                <section key={heading}>
                  <h3 className="mb-2 font-semibold">{heading}</h3>
                  <ul className="list-disc space-y-2 pl-5 marker:text-indigo-400">
                    {items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </section>
              ) : null,
            )
          ) : (
            <p className="whitespace-pre-wrap">{summary || "Your outline will appear after processing."}</p>
          )}
        </TabsContent>
      </Tabs>
    </aside>
  )
}
