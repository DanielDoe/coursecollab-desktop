"use client"

import type { StudentLiveClassroomSession } from "@/lib/codebench-live-classroom-types"
import { useEffect, useState } from "react"
import { Maximize2, Minimize2 } from "lucide-react"
import CodeBenchPage from "@/app/student/codebench/route-content"
import { ensureLocalMonaco } from "@/lib/monaco-editor-local"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Props = {
  className?: string
  /** Prefer starting a specific AI tool tab when the editor mounts. */
  initialTool?: string | null
  /** Bind a classroom assignment when the editor mounts. */
  initialAssignmentId?: string | null
  /** Opt into live-classroom sharing for initialAssignmentId. Homework must pass false. */
  onLiveJoin?: (session: StudentLiveClassroomSession) => void
  joinLive?: boolean
}

export function CodebenchInlineEditor({ className, initialTool = null, initialAssignmentId = null, joinLive = false, onLiveJoin }: Props) {
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    void ensureLocalMonaco()
  }, [])

  useEffect(() => {
    if (initialTool) {
      try {
        sessionStorage.setItem("codebench_hub_tool", initialTool)
      } catch {
        // ignore
      }
    }
  }, [initialTool])

  useEffect(() => {
    if (!expanded) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [expanded])

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]",
        expanded
          ? "fixed inset-3 z-[70] shadow-2xl sm:inset-4"
          : "h-full min-h-0 flex-1",
        className,
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <CodeBenchPage
          embedded
          initialAssignmentId={initialAssignmentId}
          joinLive={joinLive}
          onLiveJoin={onLiveJoin}
          toolbarEnd={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 rounded-md"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? "Exit immersive editor" : "Expand editor"}
              title={expanded ? "Exit immersive (Esc)" : "Expand editor"}
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          }
        />
      </div>
    </div>
  )
}
