"use client"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyReadScope, facultyReadQuery } from "@/lib/data/faculty-read"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { useToast } from "@/hooks/use-toast"
import type { InstructorNotificationDetail as Notice } from "@/components/instructor/InstructorNotificationDetailDialog"
export const inboxSize = 20
const moduleKey = "faculty-inbox"
type Feed = {
  notifications: Notice[]
  total: number
  unread_count: number
  archived: number
  matched: number
  types: string[]
}
type Action = { id: number; action: "read" | "unread" | "archive" | "restore" } | { action: "all" }
export function safeInboxLink(link: string | null) {
  if (!link || !/^\/(faculty|instructor|module)\//.test(link) || link.includes("\\")) return null
  const base = "/faculty/dashboard"
  const targets: Record<string, string> = {
    "/instructor/office-hours": "/learning-center/office-hours",
    "/instructor/results": "/analytics?section=results",
    "/module/messages": "/communication/messages",
    "/module/reports": "/analytics?section=reports",
    "/module/playground": "/course/playground",
    "/instructor/messages": "/communication/messages",
    "/instructor/projects": "/management/projects",
    "/instructor/groups": "/management/groups",
  }
  const [path] = link.split(/[?#]/)
  if (targets[path])
    return base + targets[path] + link.slice(path.length).replace(/^\?/, targets[path].includes("?") ? "&" : "?")
  return link
    .replace(/^\/instructor\/dashboard-v2\//, base + "/")
    .replace(/^\/instructor\/results\//, base + "/results/")
}
export function useInbox(mode = "all", type = "", q = "", page = 1, bell = false) {
  const scope = facultyReadScope(moduleKey)
  const client = useQueryClient(),
    { toast } = useToast()
  const params = new URLSearchParams({ limit: String(inboxSize), mode, type, q, page: String(page) })
  const options = facultyReadQuery<Feed>(moduleKey, "instructor/notifications?" + params, 60000, mode !== "canvas")
  const feed = useQuery({
    ...options,
    meta: { persist: false },
    refetchInterval: bell ? 90000 : false,
    refetchOnWindowFocus: bell,
  })
  const change = useMutation({
    mutationFn: async (input: Action) => {
      if (JSON.stringify(scope) !== JSON.stringify(facultyReadScope(moduleKey))) throw Error("Course changed")
      const res = await instructorApiFetch(
        "/api/instructor/notifications" + (input.action === "all" ? "/mark-all-read" : ""),
        input.action === "all"
          ? { method: "POST" }
          : {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ notification_id: input.id, action: input.action }),
            },
      )
      if (!res.ok || !(await res.json()).success) throw Error("Save failed")
    },
    onSuccess: async (_, input) => {
      await client.invalidateQueries({ queryKey: scope.slice(0, 3) })
      if (input.action === "all") toast({ title: "Inbox marked as read" })
    },
    onError: () => toast({ title: "Couldn’t update notifications. Try again.", variant: "destructive" }),
  })
  function markAll() {
    if (
      !change.isPending &&
      window.confirm("Mark every notification in this inbox as read, including other pages and hidden results?")
    )
      change.mutate({ action: "all" })
  }
  return { feed, change, markAll, enabled: options.enabled }
}
export function useNotice(id: number | null) {
  return useQuery({
    ...facultyReadQuery<{ notification: Notice }>(
      moduleKey,
      "instructor/notifications?id=" + id,
      120000,
      id !== null,
    ),
    meta: { persist: false },
  })
}
