"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowUp,
  Blocks,
  X,
  ClipboardPaste,
  FileUp,
  Github,
  Library,
  Loader2,
  Maximize2,
  Minimize2,
  PanelRight,
  Plus,
  Wand2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useAppearance } from "@/components/appearance/AppearanceProvider"
import dynamic from "next/dynamic"
import { FacultyCoraToolPicker } from "./FacultyCoraToolPicker"
import { facultyCoraScope, invalidateFacultyReads } from "@/lib/cora/faculty-cora-cache"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { CoraChatBubble } from "@/components/cora/CoraChatBubble"
import { CoraActionCard } from "@/components/cora/CoraActionCard"
import { CoraUiPayloadCard } from "@/components/cora/CoraUiPayloadCard"
import { CoraThreadOutline } from "@/components/cora/CoraThreadOutline"
import { CoraFollowUps } from "@/components/cora/CoraFollowUps"
import { followUpsForCoraUi } from "@/lib/cora/models/ui-payloads"
import { CoraTransactionPlanCard } from "@/components/cora/CoraTransactionPlanCard"
import { CoraBotMark } from "@/components/cora/CoraBotMark"
import { CoraLogo } from "@/components/cora/CoraLogo"
import { CoraThinkingIndicator } from "@/components/cora/CoraThinkingIndicator"
import { CoraImportedQuestionPreview } from "@/components/cora/CoraImportedQuestionPreview"
import { FacultyCoraQuestionBankDraftModal } from "@/components/cora/platform/FacultyCoraQuestionBankDraftModal"
import { FacultyCoraImportCourseDialog } from "@/components/cora/platform/FacultyCoraImportCourseDialog"
import { FacultyCoraGithubFixDialog } from "@/components/cora/platform/FacultyCoraGithubFixDialog"
import { FacultyCoraSessionSidebar } from "@/components/cora/platform/FacultyCoraSessionSidebar"
import {
  deleteFacultyCoraThread,
  generateFacultyCoraQuestions,
  ingestFacultyCoraDocument,
  listFacultyCoraThreads,
  sendFacultyCoraChat,
  scheduleFacultyCoraAutomation,
  upsertFacultyCoraThread,
  type FacultyCoraChatAction,
  type FacultyCoraChatThread,
} from "@/lib/cora/faculty-cora-client"
import { FACULTY_CORA_INTENTS, dispatchFacultyCoraIntent } from "@/lib/cora/cora-intents"
import { runFacultyMigration } from "@/lib/cora/faculty-cora-migrations"
import { setFacultyCoraPending } from "@/lib/cora/faculty-cora-pending"
import type { FacultyCoraStoredMessage } from "@/lib/cora/faculty-cora-thread-types"
import type { DraftQuestionBankItem } from "@/lib/question-bank-ai-from-pdf-types"
import type { CoraProblemContext } from "@/lib/cora/types"
import { FACULTY_CORA_NAV_LABEL, FACULTY_CORA_TAGLINE } from "@/lib/cora/constants"
import { FACULTY_CORA_CAPABILITIES, facultyCoraCapability } from "@/lib/cora/faculty-capabilities"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { loadFacultyCoraPreferences } from "@/lib/cora/faculty-preferences-storage"
import { cn } from "@/lib/utils"

const CoraAnswer = dynamic(() => import("@/components/cora/CoraAnswer").then(m => m.CoraAnswer), {
  loading: () => <div className="h-20 animate-pulse rounded-xl bg-[var(--muted)]" role="status" aria-label="Loading reply" />,
})

type ChatMessage = FacultyCoraStoredMessage & {
  role: "user" | "assistant"
}

type Props = {
  capabilityId?: string
  initialPrompt?: string
  bootstrapNonce?: number
  visible?: boolean
  fillHeight?: boolean
  immersive?: boolean
  onToggleImmersive?: () => void
}

const QUICK_MODES: Record<(typeof FACULTY_CORA_INTENTS)[number]["id"], string> = {
  "create-content": "create",
  "transform-content": "improve",
  "review-content": "review",
  "analyze-data": "analyze",
  "brainstorm-ideas": "create",
  "explain-concepts": "explain",
  "generate-feedback": "review",
  "summarize-content": "assistant",
  "automate-task": "automate",
}

const COMPOSER_STARTERS = [
  "Generate question bank drafts for this week's lecture",
  "Draft a weekly announcement summarizing upcoming deadlines",
  "Which topics are students struggling with most?",
  "Schedule flashcards after the next lecture",
]

function createThreadId() {
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  return `fcora-${uuid}`
}

function deriveTitle(messages: ChatMessage[]) {
  const firstUser = messages.find((m) => m.role === "user" && m.content.trim())
  if (!firstUser) return "Cora conversation"
  const text = firstUser.content.trim().replace(/\s+/g, " ")
  return text.length > 56 ? `${text.slice(0, 53)}…` : text
}

function derivePreview(messages: ChatMessage[]) {
  const last = [...messages].reverse().find((m) => m.content.trim())
  if (!last) return "No messages yet"
  const prefix = last.role === "user" ? "You: " : "Cora: "
  const text = last.content.trim().replace(/\s+/g, " ")
  const combined = prefix + text
  return combined.length > 96 ? `${combined.slice(0, 93)}…` : combined
}

function asDrafts(value: unknown): DraftQuestionBankItem[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (row): row is DraftQuestionBankItem =>
      Boolean(row) &&
      typeof row === "object" &&
      typeof (row as DraftQuestionBankItem).question_text === "string",
  )
}

function actionHref(action: FacultyCoraChatAction): string | null {
  switch (action.kind) {
    case "generate_questions":
    case "open_quiz_create":
      return `${FACULTY_DASHBOARD_BASE}/assessments/quizzes/question-bank`
    case "open_flashcards":
      return `${FACULTY_DASHBOARD_BASE}/content/flashcards`
    default:
      return null
  }
}

function parseFenceFiles(text: string) {
  const files: { path: string; content: string }[] = []
  const re = /```([^\n`]+)\n([\s\S]*?)```/g
  let match: RegExpExecArray | null
  while ((match = re.exec(text))) {
    const header = match[1].trim()
    const content = match[2].replace(/\n$/, "")
    if (!content.trim()) continue
    const parts = header.split(/\s+/)
    const maybePath = parts.find((p) => p.includes("/")) || parts[parts.length - 1]
    if (!maybePath || !/[./]/.test(maybePath)) continue
    files.push({ path: maybePath.replace(/^\/+/, ""), content })
  }
  return files
}

export function FacultyCoraWorkspacePanel({
  capabilityId,
  initialPrompt,
  bootstrapNonce,
  visible = true,
  fillHeight = false,
  immersive = false,
  onToggleImmersive,
}: Props) {
  const router = useRouter()
  const { isDark } = useAppearance()
  const { toast } = useToast()
  const scope = facultyCoraScope()
  const [file, setFile] = useState<File | null>(null)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [historyError, setHistoryError] = useState(false)
  const [failedSave, setFailedSave] = useState<FacultyCoraChatThread | null>(null)
  const [saving, setSaving] = useState(false)
  const changed = useRef(false)
  const sending = useRef(false)
  const composer = useRef<HTMLTextAreaElement>(null)
  const addText = (text: string) => {
    setInput(prev => [prev.trimEnd(), text].filter(Boolean).join("\n\n"))
    requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }))
  }
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [modeId, setModeId] = useState(capabilityId || "assistant")
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isIngesting, setIsIngesting] = useState(false)
  const [drafts, setDrafts] = useState<DraftQuestionBankItem[]>([])
  const [draftModalOpen, setDraftModalOpen] = useState(false)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState("")
  const [importOpen, setImportOpen] = useState(false)
  const [githubOpen, setGithubOpen] = useState(false)
  const [githubSeed, setGithubSeed] = useState<{
    title?: string
    description?: string
    files?: { path: string; content: string }[]
  }>({})
  const [importedProblem, setImportedProblem] = useState<CoraProblemContext | null>(null)
  const [importedLabel, setImportedLabel] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [threads, setThreads] = useState<FacultyCoraChatThread[]>([])
  const [archivedThreads, setArchivedThreads] = useState<FacultyCoraChatThread[]>([])
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [historySyncing, setHistorySyncing] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const textInput = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const bootstrappedRef = useRef<number | null>(null)
  const createdAtRef = useRef<string>(new Date().toISOString())
  const titleCustomRef = useRef(false)
  const customTitleRef = useRef<string | null>(null)

  const activeThreads = useMemo(
    () => threads.filter((thread) => !thread.archivedAt),
    [threads],
  )
  const lastAssistantId = useMemo(
    () => [...messages].reverse().find((message) => message.role === "assistant")?.id ?? null,
    [messages],
  )

  // Answers, tables and math can finish rendering after the history request.
  useEffect(() => {
    const el = scrollRef.current
    if (!visible || !el?.firstElementChild) return
    const keepPosition = () => {
      if (stickToBottomRef.current) el.scrollTop = el.scrollHeight
    }
    const observer = new ResizeObserver(keepPosition)
    observer.observe(el.firstElementChild)
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])

  const previousScrollTop = useRef(0)
  const handleThreadScroll = () => {
    const el = scrollRef.current
    if (!el) return
    // A late markdown render can grow the scroll range before our own scroll event arrives.
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 32) stickToBottomRef.current = true
    else if (el.scrollTop < previousScrollTop.current) stickToBottomRef.current = false
    previousScrollTop.current = el.scrollTop
  }

  const jumpToMessage = (id: string) => {
    const el = scrollRef.current
    const target = el?.querySelector(`[data-cora-message-id="${id}"]`)
    if (!el || !(target instanceof HTMLElement)) return
    stickToBottomRef.current = false
    const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 12
    el.scrollTo({ top, behavior: "smooth" })
  }

  useEffect(() => {
    const el = scrollRef.current
    if (!el || !stickToBottomRef.current) return
    el.scrollTop = el.scrollHeight
  }, [messages, isLoading, isIngesting])

  const loadHistory = useCallback(async () => {
    setHistorySyncing(true)
    setHistoryError(false)
    try {
      const res = await listFacultyCoraThreads()
      if (changed.current || scope !== facultyCoraScope()) return
      const all = res.threads ?? []
      setThreads(all.filter((t) => !t.archivedAt))
      setArchivedThreads(all.filter((t) => Boolean(t.archivedAt)))
      if (!activeThreadId && !bootstrapNonce && !bootstrappedRef.current) {
        const active =
          all.find((t) => !t.archivedAt && t.id === res.activeThreadId) ??
          all.find((t) => !t.archivedAt) ??
          null
        if (active && messages.length === 0 && !composer.current?.value) {
          setModeId(active.capabilityId || "assistant")
          setActiveThreadId(active.id)
          setMessages(active.messages as ChatMessage[])
          createdAtRef.current = active.createdAt
          titleCustomRef.current = Boolean(active.titleIsCustom)
          customTitleRef.current = active.titleIsCustom ? active.title : null
        }
      }
    } catch {
      setHistoryError(true)
    } finally {
      setHistorySyncing(false)
    }
  }, [activeThreadId, messages.length, scope, bootstrapNonce])

  useEffect(() => {
    void loadHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!immersive) return
    setHistoryOpen(false)
  }, [immersive])

  const saveThread = useCallback(async (thread: FacultyCoraChatThread) => {
    if (!scope || scope !== facultyCoraScope()) return
    setSaving(true)
    try {
      await upsertFacultyCoraThread(thread, true)
      setFailedSave(null)
    } catch {
      setFailedSave(thread)
    } finally {
      setSaving(false)
    }
  }, [scope])

  const schedulePersist = useCallback(
    async (nextMessages: ChatMessage[], threadId: string) => {
      const meaningful = nextMessages.filter(
        (m) => m.content.trim() || m.importedQuestion || (m.proposals?.length ?? 0) > 0,
      )
      if (!meaningful.length) return
      const now = new Date().toISOString()
      const thread: FacultyCoraChatThread = {
        id: threadId,
        title:
          titleCustomRef.current && customTitleRef.current
            ? customTitleRef.current
            : deriveTitle(meaningful),
        preview: derivePreview(meaningful),
        capabilityId: modeId,
        messages: meaningful,
        createdAt: createdAtRef.current || now,
        updatedAt: now,
        titleIsCustom: titleCustomRef.current,
      }
      setThreads((prev) => {
        const without = prev.filter((item) => item.id !== thread.id)
        return [thread, ...without].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        )
      })
      setArchivedThreads((prev) => prev.filter((item) => item.id !== thread.id))
      await saveThread(thread)
    },
    [modeId, saveThread],
  )

  const ensureThreadId = useCallback(() => {
    changed.current = true
    if (activeThreadId) return activeThreadId
    const id = createThreadId()
    setActiveThreadId(id)
    createdAtRef.current = new Date().toISOString()
    titleCustomRef.current = false
    customTitleRef.current = null
    return id
  }, [activeThreadId])

  const openDrafts = useCallback(
    (next: DraftQuestionBankItem[]) => {
      if (!next.length) {
        toast({ title: "No drafts returned", variant: "destructive" })
        return
      }
      setDrafts(next)
      setDraftModalOpen(true)
    },
    [toast],
  )

  const send = useCallback(
    async (raw: string) => {
      const message = raw.trim()
      if ((!message && !importedProblem) || isLoading || sending.current || isIngesting || saving || failedSave) return
      if (message.length > 8000) {
        toast({ title: "Shorten your message to 8,000 characters.", variant: "destructive" })
        return
      }
      if (!scope || facultyCoraScope() !== scope) {
        toast({ title: "Select a course before sending.", variant: "destructive" })
        return
      }
      sending.current = true

      stickToBottomRef.current = true
      const threadId = ensureThreadId()
      const userMessage: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: message || `Help with imported question: ${importedLabel || importedProblem?.title || "course item"}`,
        importedQuestion: importedProblem ?? undefined,
        importedQuestionLabel: importedLabel ?? undefined,
        timestamp: new Date().toISOString(),
      }
      const nextMessages = [...messages, userMessage]
      setMessages(nextMessages)
      setInput("")
      const problemForSend = importedProblem
      setImportedProblem(null)
      setImportedLabel(null)
      setIsLoading(true)

      try {
        const history = messages
          .slice(-12)
          .map((m) => ({ role: m.role, content: m.content }))
        const data = await sendFacultyCoraChat({
          message: userMessage.content,
          capabilityId: modeId,
          threadId,
          conversationHistory: history,
          problemContext: problemForSend,
          preferences: loadFacultyCoraPreferences(),
        })
        if (facultyCoraScope() !== scope) return
        if (data.needsConfirmation) {
          const assistantMessage: ChatMessage = {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: data.reply || "Large Cora task — confirm to continue.",
            actions: data.actions ?? [],
            timestamp: new Date().toISOString(),
          }
          const withReply = [...nextMessages, assistantMessage]
          setMessages(withReply)
          schedulePersist(withReply, threadId)
          return
        }
        const replyActions = data.actions ?? []
        const replyProposals = data.proposals ?? []
        const replyPlans = data.plans ?? []
        const assistantMessage: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply || "I couldn't generate a reply.",
          actions: replyActions,
          proposals: replyProposals,
          plans: replyPlans,
          ui: data.ui,
          timestamp: new Date().toISOString(),
        }
        const withReply = [...nextMessages, assistantMessage]
        setMessages(withReply)
        schedulePersist(withReply, threadId)

        // Prefer confirmation cards; only auto-open draft modal when no create proposal
        if (!replyProposals.some((p) => p.tool === "questionBank.createQuestions")) {
          const draftAction = replyActions.find((a) => a.kind === "generate_questions")
          const embedded = asDrafts(draftAction?.payload?.drafts)
          if (embedded.length) openDrafts(embedded)
        }
      } catch (error) {
        toast({
          title: "Cora Copilot error",
          description: error instanceof Error ? error.message : "Failed to send message",
          variant: "destructive",
        })
        setMessages(messages)
        setInput(raw)
        setImportedProblem(problemForSend)
        setImportedLabel(importedLabel)
      } finally {
        sending.current = false
        setIsLoading(false)
      }
    },
    [
      modeId, saving, failedSave, scope, isIngesting,
      ensureThreadId,
      importedLabel,
      importedProblem,
      isLoading,
      messages,
      openDrafts,
      schedulePersist,
      toast,
    ],
  )

  useEffect(() => {
    if (!bootstrapNonce) return
    if (bootstrappedRef.current === bootstrapNonce) return
    bootstrappedRef.current = bootstrapNonce
    if (initialPrompt?.trim()) addText(initialPrompt)
  }, [bootstrapNonce, initialPrompt])

  useEffect(() => {
    if (bootstrapNonce) setModeId(capabilityId || "assistant")
  }, [capabilityId, bootstrapNonce])

  const startNewConversation = () => {
    changed.current = true
    stickToBottomRef.current = true
    setMessages([])
    setInput("")
    setImportedProblem(null)
    setImportedLabel(null)
    setActiveThreadId(createThreadId())
    createdAtRef.current = new Date().toISOString()
    titleCustomRef.current = false
    customTitleRef.current = null
    setFile(null)
  }

  const selectThread = (thread: FacultyCoraChatThread) => {
    changed.current = true
    setInput("")
    setFile(null)
    setModeId(thread.capabilityId || "assistant")
    stickToBottomRef.current = true
    setActiveThreadId(thread.id)
    setMessages((thread.messages as ChatMessage[]) ?? [])
    createdAtRef.current = thread.createdAt
    titleCustomRef.current = Boolean(thread.titleIsCustom)
    customTitleRef.current = thread.titleIsCustom ? thread.title : null
    setImportedProblem(null)
    setImportedLabel(null)
  }

  const renameThread = async (threadId: string, title: string) => {
    const source =
      threads.find((t) => t.id === threadId) ?? archivedThreads.find((t) => t.id === threadId)
    if (!source) return
    const updated = {
      ...source,
      title,
      titleIsCustom: true,
      updatedAt: new Date().toISOString(),
      archivedAt: undefined,
    }
    if (threadId === activeThreadId) {
      titleCustomRef.current = true
      customTitleRef.current = title
    }
    setThreads((prev) => [updated, ...prev.filter((t) => t.id !== threadId)])
    setArchivedThreads((prev) => prev.filter((t) => t.id !== threadId))
    try {
      await upsertFacultyCoraThread(updated, threadId === activeThreadId)
    } catch {
      toast({ title: "History change failed. Reloading chats.", variant: "destructive" })
      changed.current = false
      void loadHistory()
    }
  }

  const archiveThread = async (threadId: string) => {
    const source = threads.find((t) => t.id === threadId)
    if (!source) return
    const updated = { ...source, archivedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    setThreads((prev) => prev.filter((t) => t.id !== threadId))
    setArchivedThreads((prev) => [updated, ...prev.filter((t) => t.id !== threadId)])
    if (activeThreadId === threadId) startNewConversation()
    try {
      await upsertFacultyCoraThread(updated, false)
    } catch {
      toast({ title: "History change failed. Reloading chats.", variant: "destructive" })
      changed.current = false
      void loadHistory()
    }
  }

  const restoreThread = async (threadId: string) => {
    const source = archivedThreads.find((t) => t.id === threadId)
    if (!source) return
    const updated = { ...source, archivedAt: undefined, updatedAt: new Date().toISOString() }
    setArchivedThreads((prev) => prev.filter((t) => t.id !== threadId))
    setThreads((prev) => [updated, ...prev.filter((t) => t.id !== threadId)])
    try {
      await upsertFacultyCoraThread(updated, false)
    } catch {
      toast({ title: "History change failed. Reloading chats.", variant: "destructive" })
      changed.current = false
      void loadHistory()
    }
  }

  const removeThread = async (threadId: string) => {
    setThreads((prev) => prev.filter((t) => t.id !== threadId))
    setArchivedThreads((prev) => prev.filter((t) => t.id !== threadId))
    if (activeThreadId === threadId) startNewConversation()
    try {
      await deleteFacultyCoraThread(threadId)
    } catch {
      toast({ title: "History change failed. Reloading chats.", variant: "destructive" })
      changed.current = false
      void loadHistory()
    }
  }

  const runAction = async (action: FacultyCoraChatAction, fromMessage?: ChatMessage) => {
    if (action.kind === "confirm_expensive_task") {
      const prompt =
        typeof action.payload.prompt === "string" ? action.payload.prompt : input.trim()
      if (!prompt) return
      setIsLoading(true)
      try {
        const threadId = ensureThreadId()
        const history = messages
          .slice(-12)
          .map((m) => ({ role: m.role, content: m.content }))
        const data = await sendFacultyCoraChat({
          message: prompt,
          capabilityId: modeId,
          threadId,
          conversationHistory: history,
          problemContext: [...messages].reverse().find(m => m.role === "user")?.importedQuestion as CoraProblemContext | undefined,
          confirmExpensiveTask: true,
          preferences: loadFacultyCoraPreferences(),
        })
        const assistantMessage: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply || "Done.",
          actions: data.actions ?? [],
          proposals: data.proposals ?? [],
          plans: data.plans ?? [],
          ui: data.ui,
          timestamp: new Date().toISOString(),
        }
        const withReply = [...messages, assistantMessage]
        setMessages(withReply)
        schedulePersist(withReply, threadId)
      } catch (error) {
        toast({
          title: "Cora Copilot error",
          description: error instanceof Error ? error.message : "Try again",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
      return
    }

    if (action.kind === "import_from_course") {
      setImportOpen(true)
      return
    }

    if (action.kind === "open_module") {
      try {
        const result = await runFacultyMigration("open_module", action.payload)
        if (result.href) router.push(result.href)
        toast({ title: "Opening module", description: result.message })
      } catch (error) {
        toast({
          title: "Could not open module",
          description: error instanceof Error ? error.message : "Try again",
          variant: "destructive",
        })
      }
      return
    }

    if (action.kind === "submit_github_fix") {
      const description =
        typeof action.payload.description === "string"
          ? action.payload.description
          : fromMessage?.content || ""
      const files = Array.isArray(action.payload.files)
        ? (action.payload.files as { path: string; content: string }[])
        : parseFenceFiles(description)
      setGithubSeed({
        title: typeof action.payload.title === "string" ? action.payload.title : "Cora Copilot fix",
        description,
        files,
      })
      setGithubOpen(true)
      return
    }

    if (action.kind === "schedule_automation") {
      try {
        const jobType =
          action.payload.jobType === "post_lecture_flashcards"
            ? "post_lecture_flashcards"
            : "weekly_announcement"
        await scheduleFacultyCoraAutomation({
          jobType,
          payload: action.payload,
          runInHours: Number(action.payload.runInHours ?? 24),
        })
        toast({ title: "Automation scheduled", description: action.label })
      } catch (error) {
        toast({
          title: "Could not schedule",
          description: error instanceof Error ? error.message : "Try again",
          variant: "destructive",
        })
      }
      return
    }

    if (action.kind === "generate_questions") {
      const embedded = asDrafts(action.payload.drafts)
      if (embedded.length) {
        openDrafts(embedded)
        return
      }
      const prompt =
        typeof action.payload.prompt === "string"
          ? action.payload.prompt
          : "Generate question bank drafts for this course"
      setIsLoading(true)
      try {
        const res = await generateFacultyCoraQuestions({ prompt, count: 5 })
        openDrafts(asDrafts(res.drafts ?? res.questions))
      } catch (error) {
        toast({
          title: "Could not generate drafts",
          description: error instanceof Error ? error.message : "Try again",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
      return
    }

    const href = actionHref(action)
    if (href) {
      if (typeof action.payload.prompt === "string") {
        sessionStorage.setItem("facultyCoraQuestionPrompt", action.payload.prompt)
      }
      router.push(href)
    }
  }

  const selectFile = async (next?: File) => {
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (!next) return
    if (!next.size || next.size > 25 * 1024 * 1024) {
      toast({ title: "Choose a non-empty file up to 25 MB.", variant: "destructive" })
      return
    }
    if (/\.(txt|md|csv|cpp|py|js|ts|java|c|h|json)$/i.test(next.name)) {
      if (next.size <= 32_000) {
        try {
          const text = (await next.text()).trim()
          const content = next.name + "\n" + text
          if (text && !text.includes("\0") && input.length + content.length + 2 <= 8000) {
            addText(content)
            return
          }
        } catch { /* show a readable error below */ }
      }
      toast({ title: "Paste a readable excerpt that fits in 8,000 characters.", variant: "destructive" })
      return
    }
    if (!/\.(pdf|png|jpe?g|webp)$/i.test(next.name) && !/^image\/(png|jpeg|webp)$/.test(next.type)) {
      toast({ title: "Choose a PDF, PNG, JPEG, WebP or text file.", variant: "destructive" })
      return
    }
    setFile(next)
  }

  const handleFile = async (file: File | null) => {
    if (!file || sending.current || !scope || scope !== facultyCoraScope()) return
    sending.current = true
    setIsIngesting(true)
    try {
      const res = await ingestFacultyCoraDocument({
        file,
        intent: "extract_questions",
        prompt: input.trim() || undefined,
      })
      if (scope !== facultyCoraScope()) return
      const next = asDrafts(res.drafts)
      setFile(null)
      setInput("")
      const threadId = ensureThreadId()
      const nextMessages: ChatMessage[] = [
        ...messages,
        {
          id: `u-${Date.now()}`,
          role: "user",
          content: `Uploaded ${file.name} for question extraction`,
        },
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.message || `Extracted ${next.length} draft questions from ${file.name}.`,
          actions: next.length
            ? [
                {
                  id: "review-drafts",
                  label: "Review drafts",
                  kind: "generate_questions",
                  payload: { drafts: next, prompt: input.trim() },
                },
              ]
            : undefined,
        },
      ]
      setMessages(nextMessages)
      schedulePersist(nextMessages, threadId)
      if (next.length) openDrafts(next)
    } catch (error) {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Try a PDF or image",
        variant: "destructive",
      })
    } finally {
      sending.current = false
      setIsIngesting(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const busy = isLoading || isIngesting || saving || !!failedSave
  const submit = () => {
    if (busy || input.length > 8000) return
    if (file) void handleFile(file)
    else void send(input)
  }

  return (
    <div
      className={cn(
        "@container/chat relative flex min-h-0 w-full min-w-0 overflow-clip bg-[var(--card)]",
        immersive
          ? "h-full rounded-none border-0"
          : fillHeight
            ? "h-full flex-1"
            : "h-[min(calc(100dvh-13rem),720px)] rounded-2xl border border-[var(--border)] sm:h-[min(78vh,820px)] sm:rounded-3xl",
      )}
      role={immersive ? "dialog" : undefined}
      aria-modal={immersive ? true : undefined}
      aria-label={immersive ? "Cora Copilot immersive workspace" : undefined}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-1 border-b border-[var(--border)] px-1 pb-2 pt-1 sm:px-2 sm:pb-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <CoraLogo size="sm" />
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <p className="truncate text-sm font-medium text-[var(--cc-text)]">{FACULTY_CORA_NAV_LABEL}</p>
                {modeId ? (
                  <span className="hidden max-w-[8rem] truncate rounded-full bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--cc-text-secondary)] @[590px]/chat:inline">
                    {facultyCoraCapability(modeId).title}
                  </span>
                ) : null}
              </div>
              <p className="hidden truncate text-xs text-[var(--cc-text-muted)] @[520px]/chat:block">
                {immersive ? "Expanded · Esc to exit" : FACULTY_CORA_TAGLINE}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-xl px-2 sm:h-9 sm:px-3"
              aria-label="Chat history" disabled={busy || historySyncing}
              onClick={() => setHistoryOpen((v) => !v)}
            >
              <PanelRight className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden @[540px]/chat:inline">History</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-xl px-2 sm:h-9 sm:px-3"
              disabled={busy} aria-label="New chat"
              onClick={startNewConversation}
            >
              <Plus className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden @[540px]/chat:inline">New chat</span>
            </Button>
            {onToggleImmersive ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-xl px-2 sm:h-9 sm:px-3"
                onClick={onToggleImmersive}
                aria-label={immersive ? "Exit expanded workspace" : "Expand workspace"}
                title={immersive ? "Exit expanded workspace (Esc)" : "Expand workspace"}
              >
                {immersive ? <Minimize2 className="h-3.5 w-3.5 sm:mr-1.5 sm:h-4 sm:w-4" /> : <Maximize2 className="h-3.5 w-3.5 sm:mr-1.5 sm:h-4 sm:w-4" />}
                <span className="hidden @[540px]/chat:inline">{immersive ? "Exit" : "Expand"}</span>
              </Button>
            ) : null}
          </div>
        </div>

        <div
          ref={scrollRef}
          onScroll={handleThreadScroll}
          className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none] px-2 py-3 sm:px-3 sm:py-4"
        >
          <div className="mx-auto flex w-full min-w-0 max-w-3xl items-start gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            {historySyncing && !changed.current && <p role="status" className="text-center text-sm">Loading chats…</p>}
            {messages.length === 0 && !busy && !historySyncing ? (
              <div className="px-1 py-3 text-center sm:px-3 sm:py-6">
                <CoraBotMark size="md" idle className="mx-auto" />
                <p className="mt-3 text-lg font-semibold text-[var(--cc-text)]">
                  What would you like to teach today?
                </p>
                <p className="mt-1 text-xs text-[var(--cc-text-muted)]">
                  Start with a course question, a file, or a teaching tool.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {COMPOSER_STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => addText(starter)}
                      className="max-w-full rounded-xl border border-[var(--border)] bg-[var(--muted)]/20 px-3 py-1.5 text-left text-xs leading-snug text-[var(--cc-text)] hover:bg-[var(--muted)]/40"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((msg) => (
              <div key={msg.id} data-cora-message-id={msg.id}>
                {msg.role === "user" && msg.importedQuestion ? (
                  <div className="mb-2">
                    <CoraImportedQuestionPreview
                      label={msg.importedQuestionLabel}
                      problem={msg.importedQuestion as CoraProblemContext}
                      compact
                    />
                  </div>
                ) : null}
                <CoraChatBubble isDark={isDark} className="[overflow-wrap:anywhere]" role={msg.role === "user" ? "student" : "ai"}>
                  {msg.role === "user" ? (
                    msg.content
                  ) : (
                    <CoraAnswer text={msg.content} />
                  )}
                </CoraChatBubble>
                {msg.role === "assistant" && msg.ui ? (
                  <CoraUiPayloadCard ui={msg.ui} portal="faculty" />
                ) : null}
                {msg.role === "assistant" && msg.id === lastAssistantId ? (
                  <CoraFollowUps
                    prompts={followUpsForCoraUi(msg.ui, "faculty")}
                    disabled={isLoading}
                    onSelect={addText}
                  />
                ) : null}
                {msg.proposals && msg.proposals.length > 0 ? (
                  <div className="mb-4 space-y-2">
                    {msg.proposals.map((proposal) => (
                      <CoraActionCard
                        key={proposal.actionId}
                        proposal={proposal}
                        portal="faculty"
                      />
                    ))}
                  </div>
                ) : null}
                {msg.plans && msg.plans.length > 0 ? (
                  <div className="mb-4 space-y-2">
                    {msg.plans.map((plan) => (
                      <CoraTransactionPlanCard key={plan.planId} plan={plan} />
                    ))}
                  </div>
                ) : null}
                {msg.actions && msg.actions.length > 0 ? (
                  <div className="mb-6 flex flex-wrap gap-2">
                    {msg.actions.map((action) => (
                      <Button
                        key={action.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-full"
                        disabled={busy}
                        onClick={() => void runAction(action as FacultyCoraChatAction, msg)}
                      >
                        {action.label}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}

            {isLoading || isIngesting ? (
              <CoraThinkingIndicator mode={isIngesting ? "create" : "general"} className="max-w-md" />
            ) : null}
          </div>
          <CoraThreadOutline
            items={messages
              .filter((msg) => msg.role === "user" && msg.content.trim())
              .map((msg) => ({ id: msg.id, label: msg.content.replace(/\s+/g, " ").slice(0, 48) }))}
            onSelect={jumpToMessage}
          />
          </div>
        </div>

        <div className="shrink-0 px-px pt-2 pb-px">
          {historyError && <button className="mb-2 text-sm underline" onClick={() => { changed.current = false; void loadHistory() }}>Couldn’t load chats. Retry</button>}
          {failedSave && <div role="alert" className="mb-2 text-sm">Chat not saved. <button className="underline" disabled={saving} onClick={() => void saveThread(failedSave)}>Retry save</button></div>}
          {file && <div className="mx-auto mb-2 flex max-w-2xl items-center gap-2 rounded-xl bg-[var(--muted)] px-3 text-xs">
            <FileUp className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{file.name} · Extract questions</span>
            <button aria-label="Remove file" className="p-3" disabled={busy} onClick={() => setFile(null)}><X size={16} /></button>
          </div>}
          {importedProblem ? (
            <div className="mx-auto mb-2 max-h-[22dvh] w-full min-w-0 max-w-2xl overflow-auto">
              <CoraImportedQuestionPreview
                label={importedLabel}
                problem={importedProblem}
                compact
                onClear={() => {
                  setImportedProblem(null)
                  setImportedLabel(null)
                }}
              />
            </div>
          ) : null}
          <div className="mx-auto w-full min-w-0 max-w-4xl space-y-2">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1.5 shadow-none transition-colors focus-within:border-[var(--cc-accent)]">
              <textarea ref={composer} value={input} onChange={e => setInput(e.target.value)}
                onPaste={e => {
                  const pasted = e.clipboardData.files[0]
                  if (!pasted) return
                  e.preventDefault()
                  if (!file && !importedProblem) void selectFile(pasted)
                  else toast({ title: "Remove the current attachment first." })
                }}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault()
                    if (!e.repeat) submit()
                  }
                }}
                aria-label="Message Cora" placeholder={file ? "Optional instructions for extracting questions…" : messages.length ? "Ask a follow-up…" : "Ask Cora about your course…"}
                rows={1} disabled={busy} className="block max-h-[min(18dvh,8rem)] min-h-9 w-full resize-none rounded-none border-0 bg-transparent px-2 py-1.5 text-base text-[var(--cc-text)] shadow-none outline-none placeholder:text-[var(--cc-text-secondary)] focus:shadow-none focus:ring-0 sm:text-sm [field-sizing:content]" />
              <div className={cn("flex min-w-0 items-center gap-1", process.env.NODE_ENV === "development" && "max-sm:pl-8")}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 rounded-full shadow-none"
                  disabled={busy}
                  aria-label="Attach and tools"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="max-h-[min(60dvh,var(--radix-dropdown-menu-content-available-height))] w-[min(17rem,85vw)] overflow-y-auto">
                <DropdownMenuLabel>Attachments</DropdownMenuLabel>
                <DropdownMenuItem disabled={!!file} onClick={() => setImportOpen(true)}>
                  <Library className="mr-2 h-4 w-4" />
                  Import from course
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!!importedProblem} onClick={() => fileInputRef.current?.click()}>
                  <FileUp className="mr-2 h-4 w-4" />
                  PDF or image to questions
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!!file} onClick={() => textInput.current?.click()}>
                  <FileUp className="mr-2 size-4" /> Add text, code or CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPasteOpen(true)}>
                  <ClipboardPaste className="mr-2 h-4 w-4" />
                  Paste content
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Quick actions</DropdownMenuLabel>
                {FACULTY_CORA_INTENTS.map((intent) => (
                  <DropdownMenuItem
                    key={intent.id}
                    onClick={() => {
                      const dispatched = dispatchFacultyCoraIntent(intent.id)
                      if (dispatched) {
                        setModeId(QUICK_MODES[intent.id])
                        addText(dispatched.starterPrompt)
                      }
                    }}
                  >
                    <Wand2 className="mr-2 h-4 w-4" />
                    {intent.label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    setGithubSeed({
                      title: "Cora Copilot fix",
                      description: messages.filter((m) => m.role === "assistant").at(-1)?.content || "",
                      files: parseFenceFiles(
                        messages.filter((m) => m.role === "assistant").at(-1)?.content || "",
                      ),
                    })
                    setGithubOpen(true)
                  }}
                >
                  <Github className="mr-2 h-4 w-4" />
                  Prepare GitHub fix
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  aria-label={"Chat mode: " + facultyCoraCapability(modeId).title}
                  variant="outline"
                  size="sm"
                  className="shadow-none mb-0.5 h-8 max-w-[5.5rem] shrink-0 truncate rounded-full px-2 text-[11px] font-medium sm:mb-1 sm:h-8 sm:max-w-none sm:px-2.5 sm:text-xs"
                  disabled={busy}
                >
                  {facultyCoraCapability(modeId).title}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {FACULTY_CORA_CAPABILITIES.map((capability) => (
                  <DropdownMenuItem key={capability.id} onClick={() => setModeId(capability.id)}>
                    {capability.title}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" type="button" aria-label="Browse teaching tools" title="Teaching tools" className="size-9 rounded-full p-0" disabled={busy} onClick={() => setToolsOpen(true)}><Blocks className="size-4" /></Button>
            <input ref={textInput} type="file" accept=".txt,.md,.csv,.cpp,.py,.js,.ts,.java,.c,.h,.json" className="hidden" onChange={e => { void selectFile(e.target.files?.[0]); e.target.value = "" }} />
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => void selectFile(e.target.files?.[0])}
            />

            <Button
              type="button"
              size="icon"
              className="ml-auto size-9 shrink-0 rounded-full shadow-none"
              aria-label={file ? "Extract questions" : "Send message"}
              disabled={busy || input.length > 8000 || (!input.trim() && !importedProblem && !file)}
              onClick={submit}
            >
              {busy && !failedSave ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
            </Button>
              </div>
              {input.length >= 7500 && <p role="status" className="px-2 text-xs">{input.length} / 8,000 characters</p>}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={toolsOpen && visible} onOpenChange={setToolsOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>Teaching tools</DialogTitle></DialogHeader>
          <div className="max-h-[66dvh] overflow-y-auto px-1"><FacultyCoraToolPicker onPick={prompt => { setToolsOpen(false); setModeId("assistant"); addText(prompt) }} /></div>
        </DialogContent>
      </Dialog>
      <Sheet open={historyOpen && visible && !busy} onOpenChange={setHistoryOpen}>
        <SheetContent side="right" className="w-[min(100vw-1rem,320px)] p-0">
          <SheetTitle className="sr-only">Chat history</SheetTitle>
          <FacultyCoraSessionSidebar
            threads={activeThreads}
            archivedThreads={archivedThreads}
            activeThreadId={activeThreadId}
            syncing={historySyncing}
            onSelect={(thread) => {
              selectThread(thread)
              setHistoryOpen(false)
            }}
            onNew={() => {
              startNewConversation()
              setHistoryOpen(false)
            }}
            onRename={(id, title) => void renameThread(id, title)}
            onArchive={(id) => void archiveThread(id)}
            onRestore={(id) => void restoreThread(id)}
            onDelete={(id) => void removeThread(id)}
            onClose={() => setHistoryOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <FacultyCoraQuestionBankDraftModal
        open={draftModalOpen && visible}
        drafts={drafts}
        onClose={() => setDraftModalOpen(false)}
        onSaved={() => {
          const threadId = ensureThreadId()
          invalidateFacultyReads(scope, ["context", "question-import"])
          setFacultyCoraPending({
            kind: "question_bank_drafts",
            drafts,
            createdAt: new Date().toISOString(),
          })
          const nextMessages: ChatMessage[] = [
            ...messages,
            {
              id: `a-${Date.now()}`,
              role: "assistant",
              content:
                "Drafts saved to Question Bank. You can assemble a quiz or homework from them next.",
              actions: [
                {
                  id: "open-qb",
                  label: "Open Question Bank",
                  kind: "open_module",
                  payload: { moduleKind: "question_bank_drafts" },
                },
                {
                  id: "open-quiz",
                  label: "Create quiz from bank",
                  kind: "open_module",
                  payload: { moduleKind: "quiz_create" },
                },
              ],
            },
          ]
          setMessages(nextMessages)
          schedulePersist(nextMessages, threadId)
        }}
      />

      <FacultyCoraImportCourseDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        hint={
          modeId === "improve"
            ? {
                sourceKey: "question_bank",
                improveGoal: "Import a question to improve wording, distractors, or difficulty.",
              }
            : null
        }
        onImport={(problem, item) => {
          setImportedProblem(problem)
          setImportedLabel(item.label)
          toast({ title: "Question attached", description: item.label })
        }}
      />

      <FacultyCoraGithubFixDialog
        open={githubOpen}
        onClose={() => setGithubOpen(false)}
        initialTitle={githubSeed.title}
        initialDescription={githubSeed.description}
        initialFiles={githubSeed.files}
      />

      <Dialog open={pasteOpen} onOpenChange={setPasteOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Paste content</DialogTitle>
          </DialogHeader>
          <Textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={8}
            placeholder="Paste lecture notes, a quiz draft, or announcement text…"
            className="rounded-xl"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPasteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!pasteText.trim()}
              onClick={() => {
                const text = pasteText.trim()
                setPasteOpen(false)
                setPasteText("")
                addText(text)
              }}
            >
              Insert into message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
