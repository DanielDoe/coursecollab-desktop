"use client"
import { useState } from "react"
import { Braces } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
const modes = {
  debug: ["Review code", "Find the first issue, explain its cause and suggest a minimal fix and a test."],
  trace: [
    "Execution trace",
    "Trace this code in a table with line, variable values and output. Ask for missing inputs. Flag undefined behavior.",
  ],
  docs: ["Document code", "Document the purpose, inputs and outputs of this code."],
}
export function CoraCodeDialog({
  mode,
  close,
  send,
}: {
  mode: keyof typeof modes
  close: () => void
  send: (prompt: string) => void
}) {
  const [code, setCode] = useState("")
  const [language, setLanguage] = useState("cpp")
  const [extras, setExtras] = useState(["Comments"])
  const [title, instruction] = modes[mode]
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className="cora-surface max-h-[90dvh] w-[min(94vw,640px)] overflow-auto rounded-2xl">
        <DialogTitle className="flex items-center gap-2">
          <Braces className="text-[var(--cc-accent-dark)]" />
          {title}
        </DialogTitle>
        <DialogDescription>
          Cora will read your code and explain it in this chat. This is an AI walkthrough. Verify the result
          by running your code.
        </DialogDescription>
        <div className="overflow-hidden rounded-xl bg-[#161832] text-white">
          <div className="flex flex-wrap gap-2 border-b border-white/15 p-2">
            {["cpp", "python", "matlab", "other"].map((lang, index) => (
              <button
                key={lang}
                type="button"
                aria-pressed={language === lang}
                onClick={() => setLanguage(lang)}
                className="rounded-lg px-2 py-2 text-xs aria-pressed:bg-[var(--cc-accent)]"
              >
                {["C++", "Python", "MATLAB", "Other"][index]}
              </button>
            ))}
          </div>
          <textarea
            autoFocus
            aria-label="Code to review"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste code here…"
            className="block h-[min(32dvh,280px)] w-full resize-y bg-transparent p-4 font-mono text-sm text-white placeholder:!text-indigo-200 focus:outline-none"
          />
        </div>
        {mode === "docs" && (
          <div className="flex flex-wrap gap-4">
            {["Comments", "README", "UML diagram"].map((item) => (
              <label key={item} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={extras.includes(item)}
                  onChange={(e) =>
                    setExtras(e.target.checked ? [...extras, item] : extras.filter((x) => x !== item))
                  }
                />
                {item}
              </label>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button
            disabled={!code.trim()}
            onClick={() => {
              close()
              send(
                instruction +
                  (mode === "docs" && extras.length ? " Include " + extras.join(", ") + "." : "") +
                  "\n\n```" +
                  (language === "other" ? "" : language) +
                  "\n" +
                  code +
                  "\n```",
              )
            }}
          >
            Send to Cora
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
