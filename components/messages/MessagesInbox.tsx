"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import dynamic from "next/dynamic"
import { announcementScope } from "@/hooks/data/use-faculty-announcements-query"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  RefreshCw,
  Layers,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  SquarePen,
  MessageCircle,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { PORTAL_CTA } from "@/lib/appearance/portal-nav-classes"
import { motion, useReducedMotion } from "framer-motion"
import { getMessagesPortalTheme } from "@/lib/messages-portal-theme"
import { MessagesThemeProvider } from "@/components/messages/messages-theme-context"
import { getMessageAuthHeaders } from "@/lib/direct-messages/client"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { looksLikeHtml, sanitizeMessageHtml, stripHtmlToPlain } from "@/lib/direct-messages/html"
import { messageIsOnlyLocalDeviceFile } from "@/lib/direct-messages/local-device-file"
import {
  MessageComposer,
  isComposerEmpty,
  type MessageAttachmentDraft,
} from "@/components/messages/MessageComposer"
import { attachmentsReadyForSend } from "@/lib/direct-messages/upload-message-attachment-client"
import {
  clearMessageSendOutbox,
  listMessageSendOutbox,
  samePendingMessage,
  saveMessageSendOutbox,
  type MessageSendOutboxEntry,
} from "@/lib/direct-messages/message-send-outbox"
import { MessageAttachmentView } from "@/components/messages/MessageAttachmentView"
import { MessageReactionBar } from "@/components/messages/MessageReactionBar"

import { PresenceAvatar } from "@/components/presence/PresenceAvatar"
import { PresenceStatusPicker } from "@/components/presence/PresenceStatusPicker"
import { RoleWithLastSeen } from "@/components/presence/LastSeenLabel"
import { usePresenceTracking } from "@/components/presence/usePresence"
import { unsentAuditLabel } from "@/lib/direct-messages/message-lifecycle"
import type { ParticipantKind } from "@/lib/direct-messages/types"
import type {
  MessageRecipient,
  MessageReactionGroup,
  ThreadDetail,
  ThreadMessage,
  ThreadSummary,
} from "@/lib/direct-messages/types"

import { MessageParticipantDrawer } from "@/components/messages/MessageParticipantDrawer"
const CanvasInbox = dynamic(() => import("@/components/instructor/AnnouncementCanvas"), {
  loading: () => <ModuleListSkeleton rows={3} />,
})
const common = {
  meta: { persist: false },
  gcTime: 180000,
  staleTime: 20000,
  refetchInterval: 30000,
  retry: false,
}
const emptyThreads: ThreadSummary[] = []
type Decision = { id: number; thread_id: number; summary: string; question: string }
export type MessagesPortal = "student" | "instructor" | "guest" | "camp"

type MessagesInboxProps = {
  portal: MessagesPortal
  /** @deprecated Breadcrumbs carry title; kept for API compatibility */
  title?: string
  /** @deprecated Breadcrumbs carry context; kept for API compatibility */
  description?: string
}

function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const now = new Date()
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
  const sameDay =
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  if (sameDay) return time

  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  if (isYesterday) return `Yesterday ${time}`

  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

/** Fallback last-active time from the other participant's most recent message. */
function lastActiveFromThread(thread: ThreadDetail, kind: ParticipantKind, id: number): string | null {
  let latest: string | null = null
  for (const m of thread.messages) {
    if (m.isMine) continue
    if (m.senderKind !== kind || Number(m.senderId) !== id) continue
    if (!latest || m.createdAt > latest) latest = m.createdAt
  }
  return latest
}

function messagePlainText(body: string): string {
  return looksLikeHtml(body) ? stripHtmlToPlain(body) : body.trim()
}

function splitQuotedReply(input: string): { quote: string | null; body: string; messageId: number | null } {
  const text = input.replace(/\r\n/g, "\n").trim()
  if (!text || !/^\s*>/.test(text)) return { quote: null, body: text, messageId: null }
  const lines = text.split("\n")
  const quoteLines: string[] = []
  let index = 0
  let messageId: number | null = null
  while (index < lines.length) {
    const line = lines[index] ?? ""
    if (/^\s*>/.test(line)) {
      const bare = line.replace(/^\s*>\s?/, "")
      const marker = bare.trim().match(/^\[\[m:(\d+)\]\]$/)
      if (marker) messageId = Number(marker[1])
      else quoteLines.push(bare)
      index += 1
      continue
    }
    if (line.trim() === "" && /^\s*>/.test(lines[index + 1] ?? "")) {
      quoteLines.push("")
      index += 1
      continue
    }
    break
  }
  const quote = quoteLines.join("\n").trim()
  const body = lines.slice(index).join("\n").trim()
  return quote ? { quote, body, messageId } : { quote: null, body: text, messageId: null }
}

function matchQuotedMessage(
  quote: string,
  messages: { id: number; body: string }[],
  beforeId: number,
): number | null {
  const needle = quote.replace(/\s+/g, " ").trim().toLowerCase()
  if (needle.length < 8) return null
  const slice = needle.slice(0, 140)
  let found: number | null = null
  for (const message of messages) {
    if (message.id >= beforeId) continue
    const plain = message.body
      .replace(/<[^>]+>/g, " ")
      .replace(/&gt;/gi, ">")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
    if (plain.includes(slice) || slice.includes(plain.slice(0, Math.min(plain.length, 80)))) found = message.id
  }
  return found
}

function MessageBody({
  message,
  onOpenQuote,
}: {
  message: ThreadMessage
  onOpenQuote?: (messageId: number | null, quote: string) => void
}) {
  if (message.unsent) {
    return (
      <p className="text-xs italic leading-snug text-slate-500 dark:text-slate-400">
        {unsentAuditLabel(Boolean(message.unsentByMe), message.senderName)}
      </p>
    )
  }
  const plain = messagePlainText(message.body)
  const quoted = splitQuotedReply(plain)
  const localFileOnly = messageIsOnlyLocalDeviceFile(plain)
  const html = plain && !localFileOnly && looksLikeHtml(message.body) ? sanitizeMessageHtml(message.body) : null
  const hasAttachments = message.attachments.length > 0
  const emptyShell = (!plain || localFileOnly) && !hasAttachments

  return (
    <div className="space-y-2">
      {emptyShell ? (
        <p className="text-xs italic text-slate-500 dark:text-slate-400">
          {localFileOnly
            ? message.isMine
              ? "Photo didn't upload. Tap the photo button and choose the picture."
              : "Photo didn't upload. Ask them to tap the photo button and choose the picture."
            : message.isMine
              ? "Attachment missing — the photo or file may not have finished uploading. Use + → Photo and send it again."
              : "Attachment missing — the photo or file may not have finished uploading. Ask them to resend using + → Photo."}
        </p>
      ) : null}
      {quoted.quote ? (
        <button
          type="button"
          className="mb-1.5 block w-full whitespace-pre-wrap rounded-lg border-l-[3px] border-current/70 bg-black/10 px-2.5 py-1.5 text-left text-xs leading-snug"
          onClick={() => onOpenQuote?.(quoted.messageId, quoted.quote ?? "")}
        >
          {quoted.quote}
        </button>
      ) : null}
      {quoted.quote ? (
        quoted.body ? (
          <p className="whitespace-pre-wrap break-words">{quoted.body}</p>
        ) : null
      ) : html ? (
        <div
          className={cn(
            "prose prose-sm dark:prose-invert max-w-none [&_p]:my-0.5 [&_a]:underline break-words",
            message.isMine && "!text-white [&_*]:!text-inherit",
          )}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : plain && !localFileOnly ? (
        <p className="whitespace-pre-wrap break-words">{plain}</p>
      ) : null}
      {hasAttachments && (
        <div className="flex flex-col gap-2 pt-0.5">
          {message.attachments.map((a) => (
            <MessageAttachmentView key={a.id} attachment={a} isMine={message.isMine} />
          ))}
        </div>
      )}
    </div>
  )
}

export function MessagesInbox({ portal }: MessagesInboxProps) {
  const uiTheme = getMessagesPortalTheme(portal)
  const isStudentDash = portal === "student" || portal === "guest"
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedThreadId = searchParams.get("thread") ? Number(searchParams.get("thread")) : null

  const faculty = portal === "instructor"
  const highlightId = useId()
  const reduceMotion = useReducedMotion()
  const glide = faculty && !reduceMotion
  const [canvas, setCanvas] = useState(false)
  const [litMessageId, setLitMessageId] = useState<number | null>(null)
  const [composeOpen, setComposeOpen] = useState(false)
  const [mobileShowChat, setMobileShowChat] = useState(false)
  const [recipientQuery, setRecipientQuery] = useState("")
  const [recipientResults, setRecipientResults] = useState<MessageRecipient[]>([])
  const [searchingRecipients, setSearchingRecipients] = useState(false)
  const [selectedRecipient, setSelectedRecipient] = useState<MessageRecipient | null>(null)
  const [participantProfileOpen, setParticipantProfileOpen] = useState(false)
  const [newSubject, setNewSubject] = useState("")
  const [draftHtml, setDraftHtml] = useState("")
  const [draftAttachments, setDraftAttachments] = useState<MessageAttachmentDraft[]>([])
  const [sending, setSending] = useState(false)
  const [unsendingId, setUnsendingId] = useState<number | null>(null)
  const [reactingId, setReactingId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [decidingId, setDecidingId] = useState<number | null>(null)
  const [threadSearch, setThreadSearch] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [threadSort, setThreadSort] = useState<"newest" | "oldest" | "unread">("newest")
  const [sendOutbox, setSendOutbox] = useState<MessageSendOutboxEntry[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const basePath = useMemo(() => {
    switch (portal) {
      case "instructor":
        return "/faculty/dashboard/communication/messages"
      case "guest":
        return "/guest/messages"
      case "camp":
        return "/student/dashboard-v2/summer-camp/messages"
      default:
        return "/student/dashboard-v2/messages"
    }
  }, [portal])

  const authHeaders = useMemo(() => getMessageAuthHeaders(), [])

  const messageActor = useMemo(() => {
    const headers = authHeaders as Record<string, string>
    const studentId = headers["x-student-id"]?.trim()
    if (studentId) return { kind: "student" as const, id: Number(studentId) }
    const instructorId = headers["x-instructor-id"]?.trim()
    if (instructorId && /^\d+$/.test(instructorId)) {
      return { kind: "instructor" as const, id: Number(instructorId) }
    }
    return null
  }, [authHeaders])

  const client = useQueryClient()
  const scope = useMemo(() => {
    const h = new Headers(authHeaders)
    return [
      "messages",
      portal,
      h.get("x-student-id") ?? h.get("x-instructor-id"),
      h.get("x-university-id"),
      h.get("x-course-id"),
      h.get("x-academic-term-id"),
      h.get("x-session-id"),
      h.get("x-session-code"),
    ]
  }, [authHeaders, portal])
  const outboxKey = JSON.stringify(scope)
  const listKey = [...scope, "list"],
    threadKey = [...scope, "thread", selectedThreadId]
  const list = useQuery({
    ...common,
    queryKey: listKey,
    enabled: !!messageActor && !canvas,
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/messages/threads", { headers: authHeaders, cache: "no-store", signal })
      if (!res.ok) throw Error("Could not load inbox")
      return (await res.json()).threads as ThreadSummary[]
    },
  })
  const threads = list.data ?? emptyThreads,
    loadingThreads = list.isLoading
  const unread = threads.some((t) => Number(t.id) === selectedThreadId && t.unreadCount > 0)
  const detail = useQuery({
    ...common,
    queryKey: threadKey,
    enabled: !!messageActor && !!selectedThreadId && !composeOpen && !canvas,
    staleTime: unread ? 0 : 10000,
    refetchInterval: 15000,
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/messages/threads/" + selectedThreadId, {
        headers: authHeaders,
        signal,
        cache: "no-store",
      })
      if (!res.ok) throw Error("Could not load conversation")
      return (await res.json()).thread as ThreadDetail
    },
  })
  const thread = detail.data ?? null,
    loadingThread = detail.isLoading
  const decisionFeed = useQuery({
    ...common,
    queryKey: [...scope, "requests"],
    enabled: faculty && !!selectedThreadId && !canvas && !composeOpen,
    queryFn: async ({ signal }) => {
      const res = await instructorApiFetch("/api/instructor/action-requests", {
        headers: buildInstructorAuthorizedApiHeaders(),
        signal,
        cache: "no-store",
      })
      if (!res.ok) throw Error("Decisions unavailable")
      return (await res.json()).requests as Decision[]
    },
  })
  const refetchDetail = detail.refetch
  const decisions = (decisionFeed.data ?? []).filter((row) => Number(row.thread_id) === selectedThreadId)
  useEffect(() => {
    if (!thread || !unread || detail.isFetching || detail.isError || canvas || composeOpen) return
    if (detail.dataUpdatedAt < list.dataUpdatedAt) {
      void refetchDetail()
      return
    }
    client.setQueryData<ThreadSummary[]>([...scope, "list"], (old) =>
      old?.map((t) => (Number(t.id) === selectedThreadId ? { ...t, unreadCount: 0 } : t)),
    )
  }, [
    selectedThreadId,
    scope,
    client,
    thread,
    unread,
    list.dataUpdatedAt,
    detail.dataUpdatedAt,
    refetchDetail,
    detail.isFetching,
    detail.isError,
    canvas,
    composeOpen,
  ])
  function setThread(next: ThreadDetail | ((prev: ThreadDetail | undefined) => ThreadDetail | undefined)) {
    void client.cancelQueries({ queryKey: threadKey })
    client.setQueryData<ThreadDetail>(threadKey, next)
  }
  const loadThreads = () => client.invalidateQueries({ queryKey: listKey })
  const presenceParticipants = useMemo(() => {
    const list: Array<{ kind: ParticipantKind; id: number }> = []
    for (const t of threads) {
      list.push({ kind: t.otherParticipant.kind, id: t.otherParticipant.id })
    }
    if (thread) {
      list.push({ kind: thread.otherParticipant.kind, id: thread.otherParticipant.id })
      for (const m of thread.messages) {
        if (!m.isMine) list.push({ kind: m.senderKind, id: Number(m.senderId) })
      }
    }
    if (selectedRecipient) {
      list.push({ kind: selectedRecipient.kind, id: selectedRecipient.id })
    }
    return [...new Map(list.map((p) => [p.kind + ":" + p.id, p])).values()]
  }, [threads, thread, selectedRecipient])

  const { getStatus, getLastSeenAt, getManualStatus } = usePresenceTracking(presenceParticipants)

  const drawerParticipant = thread?.otherParticipant ?? selectedRecipient ?? null

  const activeId = useRef(selectedThreadId)
  activeId.current = selectedThreadId
  const nearEnd = useRef(true)
  const lastPulse = useRef(0)
  const [typing, setTyping] = useState(false)
  const typingPath = thread && !canvas ? `/api/messages/threads/${thread.id}/typing` : null
  useEffect(() => {
    setTyping(false)
    lastPulse.current = 0
    if (!typingPath || composeOpen) return
    let closed = false,
      busy = false
    const timer = setInterval(async () => {
      if (document.hidden || busy) return
      busy = true
      try {
        const res = await fetch(typingPath, { headers: authHeaders, signal: AbortSignal.timeout(4500) })
        const value = res.ok && (await res.json()).typing
        if (!closed) setTyping(Boolean(value))
      } catch {
        if (!closed) setTyping(false)
      } finally {
        busy = false
      }
    }, 3000)
    return () => {
      closed = true
      clearInterval(timer)
    }
  }, [typingPath, composeOpen, authHeaders])
  function pulse(active: boolean) {
    if (!typingPath || (active ? Date.now() - lastPulse.current < 2400 : !lastPulse.current)) return
    lastPulse.current = active ? Date.now() : 0
    void fetch(typingPath, { method: active ? "PUT" : "DELETE", headers: authHeaders }).catch(() => {})
  }
  const resetDraft = () => {
    setDraftHtml("")
    setDraftAttachments([])
  }

  useEffect(() => {
    setSendOutbox(listMessageSendOutbox(outboxKey))
  }, [outboxKey])

  const currentDraft = {
    threadId: composeOpen ? null : selectedThreadId,
    recipientKind: composeOpen ? selectedRecipient?.kind : undefined,
    recipientId: composeOpen ? selectedRecipient?.id : undefined,
    subject: composeOpen ? newSubject.trim() || null : null,
    bodyHtml: draftHtml,
    attachments: draftAttachments,
  }
  function clearDeliveredDraft() {
    const match = sendOutbox.find((entry) => samePendingMessage(entry, currentDraft))
    if (match) {
      clearMessageSendOutbox(match.id, outboxKey)
      setSendOutbox(listMessageSendOutbox(outboxKey))
    }
  }

  function rememberFailedSend(entry: Omit<MessageSendOutboxEntry, "id" | "createdAt">) {
    saveMessageSendOutbox(entry, outboxKey)
    setSendOutbox(listMessageSendOutbox(outboxKey))
  }

  async function retryOutboxEntry(entry: MessageSendOutboxEntry) {
    setSending(true)
    setError(null)
    try {
      const url = entry.threadId != null ? `/api/messages/threads/${entry.threadId}` : "/api/messages/threads"
      const payload =
        entry.threadId != null
          ? { body: entry.bodyHtml, attachments: entry.attachments }
          : {
              recipientKind: entry.recipientKind,
              recipientId: entry.recipientId,
              subject: entry.subject ?? null,
              body: entry.bodyHtml,
              attachments: entry.attachments,
            }
      const res = await fetch(url, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as { thread?: ThreadDetail; threadId?: number; error?: string }
      if (!res.ok) throw new Error(data.error || "Send failed")
      clearMessageSendOutbox(entry.id, outboxKey)
      setSendOutbox(listMessageSendOutbox(outboxKey))
      const matched = samePendingMessage(entry, currentDraft)
      if (matched) {
        resetDraft()
        setComposeOpen(false)
        setSelectedRecipient(null)
        setNewSubject("")
      }
      void loadThreads()
      if (data.thread && Number(data.thread.id) === activeId.current) setThread(data.thread)
      else if (matched && data.threadId) openThread(data.threadId, true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Retry failed")
    } finally {
      setSending(false)
    }
  }

  useEffect(() => {
    if (selectedThreadId && Number.isFinite(selectedThreadId)) {
      nearEnd.current = true
      resetDraft()
      setCanvas(false)
      setComposeOpen(false)
      setMobileShowChat(true)
    } else {
      setMobileShowChat(false)
    }
  }, [selectedThreadId])

  useEffect(() => {
    setParticipantProfileOpen(false)
  }, [
    selectedThreadId,
    selectedRecipient?.id,
    selectedRecipient?.kind,
    thread?.otherParticipant.id,
    thread?.otherParticipant.kind,
  ])

  async function decideInChat(requestId: number, action: "approve" | "deny" | "dismiss") {
    setDecidingId(requestId)
    const res = await instructorApiFetch("/api/instructor/action-requests", {
      method: "POST",
      headers: buildInstructorAuthorizedApiHeaders(),
      body: JSON.stringify({ requestId, action }),
    }).catch(() => null)
    setDecidingId(null)
    if (!res?.ok) {
      setError("Could not save that choice.")
      return
    }
    void client.invalidateQueries({ queryKey: [...scope, "requests"] })
    void client.invalidateQueries({ queryKey: threadKey })
  }

  useEffect(() => {
    const pane = messagesEndRef.current?.parentElement
    if (!pane || typeof ResizeObserver === "undefined") return
    let width = pane.clientWidth
    const observer = new ResizeObserver(() => {
      if (pane.clientWidth === width) return
      width = pane.clientWidth
      if (nearEnd.current) pane.scrollTop = pane.scrollHeight
    })
    observer.observe(pane)
    return () => observer.disconnect()
  }, [thread?.id, loadingThread])

  useEffect(() => {
    const pane = messagesEndRef.current?.parentElement
    if (pane && nearEnd.current)
      pane.scrollTo({
        top: pane.scrollHeight,
        behavior:
          pane.scrollTop > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant",
      })
  }, [thread?.messages.length, thread?.coraTyping, loadingThread])

  useEffect(() => {
    if (!composeOpen || selectedRecipient || canvas) return
    const q = recipientQuery.trim()
    if (q.length < 2) {
      setRecipientResults([])
      return
    }
    const controller = new AbortController()
    let current = true
    setRecipientResults([])
    const timer = setTimeout(async () => {
      setSearchingRecipients(true)
      try {
        const data = await client.fetchQuery({
          ...common,
          staleTime: 60000,
          queryKey: [...scope, "recipients", q.toLowerCase()],
          queryFn: async () => {
            const res = await fetch("/api/messages/recipients?q=" + encodeURIComponent(q), {
              headers: authHeaders,
              signal: controller.signal,
              cache: "no-store",
            })
            if (!res.ok) throw Error()
            return (await res.json()).recipients as MessageRecipient[]
          },
        })
        if (current) setRecipientResults(data)
      } catch {
        if (current) setError("Search unavailable. Try again.")
      } finally {
        if (current) setSearchingRecipients(false)
      }
    }, 250)
    return () => {
      current = false
      controller.abort()
      clearTimeout(timer)
      setSearchingRecipients(false)
    }
  }, [recipientQuery, composeOpen, authHeaders, selectedRecipient, client, scope, canvas])

  function openThread(id: number, sent = false) {
    if (sending && !sent) return
    if (selectedThreadId === id && !composeOpen) return
    if (
      !sent &&
      !isComposerEmpty(draftHtml, draftAttachments) &&
      !window.confirm("Discard the current draft and switch conversations?")
    )
      return
    setError(null)
    router.push(`${basePath}?thread=${id}`, { scroll: false })
  }

  async function handleSendNew() {
    if (sending || !selectedRecipient || isComposerEmpty(draftHtml, draftAttachments)) return
    const ready = attachmentsReadyForSend(draftAttachments)
    if (draftAttachments.length !== ready.length) {
      setError(
        "Attachments are still uploading or failed — wait for them to finish or remove them before sending.",
      )
      return
    }
    setSending(true)
    setError(null)
    try {
      const res = await fetch("/api/messages/threads", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientKind: selectedRecipient.kind,
          recipientId: selectedRecipient.id,
          subject: newSubject.trim() || null,
          body: draftHtml,
          attachments: ready,
        }),
      })
      const data = (await res.json()) as { threadId?: number; error?: string }
      if (!res.ok) throw new Error(data.error || "Send failed")
      clearDeliveredDraft()
      resetDraft()
      setNewSubject("")
      setComposeOpen(false)
      setSelectedRecipient(null)
      setRecipientQuery("")
      void loadThreads()
      if (data.threadId) openThread(data.threadId, true)
    } catch (e) {
      rememberFailedSend({
        threadId: null,
        recipientKind: selectedRecipient.kind,
        recipientId: selectedRecipient.id,
        subject: newSubject.trim() || null,
        bodyHtml: draftHtml,
        attachments: ready,
        sendUrl: "/api/messages/threads",
      })
      setError((e instanceof Error ? e.message : "Send failed") + " Check your connection before retrying.")
    } finally {
      setSending(false)
    }
  }

  async function handleReact(messageId: number, emoji: string) {
    if (!thread) return
    setReactingId(messageId)
    setError(null)
    try {
      const res = await fetch(`/api/messages/threads/${thread.id}/messages/${messageId}/reactions`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      })
      const data = (await res.json()) as {
        reactions?: MessageReactionGroup[]
        error?: string
      }
      if (!res.ok) throw new Error(data.error || "Reaction failed")
      setThread((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          messages: prev.messages.map((m) =>
            Number(m.id) === messageId ? { ...m, reactions: data.reactions ?? [] } : m,
          ),
        }
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reaction failed")
    } finally {
      setReactingId(null)
    }
  }

  async function handleReply() {
    if (
      sending ||
      !thread ||
      Number(thread.id) !== activeId.current ||
      isComposerEmpty(draftHtml, draftAttachments)
    )
      return
    const ready = attachmentsReadyForSend(draftAttachments)
    if (draftAttachments.length !== ready.length) {
      setError(
        "Attachments are still uploading or failed — wait for them to finish or remove them before sending.",
      )
      return
    }
    setSending(true)
    setError(null)
    try {
      const res = await fetch(`/api/messages/threads/${thread.id}`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          body: draftHtml,
          attachments: ready,
        }),
      })
      const data = (await res.json()) as { thread?: ThreadDetail; error?: string }
      if (!res.ok) throw new Error(data.error || "Send failed")
      clearDeliveredDraft()
      pulse(false)
      if (activeId.current !== Number(thread.id)) {
        void loadThreads()
        return
      }
      nearEnd.current = true
      resetDraft()
      if (data.thread && Number(data.thread.id) === activeId.current) setThread(data.thread)
      void loadThreads()
    } catch (e) {
      rememberFailedSend({
        threadId: thread.id,
        bodyHtml: draftHtml,
        attachments: ready,
        sendUrl: `/api/messages/threads/${thread.id}`,
      })
      setError((e instanceof Error ? e.message : "Send failed") + " Check your connection before retrying.")
    } finally {
      setSending(false)
    }
  }

  async function handleUnsend(messageId: number) {
    if (!thread) return
    setUnsendingId(messageId)
    setError(null)
    try {
      const res = await fetch(`/api/messages/threads/${thread.id}/messages/${messageId}?mode=unsend`, {
        method: "DELETE",
        headers: authHeaders,
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) throw new Error(data.error || "Could not undo send")
      setThread((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          messages: prev.messages.map((m) =>
            Number(m.id) === messageId
              ? {
                  ...m,
                  body: "",
                  unsent: true,
                  unsentByMe: true,
                  canUnsend: false,
                  canEdit: false,
                  attachments: [],
                }
              : m,
          ),
        }
      })
      void loadThreads()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not undo send")
    } finally {
      setUnsendingId(null)
    }
  }

  const showListPanel = !mobileShowChat && !composeOpen
  const showChatPanel = mobileShowChat || composeOpen

  const filteredThreads = useMemo(() => {
    let list = [...threads]
    if (unreadOnly) {
      list = list.filter((t) => t.unreadCount > 0)
    }
    const q = threadSearch.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (t) =>
          t.otherParticipant.displayName.toLowerCase().includes(q) ||
          t.title?.toLowerCase().includes(q) ||
          t.participants?.some(
            (p) => p.displayName.toLowerCase().includes(q) || p.email?.toLowerCase().includes(q),
          ) ||
          (t.subject?.toLowerCase().includes(q) ?? false) ||
          (t.lastMessage?.body.toLowerCase().includes(q) ?? false),
      )
    }
    list.sort((a, b) => {
      if (threadSort === "unread") {
        if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount
      }
      const aTime = new Date(a.lastMessage?.createdAt ?? a.updatedAt).getTime()
      const bTime = new Date(b.lastMessage?.createdAt ?? b.updatedAt).getTime()
      return threadSort === "oldest" ? aTime - bTime : bTime - aTime
    })
    return list
  }, [threads, threadSearch, unreadOnly, threadSort])

  const openCompose = () => {
    if (sending || composeOpen) return
    if (
      !isComposerEmpty(draftHtml, draftAttachments) &&
      !window.confirm("Discard the current draft and start a new message?")
    )
      return
    setError(null)
    setComposeOpen(true)
    setSelectedRecipient(null)
    setRecipientQuery("")
    setNewSubject("")
    resetDraft()
    setMobileShowChat(true)
    router.push(basePath, { scroll: false })
  }

  const unreadTotal = threads.reduce((total, t) => total + t.unreadCount, 0)
  const refresh = () => {
    setError(null)
    void list.refetch()
    if (selectedThreadId && !composeOpen) {
      void refetchDetail()
      if (faculty) void decisionFeed.refetch()
    }
  }
  const inboxToolbar = (
    <div className={faculty ? "flex items-center gap-1 pb-3" : "flex flex-wrap items-center gap-2"}>
      <div className={faculty ? "relative min-w-0 flex-1" : "relative min-w-0 flex-1 basis-[min(100%,14rem)]"}>
        <Search
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2",
            isStudentDash ? "text-[var(--cc-text-muted)]" : "text-slate-400",
          )}
        />
        <Input
          value={threadSearch}
          onChange={(e) => setThreadSearch(e.target.value)}
          aria-label="Search conversations"
          placeholder={faculty ? "Search…" : "Search conversations..."}
          className={cn(
            "h-10 rounded-full pl-9 pr-9 shadow-none focus-visible:ring-1 focus-visible:ring-[var(--cc-accent)]/30",
            isStudentDash
              ? "border border-[var(--border)] bg-[var(--muted)]/40"
              : "border-0 bg-[var(--cc-accent-soft)] placeholder:text-slate-600 dark:placeholder:text-slate-300",
          )}
        />
        {threadSearch && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setThreadSearch("")}
            className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 rounded-full p-0"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full" aria-label="Sort conversations">
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 sm:w-48">
            <DropdownMenuLabel>Sort by</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={threadSort}
              onValueChange={(v) => setThreadSort(v as typeof threadSort)}
            >
              <DropdownMenuRadioItem value="newest">Newest first</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="oldest">Oldest first</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="unread">Unread first</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setUnreadOnly((v) => !v)}
          className={cn(
            "h-10 w-10 rounded-full",
            unreadOnly &&
              (isStudentDash
                ? "bg-[var(--cc-accent)] text-white hover:bg-[var(--cc-accent-hover)] hover:text-white"
                : cn(uiTheme.page.cta, "hover:opacity-90")),
          )}
          aria-pressed={unreadOnly}
          title="Unread only"
          aria-label="Unread only"
        >
          <CheckCircle2 className="h-4 w-4" />
        </Button>

        {!faculty && (threadSearch || unreadOnly) && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setThreadSearch("")
              setUnreadOnly(false)
            }}
            className={cn(
              "h-10 w-10 rounded-full",
              isStudentDash ? "text-[var(--cc-accent-dark)]" : "text-slate-600",
            )}
            aria-label="Clear filters"
          >
            <X className="h-4 w-4" />
          </Button>
        )}

        {!faculty && (
          <Button
            type="button"
            onClick={openCompose}
            className={cn(
              "h-10 rounded-full px-4",
              isStudentDash ? PORTAL_CTA : cn(uiTheme.page.cta, "shadow-md"),
            )}
          >
            <Plus className="h-4 w-4 mr-1.5" aria-hidden />
            New message
          </Button>
        )}
      </div>
    </div>
  )

  const inboxGrid = (
    <div
      className={cn(
        "grid grid-cols-1 grid-rows-[minmax(0,1fr)] flex-1 min-h-0",
        faculty
          ? "@min-[44rem]:grid-cols-[minmax(17rem,32%)_minmax(0,1fr)]"
          : "md:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]",
        isStudentDash ? "gap-3 p-3 md:p-4 md:pt-0" : "gap-3 md:gap-4",
      )}
    >
      {/* Thread list */}
      <aside
        className={cn(
          "overflow-hidden flex flex-col min-h-0 min-w-0",
          faculty &&
            showListPanel &&
            "@max-[44rem]:motion-safe:animate-in @max-[44rem]:motion-safe:fade-in @max-[44rem]:motion-safe:slide-in-from-left-2 duration-200 ease-out",
          isStudentDash
            ? "rounded-xl bg-[var(--muted)]/30"
            : faculty
              ? "@min-[44rem]:border-r border-[var(--border)] @min-[44rem]:pr-3"
              : "rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-slate-950/40 backdrop-blur-sm shadow-sm",
          !showListPanel && (faculty ? "hidden @min-[44rem]:flex" : "hidden md:flex"),
        )}
      >
        {faculty ? (
          <>
            {inboxToolbar}
            <div className="flex gap-2 justify-between items-center px-2 pb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>
                {unreadOnly ? "Unread" : "Conversations"} · {filteredThreads.length}
              </span>
              {threadSearch || unreadOnly ? (
                <button
                  className="text-[var(--cc-accent)]"
                  onClick={() => {
                    setThreadSearch("")
                    setUnreadOnly(false)
                  }}
                >
                  Clear filters
                </button>
              ) : unreadTotal > 0 ? (
                <span>{unreadTotal} unread</span>
              ) : null}
            </div>
          </>
        ) : !isStudentDash ? (
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center gap-2 shrink-0">
            <MessageCircle className={cn("h-4 w-4", uiTheme.page.iconText)} />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Conversations
              {filteredThreads.length !== threads.length ? (
                <span className="ml-1.5 font-normal text-slate-500">({filteredThreads.length})</span>
              ) : null}
            </span>
          </div>
        ) : null}
        <motion.div
          layoutScroll={faculty}
          className={faculty ? "overflow-y-auto overscroll-contain flex-1 pr-1" : "overflow-y-auto flex-1 p-2"}
        >
          {loadingThreads ? (
            <div className="p-8 flex justify-center text-slate-500">
              <div
                role="status"
                aria-label="Loading messages"
                className="w-full space-y-3 p-3 motion-safe:animate-pulse"
              >
                <div className="h-14 w-3/4 rounded-2xl bg-muted" />
                <div className="ml-auto h-12 w-1/2 rounded-2xl bg-muted" />
              </div>
            </div>
          ) : threads.length === 0 ? (
            <p
              className={cn(
                "p-5 text-sm",
                isStudentDash ? "text-[var(--cc-text-muted)]" : "text-slate-500 dark:text-slate-400",
              )}
            >
              {faculty
                ? "No conversations in this section yet."
                : "No conversations yet. Message an instructor or classmate to get started."}
            </p>
          ) : filteredThreads.length === 0 ? (
            <p className="p-5 text-sm text-[var(--cc-text-muted)]">No conversations match your search.</p>
          ) : (
            <ul className="space-y-1">
              {filteredThreads.map((t) => {
                const selected = selectedThreadId === t.id
                const lastFromMe =
                  Boolean(messageActor) &&
                  Boolean(t.lastMessage) &&
                  t.lastMessage!.senderKind === messageActor!.kind &&
                  Number(t.lastMessage!.senderId) === messageActor!.id

                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      disabled={sending}
                      aria-current={selected ? "true" : undefined}
                      onClick={() => openThread(t.id)}
                      className={cn(
                        "relative isolate w-full text-left flex gap-3 px-2.5 py-2.5 rounded-xl motion-safe:transition-colors",
                        selected && !glide && "bg-[var(--cc-accent-soft)]",
                        !selected && "hover:bg-[var(--muted)]/50 dark:hover:bg-white/[0.04]",
                      )}
                    >
                      {selected && glide && (
                        <motion.span
                          aria-hidden="true"
                          layoutId={highlightId}
                          initial={false}
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="pointer-events-none absolute inset-0 -z-10 rounded-xl bg-[var(--cc-accent-soft)]"
                        />
                      )}
                      <PresenceAvatar
                        name={t.otherParticipant.displayName}
                        status={getStatus(t.otherParticipant.kind, t.otherParticipant.id)}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={cn(
                              "text-sm truncate",
                              selected || t.unreadCount > 0
                                ? "font-semibold text-slate-900 dark:text-slate-100"
                                : "font-medium text-slate-800 dark:text-slate-200",
                            )}
                          >
                            {t.title || t.otherParticipant.displayName}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums leading-5">
                            {faculty
                              ? formatWhen(t.lastMessage?.createdAt ?? t.updatedAt).split(",")[0]
                              : formatWhen(t.lastMessage?.createdAt ?? t.updatedAt)}
                          </span>
                        </div>
                        {t.lastMessage ? (
                          <p
                            className={cn(
                              "text-xs mt-0.5 line-clamp-2",
                              t.unreadCount > 0 && !selected
                                ? "text-slate-700 dark:text-slate-300 font-medium"
                                : "text-slate-500 dark:text-slate-400",
                            )}
                          >
                            {lastFromMe ? "You: " : ""}
                            {messageIsOnlyLocalDeviceFile(messagePlainText(t.lastMessage.body))
                              ? "Photo didn't upload"
                              : messagePlainText(t.lastMessage.body)}
                          </p>
                        ) : (
                          <p className="text-xs mt-0.5 text-slate-400 italic">No messages yet</p>
                        )}
                      </div>
                      {t.unreadCount > 0 && (
                        <Badge
                          className={cn(
                            "shrink-0 self-center text-white text-[10px] px-1.5 py-0 min-w-[1.25rem] justify-center",
                            uiTheme.page.cta,
                          )}
                        >
                          {t.unreadCount}
                        </Badge>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </motion.div>
      </aside>

      {/* Chat panel */}
      <section
        key={faculty ? (composeOpen ? "compose" : (thread?.id ?? "inbox")) : "chat"}
        className={cn(
          "flex min-h-0 min-w-0 flex-col overflow-hidden",
          faculty &&
            (thread || composeOpen) &&
            "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-2 duration-200 ease-out",
          isStudentDash
            ? "rounded-xl bg-[var(--muted)]/20"
            : faculty
              ? "rounded-2xl bg-[var(--muted)]/25"
              : "rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-slate-950/40 backdrop-blur-sm shadow-sm",
          !showChatPanel && (faculty ? "hidden @min-[44rem]:flex" : "hidden md:flex"),
        )}
      >
        {composeOpen && !selectedThreadId ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-5">
            <header className="mb-5 flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300">
                <SquarePen className="size-5" />
              </span>
              <h2 className="flex-1 text-lg font-semibold tracking-tight">New message</h2>
              <button
                type="button"
                className="grid size-10 place-items-center rounded-full bg-slate-100 text-slate-600 hover:text-foreground dark:bg-white/10 dark:text-slate-200"
                onClick={() => {
                  if (!isComposerEmpty(draftHtml, draftAttachments) && !window.confirm("Discard this draft?"))
                    return
                  resetDraft()
                  setComposeOpen(false)
                  setMobileShowChat(false)
                }}
                disabled={sending}
                title="Cancel"
                aria-label="Cancel"
              >
                <X className="size-5" />
              </button>
            </header>
            <div className="rounded-[1.6rem] border border-slate-200 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.06)] focus-within:border-indigo-400 focus-within:ring-[3px] focus-within:ring-indigo-500/10 dark:border-white/15 dark:bg-[#202126]">
              <div className="mx-4 border-b dark:border-white/10 sm:mx-5">
                <div className="flex min-h-14 items-center gap-3">
                  <label
                    htmlFor="message-recipient"
                    className="w-14 shrink-0 text-sm font-medium text-muted-foreground"
                  >
                    To
                  </label>
                  {!selectedRecipient ? (
                    <input
                      id="message-recipient"
                      autoComplete="off"
                      value={recipientQuery}
                      onChange={(e) => {
                        setRecipientQuery(e.target.value)
                        setSelectedRecipient(null)
                      }}
                      placeholder="Search by name or email"
                      className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-slate-500 sm:text-sm dark:placeholder:text-slate-400"
                    />
                  ) : (
                    <div className="flex min-w-0 items-center gap-1 rounded-full bg-indigo-50 px-1.5 py-1 dark:bg-indigo-400/15">
                      <button
                        type="button"
                        onClick={() => setParticipantProfileOpen(true)}
                        className="flex min-w-0 items-center gap-2 text-sm font-medium text-indigo-800 dark:text-indigo-200"
                        aria-label="View profile and shared files"
                      >
                        <PresenceAvatar
                          name={selectedRecipient.displayName}
                          status={getStatus(selectedRecipient.kind, selectedRecipient.id)}
                          size="sm"
                        />
                        <span className="truncate">{selectedRecipient.displayName}</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Remove recipient"
                        className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-indigo-200/50"
                        onClick={() => {
                          setSelectedRecipient(null)
                          setRecipientQuery("")
                          setRecipientResults([])
                        }}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
                {searchingRecipients && (
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" /> Searching…
                  </p>
                )}
                {recipientResults.length > 0 && !selectedRecipient && (
                  <ul className="border border-slate-200 dark:border-white/10 rounded-xl overflow-hidden max-h-44 overflow-y-auto bg-white dark:bg-slate-900">
                    {recipientResults.map((r) => {
                      const blocked = r.messageable === false
                      const row = (
                        <>
                          <PresenceAvatar
                            name={r.displayName}
                            status={blocked ? "offline" : getStatus(r.kind, r.id)}
                            size="sm"
                          />
                          <span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{r.displayName}</span>
                            <span className="block text-xs text-slate-500">{r.subtitle}</span>
                          </span>
                        </>
                      )
                      return (
                        <li key={`${r.kind}-${r.id}`}>
                          {blocked ? (
                            <div
                              className="w-full text-left px-3 py-2.5 text-sm flex gap-3 items-center opacity-45 cursor-not-allowed bg-slate-50/80 dark:bg-white/[0.02]"
                              aria-disabled
                              title="Demo account — message your instructor instead"
                            >
                              {row}
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="w-full text-left px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-white/[0.04] text-sm flex gap-3 items-center"
                              onClick={() => {
                                setSelectedRecipient(r)
                                setRecipientQuery(r.displayName)
                                setRecipientResults([])
                              }}
                            >
                              {row}
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
              <div className="mx-4 flex min-h-14 items-center gap-3 border-b sm:mx-5 dark:border-white/10">
                <label
                  htmlFor="message-subject"
                  className="w-14 shrink-0 text-sm font-medium text-muted-foreground"
                >
                  Subject
                </label>
                <input
                  id="message-subject"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Add a subject (optional)"
                  className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-slate-500 sm:text-sm dark:placeholder:text-slate-400"
                />
              </div>
              <MessageComposer
                className="border-0 shadow-none focus-within:ring-0"
                minHeight={148}
                value={draftHtml}
                onChange={setDraftHtml}
                attachments={draftAttachments}
                onAttachmentsChange={setDraftAttachments}
                onSubmit={() => void handleSendNew()}
                disabled={sending}
                showSend
                sending={sending}
                sendDisabled={!selectedRecipient}
              />
            </div>
          </div>
        ) : loadingThread ? (
          <div className="flex-1 flex items-center justify-center text-slate-500">
            <div
              role="status"
              aria-label="Loading messages"
              className="w-full space-y-3 p-3 motion-safe:animate-pulse"
            >
              <div className="h-14 w-3/4 rounded-2xl bg-muted" />
              <div className="ml-auto h-12 w-1/2 rounded-2xl bg-muted" />
            </div>
          </div>
        ) : thread ? (
          <>
            <header className="px-4 py-3 flex items-center gap-3 shrink-0 bg-[var(--muted)]/25 dark:bg-slate-900/40">
              <button
                type="button"
                className={cn(
                  faculty ? "@min-[44rem]:hidden" : "md:hidden",
                  "inline-flex size-9 items-center justify-center rounded-lg hover:bg-[var(--muted)]",
                )}
                onClick={() => {
                  if (!isComposerEmpty(draftHtml, draftAttachments) && !window.confirm("Discard this reply?"))
                    return
                  resetDraft()
                  setMobileShowChat(false)
                  router.push(basePath, { scroll: false })
                }}
                disabled={sending}
                aria-label="Back to inbox"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setParticipantProfileOpen(true)}
                className="rounded-full shrink-0 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                aria-label="View profile and shared files"
              >
                <PresenceAvatar
                  name={thread.otherParticipant.displayName}
                  status={getStatus(thread.otherParticipant.kind, thread.otherParticipant.id)}
                />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate min-w-0">
                    {thread.otherParticipant.displayName}
                  </p>
                  <PresenceStatusPicker className="shrink-0 hidden sm:inline-flex" />
                </div>
                <RoleWithLastSeen
                  role={thread.otherParticipant.subtitle}
                  status={getStatus(thread.otherParticipant.kind, thread.otherParticipant.id)}
                  lastSeenAt={
                    getLastSeenAt(thread.otherParticipant.kind, thread.otherParticipant.id) ??
                    lastActiveFromThread(thread, thread.otherParticipant.kind, thread.otherParticipant.id)
                  }
                  manualStatus={getManualStatus(thread.otherParticipant.kind, thread.otherParticipant.id)}
                />
                {thread.subject && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                    Re: {thread.subject}
                  </p>
                )}
              </div>
            </header>

            <div className="px-4 pb-2 sm:hidden">
              <PresenceStatusPicker />
            </div>

            <div
              onScroll={(e) => {
                const el = e.currentTarget
                nearEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90
              }}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-6 py-5 space-y-5 bg-[var(--muted)]/20"
            >
              {thread.messages.map((m) => (
                <div
                  key={m.id}
                  id={`dm-${m.id}`}
                  className={cn(
                    "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 duration-200 flex gap-2.5 max-w-[min(88%,42rem)] items-start rounded-xl",
                    m.isMine ? "ml-auto flex-row-reverse" : "mr-auto",
                    litMessageId === Number(m.id) && "ring-2 ring-[var(--cc-accent)]",
                  )}
                >
                  {!m.isMine && (
                    <PresenceAvatar name={m.senderName} status={getStatus(m.senderKind, Number(m.senderId))} />
                  )}
                  <div className={cn("min-w-0 flex-1", m.isMine && "flex flex-col items-end")}>
                    <div
                      className={cn("flex items-baseline gap-2 mb-1 leading-none", m.isMine && "flex-row-reverse")}
                    >
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {portal === "instructor" && m.fromCourseBot ? "Cora" : m.senderName}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatWhen(m.createdAt)}
                      </span>
                    </div>

                    <MessageReactionBar
                      messageId={m.id}
                      reactions={m.reactions}
                      isMine={m.isMine}
                      onReact={handleReact}
                      reacting={reactingId === m.id}
                    >
                      <div
                        className={cn(
                          "rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed shadow-sm max-w-full [overflow-wrap:anywhere]",
                          m.isMine
                            ? "bg-indigo-600 text-white rounded-br-md"
                            : "rounded-bl-md bg-[var(--card)] dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-white/10",
                        )}
                      >
                        <MessageBody
                          message={m}
                          onOpenQuote={(embeddedId, quote) => {
                            const id = embeddedId ?? matchQuotedMessage(quote, thread.messages, Number(m.id))
                            if (id == null) return
                            setLitMessageId(id)
                            document
                              .getElementById(`dm-${id}`)
                              ?.scrollIntoView({ behavior: "smooth", block: "center" })
                            window.setTimeout(
                              () => setLitMessageId((current) => (current === id ? null : current)),
                              1400,
                            )
                          }}
                        />
                      </div>
                    </MessageReactionBar>
                    {m.canUnsend ? (
                      <button
                        type="button"
                        className="mt-1 text-[11px] text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                        onClick={() => void handleUnsend(Number(m.id))}
                        disabled={unsendingId === Number(m.id)}
                      >
                        {unsendingId === Number(m.id) ? "Undoing…" : "Undo send"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
              {typing || thread.coraTyping ? (
                <div
                  className={`${portal === "instructor" ? "ml-auto" : "mr-auto"} flex max-w-[min(88%,42rem)] flex-col gap-1 ${portal === "instructor" ? "items-end" : "items-start"}`}
                >
                  {typing || portal === "instructor" ? (
                    <span role="status" className="text-xs font-semibold text-[var(--cc-accent)]">
                      {typing ? "Typing…" : "Cora"}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-3 py-2 dark:bg-slate-800">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:0ms] dark:bg-slate-300" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:150ms] dark:bg-slate-300" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:300ms] dark:bg-slate-300" />
                  </span>
                </div>
              ) : null}
              <div ref={messagesEndRef} />
            </div>

            <footer className="max-h-[65%] shrink-0 overflow-y-auto px-2 pb-3 pt-2 sm:px-4 sm:pb-4">
              {portal === "instructor" && decisions.length > 0 ? (
                <div className="mb-3 space-y-2">
                  {decisions.map((decision) => (
                    <div
                      key={decision.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2.5"
                    >
                      <p className="text-[11px] font-semibold text-[var(--cc-accent)]">Only you see this</p>
                      <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                        {decision.summary || decision.question}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-8"
                          disabled={decidingId === decision.id}
                          onClick={() => void decideInChat(decision.id, "approve")}
                        >
                          Approve
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8"
                          disabled={decidingId === decision.id}
                          onClick={() => void decideInChat(decision.id, "deny")}
                        >
                          Deny
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8"
                          disabled={decidingId === decision.id}
                          onClick={() => void decideInChat(decision.id, "dismiss")}
                        >
                          Dismiss
                        </Button>
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Nothing is changed until you pick one. They only see a reply you type.
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
              {!draftHtml.replace(/<[^>]*>/g, "").trim() &&
                !draftAttachments.length &&
                thread.messages.length > 0 &&
                !sending && (
                  <div
                    aria-label="Suggested replies"
                    className="flex gap-1.5 mb-2 overflow-x-auto [scrollbar-width:none]"
                  >
                    {(thread.messages.at(-1)?.isMine
                      ? [
                          ["Follow up", "Following up on this"],
                          ["Add detail", "One more detail"],
                        ]
                      : [
                          ["Thanks!", "Thanks, that helps!"],
                          ["Clarify", "Could you clarify?"],
                          ["What’s next?", "What’s next?"],
                        ]
                    ).map(([short, label]) => (
                      <button
                        key={label}
                        type="button"
                        title={label}
                        className="shrink-0 rounded-full bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-indigo-400/20"
                        onClick={() => setDraftHtml("<p>" + label + "</p>")}
                      >
                        <span className="sm:hidden">{short}</span>
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    ))}
                  </div>
                )}
              <MessageComposer
                key={thread.id}
                value={draftHtml}
                onChange={(html) => {
                  setDraftHtml(html)
                  pulse(Boolean(html.replace(/<[^>]*>/g, "").trim()))
                }}
                attachments={draftAttachments}
                onAttachmentsChange={setDraftAttachments}
                onSubmit={() => void handleReply()}
                disabled={sending}
                compact
                showSend
                sending={sending}
                placeholder="Write a reply…"
                minHeight={24}
              />
            </footer>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400">
            <div
              className={cn("h-14 w-14 rounded-2xl flex items-center justify-center mb-4", uiTheme.page.iconBg)}
            >
              <Mail className={cn("h-7 w-7 opacity-80", uiTheme.page.iconText)} />
            </div>
            {faculty ? (
              <>
                <h2 className="font-semibold text-[var(--foreground)]">Choose a conversation</h2>
                <p className="mt-1 text-sm">Read replies, view shared files or start a new message.</p>
                {unreadTotal > 0 && (
                  <Button
                    className="mt-4"
                    variant="outline"
                    onClick={() => {
                      setThreadSearch("")
                      setUnreadOnly(true)
                    }}
                  >
                    Show unread · {unreadTotal}
                  </Button>
                )}
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Your inbox is ready</p>
                <p className="text-xs mt-1 max-w-xs">
                  Pick a conversation or start a new message to an instructor.
                </p>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )

  return (
    <MessagesThemeProvider theme={uiTheme}>
      <div
        className={
          faculty
            ? "@container flex flex-col min-w-0 w-full h-[calc(100dvh-11rem)] min-h-[22rem] p-3 lg:p-4"
            : "flex flex-col h-[min(78dvh,780px)] min-h-[360px] md:min-h-[520px] w-full min-w-0"
        }
      >
        {faculty && (
          <div className="flex items-center gap-2 flex-wrap shrink-0 mb-3">
            <div className="relative inline-flex rounded-full bg-[var(--muted)] p-1 mr-auto text-sm">
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-[var(--cc-accent-soft)] motion-safe:transition-transform",
                  canvas && "translate-x-full",
                )}
              />
              {["Messages", "eCourses"].map((text, i) => (
                <button
                  key={text}
                  aria-pressed={canvas === !!i}
                  aria-label={i ? "eCourses Canvas" : "Messages"}
                  disabled={sending || draftAttachments.some((a) => a.uploadState === "uploading")}
                  onClick={() => setCanvas(!!i)}
                  className={cn(
                    "relative flex items-center justify-center gap-1 h-8 w-[5.75rem] @min-[28rem]:w-28 rounded-full font-medium text-xs @min-[28rem]:text-sm",
                    canvas === !!i && "text-[var(--cc-accent-dark)]",
                  )}
                >
                  {i ? <Layers className="size-4" /> : <MessageCircle className="size-4" />}
                  {text}
                </button>
              ))}
            </div>
            {!canvas && (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-9"
                  aria-label="Refresh messages"
                  disabled={list.isFetching || detail.isFetching}
                  onClick={refresh}
                >
                  <RefreshCw className={cn("size-4", list.isFetching && "animate-spin")} />
                </Button>
                <Button
                  size="sm"
                  aria-label="New message"
                  title="New message"
                  disabled={composeOpen || sending}
                  onClick={openCompose}
                  className="h-9 px-2 @min-[28rem]:px-3"
                >
                  <SquarePen className="size-4" />
                  <span className="hidden @min-[28rem]:inline">New message</span>
                </Button>
              </>
            )}
          </div>
        )}
        {canvas ? (
          <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 space-y-3">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <h2 className="font-semibold">Canvas inbox</h2>
              <Button variant="outline" size="sm" asChild>
                <a href="https://ecourses.pvamu.edu/conversations" target="_blank" rel="noopener noreferrer">
                  Open Canvas Inbox
                </a>
              </Button>
            </div>
            <CanvasInbox inbox scope={announcementScope()} />
          </section>
        ) : (
          <>
            {(list.isError || detail.isError || decisionFeed.isError) && (
              <div role="alert" className="mb-2 flex items-center justify-between text-sm">
                Couldn’t refresh {list.isError ? "conversations" : detail.isError ? "this thread" : "requests"}.{" "}
                <Button variant="outline" size="sm" onClick={refresh}>
                  Retry
                </Button>
              </div>
            )}
            {sendOutbox.length > 0 && (
              <div className="shrink-0 max-h-36 overflow-y-auto mb-3 space-y-2">
                {sendOutbox.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-950 dark:text-amber-100"
                  >
                    <span className="min-w-0">
                      Unsent ·{" "}
                      {entry.threadId
                        ? threads.find((t) => Number(t.id) === entry.threadId)?.otherParticipant.displayName ||
                          "Conversation"
                        : entry.subject || "New message"}
                      {entry.attachments.length > 0
                        ? ` (${entry.attachments.length} attachment${entry.attachments.length === 1 ? "" : "s"})`
                        : ""}
                      <span className="block line-clamp-1 break-all">
                        {messagePlainText(entry.bodyHtml).slice(0, 80)}
                      </span>
                    </span>
                    <div className="flex gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8"
                        disabled={sending}
                        onClick={() => void retryOutboxEntry(entry)}
                      >
                        Retry send
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8"
                        onClick={() => {
                          clearMessageSendOutbox(entry.id, outboxKey)
                          setSendOutbox(listMessageSendOutbox(outboxKey))
                        }}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {error && (
              <p className="text-sm text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2 shrink-0 mb-4">
                {error}
              </p>
            )}

            {faculty ? (
              inboxGrid
            ) : isStudentDash ? (
              <section className="flex flex-col flex-1 min-h-0 rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
                <div className={cn("shrink-0 p-4 sm:p-5", showChatPanel && "hidden md:block")}>{inboxToolbar}</div>
                {inboxGrid}
              </section>
            ) : (
              <div className="flex flex-col gap-4 flex-1 min-h-0">
                <div className="shrink-0">{inboxToolbar}</div>
                {inboxGrid}
              </div>
            )}
          </>
        )}
        {participantProfileOpen && drawerParticipant && (
          <MessageParticipantDrawer
            open={participantProfileOpen && drawerParticipant != null}
            onOpenChange={setParticipantProfileOpen}
            participant={drawerParticipant}
            messages={thread?.messages ?? []}
            presenceStatus={
              drawerParticipant ? getStatus(drawerParticipant.kind, drawerParticipant.id) : undefined
            }
            lastSeenAt={
              drawerParticipant
                ? (getLastSeenAt(drawerParticipant.kind, drawerParticipant.id) ??
                  (thread ? lastActiveFromThread(thread, drawerParticipant.kind, drawerParticipant.id) : null))
                : null
            }
            manualStatus={drawerParticipant ? getManualStatus(drawerParticipant.kind, drawerParticipant.id) : null}
          />
        )}
      </div>
    </MessagesThemeProvider>
  )
}
