"use client"


import { getStudentData, studentApiFetch } from "@/lib/auth"
import type React from "react"
import { useEffect, useState, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  GraduationCap,
  MessageSquare,
  Lightbulb,
  Bug,
  Users,
  Trophy,
  ArrowLeft,
  Plus,
  Search,
  ThumbsUp,
  ThumbsDown,
  MessageCircle,
  Award,
  TrendingUp,
  Clock,
  Send,
  Star,
  SortDesc,
  Zap,
  Flame,
  Crown,
  Target,
  Brain,
  Rocket,
  Heart,
  Bookmark,
  Share2,
  Eye,
  ChevronRight,
  Sparkles,
  Activity,
  BarChart3,
  Calendar,
  UserPlus,
  HelpCircle,
  CheckCircle,
  AlertCircle,
  XCircle,
  PlayCircle,
  Code,
  FileText,
  Image,
  Link as LinkIcon,
} from "lucide-react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { StudentProfileDropdown } from "@/components/student-profile-dropdown"
import { StudentModuleMenu } from "@/components/student/dashboard-v2/StudentModuleMenu"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getDashboardPath } from "@/lib/student-dashboard-paths"
import { useToast } from "@/components/ui/use-toast"

type Thread = {
  id: number
  student_id: number
  title: string
  description: string
  code_snippet?: string
  tags: string[]
  upvotes: number
  downvotes: number
  reply_count: number
  is_anonymous: boolean
  created_at: string
  author_name: string
  author_reputation: number
}

type FeatureRequest = {
  id: number
  student_id: number
  title: string
  description: string
  priority: "low" | "medium" | "high"
  status: "pending" | "under_review" | "approved" | "rejected" | "implemented"
  upvotes: number
  created_at: string
  author_name: string
  author_reputation: number
}

type BugReport = {
  id: number
  student_id: number
  title: string
  description: string
  severity: "low" | "medium" | "high" | "critical"
  status: "open" | "investigating" | "fixing" | "resolved" | "closed"
  upvotes: number
  created_at: string
  author_name: string
  author_reputation: number
}

type TutoringOffer = {
  id: number
  student_id: number
  subject: string
  description: string
  hourly_rate: number
  availability: string
  rating: number
  total_sessions: number
  created_at: string
  author_name: string
  author_reputation: number
}

type LeaderboardEntry = {
  student_id: number
  student_name: string
  points: number
  rank: number
  threads_count: number
  replies_count: number
  upvotes_received: number
  feature_requests_count?: number
  bug_reports_count?: number
}

export default function StudentForumPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const homeLink = getDashboardPath()
  const { toast } = useToast()
  const [studentId, setStudentId] = useState<string | null>(null)
  const [section, setSection] = useState("")
  const [loading, setLoading] = useState(true)

  const [threads, setThreads] = useState<Thread[]>([])
  const [featureRequests, setFeatureRequests] = useState<FeatureRequest[]>([])
  const [bugReports, setBugReports] = useState<BugReport[]>([])
  const [tutoringOffers, setTutoringOffers] = useState<TutoringOffer[]>([])
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState<LeaderboardEntry[]>([])
  const [allTimeLeaderboard, setAllTimeLeaderboard] = useState<LeaderboardEntry[]>([])

  const [searches, setSearches] = useState<Record<string, string>>({})
  const [sortBy, setSortBy] = useState("recent")
  const [failed, setFailed] = useState<string[]>([])
  const [pending, setPending] = useState(true)
  const [revision, refreshForum] = useState(0)
  const latest = useRef(0)

  // Dialog states
  const [showNewThread, setShowNewThread] = useState(false)
  const [showNewFeature, setShowNewFeature] = useState(false)
  const [showNewBug, setShowNewBug] = useState(false)
  const [showNewTutoring, setShowNewTutoring] = useState(false)

  // Form states
  const [newThread, setNewThread] = useState({
    title: "",
    description: "",
    codeSnippet: "",
    tags: [] as string[],
    isAnonymous: false,
  })
  const [newFeature, setNewFeature] = useState({
    title: "",
    description: "",
    priority: "medium" as "low" | "medium" | "high",
  })
  const [newBug, setNewBug] = useState({
    title: "",
    description: "",
    severity: "medium" as "low" | "medium" | "high" | "critical",
  })
  const [newTutoring, setNewTutoring] = useState({
    subject: "",
    description: "",
    hourlyRate: "",
    availability: "",
  })

  const activeTab = (["overview", "discussions", "features", "bugs", "tutoring", "leaderboard"] as const)
    .find(tab => tab === searchParams.get("tab")) ?? "overview"
  const navigate = (id: string) => {
    if (activeTab !== id) router.push(`/student/forum?tab=${id}`, { scroll: false })
  }

  useEffect(() => {
    const student = getStudentData()
    const id = student?.databaseId ?? sessionStorage.getItem("studentDatabaseId")
    if (!id) {
      router.replace("/student/login")
      return
    }
    setStudentId(String(id))
    setSection(student?.section || "")
    setLoading(false)
    setPending(true)
    setFailed([])
    // The session-bound Forum APIs resolve the enrolled term from the student.
    const ticket = ++latest.current
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 15000)
    const read = async (name: string, path: string, apply: (data: {
      threads?: Thread[]
      requests?: FeatureRequest[]
      reports?: BugReport[]
      offers?: TutoringOffer[]
      weekly?: LeaderboardEntry[]
      allTime?: LeaderboardEntry[]
    }) => void) => {
      try {
        const res = await studentApiFetch("/api/forum/" + path, { signal: controller.signal })
        if (!res.ok) throw Error("Forum request failed")
        const data = await res.json()
        if (ticket === latest.current) apply(data)
      } catch {
        if (ticket === latest.current) setFailed(previous => [...previous, name])
      }
    }
    void Promise.all([
      read("discussions", "threads", data => setThreads(data.threads ?? [])),
      read("features", "feature-requests", data => setFeatureRequests(data.requests ?? [])),
      read("bugs", "bug-reports", data => setBugReports(data.reports ?? [])),
      read("tutoring", "tutoring", data => setTutoringOffers(data.offers ?? [])),
      read("leaderboard", "reputation?rankings=1", data => {
        setWeeklyLeaderboard(data.weekly ?? [])
        setAllTimeLeaderboard(data.allTime ?? [])
      }),
    ]).finally(() => {
      window.clearTimeout(timer)
      if (ticket === latest.current) setPending(false)
    })
    return () => {
      latest.current++
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [router, revision])

  const scope = activeTab === "overview" ? "discussions" : activeTab
  const searchQuery = searches[scope] ?? ""
  const query = searchQuery.trim().toLowerCase()
  function results<T extends Thread | FeatureRequest | BugReport | TutoringOffer>(items: T[]) {
    const score = (item: T) => "rating" in item ? Number(item.rating) :
      item.upvotes - ("downvotes" in item ? item.downvotes : 0)
    return items.filter(item => [
      "subject" in item ? item.subject : item.title, item.description,
      "tags" in item ? item.tags?.join(" ") : "", item.author_name,
    ].join(" ").toLowerCase().includes(query)).sort((a, b) =>
      (sortBy === "popular" ? score(b) - score(a) : 0) ||
      Date.parse(b.created_at) - Date.parse(a.created_at))
  }
  const discussions = scope === "discussions" ? results(threads) : []
  const lists = {
    overview: discussions, discussions,
    features: scope === "features" ? results(featureRequests) : [],
    bugs: scope === "bugs" ? results(bugReports) : [],
    tutoring: scope === "tutoring" ? results(tutoringOffers) : [],
    leaderboard: [...weeklyLeaderboard, ...allTimeLeaderboard],
  }

  const handleCreateThread = async () => {
    if (!studentId || !newThread.title || !newThread.description) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await studentApiFetch("/api/forum/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: parseInt(studentId),
          ...newThread,
        }),
      })

      if (response.ok) {
        toast({ title: "Success", description: "Thread created successfully!" })
        setNewThread({ title: "", description: "", codeSnippet: "", tags: [], isAnonymous: false })
        setShowNewThread(false)
        refreshForum(n => n + 1)
      } else {
        throw new Error("Failed to create thread")
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create thread",
        variant: "destructive",
      })
    }
  }

  const handleCreateFeature = async () => {
    if (!studentId || !newFeature.title || !newFeature.description) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await studentApiFetch("/api/forum/feature-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: parseInt(studentId),
          ...newFeature,
        }),
      })

      if (response.ok) {
        toast({ title: "Success", description: "Feature request created successfully!" })
        setNewFeature({ title: "", description: "", priority: "medium" })
        setShowNewFeature(false)
        refreshForum(n => n + 1)
      } else {
        throw new Error("Failed to create feature request")
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create feature request",
        variant: "destructive",
      })
    }
  }

  const handleCreateBug = async () => {
    if (!studentId || !newBug.title || !newBug.description) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await studentApiFetch("/api/forum/bug-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: parseInt(studentId),
          ...newBug,
        }),
      })

      if (response.ok) {
        toast({ title: "Success", description: "Bug report created successfully!" })
        setNewBug({ title: "", description: "", severity: "medium" })
        setShowNewBug(false)
        refreshForum(n => n + 1)
      } else {
        throw new Error("Failed to create bug report")
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create bug report",
        variant: "destructive",
      })
    }
  }

  const handleCreateTutoring = async () => {
    if (!studentId || !newTutoring.subject || !newTutoring.description) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await studentApiFetch("/api/forum/tutoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: parseInt(studentId),
          ...newTutoring,
          hourlyRate: parseFloat(newTutoring.hourlyRate),
        }),
      })

      if (response.ok) {
        toast({ title: "Success", description: "Tutoring offer created successfully!" })
        setNewTutoring({ subject: "", description: "", hourlyRate: "", availability: "" })
        setShowNewTutoring(false)
        refreshForum(n => n + 1)
      } else {
        throw new Error("Failed to create tutoring offer")
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create tutoring offer",
        variant: "destructive",
      })
    }
  }

  const handleVote = async (type: "thread" | "feature" | "bug", id: number, voteType: "up" | "down") => {
    if (!studentId) return

    try {
      const response = await studentApiFetch("/api/forum/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: parseInt(studentId),
          type,
          itemId: id,
          voteType,
        }),
      })

      if (response.ok) {
        refreshForum(n => n + 1)
      }
    } catch (error) {
      console.error("Failed to vote:", error)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center mx-auto">
            <MessageSquare className="h-8 w-8 text-white animate-pulse" />
          </div>
          <p className="text-lg font-medium text-slate-600 dark:text-slate-300">Loading Forum...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/20 dark:border-gray-800/50 backdrop-blur-xl bg-white/80 dark:bg-gray-900/80">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <Link href={homeLink} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">CourseCollab</h1>
            </Link>
            <StudentProfileDropdown />
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-3 sm:py-6">
        <Button variant="ghost" onClick={() => router.push(homeLink)} className="mb-3">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>

        <header className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#191938] p-4 text-white sm:p-6">
          <MessageSquare aria-hidden className="size-6 shrink-0 text-teal-200" />
          <h1 className="text-xl font-semibold sm:text-2xl">Forum Hub</h1>
          {section && <span className="ml-auto rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium">{section}</span>}
        </header>

          <StudentModuleMenu moduleId="forum" title="Forum" activeId={activeTab}
            onSelect={navigate}
            items={[
              { id: "overview", label: "Overview", icon: Activity },
              { id: "discussions", label: "Discussions", icon: MessageSquare },
              { id: "features", label: "Features", icon: Lightbulb },
              { id: "bugs", label: "Bugs", icon: Bug },
              { id: "tutoring", label: "Tutoring", icon: Users },
              { id: "leaderboard", label: "Leaderboard", icon: Trophy },
            ]}>

          {activeTab !== "leaderboard" && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-[1_1_15rem]">
                <Search aria-hidden className="absolute left-3 top-3 size-5 text-muted-foreground" />
                <Input type="search" aria-label="Search this section" placeholder={activeTab === "overview" ? "Search discussions" : "Search " + activeTab}
                  value={searchQuery} onChange={e => setSearches({ ...searches, [scope]: e.target.value })}
                  className="h-11 rounded-xl bg-card pl-10 text-base text-foreground" />
              </label>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger aria-label="Sort results" className="h-11 w-full rounded-xl bg-card text-foreground sm:w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Most recent</SelectItem>
                  <SelectItem value="popular">{activeTab === "tutoring" ? "Highest rated" : "Most popular"}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {pending && <p role="status" className="mb-3 text-sm text-muted-foreground">Updating forum…</p>}
          {failed.length > 0 && <div role="alert" className="mb-3 rounded-xl bg-card p-3 text-sm text-foreground">
            Couldn’t load {failed.join(", ")}. <button type="button" className="font-semibold underline" onClick={() => refreshForum(n => n + 1)}>Retry</button>
          </div>}
          {!pending && !lists[activeTab].length && !failed.includes(activeTab === "overview" ? "discussions" : activeTab) && (
            <p role="status" className="mb-3 text-sm text-muted-foreground">
              {activeTab === "leaderboard" ? "No rankings yet." : query ? "No matching results." : "No posts yet."}
            </p>
          )}
          {/* Overview Tab */}
            {activeTab === "overview" && <section aria-label="Overview" className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Quick Stats */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="lg:col-span-2 space-y-6"
              >
                {/* Recent Activity */}
                <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
                  <CardHeader className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 p-3 sm:p-6">
                    <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex shrink-0 w-10 h-10 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 items-center justify-center">
                          <Activity className="h-5 w-5 text-white" />
                      </div>
                      <div>
                          <CardTitle className="text-base sm:text-xl font-bold">Recent Activity</CardTitle>
                          <p className="hidden sm:block text-slate-600 dark:text-slate-300">Latest discussions and updates</p>
                      </div>
                      </div>
                      <Button variant="outline" size="sm" className="rounded-xl" onClick={() => navigate("discussions")}>
                        View All
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {lists.overview.slice(0, 3).map((thread, index) => (
                        <motion.div
                          key={thread.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, delay: index * 0.1 }}
                          className="flex items-center gap-4 p-4 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors cursor-pointer"
                          onClick={() => router.push(`/student/forum/thread/${thread.id}`)}
                        >
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-blue-400 to-indigo-500 flex items-center justify-center">
                            <MessageSquare className="h-5 w-5 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-semibold text-slate-800 dark:text-white truncate">{thread.title}</h4>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-xs">
                                {thread.author_name}
                              </Badge>
                              <span className="text-xs text-slate-500">
                                {new Date(thread.created_at).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 text-slate-500">
                              <ThumbsUp className="h-4 w-4" />
                              <span className="text-sm">{thread.upvotes}</span>
                            </div>
                            <div className="flex items-center gap-1 text-slate-500">
                              <MessageCircle className="h-4 w-4" />
                              <span className="text-sm">{thread.reply_count}</span>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Quick Actions */}
                <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
                  <CardHeader className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 p-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 flex items-center justify-center">
                        <Zap className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-xl font-bold">Quick Actions</CardTitle>
                        <p className="text-slate-600 dark:text-slate-300">Start a new discussion or offer help</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Dialog open={showNewThread} onOpenChange={setShowNewThread}>
                        <DialogTrigger asChild>
                          <Button className="h-20 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl">
                            <div className="text-center">
                              <MessageSquare className="h-6 w-6 mx-auto mb-2" />
                              <span className="text-sm font-semibold">New Discussion</span>
                            </div>
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                          <DialogHeader>
                            <DialogTitle>Start New Discussion</DialogTitle>
                            <DialogDescription>
                              Share your thoughts, ask questions, or help others learn
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="title">Title</Label>
                              <Input
                                id="title"
                                value={newThread.title}
                                onChange={(e) => setNewThread({ ...newThread, title: e.target.value })}
                                placeholder="What's your question or topic?"
                                className="rounded-xl"
                              />
                            </div>
                            <div>
                              <Label htmlFor="description">Description</Label>
                              <Textarea
                                id="description"
                                value={newThread.description}
                                onChange={(e) => setNewThread({ ...newThread, description: e.target.value })}
                                placeholder="Provide details about your question or topic..."
                                className="rounded-xl min-h-[120px]"
                              />
                            </div>
                            <div>
                              <Label htmlFor="codeSnippet">Code Snippet (Optional)</Label>
                              <Textarea
                                id="codeSnippet"
                                value={newThread.codeSnippet}
                                onChange={(e) => setNewThread({ ...newThread, codeSnippet: e.target.value })}
                                placeholder="Paste your code here if relevant..."
                                className="rounded-xl min-h-[100px] font-mono"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                id="anonymous"
                                checked={newThread.isAnonymous}
                                onChange={(e) => setNewThread({ ...newThread, isAnonymous: e.target.checked })}
                                className="rounded"
                              />
                              <Label htmlFor="anonymous">Post anonymously</Label>
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button variant="outline" onClick={() => setShowNewThread(false)}>
                                Cancel
                              </Button>
                              <Button onClick={handleCreateThread} className="bg-gradient-to-r from-indigo-500 to-purple-600">
                                Create Discussion
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>

                      <Dialog open={showNewFeature} onOpenChange={setShowNewFeature}>
                        <DialogTrigger asChild>
                          <Button className="h-20 bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-600 hover:to-orange-700 text-white rounded-xl">
                            <div className="text-center">
                              <Lightbulb className="h-6 w-6 mx-auto mb-2" />
                              <span className="text-sm font-semibold">Feature Request</span>
                      </div>
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                          <DialogHeader>
                            <DialogTitle>Request New Feature</DialogTitle>
                            <DialogDescription>
                              Suggest improvements or new features for the platform
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                      <div>
                              <Label htmlFor="featureTitle">Title</Label>
                              <Input
                                id="featureTitle"
                                value={newFeature.title}
                                onChange={(e) => setNewFeature({ ...newFeature, title: e.target.value })}
                                placeholder="What feature would you like to see?"
                                className="rounded-xl"
                              />
                      </div>
                            <div>
                              <Label htmlFor="featureDescription">Description</Label>
                              <Textarea
                                id="featureDescription"
                                value={newFeature.description}
                                onChange={(e) => setNewFeature({ ...newFeature, description: e.target.value })}
                                placeholder="Describe the feature and why it would be useful..."
                                className="rounded-xl min-h-[120px]"
                              />
                    </div>
                            <div>
                              <Label htmlFor="priority">Priority</Label>
                              <Select value={newFeature.priority} onValueChange={(value: "low" | "medium" | "high") => setNewFeature({ ...newFeature, priority: value })}>
                                <SelectTrigger className="rounded-xl">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="low">Low</SelectItem>
                                  <SelectItem value="medium">Medium</SelectItem>
                                  <SelectItem value="high">High</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button variant="outline" onClick={() => setShowNewFeature(false)}>
                                Cancel
                              </Button>
                              <Button onClick={handleCreateFeature} className="bg-gradient-to-r from-yellow-500 to-orange-600">
                                Submit Request
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>

                      <Dialog open={showNewBug} onOpenChange={setShowNewBug}>
                        <DialogTrigger asChild>
                          <Button className="h-20 bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white rounded-xl">
                            <div className="text-center">
                              <Bug className="h-6 w-6 mx-auto mb-2" />
                              <span className="text-sm font-semibold">Report Bug</span>
                      </div>
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                          <DialogHeader>
                            <DialogTitle>Report a Bug</DialogTitle>
                            <DialogDescription>
                              Help us improve by reporting issues you've encountered
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                      <div>
                              <Label htmlFor="bugTitle">Title</Label>
                              <Input
                                id="bugTitle"
                                value={newBug.title}
                                onChange={(e) => setNewBug({ ...newBug, title: e.target.value })}
                                placeholder="Brief description of the bug"
                                className="rounded-xl"
                              />
                      </div>
                            <div>
                              <Label htmlFor="bugDescription">Description</Label>
                              <Textarea
                                id="bugDescription"
                                value={newBug.description}
                                onChange={(e) => setNewBug({ ...newBug, description: e.target.value })}
                                placeholder="Describe what happened, steps to reproduce, and expected behavior..."
                                className="rounded-xl min-h-[120px]"
                              />
                    </div>
                            <div>
                              <Label htmlFor="severity">Severity</Label>
                              <Select value={newBug.severity} onValueChange={(value: "low" | "medium" | "high" | "critical") => setNewBug({ ...newBug, severity: value })}>
                                <SelectTrigger className="rounded-xl">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="low">Low</SelectItem>
                                  <SelectItem value="medium">Medium</SelectItem>
                                  <SelectItem value="high">High</SelectItem>
                                  <SelectItem value="critical">Critical</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button variant="outline" onClick={() => setShowNewBug(false)}>
                                Cancel
                              </Button>
                              <Button onClick={handleCreateBug} className="bg-gradient-to-r from-red-500 to-pink-600">
                                Report Bug
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>

                      <Dialog open={showNewTutoring} onOpenChange={setShowNewTutoring}>
                        <DialogTrigger asChild>
                          <Button className="h-20 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white rounded-xl">
                            <div className="text-center">
                              <Users className="h-6 w-6 mx-auto mb-2" />
                              <span className="text-sm font-semibold">Offer Tutoring</span>
                            </div>
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                          <DialogHeader>
                            <DialogTitle>Offer Tutoring Services</DialogTitle>
                            <DialogDescription>
                              Help fellow students by offering your expertise
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="subject">Subject</Label>
                              <Input
                                id="subject"
                                value={newTutoring.subject}
                                onChange={(e) => setNewTutoring({ ...newTutoring, subject: e.target.value })}
                                placeholder="e.g., C++ Programming, Data Structures"
                                className="rounded-xl"
                              />
                            </div>
                            <div>
                              <Label htmlFor="tutoringDescription">Description</Label>
                              <Textarea
                                id="tutoringDescription"
                                value={newTutoring.description}
                                onChange={(e) => setNewTutoring({ ...newTutoring, description: e.target.value })}
                                placeholder="Describe your expertise and teaching approach..."
                                className="rounded-xl min-h-[120px]"
                              />
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <Label htmlFor="hourlyRate">Hourly Rate ($)</Label>
                                <Input
                                  id="hourlyRate"
                                  type="number"
                                  value={newTutoring.hourlyRate}
                                  onChange={(e) => setNewTutoring({ ...newTutoring, hourlyRate: e.target.value })}
                                  placeholder="25"
                                  className="rounded-xl"
                                />
                              </div>
                              <div>
                                <Label htmlFor="availability">Availability</Label>
                                <Input
                                  id="availability"
                                  value={newTutoring.availability}
                                  onChange={(e) => setNewTutoring({ ...newTutoring, availability: e.target.value })}
                                  placeholder="e.g., Weekdays 6-8 PM"
                                  className="rounded-xl"
                                />
                              </div>
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button variant="outline" onClick={() => setShowNewTutoring(false)}>
                                Cancel
                              </Button>
                              <Button onClick={handleCreateTutoring} className="bg-gradient-to-r from-emerald-500 to-teal-600">
                                Offer Tutoring
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Sidebar */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                className="space-y-6"
              >
                {/* Stats */}
                <Card className="border-0 shadow-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white overflow-hidden">
                  <CardHeader className="pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                        <BarChart3 className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle className="text-lg font-bold">Forum Stats</CardTitle>
                        <p className="text-indigo-100 text-sm">Community activity</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-indigo-200" />
                        <span className="text-sm text-indigo-100">Discussions</span>
              </div>
                      <span className="text-2xl font-bold">{threads.length}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Lightbulb className="h-4 w-4 text-indigo-200" />
                        <span className="text-sm text-indigo-100">Feature Requests</span>
                      </div>
                      <span className="text-2xl font-bold">{featureRequests.length}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bug className="h-4 w-4 text-indigo-200" />
                        <span className="text-sm text-indigo-100">Bug Reports</span>
                      </div>
                      <span className="text-2xl font-bold">{bugReports.length}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-indigo-200" />
                        <span className="text-sm text-indigo-100">Tutoring Offers</span>
                      </div>
                      <span className="text-2xl font-bold">{tutoringOffers.length}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Top Contributors */}
                <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
                  <CardHeader className="pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-yellow-400 to-orange-500 flex items-center justify-center">
                        <Crown className="h-5 w-5 text-white" />
                      </div>
                    <div>
                        <CardTitle className="text-lg font-bold">Top Contributors</CardTitle>
                        <p className="text-slate-500 text-sm">This week</p>
                    </div>
                  </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {weeklyLeaderboard.slice(0, 5).map((entry, index) => (
                        <div key={entry.student_id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                            index === 0 ? "bg-gradient-to-r from-yellow-400 to-orange-500 text-white" : 
                            index === 1 ? "bg-gradient-to-r from-gray-400 to-gray-500 text-white" :
                            index === 2 ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white" :
                            "bg-gradient-to-r from-slate-400 to-slate-500 text-white"
                          }`}>
                            {index + 1}
                    </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm truncate">{entry.student_name}</p>
                            <p className="text-xs text-slate-500">{entry.points} points</p>
                  </div>
                          
                    </div>
                      ))}
                  </div>
                </CardContent>
              </Card>

                {/* Quick Tips */}
                <Card className="border-0 shadow-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white overflow-hidden">
                  <CardHeader className="pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                        <Lightbulb className="h-5 w-5" />
                  </div>
                      <div>
                        <CardTitle className="text-lg font-bold">Forum Tips</CardTitle>
                        <p className="text-emerald-100 text-sm">Maximize your experience</p>
                </div>
                        </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Star className="h-4 w-4 text-emerald-200 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-emerald-100">
                        <strong>Be specific</strong> in your questions and provide context
                      </p>
                        </div>
                    <div className="flex items-start gap-3">
                      <Heart className="h-4 w-4 text-emerald-200 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-emerald-100">
                        <strong>Help others</strong> by answering questions and sharing knowledge
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <Award className="h-4 w-4 text-emerald-200 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-emerald-100">
                        <strong>Earn reputation</strong> through quality contributions
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </section>}

          {/* Discussions Tab */}
          {activeTab === "discussions" && <section aria-label="Discussions" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Discussions</h2>
                  <Dialog open={showNewThread} onOpenChange={setShowNewThread}>
                    <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl">
                        <Plus className="h-4 w-4 mr-2" />
                    New Discussion
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                      <DialogHeader>
                    <DialogTitle>Start New Discussion</DialogTitle>
                    <DialogDescription>
                      Share your thoughts, ask questions, or help others learn
                    </DialogDescription>
                      </DialogHeader>
                  <div className="space-y-4">
                        <div>
                          <Label htmlFor="title">Title</Label>
                      <Input
                        id="title"
                        value={newThread.title}
                        onChange={(e) => setNewThread({ ...newThread, title: e.target.value })}
                        placeholder="What's your question or topic?"
                        className="rounded-xl"
                      />
                        </div>
                        <div>
                          <Label htmlFor="description">Description</Label>
                          <Textarea
                            id="description"
                        value={newThread.description}
                        onChange={(e) => setNewThread({ ...newThread, description: e.target.value })}
                        placeholder="Provide details about your question or topic..."
                        className="rounded-xl min-h-[120px]"
                          />
                        </div>
                        <div>
                      <Label htmlFor="codeSnippet">Code Snippet (Optional)</Label>
                          <Textarea
                            id="codeSnippet"
                        value={newThread.codeSnippet}
                        onChange={(e) => setNewThread({ ...newThread, codeSnippet: e.target.value })}
                        placeholder="Paste your code here if relevant..."
                        className="rounded-xl min-h-[100px] font-mono"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="anonymous"
                        checked={newThread.isAnonymous}
                        onChange={(e) => setNewThread({ ...newThread, isAnonymous: e.target.checked })}
                        className="rounded"
                      />
                      <Label htmlFor="anonymous">Post anonymously</Label>
                        </div>
                        <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowNewThread(false)}>
                            Cancel
                          </Button>
                      <Button onClick={handleCreateThread} className="bg-gradient-to-r from-indigo-500 to-purple-600">
                        Create Discussion
                          </Button>
                        </div>
                  </div>
                    </DialogContent>
                  </Dialog>
              </div>

            <div className="grid gap-6">
              {lists.discussions.map((thread, index) => (
                <motion.div
                  key={thread.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm hover:shadow-2xl transition-all duration-300 cursor-pointer"
                        onClick={() => router.push(`/student/forum/thread/${thread.id}`)}>
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                          <MessageSquare className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-lg font-semibold text-slate-800 dark:text-white line-clamp-2">
                              {thread.title}
                            </h3>
                            <div className="flex items-center gap-2 ml-4">
                            <Button
                              variant="ghost"
                              size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleVote("thread", thread.id, "up")
                                }}
                                className="text-slate-500 hover:text-green-600"
                            >
                              <ThumbsUp className="h-4 w-4" />
                                <span className="ml-1">{thread.upvotes}</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleVote("thread", thread.id, "down")
                                }}
                                className="text-slate-500 hover:text-red-600"
                            >
                              <ThumbsDown className="h-4 w-4" />
                                <span className="ml-1">{thread.downvotes}</span>
                            </Button>
                          </div>
                            </div>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 mb-3">
                            {thread.description}
                          </p>
                          <div className="flex items-center gap-4 text-sm text-slate-500">
                            <div className="flex items-center gap-1">
                              <UserPlus className="h-4 w-4" />
                              <span>{thread.is_anonymous ? "Anonymous" : thread.author_name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              <span>{new Date(thread.created_at).toLocaleDateString()}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <MessageCircle className="h-4 w-4" />
                              <span>{thread.reply_count} replies</span>
                            </div>
                            {thread.tags?.length > 0 && (
                              <div className="flex items-center gap-1">
                                <span>Tags:</span>
                                {thread.tags.slice(0, 3).map((tag) => (
                                  <Badge key={tag} variant="outline" className="text-xs">
                                    {tag}
                                  </Badge>
                                ))}
                                {thread.tags?.length > 3 && (
                                  <span className="text-xs">+{thread.tags?.length - 3} more</span>
                                )}
                              </div>
                            )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                </motion.div>
              ))}
              </div>
            </section>}

          {/* Features Tab */}
          {activeTab === "features" && <section aria-label="Features" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Feature Requests</h2>
                <Dialog open={showNewFeature} onOpenChange={setShowNewFeature}>
                  <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-600 hover:to-orange-700 text-white rounded-xl">
                      <Plus className="h-4 w-4 mr-2" />
                    Request Feature
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                    <DialogHeader>
                    <DialogTitle>Request New Feature</DialogTitle>
                    <DialogDescription>
                      Suggest improvements or new features for the platform
                    </DialogDescription>
                    </DialogHeader>
                  <div className="space-y-4">
                      <div>
                      <Label htmlFor="featureTitle">Title</Label>
                      <Input
                        id="featureTitle"
                        value={newFeature.title}
                        onChange={(e) => setNewFeature({ ...newFeature, title: e.target.value })}
                        placeholder="What feature would you like to see?"
                        className="rounded-xl"
                      />
                      </div>
                      <div>
                      <Label htmlFor="featureDescription">Description</Label>
                        <Textarea
                        id="featureDescription"
                        value={newFeature.description}
                        onChange={(e) => setNewFeature({ ...newFeature, description: e.target.value })}
                        placeholder="Describe the feature and why it would be useful..."
                        className="rounded-xl min-h-[120px]"
                        />
                      </div>
                      <div>
                      <Label htmlFor="priority">Priority</Label>
                      <Select value={newFeature.priority} onValueChange={(value: "low" | "medium" | "high") => setNewFeature({ ...newFeature, priority: value })}>
                        <SelectTrigger className="rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowNewFeature(false)}>
                          Cancel
                        </Button>
                      <Button onClick={handleCreateFeature} className="bg-gradient-to-r from-yellow-500 to-orange-600">
                        Submit Request
                        </Button>
                      </div>
                  </div>
                  </DialogContent>
                </Dialog>
              </div>

            <div className="grid gap-6">
              {lists.features.map((feature, index) => (
                <motion.div
                  key={feature.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-600 flex items-center justify-center flex-shrink-0">
                          <Lightbulb className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-lg font-semibold text-slate-800 dark:text-white line-clamp-2">
                              {feature.title}
                            </h3>
                            <div className="flex items-center gap-2 ml-4">
                            <Button
                              variant="ghost"
                              size="sm"
                                onClick={() => handleVote("feature", feature.id, "up")}
                                className="text-slate-500 hover:text-green-600"
                            >
                              <ThumbsUp className="h-4 w-4" />
                                <span className="ml-1">{feature.upvotes}</span>
                            </Button>
                          </div>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 mb-3">
                            {feature.description}
                          </p>
                          <div className="flex items-center gap-4 text-sm text-slate-500">
                            <div className="flex items-center gap-1">
                              <UserPlus className="h-4 w-4" />
                              <span>{feature.author_name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              <span>{new Date(feature.created_at).toLocaleDateString()}</span>
                            </div>
                              <Badge
                              variant="outline" 
                              className={`text-xs ${
                                feature.priority === "high" ? "border-red-500 text-red-600" :
                                feature.priority === "medium" ? "border-yellow-500 text-yellow-600" :
                                "border-green-500 text-green-600"
                              }`}
                            >
                              {feature.priority} priority
                            </Badge>
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${
                                feature.status === "implemented" ? "border-green-500 text-green-600" :
                                feature.status === "approved" ? "border-blue-500 text-blue-600" :
                                feature.status === "under_review" ? "border-yellow-500 text-yellow-600" :
                                feature.status === "rejected" ? "border-red-500 text-red-600" :
                                "border-gray-500 text-gray-600"
                              }`}
                            >
                              {feature.status.replace("_", " ")}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                </motion.div>
              ))}
              </div>
            </section>}

          {/* Bugs Tab */}
          {activeTab === "bugs" && <section aria-label="Bugs" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Bug Reports</h2>
                <Dialog open={showNewBug} onOpenChange={setShowNewBug}>
                  <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white rounded-xl">
                      <Plus className="h-4 w-4 mr-2" />
                      Report Bug
                    </Button>
                  </DialogTrigger>
                <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                    <DialogHeader>
                      <DialogTitle>Report a Bug</DialogTitle>
                    <DialogDescription>
                      Help us improve by reporting issues you've encountered
                    </DialogDescription>
                    </DialogHeader>
                  <div className="space-y-4">
                      <div>
                      <Label htmlFor="bugTitle">Title</Label>
                      <Input
                        id="bugTitle"
                        value={newBug.title}
                        onChange={(e) => setNewBug({ ...newBug, title: e.target.value })}
                        placeholder="Brief description of the bug"
                        className="rounded-xl"
                        />
                      </div>
                      <div>
                      <Label htmlFor="bugDescription">Description</Label>
                        <Textarea
                        id="bugDescription"
                        value={newBug.description}
                        onChange={(e) => setNewBug({ ...newBug, description: e.target.value })}
                        placeholder="Describe what happened, steps to reproduce, and expected behavior..."
                        className="rounded-xl min-h-[120px]"
                        />
                      </div>
                      <div>
                      <Label htmlFor="severity">Severity</Label>
                      <Select value={newBug.severity} onValueChange={(value: "low" | "medium" | "high" | "critical") => setNewBug({ ...newBug, severity: value })}>
                        <SelectTrigger className="rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="critical">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowNewBug(false)}>
                          Cancel
                        </Button>
                      <Button onClick={handleCreateBug} className="bg-gradient-to-r from-red-500 to-pink-600">
                        Report Bug
                        </Button>
                      </div>
                  </div>
                  </DialogContent>
                </Dialog>
              </div>

            <div className="grid gap-6">
              {lists.bugs.map((bug, index) => (
                <motion.div
                  key={bug.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-red-500 to-pink-600 flex items-center justify-center flex-shrink-0">
                          <Bug className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-lg font-semibold text-slate-800 dark:text-white line-clamp-2">
                              {bug.title}
                            </h3>
                            <div className="flex items-center gap-2 ml-4">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleVote("bug", bug.id, "up")}
                                className="text-slate-500 hover:text-green-600"
                              >
                                <ThumbsUp className="h-4 w-4" />
                                <span className="ml-1">{bug.upvotes}</span>
                              </Button>
                            </div>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 mb-3">
                            {bug.description}
                          </p>
                          <div className="flex items-center gap-4 text-sm text-slate-500">
                            <div className="flex items-center gap-1">
                              <UserPlus className="h-4 w-4" />
                              <span>{bug.author_name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              <span>{new Date(bug.created_at).toLocaleDateString()}</span>
                            </div>
                            <Badge
                              variant="outline" 
                              className={`text-xs ${
                                bug.severity === "critical" ? "border-red-600 text-red-700 bg-red-50" :
                                bug.severity === "high" ? "border-orange-500 text-orange-600 bg-orange-50" :
                                bug.severity === "medium" ? "border-yellow-500 text-yellow-600 bg-yellow-50" :
                                "border-green-500 text-green-600 bg-green-50"
                              }`}
                            >
                              {bug.severity} severity
                            </Badge>
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${
                                bug.status === "resolved" ? "border-green-500 text-green-600" :
                                bug.status === "fixing" ? "border-blue-500 text-blue-600" :
                                bug.status === "investigating" ? "border-yellow-500 text-yellow-600" :
                                bug.status === "closed" ? "border-gray-500 text-gray-600" :
                                "border-red-500 text-red-600"
                              }`}
                            >
                              {bug.status}
                            </Badge>
                          </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                </motion.div>
              ))}
              </div>
            </section>}

          {/* Tutoring Tab */}
          {activeTab === "tutoring" && <section aria-label="Tutoring" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Tutoring Offers</h2>
                <Dialog open={showNewTutoring} onOpenChange={setShowNewTutoring}>
                  <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white rounded-xl">
                      <Plus className="h-4 w-4 mr-2" />
                    Offer Tutoring
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
                    <DialogHeader>
                    <DialogTitle>Offer Tutoring Services</DialogTitle>
                    <DialogDescription>
                      Help fellow students by offering your expertise
                    </DialogDescription>
                    </DialogHeader>
                  <div className="space-y-4">
                      <div>
                      <Label htmlFor="subject">Subject</Label>
                      <Input
                        id="subject"
                        value={newTutoring.subject}
                        onChange={(e) => setNewTutoring({ ...newTutoring, subject: e.target.value })}
                        placeholder="e.g., C++ Programming, Data Structures"
                        className="rounded-xl"
                      />
                      </div>
                      <div>
                      <Label htmlFor="tutoringDescription">Description</Label>
                      <Textarea
                        id="tutoringDescription"
                        value={newTutoring.description}
                        onChange={(e) => setNewTutoring({ ...newTutoring, description: e.target.value })}
                        placeholder="Describe your expertise and teaching approach..."
                        className="rounded-xl min-h-[120px]"
                      />
                      </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="hourlyRate">Hourly Rate ($)</Label>
                        <Input
                          id="hourlyRate"
                          type="number"
                          value={newTutoring.hourlyRate}
                          onChange={(e) => setNewTutoring({ ...newTutoring, hourlyRate: e.target.value })}
                          placeholder="25"
                          className="rounded-xl"
                        />
                      </div>
                      <div>
                        <Label htmlFor="availability">Availability</Label>
                        <Input
                          id="availability"
                          value={newTutoring.availability}
                          onChange={(e) => setNewTutoring({ ...newTutoring, availability: e.target.value })}
                          placeholder="e.g., Weekdays 6-8 PM"
                          className="rounded-xl"
                        />
                      </div>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowNewTutoring(false)}>
                          Cancel
                        </Button>
                      <Button onClick={handleCreateTutoring} className="bg-gradient-to-r from-emerald-500 to-teal-600">
                        Offer Tutoring
                        </Button>
                      </div>
                  </div>
                  </DialogContent>
                </Dialog>
              </div>

            <div className="grid gap-6">
              {lists.tutoring.map((offer, index) => (
                <motion.div
                  key={offer.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0">
                          <Users className="h-6 w-6 text-white" />
                                </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-lg font-semibold text-slate-800 dark:text-white line-clamp-2">
                              {offer.subject}
                            </h3>
                            <div className="flex items-center gap-2 ml-4">
                              <div className="flex items-center gap-1 text-slate-500">
                                <Star className="h-4 w-4 text-yellow-500" />
                                <span className="text-sm">{Number(offer.rating || 0).toFixed(1)}</span>
                              </div>
                              <Badge variant="outline" className="text-xs">
                                ${offer.hourly_rate}/hr
                              </Badge>
                            </div>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 mb-3">
                            {offer.description}
                          </p>
                          <div className="flex items-center gap-4 text-sm text-slate-500">
                                <div className="flex items-center gap-1">
                              <UserPlus className="h-4 w-4" />
                              <span>{offer.author_name}</span>
                                </div>
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              <span>{new Date(offer.created_at).toLocaleDateString()}</span>
                              </div>
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              <span>{offer.availability}</span>
                              </div>
                            <div className="flex items-center gap-1">
                              <Trophy className="h-4 w-4" />
                              <span>{offer.total_sessions} sessions</span>
                                </div>
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                </motion.div>
              ))}
            </div>
                </section>}

          {/* Leaderboard Tab */}
          {activeTab === "leaderboard" && <section aria-label="Leaderboard" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Leaderboard</h2>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Weekly Leaderboard */}
              <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
                <CardHeader className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 p-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-600 flex items-center justify-center">
                      <Trophy className="h-5 w-5 text-white" />
                                </div>
                    <div>
                      <CardTitle className="text-xl font-bold">Weekly Champions</CardTitle>
                      <p className="text-slate-600 dark:text-slate-300">Top contributors this week</p>
                              </div>
                            </div>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {weeklyLeaderboard.map((entry, index) => (
                      <motion.div
                        key={entry.student_id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="flex items-center gap-4 p-4 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                      >
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
                          index === 0 ? "bg-gradient-to-r from-yellow-400 to-orange-500 text-white" : 
                          index === 1 ? "bg-gradient-to-r from-gray-400 to-gray-500 text-white" :
                          index === 2 ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white" :
                          "bg-gradient-to-r from-slate-400 to-slate-500 text-white"
                        }`}>
                              {index + 1}
                            </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-slate-800 dark:text-white">{entry.student_name}</h4>
                          <div className="flex items-center gap-4 mt-1 text-sm text-slate-500">
                            <span>{entry.points} points</span>
                              </div>
                            </div>
                        <div className="flex items-center gap-2">
                          {index < 3 && (
                            <Crown className={`h-5 w-5 ${
                              index === 0 ? "text-yellow-500" :
                              index === 1 ? "text-gray-400" :
                              "text-amber-600"
                            }`} />
                          )}
                            </div>
                      </motion.div>
                    ))}
                          </div>
                        </CardContent>
                      </Card>

              {/* All Time Leaderboard */}
              <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
                <CardHeader className="bg-gradient-to-r from-purple-500/10 to-indigo-500/10 p-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 flex items-center justify-center">
                      <Award className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-bold">Hall of Fame</CardTitle>
                      <p className="text-slate-600 dark:text-slate-300">All-time top contributors</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {allTimeLeaderboard.map((entry, index) => (
                      <motion.div
                        key={entry.student_id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="flex items-center gap-4 p-4 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                      >
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
                          index === 0 ? "bg-gradient-to-r from-purple-500 to-indigo-600 text-white" : 
                          index === 1 ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white" :
                          index === 2 ? "bg-gradient-to-r from-indigo-500 to-blue-600 text-white" :
                          "bg-gradient-to-r from-slate-400 to-slate-500 text-white"
                        }`}>
                              {index + 1}
                            </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-slate-800 dark:text-white">{entry.student_name}</h4>
                          <div className="flex items-center gap-4 mt-1 text-sm text-slate-500">
                            <span>{entry.points} points</span>
                              </div>
                            </div>
                        <div className="flex items-center gap-2">
                          {index < 3 && (
                            <Star className={`h-5 w-5 ${
                              index === 0 ? "text-purple-500" :
                              index === 1 ? "text-blue-500" :
                              "text-indigo-500"
                            }`} />
                          )}
                            </div>
                      </motion.div>
                    ))}
                          </div>
                        </CardContent>
                      </Card>
            </div>
                </section>}
              </StudentModuleMenu>
      </main>
    </div>
  )
}

