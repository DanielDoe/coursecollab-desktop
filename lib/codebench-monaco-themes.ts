type MonacoEditor = {
  editor: {
    defineTheme: (name: string, data: import("monaco-editor").editor.IStandaloneThemeData) => void
    setTheme: (name: string) => void
  }
}

export type CodebenchMonacoThemeName = "codebench-dark" | "codebench-light"

export function applyCodebenchMonacoTheme(
  monaco: MonacoEditor | null | undefined,
  theme: CodebenchMonacoThemeName,
) {
  if (!monaco) return
  monaco.editor.setTheme(theme)
}

/** CourseCollab purple + gold Monaco themes for CodeBench. */
export function registerCodebenchMonacoThemes(monaco: MonacoEditor) {
  monaco.editor.defineTheme("codebench-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "94a3b8", fontStyle: "italic" },
      { token: "keyword", foreground: "c4b5fd", fontStyle: "bold" },
      { token: "string", foreground: "fcd34d" },
      { token: "number", foreground: "7dd3fc" },
      { token: "type", foreground: "a5b4fc" },
      { token: "function", foreground: "e9d5ff" },
      { token: "variable", foreground: "e2e8f0" },
    ],
    colors: {
      "editor.background": "#0c0f16",
      "editor.foreground": "#e2e8f0",
      "editorLineNumber.foreground": "#94a3b8",
      "editorLineNumber.activeForeground": "#eaaa00",
      "editorGutter.background": "#080b10",
      "editor.selectionBackground": "#582c8355",
      "editor.lineHighlightBackground": "#582c8318",
      "editorCursor.foreground": "#eaaa00",
      "editorWidget.background": "#131825",
      "editorWidget.border": "#582c8340",
      "scrollbarSlider.background": "#582c8333",
      "scrollbarSlider.hoverBackground": "#582c8355",
    },
  })

  monaco.editor.defineTheme("codebench-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "526077", fontStyle: "italic" },
      { token: "keyword", foreground: "582c83", fontStyle: "bold" },
      { token: "string", foreground: "b45309" },
      { token: "number", foreground: "0369a1" },
    ],
    colors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#0f172a",
      "editorLineNumber.foreground": "#526077",
      "editorLineNumber.activeForeground": "#582c83",
      "editorGutter.background": "#f8fafc",
      "editorCursor.foreground": "#582c83",
      "editor.selectionBackground": "#582c8328",
      "editor.lineHighlightBackground": "#582c830c",
    },
  })
}

export function codebenchEditorOptions() {
  return {
    minimap: { enabled: false },
    fontSize: 13,
    fontFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace",
    fontLigatures: true,
    lineNumbers: "on" as const,
    wordWrap: "on" as const,
    bracketPairColorization: { enabled: true },
    cursorBlinking: "smooth" as const,
    cursorSmoothCaretAnimation: "on" as const,
    smoothScrolling: true,
    padding: { top: 14, bottom: 14 },
    glyphMargin: false,
    folding: true,
    lineDecorationsWidth: 8,
    lineNumbersMinChars: 3,
    scrollBeyondLastLine: false,
    renderLineHighlight: "all" as const,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    // Monaco's default autoIndent "full" rewrites the line and shifts the caret.
    formatOnType: false,
    formatOnPaste: false,
    autoIndent: "keep" as const,
  }
}

type MonacoUndoRedoEditor = {
  getDomNode?: () => HTMLElement | null
  trigger: (source: string, handlerId: string, payload: null) => void
  onDidDispose?: (listener: () => void) => { dispose: () => void }
  onDidFocusEditorText?: (listener: () => void) => { dispose: () => void }
  hasTextFocus?: () => boolean
}

/** Actions the desktop Edit menu can ask the focused Monaco instance to run. */
export type MonacoEditAction = "undo" | "redo" | "cut" | "copy" | "paste" | "selectAll" | "find" | "comment"

const MONACO_EDIT_COMMAND: Record<MonacoEditAction, string> = {
  undo: "undo",
  redo: "redo",
  cut: "editor.action.clipboardCutAction",
  copy: "editor.action.clipboardCopyAction",
  paste: "editor.action.clipboardPasteAction",
  selectAll: "editor.action.selectAll",
  find: "actions.find",
  comment: "editor.action.commentLine",
}

const boundEditors = new Set<MonacoUndoRedoEditor>()
let lastFocusedEditor: MonacoUndoRedoEditor | null = null

function runMonacoEdit(editor: MonacoUndoRedoEditor, action: MonacoEditAction) {
  editor.trigger("keyboard", MONACO_EDIT_COMMAND[action], null)
}

function isNonMonacoEditable(): boolean {
  const el = document.activeElement
  if (!(el instanceof HTMLElement)) return false
  if (el.closest(".monaco-editor")) return false
  const tag = el.tagName
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true
  return el.isContentEditable
}

function pickMonacoEditor(): MonacoUndoRedoEditor | null {
  for (const editor of boundEditors) {
    if (editor.hasTextFocus?.()) return editor
  }
  if (isNonMonacoEditable()) return null
  if (lastFocusedEditor && boundEditors.has(lastFocusedEditor)) return lastFocusedEditor
  return null
}

function isUndoRedoShortcut(event: KeyboardEvent): "undo" | "redo" | null {
  if (event.altKey || (!event.metaKey && !event.ctrlKey)) return null
  const key = event.key.toLowerCase()
  if (key === "z" && !event.shiftKey) return "undo"
  if (key === "z" && event.shiftKey) return "redo"
  if (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey) return "redo"
  return null
}

function installGlobalMonacoEditBridge() {
  const host = window as Window & {
    __ccMonacoHistory?: (action: "undo" | "redo") => boolean
    __ccMonacoEdit?: (action: MonacoEditAction) => boolean
  }
  host.__ccMonacoEdit = (action) => {
    const editor = pickMonacoEditor()
    if (!editor) return false
    runMonacoEdit(editor, action)
    return true
  }
  host.__ccMonacoHistory = (action) => host.__ccMonacoEdit?.(action) ?? false
}

/**
 * Keep Monaco's own copy/paste/select-all/find keybindings.
 * Only intercept undo/redo: accessibility mode focuses a hidden textarea, and
 * the browser then undoes that textarea instead of the editor model.
 * The desktop Edit menu calls `window.__ccMonacoEdit` on click (accelerators
 * are not registered, so typing still reaches Monaco).
 */
export function bindMonacoUndoRedo(editor: MonacoUndoRedoEditor): () => void {
  const node = editor.getDomNode?.()
  if (!node) return () => {}

  boundEditors.add(editor)
  installGlobalMonacoEditBridge()

  const markFocused = () => {
    lastFocusedEditor = editor
  }
  node.addEventListener("focusin", markFocused)
  const focusSub = editor.onDidFocusEditorText?.(markFocused)
  if (editor.hasTextFocus?.()) markFocused()

  const onKeyDown = (event: KeyboardEvent) => {
    const action = isUndoRedoShortcut(event)
    if (!action) return
    event.preventDefault()
    event.stopPropagation()
    runMonacoEdit(editor, action)
  }
  node.addEventListener("keydown", onKeyDown, true)

  const detach = () => {
    node.removeEventListener("focusin", markFocused)
    node.removeEventListener("keydown", onKeyDown, true)
    focusSub?.dispose()
    boundEditors.delete(editor)
    if (lastFocusedEditor === editor) lastFocusedEditor = null
  }
  const subscription = editor.onDidDispose?.(detach)
  return () => {
    detach()
    subscription?.dispose()
  }
}
