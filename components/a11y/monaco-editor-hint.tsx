/** Official Monaco toggle: Control+M enables Tab to move focus out of the editor. */
export const MONACO_LEAVE_HINT =
  "Code editor. Press Control+M to let Tab move focus out of the editor, then press Tab."

export function MonacoEditorHint({ className }: { className?: string }) {
  return (
    <p className={className ?? "mb-1 text-xs text-[var(--cc-text-muted)]"}>
      {MONACO_LEAVE_HINT}
    </p>
  )
}
