"use client"
import { useState } from "react"
import { FileText, ImageIcon, X } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import type { ChatAttachment } from "@/lib/cora/chat-attachments"

function image(file: ChatAttachment) {
  return file.dataUrl?.startsWith("data:image/")
    ? file.dataUrl
    : file.previewUrl?.startsWith("data:image/jpeg;base64,")
      ? file.previewUrl
      : undefined
}
function details(file: ChatAttachment) {
  const type = file.kind === "image" ? "Image" : file.name.split(".").pop()?.toUpperCase().slice(0, 8)
  return [
    type,
    file.size < 1024 ? file.size + " B" : (file.size / 1024).toFixed(1) + " KB",
    file.truncated ? (file.kind === "image" ? "Preview" : "Excerpt") : null,
  ]
    .filter(Boolean)
    .join(" · ")
}
export function CoraFiles({ files, remove }: { files: ChatAttachment[]; remove?: (id: string) => void }) {
  const [selected, select] = useState<string>()
  const active = files.find((f) => f.id === selected)
  return (
    <>
      <div
        className={
          "flex min-w-0 flex-wrap gap-2 py-1 " +
          (remove
            ? "max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:pb-2 sm:max-h-[20dvh] sm:overflow-y-auto"
            : "justify-end")
        }
      >
        {files.map((f) => {
          const Icon = f.kind === "image" ? ImageIcon : FileText
          return (
            <div
              key={f.id}
              className="flex w-52 shrink-0 max-w-full items-center rounded-xl border bg-background text-foreground shadow-sm hover:border-indigo-400"
            >
              <button
                type="button"
                aria-label={"Preview " + f.name}
                onClick={() => select(f.id)}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-xl p-2 text-left"
              >
                <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                  {image(f) ? (
                    <img src={image(f)} alt="" className="size-full object-cover" />
                  ) : (
                    <Icon size={18} />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{f.name}</span>
                  <span className="block text-xs text-muted-foreground">{details(f)}</span>
                </span>
              </button>
              {remove && (
                <button
                  type="button"
                  aria-label={"Remove " + f.name}
                  className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-muted"
                  onClick={() => remove(f.id)}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <Dialog
        open={!!active}
        onOpenChange={(open) => {
          if (!open) select(undefined)
        }}
      >
        {active && (
          <DialogContent className="cora-surface max-h-[90dvh] max-w-[94vw] overflow-auto sm:max-w-2xl">
            <DialogHeader className="min-w-0 pr-6">
              <DialogTitle className="break-all">{active.name}</DialogTitle>
              <DialogDescription>
                {details(active)}
                {active.kind === "image" && !active.dataUrl
                  ? " · Only a small preview is retained when available."
                  : active.truncated
                    ? " · Only the displayed excerpt is shared with Cora."
                    : ""}
              </DialogDescription>
            </DialogHeader>
            {active.kind === "image" ? (
              image(active) ? (
                <img
                  src={image(active)}
                  alt={active.name}
                  className="mx-auto max-h-[65dvh] max-w-full object-contain"
                />
              ) : (
                <p>Preview unavailable. Attach the original to use it again.</p>
              )
            ) : (
              <pre className="min-w-0 whitespace-pre-wrap rounded-xl bg-muted p-4 text-sm [overflow-wrap:anywhere]">
                {active.text}
              </pre>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}
