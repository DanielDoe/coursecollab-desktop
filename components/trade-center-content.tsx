"use client"

import {
  RewardsSkeleton,
  RewardsError,
  rewardsBar,
  rewardsTab,
} from "@/components/student/dashboard-v2/RewardsUI"

import { formatCentralDateTime } from "@/lib/timezone"
import { studentApiFetch } from "@/lib/auth"
import { rewardsRead } from "@/lib/student-rewards-read"
import { useEffect, useMemo, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { Badge } from "@/components/ui/badge"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Wallet,
  ArrowRightLeft,
  Brain,
  Gamepad2,
  BookOpen,
  Gift,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  Users,
  Send,
  Clock,
  CheckCircle,
  XCircle,
  RotateCw,
  Trophy,
} from "lucide-react"
import { toast } from "@/hooks/use-toast"
import {
  buildUnifiedTimeline,
  TradeHistoryCard,
  type MyTradeHistory,
} from "@/components/trade-center-student-history"
import { CLASSROOM_POINTS_FOR_FULL_GRADE } from "@/lib/classroom-points-grade-scale"
import { tradeCreditRoom, getPointsPerEc, type TradeCenterPointCaps } from "@/lib/engagement-points-system"
import { DEFAULT_TRADE_CENTER_CONFIG } from "@/lib/trade-center-shared"
import type { AssessmentPrivilegeSource } from "@/lib/assessment-privilege-governance-shared"
import { cn } from "@/lib/utils"
import { getStudentModuleTheme } from "@/lib/student-module-themes"
import { portalOutlineButtonClass, portalStatusBadgeClass } from "@/lib/portal-module-themes"
import { PORTAL_TEXT } from "@/lib/appearance/portal-nav-classes"
import {
  Review,
  AssessmentExchange,
  Converter,
  WalletPanel,
  Heading,
  surface,
  primary,
  subtle,
  fmt,
} from "./trade-workspace"

type ExchangeRow = {
  id: number
  requester_id?: number
  requestee_id?: number
  status: string
  points: number
  created_at: string
  source: string
}

interface TradeCenterContentProps {
  embedInDashboard?: boolean
}

function gradeCategoryLabel(cat: string): string {
  if (cat === "quiz") return "Quizzes"
  if (cat === "homework") return "Homework"
  if (cat === "midterm") return "Mid-semester"
  if (cat === "final") return "Finals"
  if (cat === "attendance") return "Attendance"
  if (cat === "project") return "Projects"
  if (cat === "classroom") return "Classroom"
  return "Engagement"
}

export function TradeCenterContent({ embedInDashboard = false }: TradeCenterContentProps) {
  const theme = getStudentModuleTheme("trade-center")
  const pageTheme = theme.page
  const iconAccent = pageTheme.iconText
  const softTile = cn("rounded-xl border", pageTheme.softBg, pageTheme.border)
  const router = useRouter()
  const [studentId, setStudentId] = useState<number | null>(null)
  const [studentSession, setStudentSession] = useState("")
  const [resetDay, setResetDay] = useState(1)
  const [historyError, setHistoryError] = useState(false)
  const [balanceError, setBalanceError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [points, setPoints] = useState<Record<string, number> | null>(null)
  const [pointsToTrade, setPointsToTrade] = useState("")
  const [trading, setTrading] = useState(false)
  const [peerMode, setPeerMode] = useState<"give" | "request">("give")
  const [peerError, setPeerError] = useState(false)
  const [peersReady, setPeersReady] = useState(false)
  const [classroomError, setClassroomError] = useState(false)
  const [donationPoints, setDonationPoints] = useState("")
  const [donating, setDonating] = useState(false)
  const [peers, setPeers] = useState<
    { id: number; full_name?: string; student_id: string; display_label?: string }[]
  >([])
  const [donationRecipientId, setDonationRecipientId] = useState("")
  const [donationSource, setDonationSource] = useState<
    "practice" | "playground" | "reading" | "total" | "classroom"
  >("total")
  const [requestPeerId, setRequestPeerId] = useState("")
  const [requestPoints, setRequestPoints] = useState("")
  const [requestSource, setRequestSource] = useState<
    "practice" | "playground" | "reading" | "total" | "classroom"
  >("total")
  const [classroomPeer, setClassroomPeer] = useState<{
    approvedTotal: number
    tradable: number
    minReserve: number
  } | null>(null)
  const [requestMessage, setRequestMessage] = useState("")
  const [requesting, setRequesting] = useState(false)
  const [donationRequests, setDonationRequests] = useState<ExchangeRow[]>([])
  const [pointRequests, setPointRequests] = useState<ExchangeRow[]>([])

  const [refreshing, setRefreshing] = useState(false)
  // Points for rollover (trade grade points for assessment extension)
  const [rolloverData, setRolloverData] = useState<{
    categories: Record<string, { score: number; deduction: number; available: number; weight: number }>
    assessments: { id: number; title: string; assessment_type: string; rollover_hours: number }[]
    costs: { "12": number; "24": number }
    warning?: string
  } | null>(null)
  const [rolloverError, setRolloverError] = useState<string | null>(null)
  const [rolloverLoading, setRolloverLoading] = useState(false)
  const [rolloverQuizId, setRolloverQuizId] = useState("")
  const [rolloverSourceCategory, setRolloverSourceCategory] = useState("")
  const [rolloverHours, setRolloverHours] = useState<12 | 24>(24)
  const [rolloverTrading, setRolloverTrading] = useState(false)
  const [extraAttemptsData, setExtraAttemptsData] = useState<{
    categories: Record<string, { score: number; deduction: number; available: number; weight: number }>
    assessments: { id: number; title: string; assessment_type: string; available_until: string | null }[]
    costs: { "1": number; "2": number }
    warning?: string
  } | null>(null)
  const [extraAttemptsError, setExtraAttemptsError] = useState<string | null>(null)
  const applyRolloverResponse = (d: NonNullable<typeof rolloverData> & { error?: string }) => {
    if (!d?.costs || d?.error) {
      setRolloverError(String(d?.error ?? "Unavailable"))
      return
    }
    setRolloverError(null)
    setRolloverData({ ...d, categories: d?.categories ?? {}, assessments: d?.assessments ?? [] })
  }
  const applyExtraAttemptsResponse = (d: NonNullable<typeof extraAttemptsData> & { error?: string }) => {
    if (!d?.costs || d?.error) {
      setExtraAttemptsError(String(d?.error ?? "Unavailable"))
      return
    }
    setExtraAttemptsError(null)
    setExtraAttemptsData({ ...d, categories: d?.categories ?? {}, assessments: d?.assessments ?? [] })
  }
  const [extraAttemptsLoading, setExtraAttemptsLoading] = useState(false)
  const [extraAttemptsQuizId, setExtraAttemptsQuizId] = useState("")
  const [extraAttemptsSourceCategory, setExtraAttemptsSourceCategory] = useState("")
  const [extraAttemptsCount, setExtraAttemptsCount] = useState<1 | 2>(1)
  const [extraAttemptsTrading, setExtraAttemptsTrading] = useState(false)
  const [activeTab, setActiveTab] = useState("overview")
  const [tradeHistory, setTradeHistory] = useState<MyTradeHistory | null>(null)
  const [tradeConfig, setTradeConfig] = useState<TradeCenterPointCaps>(() => ({
    weekly_practice_cap: DEFAULT_TRADE_CENTER_CONFIG.weekly_practice_cap,
    weekly_playground_cap: DEFAULT_TRADE_CENTER_CONFIG.weekly_playground_cap,
    weekly_reading_cap: DEFAULT_TRADE_CENTER_CONFIG.weekly_reading_cap,
    practice_weight: DEFAULT_TRADE_CENTER_CONFIG.practice_weight,
    playground_weight: DEFAULT_TRADE_CENTER_CONFIG.playground_weight,
    reading_weight: DEFAULT_TRADE_CENTER_CONFIG.reading_weight,
    ec_conversion_multiplier: DEFAULT_TRADE_CENTER_CONFIG.ec_conversion_multiplier,
    max_engagement_credits: DEFAULT_TRADE_CENTER_CONFIG.max_engagement_credits,
    min_donation_points: DEFAULT_TRADE_CENTER_CONFIG.min_donation_points,
  }))
  const [tradingEnabled, setTradingEnabled] = useState(true)
  const [donationsEnabled, setDonationsEnabled] = useState(true)
  const [pointsPerEcFromApi, setPointsPerEcFromApi] = useState(100)
  const [lifetimeEngagementCredits, setLifetimeEngagementCredits] = useState<number | null>(null)
  const [governance, setGovernance] = useState<{
    source: AssessmentPrivilegeSource
    membershipPlatformPerks: boolean
    tradeCenterRedemptions: boolean
    label: string
  } | null>(null)

  const peerLabel = (peer?: { display_label?: string; student_id: string }) =>
    peer && [peer.display_label, peer.student_id].filter(Boolean).join(" · ")
  const loadPeers = async (id: number, section: string) => {
    try {
      const result = await Promise.all(
        [
          "peers?session=" + encodeURIComponent(section) + "&excludeId=" + id,
          "donation-requests?studentId=" + id,
          "point-requests?studentId=" + id,
        ].map(async (path) => {
          const r = await rewardsRead("/api/trade-center/" + path)
          const data = await r.json()
          if (!r.ok || data.error) throw new Error("Peer exchange unavailable")
          return data
        }),
      )
      setPeers(result[0].peers || [])
      setDonationRequests(result[1].requests || [])
      setPointRequests(result[2].requests || [])
      setPeerError(false)
    } catch {
      setPeerError(true)
    } finally {
      setPeersReady(true)
    }
  }
  const fetchClassroomPeerEligibility = async (overrideStudentId?: number, overrideSession?: string) => {
    const idToUse = overrideStudentId ?? studentId
    const sessionToUse = overrideSession ?? studentSession
    if (!idToUse || !sessionToUse) return
    try {
      const r = await rewardsRead(
        `/api/trade-center/classroom-transfer-eligibility?studentId=${idToUse}&session=${encodeURIComponent(sessionToUse)}`,
      )
      const d = await r.json()
      if (!r.ok || d.error) throw new Error("Classroom unavailable")
      setClassroomError(false)
      setClassroomPeer({
        approvedTotal: d.approvedTotal ?? 0,
        tradable: d.tradable ?? 0,
        minReserve: d.minReserve ?? CLASSROOM_POINTS_FOR_FULL_GRADE,
      })
    } catch {
      setClassroomError(true)
      setClassroomPeer(null)
    }
  }

  const fetchPoints = async (showToast = false, overrideStudentId?: number, overrideSession?: string) => {
    const idToUse = overrideStudentId ?? studentId
    const sessionToUse = overrideSession ?? studentSession
    if (!idToUse || !sessionToUse) return
    try {
      const response = await rewardsRead(
        `/api/trade-center/points?studentId=${idToUse}&session=${encodeURIComponent(sessionToUse)}`,
      )
      const data = await response.json()
      if (response.ok) {
        if (data.config) setTradeConfig(data.config)
        if (Number.isInteger(data.resetDay)) setResetDay(data.resetDay)
        if (typeof data.tradingEnabled === "boolean") setTradingEnabled(data.tradingEnabled)
        if (typeof data.donationsEnabled === "boolean") setDonationsEnabled(data.donationsEnabled)
        if (typeof data.pointsPerEc === "number") setPointsPerEcFromApi(data.pointsPerEc)
        if (typeof data.lifetimeEngagementCredits === "number") {
          setLifetimeEngagementCredits(data.lifetimeEngagementCredits)
        }
        if (data.governance) setGovernance(data.governance)
        if (data.points) {
          setBalanceError(false)
          setPoints(data.points)
          if (showToast)
            toast({ title: "Points Refreshed", description: "Your points have been updated successfully." })
        } else throw new Error("Missing balance")
      } else throw new Error("Balance unavailable")
    } catch {
      setBalanceError(true)
      if (showToast)
        toast({ title: "Error", description: "Failed to refresh points.", variant: "destructive" })
    }
  }

  const refreshTradeHistory = async (overrideId?: number) => {
    const id = overrideId ?? studentId
    if (!id) return
    try {
      const r = await rewardsRead(`/api/trade-center/my-history?studentId=${id}`)
      const d = await r.json()
      if (!r.ok || d.error) throw new Error("Trade history unavailable")
      setTradeHistory(d)
      setHistoryError(false)
    } catch {
      setHistoryError(true)
    }
  }

  const handleRefresh = async (notify = true) => {
    setRefreshing(true)
    try {
      await Promise.all([
        fetchPoints(notify),
        fetchClassroomPeerEligibility(),
        refreshTradeHistory(),
        fetchRolloverData(),
        fetchExtraAttemptsData(),
        studentId && loadPeers(studentId, studentSession),
      ])
    } finally {
      setRefreshing(false)
    }
  }

  const pendingConversion = useRef<{ amount: number; key: string } | null>(null)
  const handleTrade = async () => {
    if (!pointsToTrade || !studentId || !studentSession) return
    const pts = Number(pointsToTrade)
    if (!validTrade || trading || !tradingEnabled) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid number of points to trade.",
        variant: "destructive",
      })
      return
    }
    const total =
      points?.tradable_points ?? Number(points?.total_points ?? 0) + Number(points?.carried_over_points ?? 0)
    if (pts > total) {
      toast({
        title: "Insufficient Points",
        description: "You don't have enough points to trade.",
        variant: "destructive",
      })
      return
    }
    setTrading(true)
    try {
      if (pendingConversion.current?.amount !== pts) {
        pendingConversion.current = { amount: pts, key: crypto.randomUUID() }
      }
      const response = await studentApiFetch("/api/trade-center/trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          session: studentSession,
          pointsToTrade: pts,
          idempotencyKey: pendingConversion.current.key,
        }),
      })
      const data = await response.json()
      if (response.ok && data.success) {
        pendingConversion.current = null
        toast({ title: "Conversion complete", description: data.message })
        setPointsToTrade("")
        await Promise.all([fetchPoints(), refreshTradeHistory()])
      } else {
        toast({
          title: "Trade Failed",
          description: data.error || "Failed to process trade",
          variant: "destructive",
        })
      }
    } catch {
      toast({
        title: "Checking conversion status",
        description: "The connection was interrupted. Check your balance and history before retrying.",
      })
      await Promise.all([fetchPoints(), refreshTradeHistory()])
    } finally {
      setTrading(false)
    }
  }

  const handleDonate = async () => {
    if (!donationPoints || !studentId || !studentSession) return
    const pts = Number(donationPoints)
    const minDonation = tradeConfig.min_donation_points ?? 100
    if (!donationsEnabled || !Number.isSafeInteger(pts) || pts < minDonation) {
      toast({
        title: "Invalid Amount",
        description: `Minimum donation is ${minDonation} points.`,
        variant: "destructive",
      })
      return
    }
    if (!donationRecipientId) {
      toast({
        title: "Select Recipient",
        description: "Please select a peer to donate to.",
        variant: "destructive",
      })
      return
    }
    const maxBySource =
      donationSource === "classroom"
        ? (classroomPeer?.tradable ?? 0)
        : donationSource === "practice"
          ? practicePoints
          : donationSource === "playground"
            ? playgroundPoints
            : donationSource === "reading"
              ? readingPoints
              : totalPoints
    if (pts > maxBySource) {
      toast({
        title: "Insufficient Points",
        description: `You have ${maxBySource} pts from ${donationSource}.`,
        variant: "destructive",
      })
      return
    }
    setDonating(true)
    try {
      const response = await studentApiFetch("/api/trade-center/donation-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          session: studentSession,
          recipientId: donationRecipientId,
          points: pts,
          source: donationSource,
        }),
      })
      const data = await response.json()
      if (response.ok && data.success) {
        toast({ title: "Donation Request Submitted! 💝", description: data.message })
        setDonationPoints("")
        setDonationRecipientId("")
        await handleRefresh(false)
      } else {
        toast({
          title: "Donation Failed",
          description: data.error || "Failed to submit donation request",
          variant: "destructive",
        })
      }
    } catch {
      toast({ title: "Error", description: "Failed to submit donation request.", variant: "destructive" })
    } finally {
      setDonating(false)
    }
  }

  const handleRequestPoints = async () => {
    if (!requestPoints || !studentId || !studentSession) return
    const pts = Number(requestPoints)
    if (!donationsEnabled || !Number.isSafeInteger(pts) || pts < minimum) {
      toast({
        title: "Invalid Amount",
        description: `Minimum request is ${minimum} points.`,
        variant: "destructive",
      })
      return
    }
    if (!requestPeerId) {
      toast({
        title: "Select Peer",
        description: "Please select a peer to request from.",
        variant: "destructive",
      })
      return
    }
    setRequesting(true)
    try {
      const response = await studentApiFetch("/api/trade-center/point-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requesterId: studentId,
          session: studentSession,
          requesteeId: requestPeerId,
          points: pts,
          source: requestSource,
          message: requestMessage || undefined,
        }),
      })
      const data = await response.json()
      if (response.ok && data.success) {
        toast({ title: "Request Sent! 📤", description: data.message })
        setRequestPoints("")
        setRequestPeerId("")
        setRequestMessage("")
        refreshTradeHistory()
        if (studentId && studentSession) await loadPeers(studentId, studentSession)
      } else {
        toast({
          title: "Request Failed",
          description: data.error || "Failed to send request",
          variant: "destructive",
        })
      }
    } catch {
      toast({ title: "Error", description: "Failed to send request.", variant: "destructive" })
    } finally {
      setRequesting(false)
    }
  }

  const [responding, setResponding] = useState(false)
  const handleApproveRequest = async (reqId: number) => {
    if (responding) return
    setResponding(true)
    try {
      const r = await studentApiFetch(`/api/trade-center/point-requests/${reqId}/approve-peer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesteeId: studentId }),
      })
      const d = await r.json()
      if (r.ok && d.success) {
        toast({ title: "Approved", description: d.message })
        await handleRefresh(false)
      } else {
        toast({ title: "Failed", description: d.error || "Could not approve", variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Could not approve request.", variant: "destructive" })
    } finally {
      setResponding(false)
    }
  }

  const fetchRolloverData = async () => {
    if (!studentId || !studentSession) return
    setRolloverLoading(true)
    try {
      const r = await rewardsRead(
        `/api/trade-center/points-for-rollover?studentId=${studentId}&session=${encodeURIComponent(studentSession)}`,
      )
      applyRolloverResponse(await r.json())
    } catch {
      setRolloverError("Couldn't load rollover options. Check your connection and try again.")
    } finally {
      setRolloverLoading(false)
    }
  }

  const fetchExtraAttemptsData = async () => {
    if (!studentId || !studentSession) return
    setExtraAttemptsLoading(true)
    try {
      const r = await rewardsRead(
        `/api/trade-center/points-for-extra-attempts?studentId=${studentId}&session=${encodeURIComponent(studentSession)}`,
      )
      applyExtraAttemptsResponse(await r.json())
    } catch {
      setExtraAttemptsError("Couldn't load extra-attempt options. Check your connection and try again.")
    } finally {
      setExtraAttemptsLoading(false)
    }
  }

  const handleRolloverTrade = async () => {
    if (!studentId || !studentSession || !rolloverQuizId || !rolloverSourceCategory) return
    const cost = Number(rolloverData?.costs?.[rolloverHours])
    const cat = rolloverData?.categories?.[rolloverSourceCategory]
    if (!cat || !Number.isFinite(cost) || cost <= 0 || tradeCenterRedemptionsBlocked) return
    if (cat.available < cost) {
      toast({
        title: "Insufficient points",
        description: `You need ${cost} pts in ${rolloverSourceCategory}. You have ${cat.available.toFixed(0)}.`,
        variant: "destructive",
      })
      return
    }
    setRolloverTrading(true)
    try {
      const r = await studentApiFetch("/api/trade-center/points-for-rollover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          session: studentSession,
          quizId: parseInt(rolloverQuizId, 10),
          hours: rolloverHours,
          sourceCategory: rolloverSourceCategory,
        }),
      })
      const d = await r.json()
      if (r.ok && d.success) {
        toast({
          title: "Rollover granted!",
          description:
            "Your extension is active. If you don't see Start, refresh the quiz/homework page or go back and return.",
        })
        setRolloverQuizId("")
        setRolloverSourceCategory("")
        await Promise.all([fetchRolloverData(), fetchExtraAttemptsData(), refreshTradeHistory()])
        // Notify quiz/homework lists to refetch (they listen for this event)
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("trade-center-rollover-granted"))
        }
      } else {
        toast({ title: "Trade failed", description: d.error || "Failed to process", variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Failed to process trade", variant: "destructive" })
    } finally {
      setRolloverTrading(false)
    }
  }

  const handleExtraAttemptsTrade = async () => {
    if (!studentId || !studentSession || !extraAttemptsQuizId || !extraAttemptsSourceCategory) return
    const cost = Number(extraAttemptsData?.costs?.[extraAttemptsCount])
    const cat = extraAttemptsData?.categories?.[extraAttemptsSourceCategory]
    if (!cat || !Number.isFinite(cost) || cost <= 0 || tradeCenterRedemptionsBlocked) return
    if (cat.available < cost) {
      toast({
        title: "Insufficient points",
        description: `You need ${cost} pts in ${extraAttemptsSourceCategory}. You have ${cat.available.toFixed(0)}.`,
        variant: "destructive",
      })
      return
    }
    setExtraAttemptsTrading(true)
    try {
      const r = await studentApiFetch("/api/trade-center/points-for-extra-attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          session: studentSession,
          quizId: parseInt(extraAttemptsQuizId, 10),
          additionalAttempts: extraAttemptsCount,
          sourceCategory: extraAttemptsSourceCategory,
        }),
      })
      const d = await r.json()
      if (r.ok && d.success) {
        toast({
          title: "Extra attempts granted!",
          description: d.message || "Your additional attempts are active on this assessment.",
        })
        setExtraAttemptsQuizId("")
        setExtraAttemptsSourceCategory("")
        await Promise.all([fetchRolloverData(), fetchExtraAttemptsData(), refreshTradeHistory()])
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("trade-center-rollover-granted"))
        }
      } else {
        toast({ title: "Trade failed", description: d.error || "Failed to process", variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Failed to process trade", variant: "destructive" })
    } finally {
      setExtraAttemptsTrading(false)
    }
  }

  const handleRejectRequest = async (reqId: number) => {
    if (responding) return
    setResponding(true)
    try {
      const r = await studentApiFetch(`/api/trade-center/point-requests/${reqId}/reject-peer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesteeId: studentId }),
      })
      const d = await r.json()
      if (r.ok && d.success) {
        toast({ title: "Declined", description: d.message })
        if (studentId && studentSession) await loadPeers(studentId, studentSession)
        refreshTradeHistory()
      } else {
        toast({ title: "Failed", description: d.error || "Could not decline", variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Could not decline request.", variant: "destructive" })
    } finally {
      setResponding(false)
    }
  }

  // Bootstrap once per mount. Explicit IDs keep reads scoped during hydration.
  const launch = useRef<() => void>(() => {})
  useEffect(() => {
    launch.current = () => {
      const studentSessionData = localStorage.getItem("studentSession")
      if (!studentSessionData) {
        router.push("/student/login")
        return
      }
      const init = async () => {
        try {
          const data = JSON.parse(studentSessionData)
          const dbId = Number(data.databaseId)
          const session = data.section || ""
          setStudentId(dbId)
          setStudentSession(session)
          if (!dbId || !session) {
            setBalanceError(true)
            setLoading(false)
            return
          }
          // The balance endpoint already reconciles activity before reading points.
          const balance = fetchPoints(false, dbId, session)
          if (dbId && (data.section || data.session)) {
            const sess = data.section || data.session
            void loadPeers(dbId, sess)
            rewardsRead(
              `/api/trade-center/points-for-rollover?studentId=${dbId}&session=${encodeURIComponent(sess)}`,
            )
              .then((r) => r.json())
              .then(applyRolloverResponse)
              .catch(() =>
                setRolloverError("Couldn't load rollover options. Check your connection and try again."),
              )
            rewardsRead(
              `/api/trade-center/points-for-extra-attempts?studentId=${dbId}&session=${encodeURIComponent(sess)}`,
            )
              .then((r) => r.json())
              .then(applyExtraAttemptsResponse)
              .catch(() =>
                setExtraAttemptsError(
                  "Couldn't load extra-attempt options. Check your connection and try again.",
                ),
              )
            fetchClassroomPeerEligibility(dbId, sess)
            void refreshTradeHistory(dbId)
          }
          await balance
        } catch {
          router.push("/student/login")
        } finally {
          setLoading(false)
        }
      }
      void init()
    }
  })
  useEffect(() => {
    launch.current()
  }, [router])

  const sourceLabel = (s: string) =>
    s === "practice"
      ? "Practice Hub"
      : s === "playground"
        ? "Playground"
        : s === "reading"
          ? "Lecture Reading"
          : s === "classroom"
            ? "Classroom"
            : "Activity total"

  const unifiedHistory = useMemo(() => buildUnifiedTimeline(tradeHistory), [tradeHistory])
  const ecHistoryRows = useMemo(() => unifiedHistory.filter((r) => r.cat === "ec"), [unifiedHistory])
  const rolloverHistoryRows = useMemo(
    () => unifiedHistory.filter((r) => r.cat === "rollover"),
    [unifiedHistory],
  )
  const extraAttemptsHistoryRows = useMemo(
    () => unifiedHistory.filter((r) => r.cat === "extra_attempts"),
    [unifiedHistory],
  )
  const peerHistoryRows = useMemo(
    () => unifiedHistory.filter((r) => r.cat === "peer" || r.cat === "community"),
    [unifiedHistory],
  )

  if (balanceError || (!loading && !points))
    return (
      <RewardsError
        label="your balance"
        retry={
          studentId && studentSession
            ? async () => {
                setLoading(true)
                try {
                  await fetchPoints()
                } finally {
                  setLoading(false)
                }
              }
            : undefined
        }
      />
    )

  const carriedOverPoints = Number(points?.carried_over_points ?? 0)
  const weeklyPoints = Number(points?.total_points ?? 0)
  const totalPoints = Number(points?.tradable_points ?? weeklyPoints + carriedOverPoints)
  const practicePoints = points?.practice_points || 0
  const playgroundPoints = points?.playground_points || 0
  const readingPoints = points?.reading_points || 0
  const engagementCredits = Number(
    lifetimeEngagementCredits ?? points?.lifetime_engagement_credits ?? points?.engagement_credits ?? 0,
  )
  const classroomTradable = classroomPeer?.tradable ?? 0
  const classroomApproved = classroomPeer?.approvedTotal ?? 0
  const classroomMinReserve = classroomPeer?.minReserve ?? CLASSROOM_POINTS_FOR_FULL_GRADE
  const maxEC = tradeConfig.max_engagement_credits ?? DEFAULT_TRADE_CENTER_CONFIG.max_engagement_credits
  const pointsPerEc = pointsPerEcFromApi || getPointsPerEc(tradeConfig.ec_conversion_multiplier)
  const tradedCredits = Number(points?.traded_credits ?? 0)
  const remainingCredits = tradeCreditRoom(engagementCredits, tradedCredits, maxEC)
  const maxTrade = Math.min(Math.floor(totalPoints / pointsPerEc), remainingCredits) * pointsPerEc
  const validTrade =
    Number.isSafeInteger(Number(pointsToTrade)) &&
    Number(pointsToTrade) >= pointsPerEc &&
    Number(pointsToTrade) <= maxTrade &&
    Number(pointsToTrade) % pointsPerEc === 0
  const resetLabel = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][resetDay]
  const practiceCap = tradeConfig.weekly_practice_cap
  const playgroundCap = tradeConfig.weekly_playground_cap
  const readingCap = tradeConfig.weekly_reading_cap
  const tradeCenterRedemptionsBlocked = governance != null && !governance.tradeCenterRedemptions

  const governanceBlockedBanner = tradeCenterRedemptionsBlocked ? (
    <div className={cn("flex items-start gap-2 p-4 rounded-xl border text-sm", softTile, PORTAL_TEXT)}>
      <AlertCircle className={cn("h-4 w-4 mt-0.5 shrink-0", iconAccent)} />
      <p>
        Trade Center assessment redemptions (rollover and extra attempts) are not enabled for this course (
        {governance?.label ?? "instructor controlled"}).
        {governance?.membershipPlatformPerks
          ? " Membership platform perks may still apply on assessments where your instructor has enabled them."
          : " Your instructor controls assessment policies."}
      </p>
    </div>
  ) : null

  const minimum = Number(tradeConfig.min_donation_points) || 100
  const funds = {
    practice: Number(practicePoints),
    playground: Number(playgroundPoints),
    reading: Number(readingPoints),
    total: totalPoints,
    classroom: classroomTradable,
  }
  const tabs = [
    ["overview", "Overview", Wallet],
    ["trade-ec", "Convert", ArrowRightLeft],
    ["rollover", "Rollover", Clock],
    ["extra-attempts", "Attempts", RotateCw],
    ["peers", "Peers", Users],
  ] as const
  const index = tabs.findIndex(([id]) => id === activeTab)
  const locked =
    responding ||
    loading ||
    refreshing ||
    trading ||
    rolloverTrading ||
    extraAttemptsTrading ||
    donating ||
    requesting
  const navigate = (id: string) => {
    setActiveTab(id)
    document.getElementById("main-content")?.scrollTo({ top: 0 })
  }
  const history = (title: string, rows: typeof unifiedHistory) =>
    historyError ? (
      <RewardsError label="trade history" retry={() => void refreshTradeHistory()} />
    ) : tradeHistory ? (
      <TradeHistoryCard title={title} rows={rows} empty="No transactions here yet." />
    ) : (
      <div
        className={surface + " h-24 motion-safe:animate-pulse"}
        role="status"
        aria-label="Loading history"
      />
    )
  const activity = [
    ["Practice Hub", Number(practicePoints), practiceCap, Brain, "#7867ec"],
    ["Playground", Number(playgroundPoints), playgroundCap, Gamepad2, "#ea9136"],
    ["Lecture reading", Number(readingPoints), readingCap, BookOpen, "#13ad99"],
  ] as const
  const isGift = peerMode === "give"
  const peerId = isGift ? donationRecipientId : requestPeerId
  const peerSource = isGift ? donationSource : requestSource
  const amount = isGift ? donationPoints : requestPoints
  const person = peers.find((row) => String(row.id) === peerId)
  const peerLimit = funds[peerSource]
  const peerProblem =
    !Number.isSafeInteger(Number(amount)) || Number(amount) < minimum
      ? `Enter at least ${minimum} whole points.`
      : isGift && Number(amount) > peerLimit
        ? `Only ${fmt(peerLimit)} points are available from this source.`
        : ""
  const assessment = (extension: boolean) => {
    const data = extension ? rolloverData : extraAttemptsData
    const retry = extension ? fetchRolloverData : fetchExtraAttemptsData
    if (extension ? rolloverLoading : extraAttemptsLoading) return <RewardsSkeleton />
    if (extension ? rolloverError : extraAttemptsError)
      return <RewardsError label="assessment options" retry={retry} />
    if (!data) return <RewardsSkeleton />
    return (
      <>
        {governanceBlockedBanner}
        {data.warning && (
          <p
            role="status"
            className="rounded-xl bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200"
          >
            {data.warning}
          </p>
        )}
        <AssessmentExchange
          data={data}
          extension={extension}
          label={gradeCategoryLabel}
          selected={extension ? rolloverQuizId : extraAttemptsQuizId}
          onSelect={extension ? setRolloverQuizId : setExtraAttemptsQuizId}
          category={extension ? rolloverSourceCategory : extraAttemptsSourceCategory}
          onCategory={extension ? setRolloverSourceCategory : setExtraAttemptsSourceCategory}
          amount={extension ? rolloverHours : extraAttemptsCount}
          onAmount={(n) =>
            extension ? setRolloverHours(n === 12 ? 12 : 24) : setExtraAttemptsCount(n === 1 ? 1 : 2)
          }
          blocked={tradeCenterRedemptionsBlocked}
          busy={locked}
          commit={extension ? handleRolloverTrade : handleExtraAttemptsTrade}
        />
      </>
    )
  }
  return (
    <div className="min-w-0 space-y-4 text-[var(--cc-text)]">
      {embedInDashboard ? (
        <h1 className="sr-only">Trade Center</h1>
      ) : (
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Trade Center</h1>
          <Button variant="outline" onClick={() => router.push("/student/dashboard")}>
            Dashboard
          </Button>
        </header>
      )}
      <Tabs value={activeTab} onValueChange={navigate} className="flex min-w-0 flex-col gap-4">
        <div className={rewardsBar}>
          <TabsList aria-label="Trade Center" className="relative isolate flex !h-auto min-w-0 flex-1 !bg-transparent !p-0">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div
                style={{ transform: `translateX(${index * 100}%)` }}
                className="h-full w-1/5 rounded-xl bg-indigo-600 shadow-sm motion-safe:transition-transform motion-safe:duration-300"
              />
            </div>
            {tabs.map(([id, label, Icon]) => (
              <TabsTrigger
                key={id}
                value={id}
                className={cn(
                  rewardsTab,
                  "max-[360px]:text-[9px]",
                  "!bg-transparent data-[state=active]:!bg-transparent data-[state=active]:!shadow-none",
                )}
              >
                <Icon className="size-4" />
                {label}
                {id === "peers" &&
                  pointRequests.some(
                    (r) => r.status === "pending" && Number(r.requestee_id) === Number(studentId),
                  ) && (
                    <span
                      aria-label="Incoming request"
                      className="absolute right-1 top-1 size-2 rounded-full bg-amber-400"
                    />
                  )}
              </TabsTrigger>
            ))}
          </TabsList>
          <button
            type="button"
            title="Refresh balances"
            aria-label={refreshing ? "Updating balances" : "Refresh"}
            disabled={locked}
            onClick={() => void handleRefresh()}
            className="ml-1 flex size-11 shrink-0 items-center justify-center self-center rounded-xl hover:bg-[var(--muted)]"
          >
            <RefreshCw className={cn("size-4", refreshing && "motion-safe:animate-spin")} />
          </button>
        </div>
        {loading ? (
          <RewardsSkeleton />
        ) : (
          <>
            <TabsContent value="overview" className="mt-0 min-w-0 space-y-4">
              <WalletPanel
                total={totalPoints}
                weekly={weeklyPoints}
                carry={carriedOverPoints}
                credits={engagementCredits}
                rate={pointsPerEc}
                enabled={tradingEnabled}
                traded={tradedCredits}
                room={remainingCredits}
                maxTrade={maxTrade}
                limit={maxEC}
                convert={() => navigate("trade-ec")}
              />
              <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
                <section className={surface + " space-y-4"}>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <h2 className="font-semibold">Weekly activity</h2>
                    <span className="text-xs text-[var(--cc-text-secondary)]">
                      Resets {resetLabel} · midnight CT
                    </span>
                  </div>
                  {activity.map(([name, value, cap, Icon, color]) => (
                    <div key={name} className="flex items-center gap-3">
                      <span
                        style={{ backgroundColor: color + "20" }}
                        className="grid size-10 shrink-0 place-items-center rounded-xl"
                      >
                        <Icon style={{ color }} className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap justify-between gap-1 text-sm">
                          <span className="font-medium">{name}</span>
                          <span className="tabular-nums">
                            <b>{fmt(value)}</b> / {cap}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[var(--muted)]">
                          <div
                            style={{
                              backgroundColor: color,
                              width: (cap > 0 ? Math.min(100, (value / cap) * 100) : 0) + "%",
                            }}
                            className="h-full rounded-full"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <p className="text-xs leading-5 text-[var(--cc-text-secondary)]">
                    Unused points carry forward. Practice includes sample questions and flashcards.
                  </p>
                </section>
                <section className={surface + " flex flex-col gap-4"}>
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Trophy className="size-5 text-amber-500" />
                    Classroom points
                  </h2>
                  {classroomPeer ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          ["Approved", classroomApproved],
                          ["Shareable", classroomTradable],
                        ].map(([title, n]) => (
                          <div key={title} className="rounded-xl bg-[var(--muted)] p-3">
                            <p className="text-xs">{title}</p>
                            <b className="text-xl">{fmt(Number(n))}</b>
                          </div>
                        ))}
                      </div>
                      <p className={subtle}>
                        Separate from activity points. Only approved points above your {classroomMinReserve}
                        -point reserve can be shared.
                      </p>
                    </>
                  ) : classroomError ? (
                    <RewardsError
                      label="classroom balance"
                      retry={() => void fetchClassroomPeerEligibility()}
                    />
                  ) : (
                    <div className="h-20 rounded-xl bg-[var(--muted)] motion-safe:animate-pulse" />
                  )}
                  <div className="mt-auto flex flex-wrap gap-4">
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300"
                      onClick={() => router.push("/student/dashboard-v2/classroom-points")}
                    >
                      View awards <ArrowRight className="size-4" />
                    </button>
                    {classroomTradable > 0 && donationsEnabled && (
                      <button
                        onClick={() => {
                          setPeerMode("give")
                          setDonationSource("classroom")
                          navigate("peers")
                        }}
                        className="text-sm font-medium"
                      >
                        Share points
                      </button>
                    )}
                  </div>
                </section>
              </div>
              {history("Trade activity", unifiedHistory)}
            </TabsContent>
            <TabsContent value="trade-ec" className="mt-0 space-y-4">
              <Converter
                total={totalPoints}
                rate={pointsPerEc}
                credits={engagementCredits}
                max={maxTrade}
                enabled={tradingEnabled}
                amount={pointsToTrade}
                setAmount={setPointsToTrade}
                valid={validTrade}
                commit={handleTrade}
                busy={locked}
                room={remainingCredits}
              />
              {history("Conversion history", ecHistoryRows)}
            </TabsContent>
            <TabsContent value="rollover" className="mt-0 space-y-4">
              {assessment(true)}
              {history("Extension history", rolloverHistoryRows)}
            </TabsContent>
            <TabsContent value="extra-attempts" className="mt-0 space-y-4">
              {assessment(false)}
              {history("Extra attempt history", extraAttemptsHistoryRows)}
            </TabsContent>
            <TabsContent value="peers" className="mt-0 min-w-0 space-y-4">
              {peerError && (
                <RewardsError
                  label="peer exchange"
                  retry={() => void loadPeers(studentId!, studentSession)}
                />
              )}
              <section className={surface + " space-y-5"}>
                <Heading icon={Users} title="Peer exchange">
                  Give or request points within your class. Transfers require instructor approval.
                </Heading>
                {peerError ? null : !donationsEnabled ? (
                  <p className={subtle}>Peer transfers are disabled for your section.</p>
                ) : !peersReady ? (
                  <RewardsSkeleton />
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="min-w-0 space-y-3">
                      <div
                        role="group"
                        aria-label="Exchange direction"
                        className="flex rounded-xl bg-[var(--muted)] p-1"
                      >
                        {(["give", "request"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            aria-pressed={mode === peerMode}
                            className="min-h-11 flex-1 rounded-lg text-sm font-medium aria-pressed:bg-[var(--card)] aria-pressed:shadow-sm"
                            onClick={() => setPeerMode(mode)}
                          >
                            {mode === "give" ? "Give points" : "Request points"}
                          </button>
                        ))}
                      </div>
                      <p className="text-sm font-medium">{isGift ? "Recipient" : "Request from"}</p>
                      <Select
                        value={peerId}
                        onValueChange={isGift ? setDonationRecipientId : setRequestPeerId}
                        disabled={!peers.length}
                      >
                        <SelectTrigger aria-label="Classmate" className="min-h-11 w-full [&>span]:truncate">
                          <SelectValue
                            placeholder={peers.length ? "Choose a classmate" : "No eligible classmates"}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {peers.map((p) => (
                            <SelectItem key={p.id} value={String(p.id)}>
                              {peerLabel(p)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-sm font-medium">Points source</p>
                      <Select
                        value={peerSource}
                        onValueChange={(value: typeof peerSource) =>
                          (isGift ? setDonationSource : setRequestSource)(value)
                        }
                      >
                        <SelectTrigger aria-label="Points source" className="min-h-11 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(["total", "practice", "playground", "reading", "classroom"] as const).map((s) => (
                            <SelectItem key={s} value={s} disabled={isGift && funds[s] < minimum}>
                              {sourceLabel(s)} {isGift ? "· " + fmt(funds[s]) + " pts" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <label htmlFor="peer-amount" className="block text-sm font-medium">
                        Points · minimum {minimum}
                      </label>
                      <Input
                        id="peer-amount"
                        type="number"
                        inputMode="numeric"
                        min={minimum}
                        max={isGift ? peerLimit : undefined}
                        step={1}
                        value={amount}
                        onChange={(e) => (isGift ? setDonationPoints : setRequestPoints)(e.target.value)}
                        placeholder={String(minimum)}
                        className="h-11 rounded-xl"
                      />
                      {amount && peerProblem && (
                        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
                          {peerProblem}
                        </p>
                      )}
                      {!isGift && (
                        <>
                          <label htmlFor="peer-note" className="block text-sm font-medium">
                            Message (optional)
                          </label>
                          <Input
                            id="peer-note"
                            value={requestMessage}
                            onChange={(e) => setRequestMessage(e.target.value)}
                            className="h-11 rounded-xl"
                          />
                        </>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-4 rounded-xl bg-[var(--muted)] p-5">
                      <h3 className="flex items-center gap-2 font-semibold">
                        {isGift ? <Gift className="size-5" /> : <Send className="size-5" />}
                        {isGift ? "Donation" : "Request"} preview
                      </h3>
                      <p className="text-3xl font-semibold tabular-nums">
                        {peerProblem ? "—" : fmt(Number(amount))} pts
                      </p>
                      <p className="break-words text-sm">
                        {isGift ? "To" : "From"} · {peerLabel(person) || "Choose a classmate"}
                      </p>
                      <p className={subtle}>
                        {isGift
                          ? `Available from this source · ${fmt(peerLimit)} pts`
                          : "Your classmate can approve or decline before instructor review."}
                      </p>
                      {peerSource === "classroom" && (
                        <p className={subtle}>
                          Only approved classroom points above the reserve can be shared.
                        </p>
                      )}
                      <Review
                        title={isGift ? "Submit donation?" : "Send request?"}
                        detail={`${amount} points from ${sourceLabel(peerSource)} ${isGift ? "to" : "requested from"} ${peerLabel(person)}. This may notify your classmate and instructor.`}
                        commit={isGift ? handleDonate : handleRequestPoints}
                        disabled={locked || !!peerProblem || !person || peerError}
                        className={primary + " mt-auto w-full"}
                      >
                        Review {isGift ? "donation" : "request"}
                      </Review>
                    </div>
                  </div>
                )}
              </section>
              {history("Exchange history", peerHistoryRows)}
              {/* My Donations & Requests */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm">
                <h3 className="text-base font-semibold text-[var(--cc-text)] mb-4 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  My Donations & Requests
                </h3>
                {donationRequests.length > 0 || pointRequests.length > 0 ? (
                  <div className="space-y-3">
                    {donationRequests.slice(0, 10).map((dr) => (
                      <div
                        key={`dr-${dr.id}`}
                        className="flex flex-wrap gap-2 items-center justify-between p-3 rounded-xl bg-[var(--muted)] border border-[var(--border)]"
                      >
                        <div>
                          <p className="text-sm font-medium text-[var(--cc-text)]">
                            Donate {dr.points} pts ({sourceLabel(dr.source)}) → <span>Classmate</span>
                          </p>
                          <p className="text-xs text-[var(--cc-text-muted)] flex items-center gap-1 mt-1">
                            <Clock className="h-3 w-3" />
                            {formatCentralDateTime(dr.created_at, "MMM d, yyyy · h:mm a z")}
                          </p>
                        </div>
                        <Badge
                          variant={
                            dr.status === "approved"
                              ? "secondary"
                              : dr.status === "rejected"
                                ? "destructive"
                                : "secondary"
                          }
                          className={cn(
                            "shrink-0",
                            dr.status === "approved" && portalStatusBadgeClass(theme),
                          )}
                        >
                          {dr.status === "pending" && "Pending"}
                          {dr.status === "approved" && (
                            <>
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Approved
                            </>
                          )}
                          {dr.status === "rejected" && (
                            <>
                              <XCircle className="h-3 w-3 mr-1" />
                              Rejected
                            </>
                          )}
                        </Badge>
                      </div>
                    ))}
                    {pointRequests.slice(0, 10).map((pr) => (
                      <div
                        key={`pr-${pr.id}`}
                        className="flex flex-wrap gap-2 items-center justify-between p-3 rounded-xl bg-[var(--muted)] border border-[var(--border)]"
                      >
                        <div>
                          <p className="text-sm font-medium text-[var(--cc-text)]">
                            {Number(pr.requester_id) === Number(studentId)
                              ? `Request ${pr.points} pts from a classmate`
                              : `A classmate requests ${pr.points} pts from you`}
                          </p>
                          <p className="text-xs text-[var(--cc-text-muted)] flex items-center gap-1 mt-1">
                            <Clock className="h-3 w-3" />
                            {formatCentralDateTime(pr.created_at, "MMM d, yyyy · h:mm a z")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {Number(pr.requestee_id) === Number(studentId) && pr.status === "pending" && (
                            <>
                              <Review
                                title="Approve request?"
                                detail={`Allow a transfer of ${pr.points} points for instructor review.`}
                                disabled={locked || !donationsEnabled}
                                commit={() => handleApproveRequest(pr.id)}
                              >
                                Approve
                              </Review>
                              <Review
                                title="Decline request?"
                                disabled={locked}
                                detail={`Decline this request for ${pr.points} points.`}
                                className={portalOutlineButtonClass(theme)}
                                commit={() => handleRejectRequest(pr.id)}
                              >
                                Decline
                              </Review>
                            </>
                          )}
                          {pr.status === "pending" && Number(pr.requestee_id) !== Number(studentId) && (
                            <Badge>Pending</Badge>
                          )}
                          {pr.status !== "pending" && (
                            <Badge
                              variant={
                                pr.status.includes("approved")
                                  ? "secondary"
                                  : pr.status.includes("rejected")
                                    ? "destructive"
                                    : "secondary"
                              }
                              className={cn(pr.status.includes("approved") && portalStatusBadgeClass(theme))}
                            >
                              {pr.status === "pending_instructor" && "Awaiting instructor"}
                              {pr.status === "approved_by_instructor" && "Approved"}
                              {pr.status === "rejected_by_peer" && "Declined"}
                              {pr.status === "rejected_by_instructor" && "Rejected"}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--cc-text-muted)] py-8 text-center">
                    No donations or requests yet. Donate to a peer or request points above.
                  </p>
                )}
              </div>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}
