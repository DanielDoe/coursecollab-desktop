"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { GraduationCap, Trophy, Sparkles } from "lucide-react"
import { PlaygroundQuestionCard } from "@/components/playground/playground-question-card"
import { useToast } from "@/hooks/use-toast"
import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import { QuestionLeaderboard, type LeaderboardEntry } from "@/components/question-leaderboard"
import { getPlaygroundCorrectOptionLetter, isPlaygroundSelectAll, parsePlaygroundCorrectLetters } from "@/lib/playground-question-utils"
import { getStudentAuthHeaders } from "@/lib/auth"
import { useSmartHomeLink } from "@/hooks/useSmartHomeLink"
import { cn } from "@/lib/utils"
import {
  clearPlaygroundSessionLock,
  completePlaygroundSessionLock,
  getPlaygroundSessionLock,
  recordPlaygroundAnswerLock,
  upsertPlaygroundSessionLock,
} from "@/lib/playground-session-lock"
import {
  PLAYGROUND_LEAVE_SESSION_MESSAGE,
  PLAYGROUND_LEAVE_SESSION_TITLE,
} from "@/lib/playground-join-guard"

interface Question {
  id: number
  questionText: string
  questionType: string
  options: string[]
}

type PlaygroundPriorAnswer = {
  selectedAnswer: string | null
  isCorrect: boolean
}

type QuestionLeaderboardEntry = LeaderboardEntry
type RoundSession = {
  sessionId: number
  resultId: number
  currentQuestionIndex: number
  durationSec: number
  mode: "PERSONAL" | "CLASSROOM"
}

const CLASSROOM_LEADERBOARD_MS = 5000
const SOLO_REVEAL_MS = 3200

export default function PlaygroundGame() {
  const router = useRouter()
  const { toast } = useToast()
  const homeLink = useSmartHomeLink()
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [selectedAnswers, setSelectedAnswers] = useState<string[]>([])
  const [timeLeft, setTimeLeft] = useState(10)
  const locked=useRef(false)
  const [saving,setSaving]=useState(false)
  const [failure,fail]=useState<"load"|"answer"|"complete"|null>(null)
  const pending=useRef<{answer:string|null;ms:number}|null>(null)
  const lastChoice=useRef<string|null>(null)
  const advance=useRef<ReturnType<typeof setTimeout>|null>(null)
  useEffect(()=>()=>{if(advance.current)clearTimeout(advance.current)},[])
  const [score, setScore] = useState(0)
  const [isRevealing, setIsRevealing] = useState(false)
  const [correctAnswer, setCorrectAnswer] = useState<string | null>(null)
  const [earnedPoints, setEarnedPoints] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionData, setSessionData] = useState<RoundSession | null>(null)
  const [studentData, setStudentData] = useState<{ studentId: string | number } | null>(null)
  const [gameEnded, setGameEnded] = useState(false)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const questionStartTime = useRef<number>(Date.now())
  const [questionLeaderboard, setQuestionLeaderboard] = useState<QuestionLeaderboardEntry[]>([])
  const [leaderboardLoading, setLeaderboardLoading] = useState(false)
  const [showStartCountdown, setShowStartCountdown] = useState(true)
  const [startCountdown, setStartCountdown] = useState(5)
  const [showReadyCountdown, setShowReadyCountdown] = useState(false)
  const [readyCountdown, setReadyCountdown] = useState(3)
  const [canAnswer, setCanAnswer] = useState(false)
  const [accumulatedPoints, setAccumulatedPoints] = useState<number | null>(null)
  const pathname = usePathname()
  const [fromDashboardV2, setFromDashboardV2] = useState(false)
  const embeddedInDashboard = fromDashboardV2 || Boolean(pathname?.includes("/dashboard-v2/"))
  const startCountdownTimerRef = useRef<NodeJS.Timeout | null>(null)
  const readyCountdownTimerRef = useRef<NodeJS.Timeout | null>(null)
  const sessionEndedRef = useRef(false)
  const sessionEndedPollStreakRef = useRef(0)
  const [answeredByQuestionId, setAnsweredByQuestionId] = useState<Map<number, PlaygroundPriorAnswer>>(new Map())
  const [showLeaveDialog, setShowLeaveDialog] = useState(false)

  const clearPlaygroundSession = useCallback(() => {
    sessionStorage.removeItem("playgroundSession")
    sessionStorage.removeItem("playgroundStudent")
    sessionStorage.removeItem("playgroundFromDashboardV2")
    clearPlaygroundSessionLock()
  }, [])

  const fetchQuestionLeaderboard = useCallback(
    async (questionId: number, { showSpinner = false }: { showSpinner?: boolean } = {}) => {
      if (!sessionData?.sessionId) return
      if (showSpinner) setLeaderboardLoading(true)
      try {
        const response = await fetch(
          `/api/playground/question-leaderboard?sessionId=${sessionData.sessionId}&questionId=${questionId}`,{headers:getStudentAuthHeaders()},
        )
        if (response.ok) {
          const data = await response.json()
          setQuestionLeaderboard(data.leaderboard || [])
        }
      } catch {
        // non-critical
      } finally {
        if (showSpinner) setLeaderboardLoading(false)
      }
    },
    [sessionData?.sessionId],
  )

  const handleSessionEnded = useCallback(() => {
    if (sessionEndedRef.current) return
    sessionEndedRef.current = true

    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (startCountdownTimerRef.current) {
      clearTimeout(startCountdownTimerRef.current)
      startCountdownTimerRef.current = null
    }
    if (readyCountdownTimerRef.current) {
      clearTimeout(readyCountdownTimerRef.current)
      readyCountdownTimerRef.current = null
    }

    const lobbyPath =
      sessionStorage.getItem("playgroundFromDashboardV2") === "true"
        ? "/student/dashboard-v2/playground"
        : "/student/playground"

    clearPlaygroundSession()
    toast({
      title: "Session ended",
      description: "Your instructor closed this playground session.",
    })
    router.replace(lobbyPath)
  }, [clearPlaygroundSession, toast, router])

  useEffect(() => {
    const session = sessionStorage.getItem("playgroundSession")
    const student = sessionStorage.getItem("playgroundStudent")
    const fromV2 = sessionStorage.getItem("playgroundFromDashboardV2") === "true"

    if (!session || !student) {
      router.push(fromV2 ? "/student/dashboard-v2/playground" : "/student/playground")
      return
    }

    setSessionData(JSON.parse(session))
    setStudentData(JSON.parse(student))
    setFromDashboardV2(fromV2)

    const parsed = JSON.parse(session)
    if (parsed.waitingRoom && !parsed.gameStarted) {
      void (async () => {
        try {
          const res = await fetch(
            `/api/playground/lobby?sessionId=${parsed.sessionId}&resultId=${parsed.resultId}`,
          )
          if (res.ok) {
            const data = await res.json()
            if (data.gameStarted && !data.sessionEnded) {
              const updated = {
                ...parsed,
                waitingRoom: false,
                gameStarted: true,
                currentQuestionIndex: 0,
              }
              sessionStorage.setItem("playgroundSession", JSON.stringify(updated))
              setSessionData(updated)
              return
            }
          }
        } catch {
          /* fall through to waiting room */
        }
        router.replace(
          sessionStorage.getItem("playgroundFromDashboardV2") === "true"
            ? "/student/dashboard-v2/playground/waiting"
            : "/student/playground/waiting",
        )
      })()
    }
  }, [router])

  // Fetch accumulated points from trade center
  useEffect(() => {
    const fetchAccumulatedPoints = async () => {
      try {
        // Get student database ID from localStorage
        const studentSessionData = localStorage.getItem("studentSession")
        if (!studentSessionData) return
        
        const sessionData = JSON.parse(studentSessionData)
        const studentDbId = sessionData.databaseId
        // sessionData.section contains the session code (e.g., "ELEG1301P01")
        const sessionCode = sessionData.section || "ALL"
        
        if (!studentDbId) return
        
        const response = await fetch(`/api/trade-center/points?studentId=${studentDbId}&session=${sessionCode}`)
        if (response.ok) {
          const data = await response.json()
          if (data.points) {
            setAccumulatedPoints(data.points.playground_points || 0)
          }
        }
      } catch {
        // Error fetching accumulated points
      }
    }
    
    fetchAccumulatedPoints()
  }, [])

  useEffect(() => {
    if (!sessionData) return

    const fetchQuestions = async () => {
      try {
        const options={headers:getStudentAuthHeaders(),signal:AbortSignal.timeout(15000)}
        if (process.env.NODE_ENV === "development") {
          void fetch("/api/playground/submit", { method: "HEAD", ...options }).catch(() => {})
        }
        const [response,answersRes]=await Promise.all([fetch(`/api/playground/questions?sessionId=${sessionData.sessionId}`,options),fetch(`/api/playground/my-answers?resultId=${sessionData.resultId}`,options)])
        if (response.status === 403) {
          const data = await response.json().catch(() => ({}))
          if (data.sessionEnded) {
            handleSessionEnded()
            return
          }
        }
        if (!response.ok) throw new Error("Failed to fetch questions")

        const data = await response.json()
        setQuestions(data.questions)

        const answeredMap = new Map<number, PlaygroundPriorAnswer>()
        try {
          if(!answersRes.ok)throw new Error("Could not restore answers")
          if (answersRes.ok) {
            const answersData = await answersRes.json()
            setScore(Number(answersData.score??0))
            for (const row of answersData.answers || []) {
              answeredMap.set(Number(row.questionId), {
                selectedAnswer: row.selectedAnswer ?? null,
                isCorrect: Boolean(row.isCorrect),
              })
            }
            setAnsweredByQuestionId(answeredMap)
          }
        } catch {
          throw new Error("Could not restore answers")
        }

        let startIndex = sessionData.currentQuestionIndex > 0 ? sessionData.currentQuestionIndex : 0
        const lock = getPlaygroundSessionLock()
        if (answeredMap.size > 0) {
          const firstUnanswered = data.questions.findIndex(
            (q: Question) => !answeredMap.has(q.id),
          )
          if (firstUnanswered >= 0) {
            startIndex = firstUnanswered
          } else if (data.questions.length > 0) {
            startIndex = data.questions.length - 1
          }
          toast({
            title: "Resuming session",
            description: "Your previous answers are locked. Continuing from the next open question.",
          })
        }

        if (
          lock &&
          !lock.completed &&
          lock.sessionId === sessionData.sessionId &&
          lock.resultId === sessionData.resultId
        ) {
          startIndex = Math.max(startIndex, lock.lockedIndex)
        }

        setCurrentQuestionIndex(Math.min(startIndex,Math.max(0,data.questions.length-1)))
        setTimeLeft(sessionData.durationSec)

        if (sessionData.sessionId && sessionData.resultId) {
          upsertPlaygroundSessionLock({
            sessionId: sessionData.sessionId,
            resultId: sessionData.resultId,
            mode: sessionData.mode === "PERSONAL" ? "PERSONAL" : "CLASSROOM",
            startedAt: Date.now(),
            answeredQuestionIds: Array.from(answeredMap.keys()),
            lockedIndex: startIndex,
          })
        }

        if (sessionData.currentQuestionIndex > 0 && answeredMap.size === 0) {
          toast({
            title: "Joined Mid-Game",
            description: `Starting from question ${sessionData.currentQuestionIndex + 1}`,
          })
        }

        questionStartTime.current = Date.now()
        setIsLoading(false)
      } catch {
        fail("load")
        toast({
          title: "Error",
          description: "Failed to load questions",
          variant: "destructive",
        })
      }
    }

    fetchQuestions()
  }, [sessionData, toast, handleSessionEnded])

  useEffect(() => {
    if (isLoading || questions.length === 0) return
    const currentQuestion = questions[currentQuestionIndex]
    if (!currentQuestion) return
    const prior = answeredByQuestionId.get(currentQuestion.id)
    if (!prior || locked.current) return

    if (isPlaygroundSelectAll(currentQuestion.questionType)) {
      try {
        const parsed = prior.selectedAnswer ? JSON.parse(prior.selectedAnswer) : []
        setSelectedAnswers(Array.isArray(parsed) ? parsed : [])
      } catch {
        setSelectedAnswers([])
      }
    } else {
      setSelectedAnswer(prior.selectedAnswer)
    }
    setCanAnswer(false)
    setIsRevealing(false)
    const timer = setTimeout(() => {
      void moveToNextQuestion()
    }, 1200)
    return () => clearTimeout(timer)
  }, [currentQuestionIndex, questions, answeredByQuestionId, isLoading])

  useEffect(() => {
    if (!sessionData || sessionData.mode !== "CLASSROOM" || gameEnded || sessionEndedRef.current) {
      return
    }

    const pollSessionStatus = async () => {
      try {
        const studentIdParam = studentData?.studentId
          ? `&studentId=${encodeURIComponent(String(studentData.studentId))}`
          : ""
        const response = await fetch(
          `/api/playground/lobby?sessionId=${sessionData.sessionId}&resultId=${sessionData.resultId}${studentIdParam}`,
          { headers: getStudentAuthHeaders() },
        )
        if (!response.ok) {
          sessionEndedPollStreakRef.current = 0
          return
        }
        const data = await response.json()
        if (data.sessionEnded) {
          sessionEndedPollStreakRef.current += 1
          if (sessionEndedPollStreakRef.current >= 2) {
            handleSessionEnded()
          }
        } else {
          sessionEndedPollStreakRef.current = 0
        }
      } catch {
        sessionEndedPollStreakRef.current = 0
      }
    }

    pollSessionStatus()
    const interval = setInterval(pollSessionStatus, 2000)
    return () => clearInterval(interval)
  }, [sessionData, studentData, gameEnded, handleSessionEnded])

  useEffect(() => {
    if (!isRevealing || sessionData?.mode !== "CLASSROOM") return
    const currentQuestion = questions[currentQuestionIndex]
    if (!currentQuestion) return

    fetchQuestionLeaderboard(currentQuestion.id, { showSpinner: questionLeaderboard.length === 0 })
    const interval = setInterval(() => {
      fetchQuestionLeaderboard(currentQuestion.id)
    }, 2000)
    return () => clearInterval(interval)
  }, [isRevealing, sessionData?.mode, currentQuestionIndex, questions, fetchQuestionLeaderboard])

  useEffect(() => {
    if (!showStartCountdown || isLoading) return

    if (startCountdown > 0) {
      startCountdownTimerRef.current = setTimeout(() => setStartCountdown((prev) => prev - 1), 1000)
    } else {
      setShowStartCountdown(false)
      setShowReadyCountdown(true)
      setReadyCountdown(3)
    }

    return () => {
      if (startCountdownTimerRef.current) {
        clearTimeout(startCountdownTimerRef.current)
      }
    }
  }, [startCountdown, showStartCountdown, isLoading])

  useEffect(() => {
    if (!showReadyCountdown) return

    if (readyCountdown > 0) {
      readyCountdownTimerRef.current = setTimeout(() => setReadyCountdown((prev) => prev - 1), 1000)
    } else {
      setShowReadyCountdown(false)
      setCanAnswer(true)
      questionStartTime.current = Date.now() // Reset timer when answering begins
    }

    return () => {
      if (readyCountdownTimerRef.current) {
        clearTimeout(readyCountdownTimerRef.current)
      }
    }
  }, [readyCountdown, showReadyCountdown])

  useEffect(() => {
    if (!sessionData || saving || failure || isLoading || isRevealing || gameEnded || showStartCountdown || showReadyCountdown || !canAnswer) {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      return
    }

    const deadline=questionStartTime.current+Number(sessionData.durationSec)*1000
    timerRef.current=setInterval(()=>{
      const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000))
      setTimeLeft(remaining)
      if(!remaining)void handleTimeUp()
    },150)

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [saving,failure,isLoading, isRevealing, currentQuestionIndex, gameEnded, showStartCountdown, showReadyCountdown, canAnswer])

  const handleTimeUp = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    await submitAnswer(lastChoice.current)
  }

  const submitAnswer = async (answer: string | null) => {
    if (!sessionData || isRevealing || locked.current) return

    const currentQuestion = questions[currentQuestionIndex]
    if (!currentQuestion) return

    locked.current=true
    setSaving(true)
    fail(null)
    const responseTimeMs = pending.current?.ms??Math.max(0,Date.now()-questionStartTime.current)
    pending.current={answer,ms:responseTimeMs}
    const timeTaken = Math.floor(responseTimeMs / 1000)

    try {
      const response = await fetch("/api/playground/submit", {
        method: "POST",
        headers: { ...getStudentAuthHeaders(), "Content-Type": "application/json" },signal:AbortSignal.timeout(15000),
        body: JSON.stringify({
          resultId: sessionData.resultId,
          questionId: currentQuestion.id,
          selectedAnswer: answer,
          timeTaken,
          responseTimeMs,
        }),
      })

      if (response.status === 403) {
        const data = await response.json().catch(() => ({}))
        if (data.sessionEnded) {
          handleSessionEnded()
          return
        }
      }

      if (!response.ok) throw new Error("Failed to submit answer")

      const data = await response.json()
      setSaving(false)
      if (data.alreadyAnswered) {
        setSelectedAnswer(data.selectedAnswer??null)
        setCanAnswer(false)
        setScore(prev=>data.score??prev)
        setAnsweredByQuestionId((prev) => {
          const next = new Map(prev)
          next.set(currentQuestion.id, {
            selectedAnswer: answer,
            isCorrect: Boolean(data.isCorrect),
          })
          return next
        })
        recordPlaygroundAnswerLock(currentQuestion.id, currentQuestionIndex + 1)
        advance.current=setTimeout(() => {
          moveToNextQuestion()
        }, 800)
        return
      }

      const resolvedCorrect = isPlaygroundSelectAll(currentQuestion.questionType)
        ? parsePlaygroundCorrectLetters(data.correctAnswer).join(",")
        : getPlaygroundCorrectOptionLetter({
            ...currentQuestion,
            correctAnswer: data.correctAnswer,
          }) ??
          (data.correctAnswer != null ? String(data.correctAnswer) : null)
      setCorrectAnswer(resolvedCorrect)
      setEarnedPoints(data.points)
      setIsRevealing(true)
      setScore((prev) => data.score??prev + data.points)
      setAnsweredByQuestionId((prev) => {
        const next = new Map(prev)
        next.set(currentQuestion.id, {
          selectedAnswer: answer,
          isCorrect: Boolean(data.isCorrect),
        })
        return next
      })
      recordPlaygroundAnswerLock(currentQuestion.id, currentQuestionIndex + 1)
      
      // Note: Points will be synced when game completes, not after each answer
      // This avoids unnecessary API calls during gameplay

      advance.current=setTimeout(()=>void moveToNextQuestion(),sessionData.mode==="CLASSROOM"?CLASSROOM_LEADERBOARD_MS:SOLO_REVEAL_MS)
    } catch {
      setSaving(false)
      locked.current=false
      fail("answer")
      toast({
        title: "Error",
        description: "Failed to submit answer",
        variant: "destructive",
      })
    }
  }

  const moveToNextQuestion = async () => {
    if (!sessionData) return
    if (currentQuestionIndex < questions.length - 1) {
      const nextIndex = currentQuestionIndex + 1
      setCurrentQuestionIndex(nextIndex)
      const lock = getPlaygroundSessionLock()
      if (lock) {
        upsertPlaygroundSessionLock({ ...lock, lockedIndex: Math.max(lock.lockedIndex, nextIndex) })
      }
      locked.current=false
      pending.current=null
      lastChoice.current=null
      setSelectedAnswer(null)
      setSelectedAnswers([])
      setIsRevealing(false)
      setCorrectAnswer(null)
      setEarnedPoints(0)
      setQuestionLeaderboard([])
      setTimeLeft(sessionData.durationSec)
      setCanAnswer(false)
      setShowReadyCountdown(true)
      setReadyCountdown(3)
    } else {
      // Game ended - mark as completed and sync points
      try {
        // First mark as completed
        const completeResponse = await fetch("/api/playground/complete", {
          method: "POST",
          headers: { ...getStudentAuthHeaders(), "Content-Type": "application/json" },signal:AbortSignal.timeout(15000),
          body: JSON.stringify({
            resultId: sessionData.resultId,
          }),
        });
        
        if (!completeResponse.ok) {
          throw new Error("Failed to complete game");
        }
        
        // Refresh accumulated points after completion
        const studentSessionData = localStorage.getItem("studentSession")
        if (studentSessionData) {
          const sessionData = JSON.parse(studentSessionData)
          const studentDbId = sessionData.databaseId
          // sessionData.section contains the session code (e.g., "ELEG1301P01")
          const sessionCode = sessionData.section || "ALL"
          
          if (studentDbId) {
            // Force sync by calling the points API which triggers syncActivityPoints
            // Wait a bit for completion to process, then sync and refresh
            setTimeout(async () => {
              try {
                // This will trigger syncActivityPoints which recalculates points
                const pointsResponse = await fetch(`/api/trade-center/points?studentId=${studentDbId}&session=${sessionCode}`)
                const pointsData = await pointsResponse.json()
                if (pointsData.points) {
                  setAccumulatedPoints(pointsData.points.playground_points || 0)
                }
              } catch {
                // Error refreshing points
              }
            }, 2000) // Increased delay to ensure completion is processed
          }
        }
      } catch {
        fail("complete")
        return
      }
      completePlaygroundSessionLock()
      setGameEnded(true);
    }
  }

  const handleAnswerSelect = (answer: string) => {
    const currentQuestion = questions[currentQuestionIndex]
    if (locked.current || failure || isRevealing || !canAnswer || answeredByQuestionId.has(currentQuestion?.id)) return
    if (isPlaygroundSelectAll(currentQuestion?.questionType)) {
      const next=selectedAnswers.includes(answer)?selectedAnswers.filter(a=>a!==answer):[...selectedAnswers,answer].sort()
      lastChoice.current=JSON.stringify(next)
      setSelectedAnswers(next)
    } else {
      lastChoice.current=answer
      setSelectedAnswer(answer)
    }
  }

  const handleSubmit = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    const currentQuestion = questions[currentQuestionIndex]
    const answerPayload = isPlaygroundSelectAll(currentQuestion?.questionType)
      ? JSON.stringify(selectedAnswers)
      : selectedAnswer
    submitAnswer(answerPayload)
  }

  const handleViewLeaderboard = () => {
    const fromV2 = sessionStorage.getItem("playgroundFromDashboardV2") === "true"
    const base = fromV2 ? "/student/dashboard-v2/playground" : "/student/playground"
    if (!sessionData) return
    router.push(`${base}/leaderboard?sessionId=${sessionData.sessionId}&mode=${sessionData.mode}`)
  }

  const handleLeaveSession = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (startCountdownTimerRef.current) {
      clearTimeout(startCountdownTimerRef.current)
      startCountdownTimerRef.current = null
    }
    if (readyCountdownTimerRef.current) {
      clearTimeout(readyCountdownTimerRef.current)
      readyCountdownTimerRef.current = null
    }
    clearPlaygroundSession()
    setShowLeaveDialog(false)
    const homePath =
      sessionStorage.getItem("playgroundFromDashboardV2") === "true"
        ? "/student/dashboard-v2/playground"
        : "/student/playground"
    router.replace(homePath)
  }, [clearPlaygroundSession, router])

  useEffect(() => {
    if (isLoading || gameEnded || questions.length === 0) return

    const blockNavigation = () => {
      setShowLeaveDialog(true)
      window.history.pushState(null, "", window.location.href)
    }

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }

    window.history.pushState(null, "", window.location.href)
    window.addEventListener("popstate", blockNavigation)
    window.addEventListener("beforeunload", onBeforeUnload)

    return () => {
      window.removeEventListener("popstate", blockNavigation)
      window.removeEventListener("beforeunload", onBeforeUnload)
    }
  }, [isLoading, gameEnded, questions.length])

  const stageFill = embeddedInDashboard
    ? "flex min-h-[70vh] w-full items-center justify-center text-[var(--cc-text)]"
    : "flex min-h-[100dvh] items-center justify-center bg-[var(--cc-background)] text-[var(--cc-text)]"
  const pageFill = embeddedInDashboard
    ? "min-h-[70vh] w-full text-[var(--cc-text)]"
    : "min-h-[100dvh] bg-[var(--cc-background)] text-[var(--cc-text)]"

  if(failure)return <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center" role="alert">
      <h2 className="text-lg font-semibold">{failure==="load"?"Couldn’t load this round":failure==="answer"?"Answer not confirmed":"Couldn’t confirm your final score"}</h2>
      <p className="my-4 text-sm text-muted-foreground">Check your connection and retry this step.</p>
      <Button onClick={()=>{if(failure==="load")location.reload();else if(failure==="answer")void submitAnswer(pending.current?.answer??null);else {fail(null);void moveToNextQuestion()}}}>Retry</Button>
    </div>
  if (showStartCountdown && !isLoading && questions.length > 0) {
    return (
      <div className={stageFill}>
        <motion.div
          key={startCountdown}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 1.5, opacity: 0 }}
          className="text-center"
        >
          {startCountdown > 0 ? (
            <>
              <div className="mb-3 text-6xl font-bold tabular-nums text-[var(--cc-accent)] sm:mb-4 sm:text-7xl md:text-8xl lg:text-9xl">{startCountdown}</div>
              <p className="text-base text-[var(--cc-text-muted)] sm:text-lg md:text-xl lg:text-2xl">Game starting in...</p>
            </>
          ) : (
            <>
              <div className="mb-3 text-6xl font-bold text-[var(--cc-accent)] sm:mb-4 sm:text-7xl md:text-8xl lg:text-9xl">GO!</div>
              <p className="text-base text-[var(--cc-text-muted)] sm:text-lg md:text-xl lg:text-2xl">Let&apos;s play!</p>
            </>
          )}
        </motion.div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className={stageFill}>
        <div className="text-center">
          <div className="motion-safe:animate-pulse rounded-2xl h-40 w-72 bg-muted mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading questions...</p>
        </div>
      </div>
    )
  }

  if (questions.length === 0) {
    const lobbyLink = sessionStorage.getItem("playgroundFromDashboardV2") === "true"
      ? "/student/dashboard-v2/playground"
      : "/student/playground"
    return (
      <div className={stageFill}>
        <Card className="max-w-md border-[var(--border)] bg-[var(--card)] text-[var(--cc-text)]">
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground mb-4">No questions available for the playground.</p>
            <Button onClick={() => router.push(lobbyLink)}>Back to Lobby</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (gameEnded) {
    return (
      <div className={pageFill}>
        {embeddedInDashboard ? null : (
        <header className="border-b border-[var(--border)] bg-[var(--card)]">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Link href={homeLink} className="flex items-center gap-2">
                <GraduationCap className="h-8 w-8 text-[var(--cc-accent-dark)]" />
                <h1 className="text-2xl font-bold text-[var(--cc-text)]">CourseCollab</h1>
              </Link>
            </div>
          </div>
        </header>
        )}

        <section className="container mx-auto px-2 py-6 sm:py-10">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mx-auto max-w-2xl text-center"
          >
            <div className="mb-5 rounded-3xl bg-[#171b38] p-6 text-white sm:p-9">
              <Trophy className="mx-auto mb-4 size-10 text-amber-300"/>
              <h2 className="text-xl font-semibold">Game Complete!</h2>
              <div className="mt-5 text-6xl font-bold text-teal-200">{score}</div>
              <p className="mt-1 text-sm text-slate-300">Round points</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2" aria-label="Answer history">
                {questions.map((q,i)=>{const saved=answeredByQuestionId.get(q.id);return <span key={q.id} className="rounded-lg bg-white/10 px-3 py-2 text-sm">{i+1} {saved?.isCorrect?"✓":saved?"×":"–"}</span>})}
              </div>
              <p className="mt-4 text-sm">{Array.from(answeredByQuestionId.values()).filter(a=>a.isCorrect).length} correct · {answeredByQuestionId.size} answered</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center w-full sm:w-auto">
              <Button onClick={handleViewLeaderboard} size="lg" className="w-full sm:w-auto text-sm sm:text-base">
                {sessionData?.mode==="PERSONAL"?"Personal records":"View Leaderboard"}
              </Button>
              <Button
                onClick={() =>
                  router.push(sessionStorage.getItem("playgroundFromDashboardV2") === "true" ? "/student/dashboard-v2/playground" : "/student/playground")
                }
                variant="outline"
                size="lg"
                className="w-full sm:w-auto text-sm sm:text-base"
              >
                Play Again
              </Button>
            </div>
          </motion.div>
        </section>
      </div>
    )
  }

  const currentQuestion = questions[currentQuestionIndex]

  if (!currentQuestion) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--cc-accent)]" />
      </div>
    )
  }

  if (!sessionData) return null
  let streak = 0
  if (isRevealing) {
    for (let i = currentQuestionIndex; i >= 0 && answeredByQuestionId.get(questions[i].id)?.isCorrect; i--) streak++
  }

  const questionPanel = (
    <AnimatePresence mode="wait">
      <motion.div
        key={currentQuestion.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className="space-y-4 sm:space-y-5"
      >
        <PlaygroundQuestionCard
          question={currentQuestion}
          questionIndex={currentQuestionIndex}
          totalQuestions={questions.length}
          selectedAnswer={selectedAnswer}
          selectedAnswers={selectedAnswers}
          onSelectAnswer={handleAnswerSelect}
          onSubmit={handleSubmit}
          isRevealing={isRevealing}
          revealedCorrectAnswer={correctAnswer}
          earnedPoints={earnedPoints}
          isCorrect={answeredByQuestionId.get(currentQuestion.id)?.isCorrect === true}
          streak={streak}
          revealMs={sessionData.mode === "CLASSROOM" ? CLASSROOM_LEADERBOARD_MS : SOLO_REVEAL_MS}
          saving={saving}
          canAnswer={canAnswer&&!saving}
          showReadyCountdown={showReadyCountdown}
          readyCountdown={readyCountdown}
          timeLeft={timeLeft}
          durationSec={sessionData.durationSec}
        />


        {isRevealing && sessionData?.mode === "CLASSROOM" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <QuestionLeaderboard
              entries={questionLeaderboard}
              isLoading={leaderboardLoading}
            />
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  )

  const statsBar = (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="inline-flex items-center gap-2 rounded-2xl bg-[var(--muted)] px-3 py-1.5">
          <Trophy className={cn("h-4 w-4 shrink-0", timeLeft <= 5 ? "text-red-500" : "text-[var(--cc-text-muted)]")} />
          <div className="leading-tight">
            <p className={cn("text-sm font-bold tabular-nums", timeLeft <= 5 ? "text-red-600" : "text-[var(--cc-text)]")}>
              {score}
            </p>
            <p className="text-[10px] text-[var(--cc-text-muted)]">This session</p>
          </div>
        </div>
        {accumulatedPoints !== null && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-[var(--muted)] px-3 py-1.5">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--cc-accent)]" />
            <div className="leading-tight">
              <p className="text-sm font-bold tabular-nums text-[var(--cc-text)]">{accumulatedPoints}</p>
              <p className="text-[10px] text-[var(--cc-text-muted)]">Total points</p>
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setShowLeaveDialog(true)}>
          Leave session
        </Button>
      </div>
    </div>
  )

  if (fromDashboardV2) {
    return (
      <>
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto w-full min-w-0 max-w-3xl space-y-4 sm:space-y-5"
        >
          {statsBar}
          {questionPanel}
        </motion.div>
        <AlertDialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{PLAYGROUND_LEAVE_SESSION_TITLE}</AlertDialogTitle>
              <AlertDialogDescription>{PLAYGROUND_LEAVE_SESSION_MESSAGE}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep playing</AlertDialogCancel>
              <AlertDialogAction onClick={handleLeaveSession} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Leave session
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    )
  }

  return (
    <>
    <div className={pageFill}>
      <header className="border-b border-[var(--border)] bg-[var(--card)]">
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2">
              <div className="flex size-10 items-center justify-center rounded-2xl bg-[var(--cc-accent-soft)]">
                <GraduationCap className="h-5 w-5 text-[var(--cc-accent-dark)] shrink-0" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-[var(--cc-text)]">Playground</h1>
            </div>
            <div className="w-full sm:w-auto">{statsBar}</div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8">
        <div className="mx-auto max-w-3xl">{questionPanel}</div>
      </main>
    </div>
    <AlertDialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{PLAYGROUND_LEAVE_SESSION_TITLE}</AlertDialogTitle>
          <AlertDialogDescription>{PLAYGROUND_LEAVE_SESSION_MESSAGE}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep playing</AlertDialogCancel>
          <AlertDialogAction onClick={handleLeaveSession} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            Leave session
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  )
}
