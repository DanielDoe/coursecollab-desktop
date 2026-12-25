"use client"

import dynamic from "next/dynamic"
import { memo, useEffect, useRef, useState } from "react"
import type { editor } from "monaco-editor"
import {
  applyCodebenchMonacoTheme,
  bindMonacoUndoRedo,
  codebenchEditorOptions,
  registerCodebenchMonacoThemes,
} from "@/lib/codebench-monaco-themes"
import { useCodebenchMonacoTheme } from "@/hooks/use-codebench-monaco-theme"
import { cn } from "@/lib/utils"
import { MonacoEditorHint } from "@/components/a11y/monaco-editor-hint"
import { forceMonacoModelTokenization } from "@/lib/monaco-utils"
import { ensureLocalMonaco } from "@/lib/monaco-editor-local"

function syncMonacoLanguageAndTokens(
  monaco: typeof import("monaco-editor"),
  model: editor.ITextModel,
  language: string,
) {
  monaco.editor.setModelLanguage(model, language)
  forceMonacoModelTokenization(model)
}

const MonacoBase = dynamic(() => import("@monaco-editor/react"), { ssr: false })
const MonacoEditor = memo(MonacoBase)

type QuizAssessmentMonacoEditorProps = {
  height: string | number
  language: string
  value: string
  onChange?: (value: string) => void
  onEdit?: (before:string, after:string)=>void
  onMount?: (editor: editor.IStandaloneCodeEditor, monaco: typeof import("monaco-editor")) => void
  options?: editor.IStandaloneEditorConstructionOptions
  className?: string
}

export function QuizAssessmentMonacoEditor({
  height,
  language,
  value,
  onChange,
  onEdit,
  onMount,
  options,
  className,
}: QuizAssessmentMonacoEditorProps) {
  const { editorTheme } = useCodebenchMonacoTheme()
  const monacoRef = useRef<typeof import("monaco-editor") | null>(null)
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const previous = useRef(value)
  const change = (next: string) => {
    if (next !== previous.current) onEdit?.(previous.current, next)
    previous.current = next
    onChange?.(next)
  }
  const plainEditing = useRef(false)
  const [mode, setMode] = useState<"loading" | "monaco" | "plain">("loading")

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      if (!cancelled) setMode((current) => (current === "loading" ? "plain" : current))
    }, 8000)
    ensureLocalMonaco()
      .then(() => {
        if (!cancelled && !plainEditing.current) setMode("monaco")
      })
      .catch(() => {
        if (!cancelled) setMode("plain")
      })
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    applyCodebenchMonacoTheme(monacoRef.current, editorTheme)
  }, [editorTheme])

  useEffect(() => {
    const editorInstance = editorRef.current
    previous.current = value
    const monaco = monacoRef.current
    if (!editorInstance || !monaco) return
    const model = editorInstance.getModel()
    if (!model) return
    if (model.getValue() !== value) {
      model.setValue(value)
    }
    syncMonacoLanguageAndTokens(monaco, model, language)
  }, [value, language])

  return (
    <div data-quiz-code-editor className={cn("min-h-0", className)}>
      <MonacoEditorHint />
      {mode !== "monaco" ? (
        <textarea
          value={value}
          aria-label="Code answer"
          readOnly={options?.readOnly}
          onFocus={() => { plainEditing.current = true }}
          onChange={(event) => change(event.target.value)}
          className="w-full resize-y rounded-md border border-[var(--border)] bg-[var(--card)] p-3 font-mono text-sm"
          style={{ height, minHeight: 160 }}
        />
      ) : (
      <MonacoEditor
        height={height}
        language={language}
        theme={editorTheme}
        value={value}
        beforeMount={(monaco) => {
          registerCodebenchMonacoThemes(monaco)
        }}
        onMount={(editorInstance, monaco) => {
          editorRef.current = editorInstance
          monacoRef.current = monaco
          bindMonacoUndoRedo(editorInstance)
          applyCodebenchMonacoTheme(monaco, editorTheme)
          const model = editorInstance.getModel()
          if (model) {
            syncMonacoLanguageAndTokens(monaco, model, language)
          }
          onMount?.(editorInstance, monaco)
        }}
        onChange={(next, event) => { if (!event.isFlush) change(next ?? "") }}
        options={{
          ...codebenchEditorOptions(),
          ...options,
        }}
      />
      )}
    </div>
  )
}
