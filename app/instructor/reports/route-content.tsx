"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import {
  Calendar,
  BarChart3,
  TrendingUp,
  Users,
  ArrowUpRight,
  Target,
  Activity,
  LineChart,
  CheckCircle2,
  AlertTriangle,
  Brain,
  UserRound,
} from "lucide-react"

import { Button } from "@/components/ui/button"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import { Input } from "@/components/ui/input"

import { useToast } from "@/components/ui/use-toast"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { facultyReadQuery, facultyReadScope } from "@/lib/data/faculty-read"
import type { StudentIndividualReportPayload } from "@/components/report-pdf-exporter"
const AntiCheatReportViewer = dynamic(() =>
  import("@/components/anti-cheat-report-viewer").then((m) => m.AntiCheatReportViewer),
)

import { AN_PANEL, PORTAL_TEXT_MUTED } from "@/lib/analytics/analytics-instructor-ui"
import { cn } from "@/lib/utils"
const ObservabilityLogsViewer = dynamic(() =>
  import("@/components/observability-logs-viewer").then((m) => m.ObservabilityLogsViewer),
)
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"

const instructorReportsHeaders = (extra: Record<string, string> = {}) =>
  buildInstructorAuthorizedApiHeaders({
    "x-instructor-id": typeof localStorage !== "undefined" ? (localStorage.getItem("instructorId") ?? "") : "",
    ...extra,
  })

type RecordSummary = {
  id: number
  title: string
  type: string
  createdAt: string
  deleted: boolean
  legacy: boolean
}
function cell(value: unknown) {
  return typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "")
}
function reportCsv(rows: Record<string, unknown>[]) {
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))))
  const quote = (value: unknown) => {
    let text = cell(value)
    if (typeof value === "string" && /^\s*[=+@-]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return [keys, ...rows.map((row) => keys.map((k) => row[k]))].map((row) => row.map(quote).join(",")).join("\r\n")
}
type SecurityReport = React.ComponentProps<typeof AntiCheatReportViewer>["reportData"]
type SavedReport = RecordSummary & {
  data: Record<string, unknown>[]
  metadata?: Record<string, unknown>
  filters?: Record<string, string>
}
interface ReportTemplate {
  id: string
  name: string
  description: string
  icon: typeof Calendar
  color: string
  category: string
}

export function InstructorReportsContent({
  embedInHub,
  activeTab: controlledTab = "templates",
  onActiveTabChange,
}: {
  embedInDashboard?: boolean
  embedInHub?: boolean
  activeTab?: "templates" | "generated"
  onActiveTabChange?: (tab: "templates" | "generated") => void
} = {}) {
  const { courseScopeVersion } = useInstructorDashboardV2()
  const [loading, setLoading] = useState(false)
  const [selectedType, setSelectedType] = useState("all")
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [dateRange, setDateRange] = useState({ start: "", end: "" })
  const [internalTab, setInternalTab] = useState("templates")
  const activeTab = embedInHub ? controlledTab : internalTab
  const setActiveTab = useCallback(
    (tab: "templates" | "generated") => {
      if (embedInHub) onActiveTabChange?.(tab)
      else setInternalTab(tab)
    },
    [embedInHub, onActiveTabChange],
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedReport, setSelectedReport] = useState<SavedReport | null>(null)
  const [showReportModal, setShowReportModal] = useState(false)
  const [showDeletedModal, setShowDeletedModal] = useState(false)
  const [viewMode, setViewMode] = useState<"card" | "list">("card")
  const [showAntiCheatReport, setShowAntiCheatReport] = useState(false)
  const [antiCheatReportData, setAntiCheatReportData] = useState<SecurityReport | null>(null)
  const [showObservabilityLogs, setShowObservabilityLogs] = useState(false)
  const { toast } = useToast()
  const client = useQueryClient()
  const scope = facultyReadScope("faculty-reports")
  const index = useQuery({
    ...facultyReadQuery<{ reports: RecordSummary[] }>(
      "faculty-reports",
      "instructor/reports/save",
      90000,
      activeTab === "generated",
    ),
    meta: { persist: false },
  })
  const [debounced, setDebounced] = useState("")
  const term = activeTab === "templates" ? searchQuery.trim() : ""
  useEffect(() => {
    const t = setTimeout(() => setDebounced(term), 260)
    return () => clearTimeout(t)
  }, [term])
  const matches = useQuery({
    ...facultyReadQuery<{
      students: {
        id: number
        fullName: string
        studentNumber: string | number | null
        section: string | null
        sessionCatalogCode: string | null
        email: string
      }[]
    }>(
      "faculty-reports",
      "instructor/reports/student?q=" + encodeURIComponent(debounced),
      30000,
      debounced === term && term.length >= 2,
    ),
    meta: { persist: false },
  })
  const studentSearchResults = term.length >= 2 && debounced === term ? (matches.data?.students ?? []) : []
  const studentSearchLoading = term.length >= 2 && (debounced !== term || matches.isFetching)
  const [page, setPage] = useState(0)
  const [detailPage, setDetailPage] = useState(0)
  useEffect(() => {
    setSearchQuery("")
    setSelectedType("all")
    setShowDeletedModal(false)
    setPage(0)
  }, [activeTab, courseScopeVersion])
  useEffect(() => setPage(0), [searchQuery, selectedType, showDeletedModal])
  const [studentReportLoading, setStudentReportLoading] = useState(false)
  const [studentReportPayload, setStudentReportPayload] = useState<StudentIndividualReportPayload | null>(null)
  const [showStudentReportDialog, setShowStudentReportDialog] = useState(false)

  // Report templates
  const reportTemplates = useMemo<ReportTemplate[]>(
    () => [
      {
        id: "quiz-performance",
        name: "Quiz Performance Analysis",
        description: "Detailed analysis of quiz performance across all students",
        icon: BarChart3,
        color: "blue",
        category: "Assessment",
      },
      {
        id: "student-progress",
        name: "Student Progress Report",
        description: "Track individual student progress and engagement",
        icon: Users,
        color: "green",
        category: "Student",
      },
      {
        id: "session-analytics",
        name: "Session Analytics",
        description: "Comprehensive session performance and participation",
        icon: TrendingUp,
        color: "purple",
        category: "Session",
      },
      {
        id: "assessment-summary",
        name: "Assessment Summary",
        description: "Overview of all assessments and their outcomes",
        icon: Target,
        color: "orange",
        category: "Assessment",
      },
      {
        id: "completion-rates",
        name: "Completion Rates",
        description: "Track completion rates across different assessments",
        icon: CheckCircle2,
        color: "emerald",
        category: "Analytics",
      },
      {
        id: "learning-analytics",
        name: "Learning Analytics Dashboard",
        description: "Comprehensive learning insights with daily activity, top performers, and intervention needs",
        icon: Brain,
        color: "indigo",
        category: "Analytics",
      },
      {
        id: "performance-trends",
        name: "Performance Trends",
        description: "Analyze performance trends over time",
        icon: LineChart,
        color: "pink",
        category: "Analytics",
      },
      {
        id: "anti-cheat-reports",
        name: "Anti-Cheat Behavior Analysis",
        description: "Comprehensive analysis of student behavior patterns and potential cheating incidents",
        icon: AlertTriangle,
        color: "red",
        category: "Security",
      },
      {
        id: "observability",
        name: "System Observability Logs",
        description: "Track student behaviors and system events for debugging and performance analysis",
        icon: Activity,
        color: "cyan",
        category: "System",
      },
    ],
    [],
  )
  const searchNorm = searchQuery.trim().toLowerCase()
  const filteredTemplates = useMemo(() => {
    if (!searchNorm) return reportTemplates
    return reportTemplates.filter(
      (t) =>
        t.name.toLowerCase().includes(searchNorm) ||
        t.description.toLowerCase().includes(searchNorm) ||
        t.category.toLowerCase().includes(searchNorm),
    )
  }, [searchNorm, reportTemplates])

  const filtered = (index.data?.reports ?? []).filter(
    (r) =>
      !!r.deleted === showDeletedModal &&
      (selectedType === "all" || selectedType === r.type) &&
      [r.title, r.type].join(" ").toLowerCase().includes(searchNorm),
  )
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / 12) - 1))
  const invalidDates = !!dateRange.end && dateRange.start > dateRange.end
  const fetchReports = () => client.invalidateQueries({ queryKey: scope })
  function saveSnapshot(options: RequestInit) {
    if (JSON.stringify(scope) !== JSON.stringify(facultyReadScope("faculty-reports")))
      throw Error("Course changed. Generate the report again.")
    return instructorApiFetch("/api/instructor/reports/save", options)
  }
  const [busy, setBusy] = useState<number | null>(null)
  async function act(row: RecordSummary, action: string) {
    if (action === "purge" && !window.confirm("Permanently delete " + row.title + "?")) return
    setBusy(row.id)
    const path = "instructor/reports/save?id=" + row.id
    try {
      if (["trash", "restore", "purge"].includes(action)) {
        const response = await instructorApiFetch("/api/" + path + "&deleted=" + (action === "trash"), {
          method: action === "purge" ? "DELETE" : "PATCH",
          headers: instructorReportsHeaders(),
        })
        if (!response.ok) throw Error()
        client.removeQueries({ queryKey: [...scope, path] })
        await fetchReports()
        toast({
          title:
            action === "purge"
              ? "Permanently deleted"
              : action === "restore"
                ? "Report restored"
                : "Moved to trash",
        })
        return
      }
      const detail = await client.fetchQuery({
        ...facultyReadQuery<{ reports: SavedReport[] }>("faculty-reports", path, 120000),
        meta: { persist: false },
      })
      const raw = detail.reports[0]
      if (!raw || raw.deleted) throw Error()
      const report = {
        ...raw,
        data: typeof raw.data === "string" ? JSON.parse(raw.data) : raw.data,
        metadata: typeof raw.metadata === "string" ? JSON.parse(raw.metadata) : raw.metadata,
      }
      if (!Array.isArray(report.data)) throw Error()
      if (action === "open") {
        setDetailPage(0)
        await viewReportDetails(report)
      } else await exportReport(report, action === "pdf" ? "pdf" : "csv")
    } catch {
      toast({
        title: "Report unavailable",
        description: "Refresh the list and try again.",
        variant: "destructive",
      })
    } finally {
      setBusy(null)
    }
  }
  const loadStudentReport = async (studentId: number) => {
    try {
      setStudentReportLoading(true)
      const res = await fetch(`/api/instructor/reports/student?studentId=${studentId}`, {
        headers: instructorReportsHeaders(),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success || !data.report) {
        toast({
          title: "Could not load student",
          description: (data as { error?: string }).error || "Try again or pick another student.",
          variant: "destructive",
        })
        return
      }
      setStudentReportPayload(data.report as StudentIndividualReportPayload)
      setShowStudentReportDialog(true)
    } catch (e) {
      toast({
        title: "Network error",
        description: e instanceof Error ? e.message : "Failed to load report.",
        variant: "destructive",
      })
    } finally {
      setStudentReportLoading(false)
    }
  }

  const saveStudentReportToGenerated = async (payload: StudentIndividualReportPayload) => {
    try {
      const summaryRow = {
        studentName: payload.student.fullName,
        studentNumber: payload.student.studentNumber,
        section: payload.student.section,
        completedAttempts: payload.summary.completedAttempts,
        avgPercentage: payload.summary.avgPercentage,
        generatedAt: payload.generatedAt,
      }
      const saveResponse = await saveSnapshot({
        method: "POST",
        headers: instructorReportsHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          reportType: "individual-student",
          title: `Student report — ${payload.student.fullName}`,
          data: [summaryRow],
          metadata: { fullReport: payload },
          filters: {
            type: "individual-student",
            studentId: payload.student.id,
          },
        }),
      })
      if (saveResponse.ok) {
        setShowStudentReportDialog(false)
        fetchReports()
        setActiveTab("generated")
        toast({
          title: "Saved to generated reports",
          description: "You can reopen it from the Generated tab.",
        })
      } else {
        toast({
          title: "Save failed",
          description: "Could not save this report.",
          variant: "destructive",
        })
      }
    } catch {
      toast({
        title: "Save failed",
        variant: "destructive",
      })
    }
  }

  const generateCustomReport = async (reportType: string) => {
    try {
      setSelectedTemplate(reportType)
      setLoading(true)

      // Special handling for observability logs — open live viewer and save a snapshot for Generated tab
      if (reportType === "observability") {
        setShowObservabilityLogs(true)
        try {
          const params = new URLSearchParams({ limit: "200" })
          if (dateRange.start) params.set("startDate", dateRange.start)
          if (dateRange.end) params.set("endDate", dateRange.end)
          const res = await fetch(`/api/observability/logs?${params}`, {
            headers: instructorReportsHeaders(),
          })
          const j = await res.json()
          if (!res.ok || !Array.isArray(j.logs)) throw Error("Logs unavailable")
          {
            const slim = j.logs.map((log: Record<string, unknown>) => ({
              timestamp: log.timestamp,
              module: log.module,
              sub_module: log.sub_module,
              event_type: log.event_type,
              status: log.status,
              student: log.student_name ?? "—",
              student_id: log.student_number ?? "—",
            }))
            const snapshot = await saveSnapshot({
              method: "POST",
              headers: instructorReportsHeaders({
                "Content-Type": "application/json",
              }),
              body: JSON.stringify({
                reportType: "observability",
                title: `System observability (${slim.length} events)`,
                data: slim,
                metadata: {
                  stats: j.stats,
                  pagination: j.pagination,
                  fullLogs: j.logs,
                },
                filters: {
                  startDate: dateRange.start,
                  endDate: dateRange.end,
                },
              }),
            })
            if (!snapshot.ok) throw Error()
            fetchReports()
            setActiveTab("generated")
            toast({
              title: "Observability snapshot saved",
              description: "Open Generated to export CSV/PDF, or use the live viewer.",
            })
          }
        } catch (e) {
          console.error(e)
          toast({
            title: "Could not save observability snapshot",
            variant: "destructive",
          })
        }
        setLoading(false)
        return
      }

      // Special handling for anti-cheat reports
      if (reportType === "anti-cheat-reports") {
        const params = new URLSearchParams({
          ...(dateRange.start && { startDate: dateRange.start }),
          ...(dateRange.end && { endDate: dateRange.end }),
        })

        const response = await instructorApiFetch(`/api/instructor/anti-cheat-reports?${params}`, {
          headers: instructorReportsHeaders(),
        })

        if (response.ok) {
          const antiCheatData = await response.json()
          setAntiCheatReportData(antiCheatData)
          setShowAntiCheatReport(true)

          // Save report to database
          const saveResponse = await saveSnapshot({
            method: "POST",
            headers: instructorReportsHeaders({
              "Content-Type": "application/json",
            }),
            body: JSON.stringify({
              reportType: "anti-cheat-reports",
              title: `Anti-Cheat Behavior Analysis (${antiCheatData.data?.length || 0} records)`,
              data: antiCheatData.data || [],
              // Store the full structured report so we can reopen the rich modal later
              metadata: { ...(antiCheatData.metadata || {}), fullReport: antiCheatData },
              filters: {
                type: "anti-cheat-reports",
                startDate: dateRange.start,
                endDate: dateRange.end,
              },
            }),
          })

          if (saveResponse.ok) {
            // Refresh reports from database
            fetchReports()
          } else {
            throw Error("The report could not be saved. Please try again.")
          }
          setLoading(false)

          // Switch to generated reports tab to show the new report
          setActiveTab("generated")

          toast({
            title: "✅ Anti-Cheat Report Generated",
            description: "Comprehensive security analysis report is ready for review.",
          })
        } else {
          const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
          setLoading(false)
          toast({
            title: "❌ Generation Failed",
            description: errorData.error || "Unable to generate the anti-cheat report. Please try again.",
            variant: "destructive",
          })
        }
        return
      }

      // Regular report generation
      const response = await instructorApiFetch("/api/instructor/reports", {
        method: "POST",
        headers: instructorReportsHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          reportType,
          format: "json",
          filters: {
            startDate: dateRange.start,
            endDate: dateRange.end,
          },
        }),
      })

      if (response.ok) {
        const generatedData = await response.json()

        // Save report to database
        const reportTemplate = reportTemplates.find((t) => t.id === reportType)
        const recordCount = generatedData.data?.length || 0

        const saveResponse = await saveSnapshot({
          method: "POST",
          headers: instructorReportsHeaders({
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            reportType: reportType,
            title: `${reportTemplate?.name || reportType} (${recordCount} records)`,
            data: generatedData.data || [],
            metadata: generatedData.metadata || {},
            filters: {
              type: reportType,
              startDate: dateRange.start,
              endDate: dateRange.end,
            },
          }),
        })

        if (saveResponse.ok) {
          // Refresh reports from database
          fetchReports()
        } else {
          throw Error("The report could not be saved. Please try again.")
        }
        setLoading(false)

        // Switch to generated reports tab to show the new report
        setActiveTab("generated")

        toast({
          title: "✅ Report Generated",
          description: `${reportTemplates.find((t) => t.id === reportType)?.name} has been generated successfully.`,
        })
      } else {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
        setLoading(false)
        toast({
          title: "❌ Generation Failed",
          description: errorData.error || "Unable to generate the report. Please try again.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error generating report:", error)
      setLoading(false)
      toast({
        title: "❌ Error",
        description:
          error instanceof Error ? error.message : "An unexpected error occurred while generating the report.",
        variant: "destructive",
      })
    }
  }

  const exportReport = async (report: SavedReport, format: "csv" | "pdf" = "csv") => {
    try {
      if (format === "csv") {
        if (!report.data || report.data.length === 0) {
          toast({
            title: "❌ No Data to Export",
            description: "This report contains no data to export.",
            variant: "destructive",
          })
          return
        }

        const csvContent = reportCsv(report.data)
        const blob = new Blob([csvContent], { type: "text/csv" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `${report.type}-report-${new Date().toISOString().split("T")[0]}.csv`
        a.click()
        URL.revokeObjectURL(url)

        toast({
          title: "✅ Export Successful",
          description: "Report has been exported to CSV file.",
        })
      } else if (format === "pdf") {
        const { exportReportToPDF, exportStudentIndividualReportPdf } =
          await import("@/components/report-pdf-exporter")
        // Special handling for anti-cheat reports
        if (report.type === "anti-cheat-reports") {
          // Use saved fullReport from metadata if available, otherwise reconstruct from saved data
          const fullReport = report.metadata?.fullReport || {
            data: report.data || [],
            summary_stats: report.metadata?.summary_stats || {},
            violation_breakdown: report.metadata?.violation_breakdown || [],
            top_violators: report.metadata?.top_violators || [],
            assessment_stats: report.metadata?.assessment_stats || [],
            time_trends: report.metadata?.time_trends || [],
            metadata: report.metadata || {},
          }

          const success = exportReportToPDF({
            reportData: fullReport,
            reportType: report.type,
            reportTitle: report.title,
            onExport: () => {
              toast({
                title: "✅ PDF Exported",
                description: `${report.title} has been exported as PDF successfully.`,
              })
            },
          })

          if (!success) {
            toast({
              title: "❌ PDF Export Failed",
              description: "An error occurred while generating the PDF report.",
              variant: "destructive",
            })
          }
        } else if (report.type === "individual-student") {
          const meta = report.metadata ?? {}
          const payload = meta.fullReport as StudentIndividualReportPayload | undefined
          if (!payload) {
            toast({
              title: "PDF unavailable",
              description: "This saved report has no full payload. Regenerate from Templates.",
              variant: "destructive",
            })
            return
          }
          const success = exportStudentIndividualReportPdf(payload, () => {
            toast({
              title: "PDF exported",
              description: `${payload.student.fullName} — student report downloaded.`,
            })
          })
          if (!success) {
            toast({
              title: "PDF export failed",
              variant: "destructive",
            })
          }
        } else {
          const success = exportReportToPDF({
            reportData: report,
            reportType: report.type,
            reportTitle: report.title,
            onExport: () => {
              toast({
                title: "✅ PDF Exported",
                description: `${report.title} has been exported as PDF successfully.`,
              })
            },
          })

          if (!success) {
            toast({
              title: "❌ PDF Export Failed",
              description: "An error occurred while generating the PDF report.",
              variant: "destructive",
            })
          }
        }
      }
    } catch {
      toast({
        title: "❌ Export Failed",
        description: "Unable to export the report. Please try again.",
        variant: "destructive",
      })
    }
  }

  const viewReportDetails = async (report: SavedReport) => {
    if (report?.type === "individual-student") {
      const meta = report.metadata ?? {}
      if (meta.fullReport) {
        setStudentReportPayload(meta.fullReport as StudentIndividualReportPayload)
        setShowStudentReportDialog(true)
        return
      }
      toast({
        title: "Report data missing",
        description: "Open a new student report from Templates, or delete this entry.",
        variant: "destructive",
      })
      return
    }
    if (report?.type === "anti-cheat-reports") {
      // Prefer the rich analysis modal; use saved fullReport if available, otherwise refetch using filters
      const saved = report?.metadata?.fullReport
      if (saved) {
        setAntiCheatReportData(saved as SecurityReport)
        setShowAntiCheatReport(true)
        return
      }
      try {
        const params = new URLSearchParams({
          ...(report?.filters?.startDate && { startDate: report.filters.startDate }),
          ...(report?.filters?.endDate && { endDate: report.filters.endDate }),
          ...(report?.filters?.assessmentType && { assessmentType: report.filters.assessmentType }),
          ...(report?.filters?.severity && { severity: report.filters.severity }),
        })
        const response = await instructorApiFetch(`/api/instructor/anti-cheat-reports?${params}`, {
          headers: instructorReportsHeaders(),
        })
        const data = await response.json()
        if (response.ok) {
          setAntiCheatReportData(data)
          setShowAntiCheatReport(true)
          return
        }
      } catch {}
    }
    setSelectedReport(report)
    setShowReportModal(true)
  }

  return (
    <>
      <Dialog open={showObservabilityLogs} onOpenChange={setShowObservabilityLogs}>
        <DialogContent className="max-w-6xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>System observability logs</DialogTitle>
            <DialogDescription>Live activity and system events</DialogDescription>
          </DialogHeader>
          <ObservabilityLogsViewer onClose={() => setShowObservabilityLogs(false)} showHeader={false} />
        </DialogContent>
      </Dialog>
      <Dialog open={showAntiCheatReport} onOpenChange={setShowAntiCheatReport}>
        <DialogContent className="max-w-6xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assessment integrity</DialogTitle>
            <DialogDescription>Review recorded behavior and flagged attempts.</DialogDescription>
          </DialogHeader>
          {antiCheatReportData && (
            <>
              <Button
                className="justify-self-start"
                onClick={async () => {
                  try {
                    const { exportReportToPDF } = await import("@/components/report-pdf-exporter")
                    if (
                      !exportReportToPDF({
                        reportData: antiCheatReportData,
                        reportType: "anti-cheat-reports",
                        reportTitle: "Anti-Cheat Behavior Analysis",
                      })
                    )
                      throw Error()
                  } catch {
                    toast({ title: "PDF export failed", variant: "destructive" })
                  }
                }}
              >
                Export PDF
              </Button>
              <AntiCheatReportViewer
                reportData={antiCheatReportData}
                onClose={() => setShowAntiCheatReport(false)}
                showHeader={false}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
      <div className="@container space-y-4 pb-3 text-[var(--foreground)]">
        {!embedInHub && (
          <div className="flex gap-2">
            {(["templates", "generated"] as const).map((t) => (
              <Button key={t} variant={activeTab === t ? "default" : "outline"} onClick={() => setActiveTab(t)}>
                {t}
              </Button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold mr-auto">
            {activeTab === "templates" ? "Report templates" : showDeletedModal ? "Trash" : "Generated reports"}
          </h2>
          <Input
            type="search"
            className="h-9 min-w-36 flex-1 max-w-sm rounded-xl"
            aria-label="Search reports"
            placeholder={activeTab === "templates" ? "Find a template or student" : "Search reports"}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {activeTab === "templates" ? (
            <Button
              variant="outline"
              size="sm"
              aria-expanded={showFilters}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Calendar className="size-4 mr-2" />
              {dateRange.start || dateRange.end ? "Custom dates" : "All dates"}
            </Button>
          ) : (
            <>
              <Select value={selectedType} onValueChange={setSelectedType}>
                <SelectTrigger aria-label="Report type" className="w-40 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {[...reportTemplates, { id: "individual-student", name: "Individual student" }].map((t) => (
                    <SelectItem value={t.id} key={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowDeletedModal(!showDeletedModal)
                  setSearchQuery("")
                  setSelectedType("all")
                }}
              >
                {showDeletedModal ? "Back to reports" : "Trash"}
              </Button>
              <Button variant="outline" size="sm" disabled={index.isFetching} onClick={() => index.refetch()}>
                Refresh
              </Button>
            </>
          )}
        </div>
        {matches.isError && term && term === debounced && (
          <p role="alert">
            Student search failed. <button onClick={() => matches.refetch()}>Retry</button>
          </p>
        )}
        {studentReportLoading && <p role="status">Opening student report…</p>}
        {activeTab === "templates" && (studentSearchLoading || studentSearchResults.length > 0) ? (
          <div className={cn(AN_PANEL, "p-3 relative z-20")}>
            {studentSearchLoading ? <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Searching students…</p> : null}
            {studentSearchResults.length > 0 ? (
              <ul className="divide-y rounded-lg border border-[var(--sidebar-border)] max-h-52 overflow-y-auto">
                {studentSearchResults.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      disabled={studentReportLoading}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-[var(--sidebar-accent)]/50 disabled:opacity-50"
                      onClick={() => {
                        void loadStudentReport(s.id)
                        setSearchQuery("")
                      }}
                    >
                      <span>
                        <span className="font-medium text-[var(--cc-text)]">{s.fullName}</span>
                        <span className={cn("mt-0.5 block text-xs", PORTAL_TEXT_MUTED)}>
                          {s.email}
                          {s.section ? ` · ${s.section}` : ""}
                          {s.studentNumber != null && s.studentNumber !== "" ? ` · ID ${s.studentNumber}` : ""}
                        </span>
                      </span>
                      <span className={cn("text-xs shrink-0", PORTAL_TEXT_MUTED)}>Open report</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {activeTab === "templates" ? (
          <>
            {showFilters && (
              <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--border)] p-3">
                {(["start", "end"] as const).map((k) => (
                  <label className="text-xs font-medium flex-1" key={k}>
                    {k === "start" ? "Start date" : "End date"}
                    <Input
                      type="date"
                      className="mt-1"
                      value={dateRange[k]}
                      onChange={(e) => setDateRange({ ...dateRange, [k]: e.target.value })}
                    />
                  </label>
                ))}
                <Button variant="outline" onClick={() => setDateRange({ start: "", end: "" })}>
                  Reset dates
                </Button>
              </div>
            )}
            {invalidDates && <p role="alert">Choose an end date on or after the start date.</p>}
            <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))]">
              {filteredTemplates.map((t) => (
                <article
                  key={t.id}
                  className="flex flex-col rounded-2xl border border-[var(--border)] p-4 gap-2 hover:border-[var(--cc-accent)] transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-[var(--cc-accent-dark)]">
                    <span className="rounded-xl bg-[var(--cc-accent-soft)] p-2">
                      <t.icon className="size-4" />
                    </span>
                    {t.category}
                  </div>
                  <h3 className="font-semibold text-[15px]">{t.name}</h3>
                  <p className="text-sm leading-5 text-slate-600 dark:text-slate-300 mb-2">{t.description}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-auto self-start rounded-xl"
                    aria-label={"Generate " + t.name}
                    disabled={loading || invalidDates}
                    onClick={() => generateCustomReport(t.id)}
                  >
                    {loading && selectedTemplate === t.id
                      ? "Generating…"
                      : t.id === "observability"
                        ? "Open and save snapshot"
                        : "Generate"}
                    <ArrowUpRight className="size-4 ml-2" />
                  </Button>
                </article>
              ))}
            </div>
            {!filteredTemplates.length && !studentSearchLoading && !studentSearchResults.length && (
              <p>No matches. Search by template or enter at least two characters for students.</p>
            )}
          </>
        ) : index.isLoading ? (
          <div role="status" className="space-y-2 animate-pulse">
            {[1, 2, 3].map((n) => (
              <div key={n} className="rounded-xl h-16 bg-[var(--cc-accent-soft)]" />
            ))}
          </div>
        ) : index.isError ? (
          <p role="alert">Could not load saved reports. Try Refresh.</p>
        ) : (
          <>
            <div className="flex items-center gap-2 text-sm">
              <span className="mr-auto">
                {filtered.length} {filtered.length === 1 ? "report" : "reports"}
              </span>
              {(["list", "card"] as const).map((mode) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={viewMode === mode ? "default" : "outline"}
                  aria-pressed={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                >
                  {mode === "list" ? "List" : "Grid"}
                </Button>
              ))}
            </div>
            {!filtered.length && (
              <p className="rounded-xl border border-[var(--border)] p-6 text-sm">
                {searchQuery || selectedType !== "all"
                  ? "No matching reports."
                  : showDeletedModal
                    ? "Trash is empty."
                    : "Generate a report from Templates to see it here."}
              </p>
            )}
            <div
              className={cn(
                "grid gap-2",
                viewMode === "card" && "grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]",
              )}
            >
              {filtered.slice(current * 12, current * 12 + 12).map((r) => (
                <article
                  key={r.id}
                  className={cn(
                    "min-w-0 flex gap-3 p-4 border rounded-xl border-[var(--border)]",
                    viewMode === "card" ? "flex-col" : "flex-wrap items-center",
                  )}
                >
                  <div className="flex-1 min-w-40">
                    <h3 className="break-words text-sm font-semibold">{r.title}</h3>
                    <p className="text-xs mt-1 text-slate-600 dark:text-slate-300">
                      {r.legacy ? "Unscoped archive · " : ""}
                      {new Date(r.createdAt).toLocaleString("en-US", {
                        timeZone: "America/Chicago",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                        timeZoneName: "short",
                      })}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(showDeletedModal ? ["restore", "purge"] : ["open", "csv", "pdf", "trash"]).map((a) => (
                      <Button
                        key={a}
                        variant="outline"
                        size="sm"
                        disabled={busy !== null}
                        onClick={() => act(r, a)}
                      >
                        {a === "trash"
                          ? "Move to trash"
                          : a === "purge"
                            ? "Delete forever"
                            : a.length === 3
                              ? a.toUpperCase()
                              : a[0].toUpperCase() + a.slice(1)}
                      </Button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
            {filtered.length > 12 && (
              <div className="flex justify-between items-center text-sm">
                <Button disabled={!current} onClick={() => setPage(current - 1)}>
                  Previous
                </Button>
                {current + 1} / {Math.ceil(filtered.length / 12)}
                <Button disabled={(current + 1) * 12 >= filtered.length} onClick={() => setPage(current + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )}
        <Dialog
          open={showStudentReportDialog}
          onOpenChange={(open) => {
            setShowStudentReportDialog(open)
            if (!open) setStudentReportPayload(null)
          }}
        >
          <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950">
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2 text-slate-900 dark:text-slate-100">
                {studentReportPayload ? (
                  <>
                    <UserRound className="h-5 w-5 text-violet-600" />
                    {studentReportPayload.student.fullName}
                  </>
                ) : (
                  "Student report"
                )}
              </DialogTitle>
              <DialogDescription className="text-slate-600 dark:text-slate-400">
                {studentReportPayload
                  ? `${studentReportPayload.student.email || "No email"} · ${studentReportPayload.summary.completedAttempts} completed attempts · avg ${studentReportPayload.summary.avgPercentage}% (across attempts)`
                  : ""}
              </DialogDescription>
            </DialogHeader>
            {studentReportPayload ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="bg-violet-600 text-white hover:bg-violet-700"
                    onClick={async () => {
                      const { exportStudentIndividualReportPdf } = await import("@/components/report-pdf-exporter")
                      const ok = exportStudentIndividualReportPdf(studentReportPayload, () => {
                        toast({
                          title: "PDF downloaded",
                          description: `${studentReportPayload.student.fullName} — student report`,
                        })
                      })
                      if (!ok) {
                        toast({
                          title: "PDF failed",
                          variant: "destructive",
                        })
                      }
                    }}
                  >
                    Download PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => saveStudentReportToGenerated(studentReportPayload)}
                  >
                    Save to generated
                  </Button>
                </div>

                {studentReportPayload.gradebook ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                    <h4 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Gradebook snapshot
                    </h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
                      {(
                        [
                          ["Quiz", studentReportPayload.gradebook.quiz_score],
                          ["Homework", studentReportPayload.gradebook.homework_score],
                          ["Midterm", studentReportPayload.gradebook.midterm_score],
                          ["Final", studentReportPayload.gradebook.final_score],
                          ["Attendance", studentReportPayload.gradebook.attendance_score],
                          ["Total", studentReportPayload.gradebook.total_score],
                          ["Letter", studentReportPayload.gradebook.letter_grade],
                        ] as const
                      ).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-2">
                          <span className="text-slate-500">{k}</span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {v != null ? String(v) : "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div>
                  <h4 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Assessment history
                  </h4>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead className="bg-slate-100 text-xs uppercase text-slate-600 dark:bg-white/5 dark:text-slate-400">
                        <tr>
                          <th className="px-3 py-2">Assessment</th>
                          <th className="px-3 py-2">Type</th>
                          <th className="px-3 py-2">Completed</th>
                          <th className="px-3 py-2">Score</th>
                          <th className="px-3 py-2">%</th>
                          <th className="px-3 py-2">Tab / paste</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentReportPayload.attempts.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                              No completed attempts.
                            </td>
                          </tr>
                        ) : (
                          studentReportPayload.attempts.map((a) => (
                            <tr key={a.attemptId} className="border-t border-slate-100 dark:border-white/5">
                              <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">
                                {a.quizTitle}
                              </td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{a.assessmentType}</td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                                {a.completedAt ? new Date(a.completedAt).toLocaleString() : "—"}
                              </td>
                              <td className="px-3 py-2">
                                {Number(a.displayScore).toFixed(1)} / {Number(a.displayTotal).toFixed(1)}
                              </td>
                              <td className="px-3 py-2 font-medium">{Number(a.percentage).toFixed(1)}%</td>
                              <td className="px-3 py-2 text-xs text-slate-500">
                                {a.tabSwitches} / {a.copyPasteAttempts}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        <Dialog open={showReportModal} onOpenChange={setShowReportModal}>
          <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedReport?.title}</DialogTitle>
              <DialogDescription>
                {selectedReport?.data?.length
                  ? `${selectedReport.data.length} ${selectedReport.data.length === 1 ? "record" : "records"}`
                  : "No records in this snapshot. Generate a new report with a wider date range."}
              </DialogDescription>
            </DialogHeader>
            {selectedReport && (
              <>
                <div className="flex gap-2">
                  <Button
                    disabled={!selectedReport.data.length}
                    onClick={() => exportReport(selectedReport, "csv")}
                  >
                    CSV
                  </Button>
                  <Button
                    disabled={!selectedReport.data.length}
                    onClick={() => exportReport(selectedReport, "pdf")}
                  >
                    PDF
                  </Button>
                </div>
                {selectedReport.data
                  ?.slice(detailPage * 10, detailPage * 10 + 10)
                  .map((row: Record<string, unknown>, i: number) => (
                    <dl key={i} className="grid sm:grid-cols-2 gap-3 border border-[var(--border)] rounded-xl p-4">
                      {Object.entries(row).map(([key, value]) => (
                        <div key={key} className="break-words">
                          <dt className="text-xs text-slate-600 dark:text-slate-300">
                            {key.replaceAll("_", " ")}
                          </dt>
                          <dd className="text-sm">{cell(value) || "—"}</dd>
                        </div>
                      ))}
                    </dl>
                  ))}
                {selectedReport.data?.length > 10 && (
                  <div className="flex justify-between">
                    <Button disabled={!detailPage} onClick={() => setDetailPage(detailPage - 1)}>
                      Previous
                    </Button>
                    <Button
                      disabled={(detailPage + 1) * 10 >= selectedReport.data.length}
                      onClick={() => setDetailPage(detailPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </>
  )
}

export default function InstructorReportsPage() {
  return <InstructorReportsContent />
}
