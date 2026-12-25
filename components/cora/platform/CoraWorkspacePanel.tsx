"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  Maximize2,
  Minimize2,
  PanelRight,
  PanelRightClose,
  Settings,
  SquarePen,
} from "lucide-react"
import { studentApiFetch } from "@/lib/auth"
import { CoraBotMark } from "../CoraBotMark"
import { Button } from "@/components/ui/button"
import { CardWrapper } from "@/components/student/dashboard-v2/CardWrapper"
import { EnhancedAIChat } from "@/components/enhanced-ai-chat"
import { CoraSessionSidebar } from "@/components/cora/CoraSessionSidebar"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import type {
  CoraWorkspaceSessionController,
  CoraWorkspaceSessionSnapshot,
} from "@/lib/cora/session-artifacts"
import type { CoraTutorPreferences } from "@/lib/cora/preferences-storage"

type Props = {
  studentId: string
  studentFirstName?: string
  learningMemory: Record<string, boolean>
  tutorPreferences?: CoraTutorPreferences | null
  membershipTier?: import("@/lib/membership-constants").MembershipTier | null
  bootstrap?: import("@/components/cora/platform/CoraDashboard").CoraWorkspaceBootstrap | null
  preparedStudentContext?: import("@/lib/cora/fetch-student-context").CoraStudentContextPayload | null
  onOpenSettings: () => void
  fillHeight?: boolean
  immersive?: boolean
  onToggleImmersive?: () => void
  onCoraNavigate?: (tab: import("@/lib/cora/platform-nav").CoraPlatformTab, toolId?: string) => void
  onAppNavigate?: (href: string) => void
}

const EMPTY_SESSION: CoraWorkspaceSessionSnapshot = { messages: [], artifacts: [], savedConversations: [] }

export function CoraWorkspacePanel({
  studentId,
  studentFirstName,
  learningMemory,
  tutorPreferences = null,
  membershipTier = null,
  bootstrap = null,
  preparedStudentContext = null,
  onOpenSettings,
  fillHeight = false,
  immersive = false,
  onToggleImmersive,
  onCoraNavigate,
  onAppNavigate,
}: Props) {
  const { toast } = useToast()
  const [artifactsOpen, setArtifactsOpen] = useState(false)
  const [sessionSnapshot, setSessionSnapshot] = useState<CoraWorkspaceSessionSnapshot>(EMPTY_SESSION)
  const [isExporting, setIsExporting] = useState(false)
  const [topbarHeight, setTopbarHeight] = useState(64)
  const workspaceSessionRef = useRef<CoraWorkspaceSessionController | null>(null)

  useEffect(() => {
    if (!immersive) return
    const measure = () => {
      const topbar = document.querySelector("[data-dashboard-topbar]")
      setTopbarHeight(
        topbar instanceof HTMLElement ? Math.ceil(topbar.getBoundingClientRect().height) : 64,
      )
    }
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [immersive])

  const handleSessionChange = useCallback((snapshot: CoraWorkspaceSessionSnapshot) => {
    setSessionSnapshot(snapshot)
  }, [])

  const scrollToMessage = useCallback((messageId: string) => {
    setArtifactsOpen(false)
    workspaceSessionRef.current?.scrollToMessage(messageId)
  }, [])

  const loadSavedConversation = useCallback((conversationId: string) => {
    setArtifactsOpen(false)
    workspaceSessionRef.current?.loadSavedConversation(conversationId)
  }, [])

  const startNewConversation = useCallback(() => {
    setArtifactsOpen(false)
    workspaceSessionRef.current?.startNewConversation()
  }, [])

  const archiveConversation = useCallback((conversationId: string) => {
    workspaceSessionRef.current?.archiveConversation?.(conversationId)
  }, [])

  const restoreConversation = useCallback((conversationId: string) => {
    workspaceSessionRef.current?.restoreConversation?.(conversationId)
  }, [])

  const permanentlyDeleteConversation = useCallback((conversationId: string) => {
    workspaceSessionRef.current?.deleteConversation?.(conversationId)
  }, [])

  const renameConversation = useCallback((conversationId: string, title: string) => {
    workspaceSessionRef.current?.renameConversation?.(conversationId, title)
  }, [])

  const handleExportToNotes = useCallback(async () => {
    const exportMessages = workspaceSessionRef.current?.getExportMessages() ?? []
    if (exportMessages.length === 0) {
      toast({ title: "Nothing to export", description: "Start a conversation first." })
      return
    }
    setIsExporting(true)
    try {
      const res = await studentApiFetch("/api/cora/workspace-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "export_note",
          confirmed: true,
          messages: exportMessages.map((m) => ({
            ...m,
            timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Export failed")
      toast({
        title: "Saved to My Notes",
        description: data.title ?? "Chat exported successfully.",
      })
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Try again",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }, [toast])

  return (
    <div
      className={cn(
        "relative grid min-h-0 grid-rows-1 gap-0 overflow-hidden bg-card text-card-foreground",
        immersive
          ? "fixed inset-x-0 bottom-0 z-40 rounded-none border-0"
          : fillHeight
            ? "h-full min-h-0 flex-1"
            : "h-[max(420px,calc(100dvh-242px))] rounded-2xl border border-neutral-200/70 dark:border-[var(--border)]",
        "grid-cols-[minmax(0,1fr)]",
      )}
      style={immersive ? { top: topbarHeight } : undefined}
      role={immersive ? "dialog" : undefined}
      aria-modal={immersive ? true : undefined}
      aria-label={immersive ? "Cora immersive workspace" : undefined}
    >
      <CardWrapper
        variant="inner"
        delay={0}
        hover={false}
        className="relative h-full min-h-0 overflow-visible rounded-none border-0 bg-transparent shadow-none"
        contentClassName="flex h-full min-h-0 flex-col"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200/60 px-2 py-1.5 sm:px-4 dark:border-[var(--border)]/80">
          <div className="flex min-w-0 items-center gap-2">
            <CoraBotMark size="sm" className="shrink-0" />
            <strong className="text-base tracking-tight">Cora</strong>
            <span className="hidden truncate text-xs text-muted-foreground sm:block">{preparedStudentContext?.account?.courseCode} · AI study assistant</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full px-2.5 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-white/[0.06] sm:inline-flex"
              aria-label="New chat" onClick={startNewConversation}
            >
              <SquarePen className="mr-1 h-3.5 w-3.5" />
              <span className="hidden sm:inline">New chat</span>
            </Button>
            {onToggleImmersive ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-full hover:bg-neutral-100 dark:hover:bg-white/[0.06]"
                onClick={onToggleImmersive}
                aria-label={immersive ? "Exit immersive workspace" : "Expand workspace"}
                title={immersive ? "Exit immersive (Esc)" : "Expand workspace"}
              >
                {immersive ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full hover:bg-neutral-100 dark:hover:bg-white/[0.06] inline-flex"
              onClick={() => setArtifactsOpen((open) => !open)}
              aria-label={artifactsOpen ? "Hide history and resources" : "Show history and resources"}
              aria-pressed={artifactsOpen}
            >
              {artifactsOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRight className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full hover:bg-neutral-100 dark:hover:bg-white/[0.06]"
              aria-label="Tutor settings" onClick={onOpenSettings}
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <EnhancedAIChat
            studentId={studentId}
            studentFirstName={studentFirstName}
            hideHeader
            hideFooter={false}
            workspaceMode
            className="min-h-0 flex-1 bg-transparent"
            onSettingsClick={onOpenSettings}
            learningMemory={learningMemory}
            tutorPreferences={tutorPreferences}
            membershipTier={membershipTier}
            bootstrap={bootstrap}
            preparedStudentContext={preparedStudentContext}
            onWorkspaceSessionChange={handleSessionChange}
            workspaceSessionRef={workspaceSessionRef}
            onCoraNavigate={onCoraNavigate}
            onAppNavigate={onAppNavigate}
          />
        </div>
      </CardWrapper>

      {artifactsOpen ? (
        <div className="absolute inset-y-0 right-0 z-30 w-full max-w-sm overflow-y-auto bg-card shadow-xl">
          <CoraSessionSidebar
            snapshot={sessionSnapshot}
            onScrollToMessage={scrollToMessage}
            onLoadSavedConversation={loadSavedConversation}
            onStartNewConversation={startNewConversation}
            onArchiveConversation={archiveConversation}
            onRestoreConversation={restoreConversation}
            onDeleteConversation={permanentlyDeleteConversation}
            onRenameConversation={renameConversation}
            onExportToNotes={handleExportToNotes}
            isExporting={isExporting}
            onClose={() => setArtifactsOpen(false)}
          />
        </div>
      ) : null}
    </div>
  )
}
