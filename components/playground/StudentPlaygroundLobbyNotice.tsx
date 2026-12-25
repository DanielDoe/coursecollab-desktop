"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { PlaygroundAccessModal } from "@/components/playground-access-modal"
import { useToast } from "@/hooks/use-toast"
import { getStudentData, resolveStudentDatabaseId, studentApiFetch } from "@/lib/auth"
import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"
import { resolvePlaygroundJoinError } from "@/lib/playground-join-client"
import {
  playgroundLobbyActionLabel,
  playgroundLobbyNoticeVisible,
  playgroundLobbyWaitingCopy,
  type PlaygroundLobbyNotice,
} from "@/lib/playground-lobby-notice"
import { getPlaygroundSessionLock, upsertPlaygroundSessionLock } from "@/lib/playground-session-lock"
import { cn } from "@/lib/utils"
import "@/components/codebench/student-live-classroom-banner.css"

const POLL_MS = 2500

function insidePlaygroundRoom(pathname: string): boolean {
  return /\/playground\/(waiting|game)(?:\/|$)/.test(pathname)
}

export function StudentPlaygroundLobbyNotice({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname() ?? ""
  const router = useRouter()
  const { toast } = useToast()
  const [lobbies, setLobbies] = useState<PlaygroundLobbyNotice[]>([])
  const [joiningId, setJoiningId] = useState<number | null>(null)
  const [accessOpen, setAccessOpen] = useState(false)
  const [accessMessage, setAccessMessage] = useState("")
  const [accessCredits, setAccessCredits] = useState(0)
  const loadInFlightRef = useRef(false)

  const load = useCallback(async () => {
    if (loadInFlightRef.current) return
    const studentDbId = resolveStudentDatabaseId()
    if (!studentDbId) {
      setLobbies([])
      return
    }
    loadInFlightRef.current = true
    try {
      const response = await studentApiFetch(
        appendStudentCatalogScopeToUrl(
          `/api/playground/open-lobbies?studentId=${encodeURIComponent(studentDbId)}`,
        ),
      )
      if (!response.ok) return
      const data = (await response.json()) as { lobbies?: PlaygroundLobbyNotice[] }
      setLobbies(Array.isArray(data.lobbies) ? data.lobbies : [])
    } catch {
      // Keep the last list. A failed poll should not flash the notice away.
    } finally {
      loadInFlightRef.current = false
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), POLL_MS)
    return () => window.clearInterval(timer)
  }, [load])

  const join = async (lobby: PlaygroundLobbyNotice) => {
    const student = getStudentData()
    if (!student?.id || !student.name) return
    setJoiningId(lobby.sessionId)
    try {
      const response = await studentApiFetch("/api/playground/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: student.name,
          studentId: student.id,
          mode: "CLASSROOM",
          sessionId: lobby.sessionId,
        }),
      })
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
      if (!response.ok) {
        const resolved = resolvePlaygroundJoinError({
          error: typeof data.error === "string" ? data.error : undefined,
          insufficientCredits: data.insufficientCredits === true,
          creditsRemaining: typeof data.creditsRemaining === "number" ? data.creditsRemaining : undefined,
        })
        if (resolved.showAccessModal) {
          setAccessMessage(resolved.errorMessage)
          setAccessCredits(resolved.creditsRemaining)
          setAccessOpen(true)
        } else {
          toast({ title: "Could not join", description: resolved.errorMessage, variant: "destructive" })
        }
        return
      }

      const sessionId = Number(data.sessionId)
      const resultId = Number(data.resultId)
      if (!Number.isFinite(sessionId) || !Number.isFinite(resultId)) return

      upsertPlaygroundSessionLock({
        sessionId,
        resultId,
        mode: "CLASSROOM",
        startedAt: Date.now(),
        answeredQuestionIds: [],
        lockedIndex: 0,
      })
      sessionStorage.setItem("playgroundSession", JSON.stringify(data))
      sessionStorage.setItem(
        "playgroundStudent",
        JSON.stringify({ studentName: student.name, studentId: student.id, nickname: null }),
      )
      sessionStorage.setItem("playgroundFromDashboardV2", "true")
      const waiting = data.waitingRoom === true && data.gameStarted !== true
      router.push(
        waiting
          ? "/student/dashboard-v2/playground/waiting"
          : "/student/dashboard-v2/playground/game",
      )
    } finally {
      setJoiningId(null)
    }
  }

  if (insidePlaygroundRoom(pathname)) return null

  const lock = getPlaygroundSessionLock()
  const visible = lobbies.filter((lobby) => {
    const present = Boolean(lock && !lock.completed && lock.sessionId === lobby.sessionId)
    return playgroundLobbyNoticeVisible(present)
  })
  if (visible.length === 0) return null

  return (
    <>
      <div className={cn("space-y-2", compact ? "" : "mb-1")}>
        {visible.map((lobby) => {
          const label = playgroundLobbyActionLabel(lobby.hasSeat)
          const waiting = playgroundLobbyWaitingCopy(lobby.classmateCount)
          const busy = joiningId === lobby.sessionId
          return (
            <div
              key={lobby.sessionId}
              role="status"
              aria-live="polite"
              className={cn(
                "student-live-banner student-live-banner--playground",
                compact ? "student-live-banner--compact" : "student-live-banner--roomy",
              )}
            >
              <div className="student-live-banner__row">
                <div className="student-live-banner__signal">
                  <span className="student-live-banner__dot" aria-hidden="true" />
                  <span className="student-live-banner__pill">LOBBY</span>
                </div>
                <div className="student-live-banner__copy">
                  {compact ? (
                    <p className="student-live-banner__title">
                      {lobby.title}
                      <span className="student-live-banner__kicker"> · {waiting}</span>
                    </p>
                  ) : (
                    <>
                      <p className="student-live-banner__kicker">
                        {lobby.hasSeat ? "Open lobby" : "Playground lobby is open"}
                      </p>
                      <p className="student-live-banner__title">{lobby.title}</p>
                      <p className="student-live-banner__hint">{waiting}</p>
                    </>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  className={cn("student-live-banner__cta rounded-full", compact && "h-7 px-3 text-xs")}
                  disabled={busy}
                  aria-label={`${label} ${lobby.title}`}
                  onClick={() => void join(lobby)}
                >
                  {busy ? "Joining…" : label}
                </Button>
              </div>
            </div>
          )
        })}
      </div>
      <PlaygroundAccessModal
        open={accessOpen}
        onClose={() => setAccessOpen(false)}
        errorType="insufficient_credits"
        errorMessage={accessMessage}
        currentCredits={accessCredits}
      />
    </>
  )
}
