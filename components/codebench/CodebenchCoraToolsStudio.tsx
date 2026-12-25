"use client"

import { useMemo, useState } from "react"
import {
  BookOpen,
  ScanLine,
  FileCode2,
  ArrowUpRight,
  LockKeyhole,
  Bug,
  ClipboardCheck,
  MessageSquare,
  Search,
  Sparkles,
  Target,
  Wand2,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AIToolsSlidePanel } from "@/components/ai-tutor/AIToolsSlidePanel"
import { CodebenchChallengeCoraDrawer } from "@/components/codebench/CodebenchChallengeCoraDrawer"
import { getActiveFile, getActiveProject, loadIdeWorkspace } from "@/lib/codebench-ide-workspace"
import { codebenchChromeKpi } from "@/lib/codebench-chrome-theme"
import { isStudioToolChat } from "@/lib/cora/studio-tool-chat"
import { cn } from "@/lib/utils"

export type CodebenchCoraToolDef = {
  id: string
  title: string
  description: string
  eta: string
  icon: LucideIcon
  /** Studio chat drawer id, or "ask-cora" for the Ask Cora panel drawer. */
  drawer: "ask-cora" | string
}

export const CODEBENCH_CORA_TOOLS: CodebenchCoraToolDef[] = [
  {
    id: "ask-cora",
    title: "Ask Cora",
    description: "Chat about your code, attach files, or import a course question.",
    eta: "≈ now",
    icon: MessageSquare,
    drawer: "ask-cora",
  },
  {
    id: "walkthrough",
    title: "Walkthrough",
    description: "Step-by-step explanation of a concept or snippet with Cora.",
    eta: "≈3 min",
    icon: BookOpen,
    drawer: "mini-lesson",
  },
  {
    id: "debug",
    title: "Debug",
    description: "Find bugs, explain root causes, and get a clear fix path.",
    eta: "≈2 min",
    icon: Bug,
    drawer: "smart-debugger",
  },
  {
    id: "improve",
    title: "Improve",
    description: "Code quality review — strengths, issues, and concrete upgrades.",
    eta: "≈2 min",
    icon: Wand2,
    drawer: "code-quality",
  },
  {
    id: "practice",
    title: "Practice",
    description: "Generate a short coding practice set from a topic or your weak spots.",
    eta: "≈1 min",
    icon: Target,
    drawer: "quiz-generator",
  },
  {
    id: "evaluate",
    title: "Evaluate",
    description: "Review a solution against requirements and get scored feedback.",
    eta: "≈2 min",
    icon: ClipboardCheck,
    drawer: "homework-review",
  },
  {
    id: "trace",
    title: "Trace execution",
    description: "Follow variables and output one line at a time.",
    eta: "",
    icon: ScanLine,
    drawer: "execution-visualizer",
  },
  {
    id: "docs",
    title: "Document code",
    description: "Write function comments and usage examples.",
    eta: "",
    icon: FileCode2,
    drawer: "doc-generator",
  },
]

type Props = {
  studentId: string | null
  className?: string
  coraAccess?: boolean
  onLockedCora?: (label: string, run: () => void) => boolean
}

export function CodebenchCoraToolsStudio({ studentId, className, coraAccess = true, onLockedCora }: Props) {
  const [draft, setDraft] = useState("")
  const [source, setSource] = useState<"blank" | "sample" | "editor">("blank")
  const file = useMemo(
    () =>
      studentId && typeof window !== "undefined"
        ? getActiveFile(getActiveProject(loadIdeWorkspace(studentId)))
        : null,
    [studentId],
  )
  const [group, setGroup] = useState("All tools")
  const categories = ["Learn", "Learn", "Review", "Review", "Practice", "Review", "Learn", "Review"]
  const examples: Record<string, string> = {
    walkthrough: "Show why a loop over n elements stops at i < n. Walk through n = 3.",
    debug:
      "Explain the first invalid access and show how to test the fix.\nint a[3] = {1,2,3};\nfor(int i=0;i<=3;++i) cout << a[i];",
    improve: "Review naming and clarity.\nint f(int a,int b){if(a>b)return a;else return b;}",
    practice: "Give me three short C++ loop questions, one at a time. Wait for my answer.",
    evaluate:
      "Treat this as standalone practice. Check my solution to sum 1 through n against n=0 and n=3.\nint sum(int n){int s=0;for(int i=1;i<n;i++)s+=i;return s;}",
    trace: "Trace each change to x and y.\nint x=3; int y=x++; cout << x << y;",
    docs: "Document inputs, return value and edge cases.\nint square(int x){return x*x;}",
  }
  const [query, setQuery] = useState("")
  const [askOpen, setAskOpen] = useState(false)
  const [drawerToolId, setDrawerToolId] = useState<string | null>(null)

  const tools = useMemo(() => {
    const q = query.trim().toLowerCase()
    return CODEBENCH_CORA_TOOLS.filter(
      (tool, i) =>
        (group === "All tools" || categories[i] === group) &&
        [tool.title, tool.description, tool.id, tool.drawer].join(" ").toLowerCase().includes(q),
    )
  }, [query, group])

  const openTool = (tool: CodebenchCoraToolDef) => {
    if (!coraAccess) {
      onLockedCora?.(tool.title, () => {})
      return
    }
    if (tool.drawer === "ask-cora") {
      setAskOpen(true)
      return
    }
    if (isStudioToolChat(tool.drawer)) {
      setDraft(
        source === "sample"
          ? (examples[tool.id] ?? "")
          : source === "editor" && file?.content
            ? tool.description + "\n" + file.name + "\n" + file.content
            : "",
      )
      setDrawerToolId(tool.drawer)
    }
  }

  return (
    <div className={cn("space-y-5", className)}>
      <header className="cb-head">
        <div>
          <h2>Cora coding studio</h2>
          <p>Choose a task, review your prompt, then send it to Cora.</p>
        </div>
        <label className="relative w-full sm:w-60">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            type="search"
            className="h-10 pl-9"
            aria-label="Search Cora tools"
            placeholder="Search tools"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </header>
      <section className="cb-panel space-y-3" aria-label="Choose starting material">
        <h3 className="text-sm font-semibold">Start with</h3>
        <div className="cb-toolbar">
          <button aria-pressed={source === "blank"} onClick={() => setSource("blank")}>
            Blank prompt
          </button>
          <button aria-pressed={source === "sample"} onClick={() => setSource("sample")}>
            Guided example
          </button>
          {file?.content && (
            <button
              className="max-w-full truncate"
              aria-pressed={source === "editor"}
              onClick={() => setSource("editor")}
            >
              Saved file · {file.name}
            </button>
          )}
        </div>
        <p className="cb-caption">
          {source === "editor"
            ? "Your saved file will appear in the tool’s draft. Check it before sending."
            : source === "sample"
              ? "Each task opens with an editable example."
              : "Paste a snippet or describe a concept inside a tool."}{" "}
          Ask Cora opens a separate chat.
        </p>
      </section>
      <div className="cb-toolbar">
        {["All tools", "Learn", "Review", "Practice"].map((g) => (
          <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
      </div>
      <div className="cb-shelf">
        {tools.map((tool) => {
          const i = CODEBENCH_CORA_TOOLS.indexOf(tool)
          const Icon = tool.icon
          return (
            <button
              type="button"
              key={tool.id}
              className="cb-choice"
              data-tone={[1, 3, 0, 2, 1, 3, 2, 0][i]}
              onClick={() => openTool(tool)}
              disabled={!studentId}
            >
              <span className="cb-glyph">
                <Icon size={21} />
              </span>
              <strong>{tool.title}</strong>
              <span className="cb-caption">{tool.description}</span>
              <span className="cb-link">
                {!coraAccess ? (
                  <>
                    <LockKeyhole size={14} />
                    View access
                  </>
                ) : (
                  <>
                    {tool.id === "ask-cora" ? "Open chat" : source === "sample" ? "Try example" : "Open tool"}
                    <ArrowUpRight size={15} />
                  </>
                )}
              </span>
            </button>
          )
        })}
      </div>
      {!tools.length && (
        <div role="status" className="cb-panel">
          No matching tools.{" "}
          <button
            className="underline"
            onClick={() => {
              setGroup("All tools")
              setQuery("")
            }}
          >
            Clear filters
          </button>
        </div>
      )}

      <CodebenchChallengeCoraDrawer
        open={askOpen}
        onClose={() => setAskOpen(false)}
        challenge={{
          id: "ask-cora",
          title: "CodeBench chat",
          description: "Ask Cora about your code, a bug, or a concept from class.",
        }}
        studentId={studentId}
        mode="general"
        coraAccess={coraAccess}
        onLockedCora={(label) => onLockedCora?.(label, () => {})}
      />

      {drawerToolId && studentId ? (
        <AIToolsSlidePanel
          toolId={drawerToolId}
          initialDraft={draft}
          onClose={() => setDrawerToolId(null)}
          studentId={studentId}
          autoStart={false}
        />
      ) : null}
    </div>
  )
}
