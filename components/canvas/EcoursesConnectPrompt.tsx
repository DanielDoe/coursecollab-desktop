"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { studentApiFetch } from "@/lib/auth"
import { EcoursesConnectPanel, type EcoursesConnectionView } from "@/components/canvas/EcoursesConnectPanel"

export function EcoursesConnectPrompt({ role }: { role: "instructor" | "student" }) {
  const endpoint = role === "instructor" ? "/api/instructor/canvas/connection" : "/api/student/canvas/connection"
  const fetchImpl = role === "instructor" ? instructorApiFetch : studentApiFetch
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetchImpl(endpoint)
      .then(async (response) => {
        if (!response.ok || cancelled) return
        const status = (await response.json()) as EcoursesConnectionView
        if (!cancelled && !status.connected && !status.promptDismissed) setOpen(true)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [endpoint, fetchImpl])

  async function dismiss() {
    setOpen(false)
    await fetchImpl(endpoint, { method: "PATCH" }).catch(() => undefined)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) void dismiss() }}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Connect eCourses</DialogTitle>
          <DialogDescription>
            {role === "instructor"
              ? "Link your eCourses account so CourseCollab can post grades, announcements, and course files."
              : "Link your eCourses account so CourseCollab can match you to your courses."}
          </DialogDescription>
        </DialogHeader>
        <EcoursesConnectPanel role={role} fetchImpl={fetchImpl} onConnected={() => setOpen(false)} />
        <div className="flex justify-end">
          <Button type="button" variant="ghost" onClick={() => void dismiss()}>
            Not now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
