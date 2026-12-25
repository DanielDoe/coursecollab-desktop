"use client"

import { useQuery } from "@tanstack/react-query"
import { tradeRead, tradeSections } from "@/lib/data/faculty-trades"
import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RotateCw, RefreshCw, ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { buildInstructorAuthorizedApiHeaders } from "@/lib/instructor-api-headers"
import { uniqueSessionCodes } from "@/lib/unique-session-codes"
import { useToast } from "@/hooks/use-toast"
import { downloadTradeCenterPdf } from "@/lib/trade-center-pdf-download"
import {
  FacultyIntegratedToolbar,
  facultyToolbarFilterButtonClass,
} from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import {
  TC_EMPTY,
  TC_MODULE_ID,
  TC_PANEL,
  TC_SPINNER,
  PORTAL_TEXT,
  PORTAL_TEXT_MUTED,
  tcChrome,
  tcOutlineClass,
} from "@/lib/trade-center/trade-center-instructor-ui"

interface RolloverTrade {
  id: number
  studentId: number
  studentName: string
  studentNumber: string
  section: string
  membershipTier: string
  quizId: number
  quizTitle: string
  assessmentType: string
  sourceCategory: string
  sourceLabel: string
  pointsTraded: number
  hours: number
  appliedAt: string
  expiresAt: string
  isActive: boolean
}

const PAGE_SIZES = [10, 15, 25, 50]

export function InstructorTradeCenterRolloverTrades(props: { instructorId?: number }) {
  void props // Legacy routes pass this prop. Authentication comes from the scoped request headers.
  const fp = tcChrome().p
  const [exportingPdf, setExportingPdf] = useState(false)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(15)
  const [sessionFilter, setSessionFilter] = useState<string>("")
  const [searchQuery, setSearchQuery] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const { toast } = useToast()

  const sections = useQuery(tradeSections())
  const params = new URLSearchParams()
  if (sessionFilter) params.set("session", sessionFilter)
  const codes = uniqueSessionCodes(sections.data?.sessions ?? []).map((s) => s.code)
  if (searchQuery) params.set("search", searchQuery)
  params.set("page", String(page))
  params.set("limit", String(limit))
  const log = useQuery(
    tradeRead<{ trades: RolloverTrade[]; total: number; totalPages: number; sessions: string[] }>(
      "instructor/trade-center/rollover-trades?" + params,
    ),
  )
  const sessions = [...new Set([...codes, ...(log.data?.sessions ?? [])])].sort()
  const trades = log.data?.trades ?? [],
    total = log.data?.total ?? 0,
    totalPages = log.data?.totalPages ?? 1,
    loading = log.isLoading
  const fetchTrades = () => Promise.all([log.refetch(), sections.refetch()])
  // Debounce search input
  useEffect(() => {
    if (searchInput.trim() === searchQuery) return
    const t = setTimeout(() => {
      setSearchQuery(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput, searchQuery])

  if (log.isError || sections.isError)
    return (
      <Button aria-label="Refresh" onClick={fetchTrades}>
        Retry rollover trades
      </Button>
    )
  const handleExportPdf = async () => {
    setExportingPdf(true)
    try {
      const fileName = await downloadTradeCenterPdf(
        "rollovers",
        buildInstructorAuthorizedApiHeaders(),
        { session: sessionFilter || undefined, search: searchQuery || undefined },
        `trade-center-rollovers-${Date.now()}.pdf`,
      )
      toast({ title: "PDF downloaded", description: fileName })
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Could not export PDF"
      toast({ title: "Export failed", description: msg, variant: "destructive" })
    } finally {
      setExportingPdf(false)
    }
  }

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    } catch {
      return d
    }
  }

  const tierColor = (tier: string) => {
    switch (tier?.toLowerCase()) {
      case "trailblazer":
        return "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-300/50"
      case "explorer":
        return "bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-300/50"
      case "scholar":
        return "bg-slate-500/20 text-slate-700 dark:text-slate-300 border-slate-300/50"
      default:
        return "bg-slate-500/20 text-slate-600 dark:text-slate-400 border-slate-300/50"
    }
  }

  return (
    <div className="space-y-4 min-w-0">
      <FacultyIntegratedToolbar
        wrapControls
        moduleId={TC_MODULE_ID}
        search={searchInput}
        onSearchChange={setSearchInput}
        onSearchClear={() => setSearchInput("")}
        searchPlaceholder="Search by student name, ID, or assignment…"
        filters={
          <>
            <Select
              value={sessionFilter || "all"}
              onValueChange={(v) => {
                setSessionFilter(v === "all" ? "" : v)
                setPage(1)
              }}
            >
              <SelectTrigger
                aria-label="Section"
                className={cn(
                  facultyToolbarFilterButtonClass(Boolean(sessionFilter)),
                  "h-9 w-[148px] shadow-none",
                )}
              >
                <SelectValue placeholder="All sections" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sections</SelectItem>
                {sessions.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={String(limit)}
              onValueChange={(v) => {
                setLimit(Number(v))
                setPage(1)
              }}
            >
              <SelectTrigger
                aria-label="Rows per page"
                className={cn(facultyToolbarFilterButtonClass(), "h-9 w-[108px] shadow-none")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {s} / page
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
        meta={
          <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
            {loading
              ? "Loading…"
              : `Showing ${total === 0 ? 0 : (page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total} rollover trades`}
          </p>
        }
        trailing={
          <>
            <Button
              aria-label="Export PDF"
              type="button"
              variant="ghost"
              size="sm"
              className={facultyToolbarFilterButtonClass()}
              disabled={exportingPdf || loading || searchInput.trim() !== searchQuery}
              onClick={() => void handleExportPdf()}
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 opacity-70" />
              )}
              <span className="hidden sm:inline">Export PDF</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={facultyToolbarFilterButtonClass()}
              aria-label="Refresh"
              onClick={fetchTrades}
              disabled={loading}
            >
              <RefreshCw className={cn("h-3.5 w-3.5 opacity-70", loading && "animate-spin")} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className={cn("h-8 w-8", TC_SPINNER)} />
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Loading rollover trades…</p>
        </div>
      ) : trades.length === 0 ? (
        <div className={TC_EMPTY}>
          <div className={cn("mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full", fp.softBg)}>
            <RotateCw className={cn("h-6 w-6", fp.iconText)} />
          </div>
          <p className={cn("text-sm font-medium", PORTAL_TEXT)}>
            {searchQuery || sessionFilter ? "No matching rollover trades" : "No rollover trades yet"}
          </p>
          <p className={cn("text-sm mt-1 max-w-sm mx-auto", PORTAL_TEXT_MUTED)}>
            {searchQuery || sessionFilter
              ? "Try adjusting your search or filters."
              : "Students can trade grade points for extensions in the Trade Center, or instructors can grant rollovers from the Edit Quiz form."}
          </p>
        </div>
      ) : (
        <>
          <ul className={TC_PANEL}>
            {trades.map((t) => (
              <li
                key={t.studentId + "-" + t.quizId + "-" + t.id}
                className="grid gap-3 @[510px]:grid-cols-[1fr_1.1fr_auto] items-center p-4 border-b border-[var(--border)] last:border-0 break-words"
              >
                <div className="space-y-1 min-w-0">
                  <p className="font-medium">{t.studentName}</p>
                  <p className="text-xs text-[var(--cc-text-secondary)]">
                    {t.studentNumber} · {t.section}
                  </p>
                  <Badge variant="outline" className={cn("text-xs", tierColor(t.membershipTier))}>
                    {t.membershipTier}
                  </Badge>
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">{t.quizTitle}</p>
                  <p className="text-xs text-[var(--cc-text-secondary)] capitalize">
                    {t.assessmentType?.replaceAll("_", " ")} · {t.sourceLabel}
                  </p>
                  <p className="text-xs font-medium">
                    {t.pointsTraded} pts · {t.hours}h extension
                  </p>
                </div>
                <div className="space-y-2 @[510px]:text-right">
                  <span
                    className={cn(
                      "rounded-full px-2 py-1 text-xs",
                      t.isActive
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "bg-[var(--sidebar-accent)] text-[var(--cc-text-secondary)]",
                    )}
                  >
                    {t.isActive ? "Active" : "Expired"}
                  </span>
                  <p className="text-xs text-[var(--cc-text-secondary)]">{formatDate(t.expiresAt)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div
            className={cn(
              "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-4 pt-4 border-t",
              "border-[var(--sidebar-border)]",
            )}
          >
            <p className={cn("text-sm order-2 sm:order-1", PORTAL_TEXT_MUTED)}>
              Page <span className={cn("font-medium", PORTAL_TEXT)}>{page}</span> of{" "}
              <span className={cn("font-medium", PORTAL_TEXT)}>{totalPages}</span>
            </p>
            {totalPages > 1 ? (
              <div className="flex items-center gap-2 order-1 sm:order-2">
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Previous page"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className={cn("h-9 w-9 p-0 rounded-lg", tcOutlineClass())}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className={cn("text-sm px-3 py-1.5 rounded-md font-medium", fp.softBg, fp.iconText)}>
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Next page"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className={cn("h-9 w-9 p-0 rounded-lg", tcOutlineClass())}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
