"use client"

import { useEffect, useState } from "react"
import { Layers, ArrowRight, LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

export type CreateDeckDraft = {
  title: string
  description: string
}

type Props = {
  open: boolean
  creating?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (draft: CreateDeckDraft) => Promise<void>
}

export function CreateDeckDialog({ open, creating = false, onOpenChange, onSubmit }: Props) {
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")

  useEffect(() => {
    if (!open) return
    setTitle("")
    setDescription("")
  }, [open])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!creating) onOpenChange(next)
      }}
    >
      <DialogContent
        showCloseButton={!creating}
        className="max-h-[92dvh] gap-5 overflow-y-auto rounded-3xl p-5 sm:max-w-[460px] sm:p-6"
      >
        <DialogHeader className="gap-2 text-left">
          <span className="mb-1 grid size-11 place-items-center rounded-2xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]">
            <Layers size={22} />
          </span>
          <DialogTitle className="text-xl font-bold tracking-tight">New deck</DialogTitle>
          <DialogDescription>Give your deck a name, then add your first card.</DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            if (creating || !title.trim()) return
            void onSubmit({
              title: title.trim() || "My flashcards",
              description: description.trim(),
            })
          }}
        >
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-[var(--cc-text)]">Title</span>
            <Input
              disabled={creating}
              className="h-12 rounded-xl px-3.5 text-base"
              required
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Circuit fundamentals"
              autoFocus
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-[var(--cc-text)]">
              Description <span className="text-xs font-normal text-[var(--cc-text)]/70">(optional)</span>
            </span>
            <textarea
              disabled={creating}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What should this deck cover?"
              rows={3}
              className="block w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-3 text-base sm:text-sm text-[var(--cc-text)] outline-none placeholder:text-[var(--cc-text)]/55 focus-visible:border-[var(--cc-accent)]/40"
            />
          </label>
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--cc-text)]/75">
            <span className="inline-flex items-center gap-1.5">
              <LockKeyhole size={14} />
              Private to you
            </span>
            <span aria-label="Description length" className="tabular-nums">
              {description.length} / 500
            </span>
          </div>
          <DialogFooter className="grid grid-cols-[auto_1fr] gap-2 border-t border-[var(--border)] pt-4 sm:grid-cols-[1fr_auto]">
            <Button
              type="button"
              disabled={creating}
              className="h-11 rounded-xl"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={creating || !title.trim()}
              className="h-11 gap-2 rounded-xl bg-[var(--cc-accent)] px-4 text-white hover:bg-[var(--cc-accent-hover)]"
            >
              {creating ? (
                "Creating…"
              ) : (
                <>
                  Create deck <ArrowRight size={16} />
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
