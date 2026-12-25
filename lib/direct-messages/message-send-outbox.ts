import type { MessageAttachmentDraft } from "@/lib/direct-messages/attachments"

const OUTBOX_KEY = "cc-dm-send-outbox-v1"

export type MessageSendOutboxEntry = {
  id: string
  createdAt: string
  threadId: number | null
  recipientKind?: "student" | "instructor"
  recipientId?: number
  subject?: string | null
  bodyHtml: string
  attachments: MessageAttachmentDraft[]
  sendUrl: string
}

function readOutbox(scope: string): MessageSendOutboxEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(OUTBOX_KEY + ":" + scope)
    if (!raw) return []
    const parsed = JSON.parse(raw) as MessageSendOutboxEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeOutbox(entries: MessageSendOutboxEntry[], scope: string): void {
  if (typeof window === "undefined") return
  try {
    if (entries.length === 0) {
      window.localStorage.removeItem(OUTBOX_KEY + ":" + scope)
      return
    }
    window.localStorage.setItem(OUTBOX_KEY + ":" + scope, JSON.stringify(entries.slice(0, 5)))
  } catch {
    // ignore quota
  }
}

export function listMessageSendOutbox(scope: string): MessageSendOutboxEntry[] {
  return readOutbox(scope)
}

type PendingMessage = Omit<MessageSendOutboxEntry, "id" | "createdAt" | "sendUrl">

export function samePendingMessage(a: PendingMessage, b: PendingMessage) {
  return (
    a.threadId === b.threadId &&
    a.recipientKind === b.recipientKind &&
    a.recipientId === b.recipientId &&
    (a.subject ?? null) === (b.subject ?? null) &&
    a.bodyHtml === b.bodyHtml &&
    a.attachments.length === b.attachments.length &&
    a.attachments.every((file, index) => file.fileUrl === b.attachments[index].fileUrl)
  )
}

export function saveMessageSendOutbox(
  entry: Omit<MessageSendOutboxEntry, "id" | "createdAt">,
  scope: string,
): void {
  const next: MessageSendOutboxEntry = {
    ...entry,
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}`,
    createdAt: new Date().toISOString(),
  }
  writeOutbox([next, ...readOutbox(scope).filter((e) => !samePendingMessage(e, next))].slice(0, 5), scope)
}

export function clearMessageSendOutbox(id: string, scope: string): void {
  writeOutbox(
    readOutbox(scope).filter((e) => e.id !== id),
    scope,
  )
}

export function clearAllMessageSendOutbox(): void {
  if (typeof window === "undefined") return
  for (const key of Object.keys(window.localStorage)) {
    if (key === OUTBOX_KEY || key.startsWith(OUTBOX_KEY + ":")) window.localStorage.removeItem(key)
  }
}
