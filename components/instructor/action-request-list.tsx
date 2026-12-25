"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/use-toast"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"

type ActionRequest = {
  id: number
  summary: string
  question: string
  student_name: string
}

export function InstructorActionRequestList() {
  const { toast } = useToast()
  const [requests, setRequests] = useState<ActionRequest[]>([])
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback(async () => {
    const res = await instructorApiFetch("/api/instructor/action-requests", {
      headers: buildInstructorAuthorizedApiHeaders(),
    })
    if (!res.ok) return
    const data = await res.json()
    setRequests(Array.isArray(data.requests) ? data.requests : [])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const resolve = async (requestId: number, action: "approve" | "deny" | "dismiss") => {
    setBusyId(requestId)
    try {
      const res = await instructorApiFetch("/api/instructor/action-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildInstructorAuthorizedApiHeaders(),
        },
        body: JSON.stringify({ requestId, action }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Could not update this request")
      toast({
        title: action === "approve" ? "Request approved" : action === "deny" ? "Request denied" : "Request dismissed",
        description: data.message,
      })
      await load()
    } catch (error) {
      toast({
        title: "Could not update request",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "destructive",
      })
    } finally {
      setBusyId(null)
    }
  }

  if (requests.length === 0) return null

  return (
    <Card className="border-rose-200 dark:border-rose-800/60">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Needs your OK</CardTitle>
        <CardDescription>Nothing changes until you approve it here. There is no approve-all.</CardDescription>
      </CardHeader>
      <CardContent className="divide-y divide-border">
        {requests.map((request) => (
          <div key={request.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium">{request.student_name || "Student"}</p>
              <p className="text-xs text-muted-foreground">{request.summary}</p>
              <p className="text-xs text-muted-foreground">{request.question}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="button" size="sm" disabled={busyId === request.id} onClick={() => void resolve(request.id, "approve")}>
                Approve
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={busyId === request.id} onClick={() => void resolve(request.id, "deny")}>
                Deny
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={busyId === request.id} onClick={() => void resolve(request.id, "dismiss")}>
                Dismiss
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
