"use client"
import { memo, useState, useRef, type ReactNode } from "react"
import type { Root, Element, RootContent } from "hast"
import Markdown from "react-markdown"
import gfm from "remark-gfm"
import math from "remark-math"
import katex from "rehype-katex"
import { CoraBotMark } from "./CoraBotMark"
import { Check, Copy, Table2, Code2, CloudOff, RefreshCw } from "lucide-react"
import { answerMarkdown } from "@/lib/cora/answer-markdown"
import { PrismLight as Syntax } from "react-syntax-highlighter"
import cpp from "react-syntax-highlighter/dist/esm/languages/prism/cpp"
import python from "react-syntax-highlighter/dist/esm/languages/prism/python"
import matlab from "react-syntax-highlighter/dist/esm/languages/prism/matlab"
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism"
Syntax.registerLanguage("cpp", cpp)
Syntax.registerLanguage("python", python)
Syntax.registerLanguage("matlab", matlab)

function tableLabels() {
  function label(n: RootContent): string {
    if (n.type === "text") return n.value
    return n.type === "element" ? n.children.map(label).join("") : ""
  }
  function walk(node: Root | Element) {
    for (const el of node.children) {
      if (el.type !== "element") continue
      if (el.tagName === "table") {
        const headers: string[] = []
        for (const section of el.children) {
          if (section.type !== "element") continue
          for (const row of section.children) {
            if (row.type !== "element") continue
            let i = 0
            for (const cell of row.children) {
              if (cell.type !== "element") continue
              if (cell.tagName === "th") headers.push(label(cell))
              if (cell.tagName === "td") cell.properties["data-label"] = headers[i++] || ""
            }
          }
        }
      } else walk(el)
    }
  }
  return (root: Root) => walk(root)
}
function Result({ children, code, language }: { children?: ReactNode; code?: string; language?: string }) {
  const body = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState("Copy")
  const table = code === undefined
  const Icon = table ? Table2 : Code2
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        code ??
          Array.from(body.current?.querySelectorAll("tr") ?? [], (row) =>
            Array.from(row.cells, (c) => c.textContent).join("\t"),
          ).join("\n"),
      )
      setStatus("Copied")
    } catch {
      setStatus("Select to copy")
    }
    window.setTimeout(() => setStatus("Copy"), 2000)
  }
  return (
    <section
      className={
        "my-4 min-w-0 overflow-hidden rounded-2xl border " +
        (table
          ? "border-indigo-200/70 dark:border-indigo-400/25"
          : "border-slate-700 bg-[#171b28] text-slate-100")
      }
    >
      <div
        className={
          "flex items-center justify-between gap-3 px-4 py-1 text-xs font-semibold " +
          (table ? "bg-indigo-500/[.08] text-indigo-800 dark:text-indigo-200" : "bg-white/5 text-slate-200")
        }
      >
        <span className="flex items-center gap-2">
          <Icon size={15} />
          {table ? "Table" : language === "cpp" ? "C++" : language || "Code"}
        </span>
        <button
          type="button"
          onClick={copy}
          className="flex min-h-9 items-center gap-1.5 rounded-lg px-2 hover:bg-indigo-400/15"
          aria-live="polite"
        >
          {status === "Copied" ? <Check size={14} /> : <Copy size={14} />}
          {status}
        </button>
      </div>
      <div
        ref={body}
        tabIndex={0}
        role="region"
        aria-label={table ? "Scrollable data table" : "Code sample"}
        className="max-w-full overflow-x-auto focus-visible:outline-indigo-500"
      >
        {table ? (
          <table className="w-full border-collapse text-left text-sm leading-6 tabular-nums">
            {children}
          </table>
        ) : (
          <Syntax
            style={vscDarkPlus}
            language={language}
            customStyle={{
              margin: 0,
              background: "transparent",
              fontSize: "14px",
              lineHeight: 1.7,
              padding: "1rem",
            }}
          >
            {code}
          </Syntax>
        )}
      </div>
    </section>
  )
}
export const CoraAnswer = memo(function CoraAnswer({ text }: { text: string }) {
  return (
    <div className="cora-answer">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <CoraBotMark size="xs" />
        Cora
      </div>
      <Markdown
        remarkPlugins={[gfm, math]}
        rehypePlugins={[tableLabels, katex]}
        components={{
          table: ({ children }) => <Result>{children}</Result>,
          pre: ({ children }) => <>{children}</>,
          code: ({ children, className }) => {
            if (children == null) return null
            const value = String(children),
              lang = className?.replace(/^language-/, "")
            return lang || value.endsWith("\n") ? (
              <Result code={value.replace(/\n$/, "")} language={lang === "c++" ? "cpp" : lang} />
            ) : (
              <code className="cora-inline">{children}</code>
            )
          },
          a: ({ href, children }) => (
            <a
              href={href}
              className="font-medium text-indigo-700 underline underline-offset-4 dark:text-indigo-300"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {answerMarkdown(text)}
      </Markdown>
    </div>
  )
})
export function CoraSyncStatus({ retry, busy }: { retry: () => void; busy: boolean }) {
  return (
    <div
      role="alert"
      className="mx-3 mt-2 flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-950 dark:text-amber-100"
    >
      <CloudOff className="hidden shrink-0 sm:block" size={19} />
      <div className="min-w-0 flex-1">
        <strong className="font-semibold">Chat history is out of sync</strong>
        <p className="text-xs leading-5">Keep this tab open until your changes sync.</p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={retry}
        className="flex min-h-10 items-center gap-2 rounded-lg border border-amber-500/40 px-3 font-medium hover:bg-amber-500/10"
      >
        <RefreshCw size={14} />
        {busy ? "Syncing…" : "Retry"}
      </button>
    </div>
  )
}
