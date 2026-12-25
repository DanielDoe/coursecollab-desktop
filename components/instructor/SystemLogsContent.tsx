"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { LucideIcon } from "lucide-react"
import {
  Activity,
  AlertTriangle,
  Inbox,
  Save,
  Bot,
  Bug,
  CheckCircle,
  Copy,
  Eye,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react"
import { buildPortalApiHeaders } from "@/lib/admin-api-headers"
import type { RemediationJobStatus } from "@/lib/ai-remediation-constants"
import {
  LOG_CATEGORIES,
  LOG_SEVERITIES,
  categoryLabel,
  environmentSourceBadgeVariant,
  environmentSourceLabel,
  isDevLogEnvironment,
  groupStatusBadgeVariant,
  groupStatusLabel,
  normalizeGroupStatus,
  severityLabel,
  type SystemLogGroupRow,
  type SystemLogRow,
} from "@/lib/system-log-constants"
import { SystemLogDetailModal } from "@/components/admin/SystemLogDetailModal"
import { formatGroupForClaude } from "@/lib/system-log-diagnostics"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

type StatsPayload = {
  today: { errors_today: number; critical_today: number; error_level_today: number }
  needsAttentionIssues: number
  openIssues: number
  resolvedIssues: number
  topModules: { module_name: string; count: number }[]
  topErrors: { title: string; fingerprint: string; count: number }[]
  distinctModules: string[]
  distinctEnvironments: string[]
}

type RemediationJobRow = {
  id: number
  group_id: number
  status: RemediationJobStatus
  priority: string
  group_title?: string
  group_status?: string
  commit_hash?: string | null
  error_message?: string | null
  requires_human_reason?: string | null
  updated_at: string
}

const DEFAULT_EVENTS_PAGE_SIZE = 25
const DEFAULT_GROUP_PAGE_SIZE = 15
const PAGE_SIZE_OPTIONS = [10, 15, 25, 50, 100] as const
const TOOLBAR_BTN =
  "h-9 w-full justify-center px-2 text-xs sm:w-auto sm:shrink-0"
const FILTER_BTN =
  "h-9 w-full px-2.5 text-xs sm:w-auto sm:px-3 sm:text-sm"
const HEADER_BTN =
  "h-10 w-full justify-center gap-2 rounded-xl border-slate-200/80 px-3 text-sm dark:border-white/10 sm:h-9 sm:w-auto sm:justify-start"
const REFRESH_MS = 30_000
const CELL = "overflow-hidden whitespace-normal px-3 py-2.5"

function getVisiblePages(current: number, total: number): number[] {
  if (total <= 1) return total === 0 ? [] : [1]
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, total, current, current - 1, current + 1])
  if (current <= 3) {
    pages.add(2)
    pages.add(3)
  }
  if (current >= total - 2) {
    pages.add(total - 1)
    pages.add(total - 2)
  }
  return [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
}

function TablePager({
  total,
  offset,
  pageSize,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
}: {
  total: number
  offset: number
  pageSize: number
  pageSizeOptions?: readonly number[]
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
}) {
  if (total === 0) return null
  const currentPage = Math.floor(offset / pageSize) + 1
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const rangeStart = total === 0 ? 0 : offset + 1
  const rangeEnd = Math.min(offset + pageSize, total)
  const visiblePages = getVisiblePages(currentPage, totalPages)

  const goToPage = (page: number) => {
    onPageChange(Math.min(totalPages, Math.max(1, page)))
  }

  return (
    <div className="flex flex-col gap-2 border-t border-slate-200/80 px-3 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:px-4 dark:border-white/10">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
        <p className="text-xs text-muted-foreground">
          {total === 0
            ? "No results"
            : `Showing ${rangeStart}–${rangeEnd} of ${total.toLocaleString()}`}
        </p>
        {onPageSizeChange ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Rows</span>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => onPageSizeChange(Number(value))}
            >
              <SelectTrigger className="h-8 w-[4.25rem] text-xs" aria-label="Rows per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="hidden h-8 px-2.5 sm:inline-flex"
          disabled={currentPage <= 1}
          onClick={() => goToPage(1)}
          title="First page"
        >
          «
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-2 sm:px-3"
          disabled={currentPage <= 1}
          onClick={() => goToPage(currentPage - 1)}
        >
          <span className="sm:hidden">Prev</span>
          <span className="hidden sm:inline">Previous</span>
        </Button>
        {visiblePages.map((page, index) => {
          const prev = visiblePages[index - 1]
          const showEllipsis = prev != null && page - prev > 1
          return (
            <span key={page} className="inline-flex items-center gap-1">
              {showEllipsis && <span className="px-1 text-xs text-muted-foreground">…</span>}
              <Button
                type="button"
                variant={page === currentPage ? "default" : "outline"}
                size="sm"
                className="h-8 min-w-8 px-2"
                onClick={() => goToPage(page)}
              >
                {page}
              </Button>
            </span>
          )
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-2 sm:px-3"
          disabled={currentPage >= totalPages || total === 0}
          onClick={() => goToPage(currentPage + 1)}
        >
          Next
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="hidden h-8 px-2.5 sm:inline-flex"
          disabled={currentPage >= totalPages || total === 0}
          onClick={() => goToPage(totalPages)}
          title="Last page"
        >
          »
        </Button>
      </div>
    </div>
  )
}

function KpiCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  active = false,
  onClick,
}: {
  label: string
  value: number | string
  icon: LucideIcon
  tone?: "default" | "danger" | "warning" | "violet"
  active?: boolean
  onClick?: () => void
}) {
  const tones = {
    default: "text-emerald-700 dark:text-emerald-400",
    danger: "text-destructive",
    warning: "text-amber-600 dark:text-amber-400",
    violet: "text-violet-600 dark:text-violet-400",
  }
  const icons = {
    default: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    danger: "bg-red-100 text-red-600 dark:bg-red-500/15",
    warning: "bg-amber-100 text-amber-700 dark:bg-amber-500/15",
    violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/15",
  }
  const Comp = onClick ? "button" : "div"
  return (
    <Comp
      type={onClick ? "button" : undefined}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative min-w-0 rounded-2xl border bg-card p-3 text-left shadow-sm transition-colors sm:p-4",
        "border-slate-200/80 dark:border-white/10",
        onClick && "cursor-pointer hover:border-[var(--cc-accent-border)] hover:bg-[var(--cc-accent-soft)]",
        active && "border-[var(--cc-accent)] ring-2 ring-[var(--cc-accent-soft)]",
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span className={cn("text-2xl font-semibold tracking-tight tabular-nums", tones[tone])}>
          {typeof value === "number" ? value.toLocaleString() : value}
        </span>
        <span className={cn("rounded-xl p-2", icons[tone])}><Icon className="size-4" /></span>
      </div>
      <span className="mt-2 block text-xs font-medium text-[var(--cc-text-secondary)]">{label}</span>
    </Comp>
  )
}

function severityBadgeVariant(severity: string): "destructive" | "secondary" | "default" | "outline" {
  if (severity === "critical" || severity === "error") return "destructive"
  if (severity === "warning") return "secondary"
  return "outline"
}

function remediationStatusLabel(status: RemediationJobStatus): string {
  return status.replace(/_/g, " ")
}

function remediationStatusVariant(
  status: RemediationJobStatus,
): "destructive" | "secondary" | "default" | "outline" {
  if (status === "failed") return "destructive"
  if (status === "requires_human_review") return "secondary"
  if (status === "completed") return "default"
  if (status === "queued") return "outline"
  return "secondary"
}

interface SystemLogsContentProps {
  embedInDashboard?: boolean
  portal?: "admin" | "instructor"
}

export function SystemLogsContent({
  embedInDashboard = false,
  portal = "admin",
}: SystemLogsContentProps) {
  const { toast } = useToast()

  const [logs, setLogs] = useState<SystemLogRow[]>([])
  const [groups, setGroups] = useState<SystemLogGroupRow[]>([])
  const [groupTotal, setGroupTotal] = useState(0)
  const [groupOffset, setGroupOffset] = useState(0)
  const [groupPageSize, setGroupPageSize] = useState(DEFAULT_GROUP_PAGE_SIZE)
  const [eventsPageSize, setEventsPageSize] = useState(DEFAULT_EVENTS_PAGE_SIZE)
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [remediationJobs, setRemediationJobs] = useState<RemediationJobRow[]>([])
  const [remediationSummary, setRemediationSummary] = useState<Record<string, number>>({})
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [remediationLoading, setRemediationLoading] = useState(false)
  const [devResolveLoading, setDevResolveLoading] = useState(false)
  const [stats, setStats] = useState<StatsPayload | null>(null)
  const [activeTab, setActiveTab] = useState("issues")

  const [severity, setSeverity] = useState("all")
  const [category, setCategory] = useState("all")
  const [module, setModule] = useState("all")
  const [environment, setEnvironment] = useState("all")
  const [search, setSearch] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [groupStatus, changeStatus] = useState("all")

  const [selectedLogId, setSelectedLogId] = useState<number | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<SystemLogGroupRow | null>(null)
  const [selectedGroupSample, setSelectedGroupSample] = useState<SystemLogRow | null>(null)
  const [groupSampleLoading, setGroupSampleLoading] = useState(false)
  const [resolutionNotes, setResolutionNotes] = useState("")
  const [assignedTo, setAssignedTo] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const [groupsError, setGroupsError] = useState(false)
  const [sampleError, setSampleError] = useState(false)
  const sampleRequest = useRef(0)
  const groupRequest = useRef(0)
  const logRequest = useRef(0)
  const dirty = selectedGroup && (assignedTo !== (selectedGroup.assigned_to ?? "") ||
    resolutionNotes !== (selectedGroup.resolution_notes ?? ""))
  const mayLeave = () => !saving && (!dirty || window.confirm("Discard unsaved changes to this issue?"))
  const setGroupStatus = (status: string) => {
    if (status !== groupStatus && mayLeave()) {
      sampleRequest.current++
      setGroups([])
      setGroupsLoading(true)
      setGroupOffset(0)
      changeStatus(status)
      setSaveError("")
    }
  }
  const detailPanelRef = useRef<HTMLDivElement>(null)

  const queryString = useMemo(() => {
    const p = new URLSearchParams()
    p.set("limit", String(eventsPageSize))
    p.set("offset", String(offset))
    if (severity !== "all") p.set("severity", severity)
    if (category !== "all") p.set("category", category)
    if (module !== "all") p.set("module", module)
    if (environment !== "all") p.set("environment", environment)
    if (search.trim()) p.set("search", search.trim())
    if (dateFrom) p.set("dateFrom", dateFrom)
    if (dateTo) p.set("dateTo", dateTo)
    return p.toString()
  }, [severity, category, module, environment, search, dateFrom, dateTo, offset, eventsPageSize])

  const jobByGroupId = useMemo(() => {
    const map = new Map<number, RemediationJobRow>()
    for (const j of remediationJobs) {
      const prev = map.get(j.group_id)
      if (!prev || j.updated_at > prev.updated_at) map.set(j.group_id, j)
    }
    return map
  }, [remediationJobs])

  const fetchLogs = useCallback(async () => {
    const request = ++logRequest.current
    setLoading(true)
    try {
      const headers = buildPortalApiHeaders(portal)
      const [logsRes, statsRes] = await Promise.all([
        fetch(`/api/admin/system-logs?${queryString}`, { headers, cache: "no-store" }),
        fetch("/api/admin/system-logs/stats", { headers, cache: "no-store" }),
      ])
      if (!logsRes.ok || !statsRes.ok) throw new Error("Log request failed")
      const [data, nextStats] = await Promise.all([logsRes.json(), statsRes.json()])
      if (request !== logRequest.current) return
      setLogs(data.logs ?? [])
      setTotal(data.total ?? 0)
      setStats(nextStats)
    } catch {
      if (request === logRequest.current) toast({ title: "Failed to refresh logs", variant: "destructive" })
    } finally {
      if (request === logRequest.current) setLoading(false)
    }
  }, [queryString, portal, toast])

  const fetchGroups = useCallback(async () => {
    const request = ++groupRequest.current
    setGroupsLoading(true)
    try {
      const headers = buildPortalApiHeaders(portal)
      const params = new URLSearchParams({
        status: groupStatus,
        limit: String(groupPageSize),
        offset: String(groupOffset),
      })
      const res = await fetch(`/api/admin/system-logs/groups?${params}`, { headers, cache: "no-store" })
      if (!res.ok) throw new Error("Issue request failed")
      const data = await res.json()
      if (request !== groupRequest.current) return
      setGroupsError(false)
      setGroups(data.groups ?? [])
      setGroupTotal(data.total ?? 0)
      if (!data.groups?.length && groupOffset > 0) setGroupOffset(0)
    } catch {
      if (request === groupRequest.current) setGroupsError(true)
    } finally {
      if (request === groupRequest.current) setGroupsLoading(false)
    }
  }, [groupStatus, groupOffset, groupPageSize, portal])

  const fetchRemediation = useCallback(async () => {
    try {
      const headers = buildPortalApiHeaders(portal)
      const res = await fetch("/api/admin/system-logs/remediation", { headers, cache: "no-store" })
      if (res.ok) {
        const data = await res.json()
        setRemediationJobs(data.jobs ?? [])
        setRemediationSummary(data.summary ?? {})
      }
    } catch {
      /* silent */
    }
  }, [portal])

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchLogs(), fetchGroups(), fetchRemediation()])
  }, [fetchLogs, fetchGroups, fetchRemediation])

  useEffect(() => {
    void fetchLogs()
  }, [fetchLogs])

  useEffect(() => {
    void fetchGroups()
    void fetchRemediation()
  }, [fetchGroups, fetchRemediation])

  useEffect(() => {
    setSelectedGroup(null)
    setSelectedGroupSample(null)
  }, [groupStatus])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden && (activeTab === "issues" || activeTab === "remediation")) {
        void fetchGroups()
        void fetchRemediation()
        void fetchLogs()
      }
    }, REFRESH_MS)
    return () => window.clearInterval(id)
  }, [activeTab, fetchGroups, fetchRemediation, fetchLogs])

  const clearOldLogs = async () => {
    const olderThan = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    try {
      const headers = buildPortalApiHeaders(portal)
      const res = await fetch("/api/admin/system-logs", {
        method: "DELETE",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ olderThan }),
      })
      if (res.ok) {
        const data = await res.json()
        toast({ title: `Deleted ${data.deletedCount} old log entries` })
        void fetchLogs()
      }
    } catch {
      toast({ title: "Failed to clear logs", variant: "destructive" })
    }
  }

  const openDevIssueCount = useMemo(
    () =>
      groups.filter(
        (g) =>
          normalizeGroupStatus(g.status) === "open" &&
          isDevLogEnvironment(g.latest_environment),
      ).length,
    [groups],
  )

  const resolveAllDevOpen = async () => {
    if (
      !window.confirm(
        `Resolve all open development and preview issues across every page? Production issues are not affected. Dev groups auto-close after 30 min quiet anyway.`,
      )
    ) {
      return
    }
    setDevResolveLoading(true)
    try {
      const headers = buildPortalApiHeaders(portal)
      const res = await fetch("/api/admin/system-logs/remediation", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resolve-dev-open" }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        resolvedCount?: number
        error?: string
        message?: string
      }
      if (!res.ok) {
        throw new Error(data.error ?? data.message ?? `Request failed (${res.status})`)
      }
      toast({
        title: `Resolved ${data.resolvedCount ?? 0} dev issue(s)`,
        description: data.message ?? "Issues list refreshed.",
      })
      void fetchGroups()
      void fetchRemediation()
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error"
      toast({
        title: "Failed to resolve dev issues",
        description: message,
        variant: "destructive",
      })
    } finally {
      setDevResolveLoading(false)
    }
  }

  const scanRemediation = async () => {
    setRemediationLoading(true)
    try {
      const headers = buildPortalApiHeaders(portal)
      const res = await fetch("/api/admin/system-logs/remediation", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "scan" }),
      })
      if (res.ok) {
        const data = await res.json()
        toast({ title: `Enqueued ${data.enqueued ?? 0} open issue(s) for AI remediation` })
        setRemediationJobs(data.jobs ?? [])
        setRemediationSummary(data.summary ?? {})
      }
    } catch {
      toast({ title: "Failed to scan for remediation", variant: "destructive" })
    } finally {
      setRemediationLoading(false)
    }
  }

  const fetchGroupSample = useCallback(
    async (groupId: number) => {
      const request = ++sampleRequest.current
      setSelectedGroupSample(null)
      setSampleError(false)
      setGroupSampleLoading(true)
      try {
        const headers = buildPortalApiHeaders(portal)
        const res = await fetch(`/api/admin/system-logs/groups/${groupId}`, { headers, cache: "no-store" })
        if (!res.ok) throw new Error("Failed to load group sample")
        const data = await res.json()
        if (request === sampleRequest.current) setSelectedGroupSample(data.latestLog ?? null)
      } catch {
        if (request === sampleRequest.current) setSampleError(true)
      } finally {
        if (request === sampleRequest.current) setGroupSampleLoading(false)
      }
    },
    [portal],
  )

  const copyGroupsForClaude = async (status: "needs_attention" | "open", label: string) => {
    try {
      const headers = buildPortalApiHeaders(portal)
      const res = await fetch(`/api/admin/system-logs/groups?status=${status}&limit=500`, { headers, cache: "no-store" })
      if (!res.ok) throw new Error(`Failed to load ${label} issues`)
      const data = await res.json()
      const list: SystemLogGroupRow[] = data.groups ?? []
      if (list.length === 0) {
        toast({ title: `No ${label.toLowerCase()} issues to copy` })
        return
      }

      const samples = await Promise.all(
        list.map(async (g) => {
          try {
            const detailRes = await fetch(`/api/admin/system-logs/groups/${g.id}`, { headers })
            if (!detailRes.ok) return { g, sample: null as SystemLogRow | null }
            const detail = await detailRes.json()
            return { g, sample: (detail.latestLog ?? null) as SystemLogRow | null }
          } catch {
            return { g, sample: null as SystemLogRow | null }
          }
        }),
      )

      const text = [
        `# CourseCollab — ${label} Issues`,
        "",
        `Generated: ${new Date().toISOString()}`,
        `Count: ${list.length}`,
        status === "needs_attention"
          ? "Review these first. Promote confirmed bugs to Open after triage."
          : "Fix these — confirmed open issues for investigation.",
        "",
        ...samples.map(({ g, sample }, i) => `## ${i + 1}. ${formatGroupForClaude(g, sample)}`),
      ].join("\n\n")
      await navigator.clipboard.writeText(text)
      toast({ title: `Copied ${list.length} ${label.toLowerCase()} issue(s) with diagnostics` })
    } catch {
      toast({ title: `Failed to copy ${label.toLowerCase()} issues`, variant: "destructive" })
    }
  }

  const updateGroup = async (groupId: number, status?: string) => {
    if (saving || selectedGroup?.id !== groupId) return
    setSaving(true)
    setSaveError("")
    try {
      const res = await fetch("/api/admin/system-logs/groups", {
        method: "PATCH",
        headers: { ...buildPortalApiHeaders(portal), "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          status,
          // Omit unchanged fields so status actions do not overwrite another editor's notes.
          assignedTo: assignedTo !== (selectedGroup.assigned_to ?? "") ? assignedTo.trim() : undefined,
          resolutionNotes: resolutionNotes !== (selectedGroup.resolution_notes ?? "") ? resolutionNotes.trim() : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not save changes")
      if (status) {
        sampleRequest.current++
        setSelectedGroup(null)
        setSelectedGroupSample(null)
      } else {
        setSelectedGroup({ ...selectedGroup, assigned_to: assignedTo.trim(), resolution_notes: resolutionNotes.trim() })
        setAssignedTo(assignedTo.trim())
        setResolutionNotes(resolutionNotes.trim())
      }
      toast({ title: status ? `Issue moved to ${groupStatusLabel(status)}` : "Changes saved",
        description: data.remediationEnqueued ? "AI remediation queued." : undefined })
      void refreshAll()
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save. Try again.")
    } finally {
      setSaving(false)
    }
  }

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago" })
    } catch {
      return iso
    }
  }

  const formatShortTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("en-US", {
        timeZone: "America/Chicago",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    } catch {
      return iso
    }
  }

  const selectGroup = (g: SystemLogGroupRow) => {
    if (g.id === selectedGroup?.id || !mayLeave()) return
    setSaveError("")
    setSelectedGroup(g)
    setAssignedTo(g.assigned_to ?? "")
    setResolutionNotes(g.resolution_notes ?? "")
    void fetchGroupSample(g.id)
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 1023px)").matches) {
        detailPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    })
  }

  const copySelectedGroupForClaude = async () => {
    if (!selectedGroup) return
    const text = formatGroupForClaude(selectedGroup, selectedGroupSample)
    try {
      await navigator.clipboard.writeText(text)
      toast({ title: "Issue diagnostics copied" })
    } catch {
      toast({ title: "Clipboard unavailable", variant: "destructive" })
    }
  }

  const showEvents = (level: string) => {
    setSeverity(level)
    setSearch("")
    setModule("all")
    setCategory("all")
    setEnvironment("all")
    setOffset(0)
    setDateFrom(new Date().toISOString().slice(0, 10))
    setDateTo("")
    setActiveTab("events")
  }

  const statusFilters = [
    { id: "needs_attention", label: "Needs attention" },
    { id: "open", label: "Open" },
    { id: "resolved", label: "Resolved" },
    { id: "all", label: "All" },
  ] as const

  return (
    <div className="w-full min-w-0 space-y-5 text-foreground">
      <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[var(--cc-accent)]">
            <Activity className="size-4" /> System monitoring
          </div>
          <h2
            className={cn(
              "font-semibold tracking-tight text-slate-900 dark:text-slate-50",
              embedInDashboard ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl",
            )}
          >
            System Logs
          </h2>
          <p className="mt-1 max-w-2xl text-xs sm:text-sm text-muted-foreground">
            Review issues and investigate events. Resolved issues stay in the event history.
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <Button className={HEADER_BTN} onClick={() => void refreshAll()}>
            <RefreshCw className={cn("size-4", (loading || groupsLoading) && "animate-spin")} />
            Refresh
          </Button>
          <Button variant="outline" className={HEADER_BTN} onClick={() => void clearOldLogs()}>
            <Trash2 className="h-4 w-4" />
            Clear 30d+
          </Button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 lg:gap-3">
          <KpiCard
            label="Needs attention"
            value={stats.needsAttentionIssues}
            icon={AlertTriangle}
            tone="warning"
            active={activeTab === "issues" && groupStatus === "needs_attention"}
            onClick={() => {
              setGroupStatus("needs_attention")
              setActiveTab("issues")
            }}
          />
          <KpiCard
            label="Open issues"
            value={stats.openIssues}
            icon={Bug}
            tone="violet"
            active={activeTab === "issues" && groupStatus === "open"}
            onClick={() => {
              setGroupStatus("open")
              setActiveTab("issues")
            }}
          />
          <KpiCard
            label="Resolved"
            value={stats.resolvedIssues}
            icon={CheckCircle}
            active={activeTab === "issues" && groupStatus === "resolved"}
            onClick={() => {
              setGroupStatus("resolved")
              setActiveTab("issues")
            }}
          />
          <KpiCard
            label="Errors today"
            value={stats.today.error_level_today}
            icon={XCircle}
            tone="danger"
            onClick={() => showEvents("errors")}
          />
          <KpiCard
            label="Critical today"
            value={stats.today.critical_today}
            icon={Zap}
            tone="warning"
            onClick={() => showEvents("critical")}
          />
          <KpiCard
            label="Alerts today"
            tone="violet"
            value={stats.today.errors_today}
            icon={FileText}
            onClick={() => showEvents("alerts")}
          />
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-xl border bg-card p-1 sm:max-w-lg">
          <TabsTrigger value="issues" className="h-10 rounded-lg px-1 text-xs sm:px-4 sm:text-sm data-[state=active]:bg-[var(--cc-accent-soft)] data-[state=active]:text-[var(--cc-accent)]">
            <Bug className="hidden size-4 sm:block" /> Issues
          </TabsTrigger>
          <TabsTrigger value="remediation" className="h-10 rounded-lg px-1 text-xs sm:px-4 sm:text-sm data-[state=active]:bg-[var(--cc-accent-soft)] data-[state=active]:text-[var(--cc-accent)]">
            <Bot className="hidden size-4 sm:block" /><span className="sm:hidden">AI jobs</span>
            <span className="hidden sm:inline">AI remediation</span>
          </TabsTrigger>
          <TabsTrigger value="events" className="h-10 rounded-lg px-1 text-xs sm:px-4 sm:text-sm data-[state=active]:bg-[var(--cc-accent-soft)] data-[state=active]:text-[var(--cc-accent)]">
            <FileText className="hidden size-4 sm:block" /> Events
          </TabsTrigger>
        </TabsList>

        <TabsContent value="issues" className="mt-2 min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid w-full grid-cols-2 gap-1 rounded-xl border bg-card p-1 sm:inline-flex sm:w-auto">
              {statusFilters.map((s) => (
                <Button
                  key={s.id}
                  type="button"
                  variant={groupStatus === s.id ? "default" : "ghost"}
                  aria-pressed={groupStatus === s.id}
                  className={FILTER_BTN}
                  onClick={() => setGroupStatus(s.id)}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto">
              <Button
                variant="outline"
                className={TOOLBAR_BTN}
                onClick={() => void copyGroupsForClaude("needs_attention", "Needs attention")}
              >
                <Copy className="mr-1.5 h-4 w-4 shrink-0" />
                Copy triage
              </Button>
              <Button
                variant="outline"
                className={TOOLBAR_BTN}
                onClick={() => void copyGroupsForClaude("open", "Open")}
              >
                <Copy className="mr-1.5 h-4 w-4 shrink-0" />
                Copy open
              </Button>
              <Button
                variant="outline"
                className={cn(TOOLBAR_BTN, "col-span-2")}
                onClick={() => void resolveAllDevOpen()}
                disabled={devResolveLoading}
                title="Mark all open localhost/preview issues resolved"
              >
                {devResolveLoading ? (
                  <Loader2 className="mr-1.5 h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <CheckCircle className="mr-1.5 h-4 w-4 shrink-0" />
                )}
                Resolve Dev
                {openDevIssueCount > 0 ? ` (${openDevIssueCount})` : ""}
              </Button>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_min(410px,39%)]">
            <div className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b px-4 py-4">
                <h3 className="flex items-center gap-2 font-semibold">
                  Issue queue
                  <span className="rounded-full bg-[var(--cc-accent-soft)] px-2 py-0.5 text-xs text-[var(--cc-accent)]">{groupTotal.toLocaleString()}</span>
                </h3>
                <span className="text-xs text-muted-foreground">Last seen · CT</span>
              </div>
              {groupsError ? (
                <div role="alert" className="p-6 text-center text-sm">
                  Unable to load issues. <button className="underline" onClick={() => void fetchGroups()}>Retry</button>
                </div>
              ) : groupsLoading && !groups.length ? (
                <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin" /></div>
              ) : groups.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  <CheckCircle className="mx-auto mb-3 size-8 text-emerald-600" />
                  {groupStatus === "needs_attention" ? "No issues need attention." :
                    groupStatus === "all" ? "No issues found." : `No ${groupStatus} issues.`}
                </div>
              ) : (
                <div className="divide-y">
                  {groups.map((g) => {
                    const selected = selectedGroup?.id === g.id
                    const job = jobByGroupId.get(g.id)
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectGroup(g)}
                        className={cn(
                          "block w-full border-l-[3px] border-l-transparent px-3 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-offset-[-3px] sm:px-4",
                          selected && "border-l-[var(--cc-accent)] bg-[var(--cc-accent-soft)]",
                        )}
                      >
                        <span className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={cn("inline-flex items-center gap-1.5 font-semibold capitalize",
                            ["error", "critical"].includes(g.severity) ? "text-red-600 dark:text-red-400" :
                            g.severity === "warning" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
                            <span className="size-2 rounded-full bg-current" />{g.severity}
                          </span>
                          <span className="rounded-md border bg-background px-1.5 py-0.5 text-[11px]">{environmentSourceLabel(g.latest_environment)}</span>
                          <span className={cn("font-medium", normalizeGroupStatus(g.status) === "resolved" && "text-emerald-700 dark:text-emerald-400")}>
                            {groupStatusLabel(g.status)}
                          </span>
                          <time className="ml-auto text-[11px] text-muted-foreground">{formatShortTime(g.last_seen_at)}</time>
                        </span>
                        <span className="my-1.5 block text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{g.title}</span>
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span>#{g.id}</span>
                          {g.module_name && <span>{g.module_name}</span>}
                          {job && <span>AI · {remediationStatusLabel(job.status)}</span>}
                          <span className="ml-auto tabular-nums">{g.occurrence_count.toLocaleString()} {g.occurrence_count === 1 ? "event" : "events"}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              <TablePager
                total={groupTotal}
                offset={groupOffset}
                pageSize={groupPageSize}
                onPageChange={(page) => setGroupOffset((page - 1) * groupPageSize)}
                onPageSizeChange={(size) => {
                  setGroupPageSize(size)
                  setGroupOffset(0)
                }}
              />
            </div>

            <div ref={detailPanelRef} className={cn("min-w-0 scroll-mt-24 lg:sticky lg:top-4", !selectedGroup && "hidden lg:block")}>
            <Card
              className={cn(
                "h-fit min-w-0 gap-4 overflow-y-auto rounded-2xl bg-card py-5 shadow-sm [overflow-wrap:anywhere]",
                "lg:max-h-[calc(100dvh-7rem)]",
                selectedGroup && "ring-2 ring-primary/15 lg:ring-0",
              )}
            >
              <CardHeader className="px-4 pb-3 sm:px-6">
                <CardTitle className="text-base">Issue details</CardTitle>
                <CardDescription className="text-xs">
                  {selectedGroup
                    ? `Group #${selectedGroup.id} · ${selectedGroup.occurrence_count} events`
                    : "Diagnostics and assignment"}
                </CardDescription>
              </CardHeader>
              <CardContent className="min-w-0 space-y-3 px-4 sm:px-6">
                {selectedGroup ? (
                  <>
                    <p className="text-sm font-semibold leading-snug">{selectedGroup.title}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge
                        variant={environmentSourceBadgeVariant(
                          selectedGroupSample?.environment ?? selectedGroup.latest_environment,
                        )}
                        className="text-[10px]"
                      >
                        {environmentSourceLabel(
                          selectedGroupSample?.environment ?? selectedGroup.latest_environment,
                        )}
                        {(selectedGroupSample?.environment ?? selectedGroup.latest_environment)
                          ? ` (${selectedGroupSample?.environment ?? selectedGroup.latest_environment})`
                          : ""}
                      </Badge>
                      {selectedGroup.module_name && <span>{selectedGroup.module_name}</span>}
                      <span>Last seen {formatTime(selectedGroup.last_seen_at)}</span>
                      {jobByGroupId.get(selectedGroup.id) && (
                        <Badge
                          variant={remediationStatusVariant(jobByGroupId.get(selectedGroup.id)!.status)}
                          className="text-[10px]"
                        >
                          AI: {remediationStatusLabel(jobByGroupId.get(selectedGroup.id)!.status)}
                        </Badge>
                      )}
                    </div>

                    <div className="rounded-lg border border-slate-200/80 bg-muted/30 p-3 text-xs dark:border-white/10">
                      <p className="mb-2 font-semibold text-foreground">Latest event</p>
                      {groupSampleLoading ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Loading latest event…
                        </div>
                      ) : sampleError ? (
                        <button className="underline" onClick={() => void fetchGroupSample(selectedGroup.id)}>Could not load event. Retry</button>
                      ) : selectedGroupSample ? (
                        <div className="space-y-2 text-muted-foreground">
                          {selectedGroupSample.error_message && (
                            <p>
                              <span className="font-medium text-foreground">Error: </span>
                              {selectedGroupSample.error_message}
                            </p>
                          )}
                          {selectedGroupSample.description && selectedGroupSample.description !== selectedGroupSample.error_message && (
                            <p>
                              <span className="font-medium text-foreground">Summary: </span>
                              {selectedGroupSample.description}
                            </p>
                          )}
                          {(selectedGroupSample.page_url || selectedGroupSample.route) && (
                            <p className="break-all">
                              <span className="font-medium text-foreground">URL: </span>
                              {selectedGroupSample.page_url ?? selectedGroupSample.route}
                            </p>
                          )}
                          {selectedGroupSample.api_endpoint && (
                            <p className="break-all">
                              <span className="font-medium text-foreground">API: </span>
                              {[selectedGroupSample.http_method, selectedGroupSample.api_endpoint, selectedGroupSample.http_status_code != null ? `→ ${selectedGroupSample.http_status_code}` : null]
                                .filter(Boolean)
                                .join(" ")}
                            </p>
                          )}
                          {(selectedGroupSample.user_name || selectedGroupSample.user_id) && (
                            <p>
                              <span className="font-medium text-foreground">User: </span>
                              {selectedGroupSample.user_name ?? selectedGroupSample.user_id}
                              {selectedGroupSample.user_role ? ` (${selectedGroupSample.user_role})` : ""}
                              {selectedGroupSample.course_id != null ? ` · course #${selectedGroupSample.course_id}` : ""}
                            </p>
                          )}
                          <p>
                            <span className="font-medium text-foreground">Log: </span>
                            #{selectedGroupSample.id} · {selectedGroupSample.log_id}
                          </p>
                          {selectedGroupSample.stack_trace && (
                            <pre className="max-h-28 max-w-full overflow-auto rounded-md bg-slate-950 p-2 font-mono text-[10px] text-slate-200">
                              {selectedGroupSample.stack_trace.split("\n").slice(0, 6).join("\n")}
                            </pre>
                          )}
                          {selectedGroupSample.root_cause_hints?.length ? (
                            <ul className="list-inside list-disc space-y-0.5">
                              {selectedGroupSample.root_cause_hints.map((h) => (
                                <li key={h}>{h}</li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ) : (
                        <p>No events linked yet. Check the Events tab for raw logs.</p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={copySelectedGroupForClaude}
                          disabled={groupSampleLoading || !selectedGroup}
                        >
                          <Copy className="mr-1.5 h-3.5 w-3.5" />
                          Copy report
                        </Button>
                        {selectedGroupSample && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => {
                              setSelectedLogId(selectedGroupSample.id)
                              setDetailOpen(true)
                            }}
                          >
                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                            Full event
                          </Button>
                        )}
                      </div>
                    </div>

                    <fieldset disabled={saving} className="min-w-0 space-y-2 border-t pt-4">
                    <label htmlFor="issue-owner" className="block text-xs font-semibold">Assigned to</label>
                    <Input
                      id="issue-owner" placeholder="Unassigned"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      className="h-9 text-sm"
                    />
                    <label htmlFor="issue-notes" className="block pt-1 text-xs font-semibold">Resolution notes</label>
                    <Textarea
                      id="issue-notes" placeholder="Describe the cause, fix, and verification…"
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      rows={4}
                      className="text-sm"
                    />
                    {saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}
                    <Button className="w-full" disabled={!dirty} onClick={() => void updateGroup(selectedGroup.id)}>
                      {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                      {saving ? "Saving…" : "Save changes"}
                    </Button>
                    <div className="flex flex-wrap gap-2 pt-2">
                      {statusFilters.filter((item) => item.id !== "all" && item.id !== normalizeGroupStatus(selectedGroup.status)).map((item) => (
                        <Button key={item.id} variant="outline" className="min-h-10 flex-1 px-2 text-xs"
                          onClick={() => void updateGroup(selectedGroup.id, item.id)}>
                          {item.id === "resolved" ? "Mark resolved" : item.id === "open"
                            ? normalizeGroupStatus(selectedGroup.status) === "resolved" ? "Reopen" : "Promote to open"
                            : item.label}
                        </Button>
                      ))}
                    </div>
                    </fieldset>
                    {jobByGroupId.get(selectedGroup.id)?.requires_human_reason && (
                      <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                        AI: {jobByGroupId.get(selectedGroup.id)?.requires_human_reason}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="rounded-xl border border-dashed px-4 py-10 text-center">
                    <Inbox className="mx-auto mb-3 size-7 text-[var(--cc-accent)]" />
                    <p className="text-sm font-semibold">Select an issue</p>
                    <p className="mt-1 text-sm text-muted-foreground">Inspect the latest event, assign an owner, or add resolution notes.</p>
                  </div>
                )}
              </CardContent>
            </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="remediation" className="mt-2 min-w-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium">AI remediation queue</p>
              <p className="text-xs text-muted-foreground">
                Cursor automation must call the resolve API after deploy — otherwise Issues tab stays
                unchanged.
              </p>
            </div>
            <Button
              className="h-10 w-full justify-center gap-2 rounded-xl sm:h-9 sm:w-auto sm:justify-start"
              onClick={() => void scanRemediation()}
              disabled={remediationLoading}
            >
              {remediationLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Enqueue open issues
            </Button>
          </div>

          {Object.keys(remediationSummary).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(remediationSummary)
                .filter(([, n]) => n > 0)
                .map(([status, count]) => (
                  <Badge key={status} variant="outline" className="h-8 px-3 text-xs">
                    {remediationStatusLabel(status as RemediationJobStatus)}: {count}
                  </Badge>
                ))}
            </div>
          )}

          <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-card dark:border-white/10">
            {remediationJobs.length === 0 ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                <Bot className="mx-auto mb-2 h-6 w-6 opacity-40" />
                No remediation jobs yet. Enqueue open issues or promote groups to Open.
              </div>
            ) : (
              <>
                <div className="space-y-3 p-3 md:hidden">
                  {remediationJobs.map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => {
                        const g = groups.find((x) => x.id === j.group_id)
                        if (g) {
                          selectGroup(g)
                          setActiveTab("issues")
                        } else {
                          setGroupStatus("open")
                          setActiveTab("issues")
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200/80 bg-background p-3.5 text-left shadow-sm transition-colors hover:bg-muted/30 active:bg-muted/40 dark:border-white/10"
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant={remediationStatusVariant(j.status)} className="text-[10px]">
                          {remediationStatusLabel(j.status)}
                        </Badge>
                        {j.group_status ? (
                          <Badge variant={groupStatusBadgeVariant(j.group_status)} className="text-[10px]">
                            {groupStatusLabel(j.group_status)}
                          </Badge>
                        ) : null}
                        <span className="text-[11px] text-muted-foreground">Job #{j.id}</span>
                      </div>
                      <p className="line-clamp-2 text-sm font-medium">{j.group_title ?? "—"}</p>
                      {j.error_message ? (
                        <p className="mt-1 line-clamp-2 text-xs text-destructive">{j.error_message}</p>
                      ) : null}
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>
                          Group #{j.group_id}
                          {j.priority ? ` · ${j.priority}` : ""}
                          {j.commit_hash ? ` · ${j.commit_hash.slice(0, 7)}` : ""}
                        </span>
                        <span className="shrink-0 whitespace-nowrap">{formatShortTime(j.updated_at)}</span>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
            <Table className="min-w-0 w-full">
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-[var(--cc-accent-soft)]/45">
                  <TableHead className="w-[56px]">Job</TableHead>
                  <TableHead className="hidden w-[56px] sm:table-cell">Group</TableHead>
                  <TableHead>Issue</TableHead>
                  <TableHead className="w-[110px]">Status</TableHead>
                  <TableHead className="hidden w-[90px] md:table-cell">Group UI</TableHead>
                  <TableHead className="hidden w-[72px] lg:table-cell">Priority</TableHead>
                  <TableHead className="hidden w-[72px] xl:table-cell">Commit</TableHead>
                  <TableHead className="hidden w-[100px] sm:table-cell">Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {remediationJobs.map((j) => (
                  <TableRow
                    key={j.id}
                    className="cursor-pointer"
                    onClick={() => {
                      const g = groups.find((x) => x.id === j.group_id)
                      if (g) {
                        selectGroup(g)
                        setActiveTab("issues")
                      } else {
                        setGroupStatus("open")
                        setActiveTab("issues")
                      }
                    }}
                  >
                    <TableCell className="text-sm tabular-nums">#{j.id}</TableCell>
                    <TableCell className="hidden text-sm tabular-nums sm:table-cell">#{j.group_id}</TableCell>
                    <TableCell>
                      <p className="line-clamp-2 text-sm">{j.group_title ?? "—"}</p>
                      {j.error_message && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-destructive">{j.error_message}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={remediationStatusVariant(j.status)} className="text-xs">
                        {remediationStatusLabel(j.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {j.group_status ? (
                        <Badge variant={groupStatusBadgeVariant(j.group_status)} className="text-xs">
                          {groupStatusLabel(j.group_status)}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="hidden text-sm capitalize lg:table-cell">{j.priority}</TableCell>
                    <TableCell className="hidden font-mono text-xs xl:table-cell">
                      {j.commit_hash ? j.commit_hash.slice(0, 7) : "—"}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                      {formatShortTime(j.updated_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
                </div>
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="events" className="mt-2 min-w-0 space-y-4">
          <div className="space-y-3 rounded-2xl border bg-card p-4">
            <div className="relative w-full min-w-0">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search message, URL, endpoint, stack trace..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setOffset(0)
                }}
                className="h-9 pl-9 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Select value={severity} onValueChange={(v) => { setSeverity(v); setOffset(0) }}>
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All severities</SelectItem>
                  <SelectItem value="errors">Errors and critical</SelectItem>
                  <SelectItem value="alerts">Warnings, errors and critical</SelectItem>
                  {LOG_SEVERITIES.map((s) => (
                    <SelectItem key={s} value={s}>{severityLabel(s)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={category} onValueChange={(v) => { setCategory(v); setOffset(0) }}>
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {LOG_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{categoryLabel(c)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={module} onValueChange={(v) => { setModule(v); setOffset(0) }}>
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Module" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All modules</SelectItem>
                  {(stats?.distinctModules ?? []).map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={environment} onValueChange={(v) => { setEnvironment(v); setOffset(0) }}>
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Environment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All environments</SelectItem>
                  {(stats?.distinctEnvironments ?? []).map((e) => (
                    <SelectItem key={e} value={e}>{e}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setOffset(0) }}
                className="h-9 w-full min-w-0 text-sm"
                aria-label="From date"
              />
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setOffset(0) }}
                className="h-9 w-full min-w-0 text-sm"
                aria-label="To date"
              />
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-card dark:border-white/10">
            <div className="border-b px-3 py-3 sm:px-4">
              <p className="text-sm font-medium">Log events</p>
              <p className="text-xs text-muted-foreground">
                <span className="md:hidden">Tap a card for full detail.</span>
                <span className="hidden md:inline">Click a row for full detail in the modal</span>
              </p>
            </div>
            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : logs.length === 0 ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                No logs match your filters.
              </div>
            ) : (
              <>
                <div className="space-y-3 p-3 md:hidden">
                  {logs.map((log) => (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => { setSelectedLogId(log.id); setDetailOpen(true) }}
                      className="w-full rounded-xl border border-slate-200/80 bg-background p-3.5 text-left shadow-sm transition-colors hover:bg-muted/30 active:bg-muted/40 dark:border-white/10"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <Badge variant={severityBadgeVariant(log.severity)} className="text-[10px]">
                          {log.severity}
                        </Badge>
                        <span className="shrink-0 text-[11px] text-muted-foreground whitespace-nowrap">
                          {formatShortTime(log.created_at)}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-sm font-medium">
                        {log.title ?? log.error_message}
                      </p>
                      {log.module_name ? (
                        <p className="mt-1 truncate text-[11px] text-muted-foreground">{log.module_name}</p>
                      ) : null}
                    </button>
                  ))}
                </div>
                <Table className="hidden w-full table-fixed md:table md:min-w-0">
                <colgroup>
                  <col style={{ width: "76px" }} />
                  <col className="hidden sm:table-column" style={{ width: "22%" }} />
                  <col />
                  <col className="hidden sm:table-column" style={{ width: "108px" }} />
                  <col style={{ width: "44px" }} />
                </colgroup>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-[var(--cc-accent-soft)]/45">
                    <TableHead className="px-2 sm:px-3">Severity</TableHead>
                    <TableHead className="hidden px-3 sm:table-cell">Module</TableHead>
                    <TableHead className="px-2 sm:px-3">Event</TableHead>
                    <TableHead className="hidden px-3 text-right sm:table-cell">When</TableHead>
                    <TableHead className="px-1" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow
                      key={log.id}
                      className="cursor-pointer"
                      onClick={() => { setSelectedLogId(log.id); setDetailOpen(true) }}
                    >
                      <TableCell className={CELL}>
                        <Badge variant={severityBadgeVariant(log.severity)} className="text-[10px]">
                          {log.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className={cn(CELL, "hidden sm:table-cell")}>
                        <p className="truncate text-xs text-muted-foreground" title={log.module_name ?? undefined}>
                          {log.module_name ?? "—"}
                        </p>
                      </TableCell>
                      <TableCell className={CELL}>
                        <p className="truncate text-sm" title={log.title ?? log.error_message ?? undefined}>
                          {log.title ?? log.error_message}
                        </p>
                        {log.module_name && (
                          <p className="truncate text-[11px] text-muted-foreground sm:hidden">
                            {log.module_name}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className={cn(CELL, "hidden text-right text-xs text-muted-foreground sm:table-cell")}>
                        {formatShortTime(log.created_at)}
                      </TableCell>
                      <TableCell className="px-1 py-2.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedLogId(log.id)
                            setDetailOpen(true)
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </>
            )}
            <TablePager
              total={total}
              offset={offset}
              pageSize={eventsPageSize}
              onPageChange={(page) => setOffset((page - 1) * eventsPageSize)}
              onPageSizeChange={(size) => {
                setEventsPageSize(size)
                setOffset(0)
              }}
            />
          </div>
        </TabsContent>
      </Tabs>

      <SystemLogDetailModal
        logId={selectedLogId}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        portal={portal}
        onSelectRelated={(id) => setSelectedLogId(id)}
      />
    </div>
  )
}
