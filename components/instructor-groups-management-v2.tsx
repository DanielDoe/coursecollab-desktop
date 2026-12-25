"use client"

import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { groupQuery, groupScope } from "@/lib/data/faculty-groups"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Layers, RefreshCw } from "lucide-react"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

import { useRef, useState, useMemo, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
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
import {
  Users,
  Trash2,
  Crown,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  ArrowLeft,
  RotateCcw,
  Archive,
  Download,
  Settings,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Link from "next/link"
import { usePersistedState } from "@/hooks/use-persisted-state"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { getInstructorScopeHeaders } from "@/lib/instructor-client-scope-headers"

import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyIntegratedToolbar,
  facultyToolbarFilterButtonClass,
} from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
const InstructorGroupSetupPanel = dynamic(
  () => import("@/components/instructor/InstructorGroupSetupPanel").then((m) => m.InstructorGroupSetupPanel),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const GroupCanvas = dynamic(() => import("@/components/instructor/GroupCanvas"), {
  loading: () => <ModuleListSkeleton rows={3} />,
})

interface Group {
  id: number
  name: string
  session: string
  created_by: number
  leader_name: string
  member_count: number
  status: "pending" | "approved" | "rejected" | "pending_update"
  deleted_at?: string | null
  deleted_by?: string | null
  pending_changes?: {
    name?: string
    addMembers?: number[]
    removeMembers?: number[]
  }
  members: Array<{
    id: number
    student_id: string
    full_name: string
    joined_at: string
  }>
}

export function InstructorGroupsManagement({ embedInDashboard }: { embedInDashboard?: boolean } = {}) {
  const { courseScopeVersion } = useInstructorDashboardV2()
  return (
    <GroupDirectory
      key={JSON.stringify([...groupScope(), courseScopeVersion])}
      embedInDashboard={embedInDashboard}
    />
  )
}
function GroupDirectory({ embedInDashboard }: { embedInDashboard?: boolean }) {
  const chrome = facultyEmbedChrome("groups")

  const { toast } = useToast()
  const [reset, resetSearch] = useState(0)
  const [page, setPage] = useState(1)
  const [size, setSize] = useState("all")
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const client = useQueryClient()
  const selectedSession = buildInstructorApiHeaders()["x-session-code"] || "all"
  const [activeMenu, setActiveMenu] = usePersistedState<
    "all" | "pending" | "approved" | "deleted" | "setup" | "canvas" | "rejected"
  >("groups-menu", "all")
  const [searchQuery, setSearchQuery] = useState("")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false)
  const [removeMemberDialogOpen, setRemoveMemberDialogOpen] = useState(false)
  const [membersDialogOpen, setMembersDialogOpen] = useState(false)
  const [review, setReview] = useState<number[]>([])
  const [approvingAll, setApprovingAll] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null)
  const [selectedMember, setSelectedMember] = useState<{ id: number; name: string } | null>(null)
  const [viewMode, setViewMode] = useState<"card" | "list">("card")
  const [, startTransition] = useTransition()
  const directory = activeMenu !== "setup" && activeMenu !== "canvas"
  const options = groupQuery<{ groups: Group[] }>("groups?includeDeleted=true", 20000, directory)
  const result = useQuery(options)
  const groups = useMemo(
    () =>
      (result.data?.groups ?? []).map((g) => ({
        ...g,
        member_count: Number(g.member_count),
        members: g.members ?? [],
      })),
    [result.data],
  )
  const runOnce = async (action: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await action()
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const fetchGroups = () => client.invalidateQueries({ queryKey: options.queryKey })
  const menuCounts = useMemo(() => {
    const allGroups = groups.filter((g) => !g.deleted_at)
    return {
      all: allGroups.length,
      pending: allGroups.filter((g) => g.status === "pending" || g.status === "pending_update").length,
      approved: allGroups.filter((g) => g.status === "approved").length,
      rejected: allGroups.filter((g) => g.status === "rejected").length,
      deleted: groups.filter((g) => g.deleted_at).length,
    }
  }, [groups])

  const handleApproveGroup = async (groupId: number, groupName: string) => {
    try {
      const response = await instructorApiFetch(`/api/groups/${groupId}/approve`, {
        method: "POST",
        headers: getInstructorScopeHeaders(),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to approve group")
      }

      toast({
        title: "Group Approved",
        description: `Group "${groupName}" has been approved and is now active.`,
      })

      await fetchGroups()
    } catch (error: unknown) {
      console.error("Failed to approve group:", error)
      toast({
        title: "Failed to Approve Group",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  const pendingToApprove = useMemo(
    () => groups.filter((g) => !g.deleted_at && (g.status === "pending" || g.status === "pending_update")),
    [groups],
  )

  const handleApproveAll = async () => {
    setApprovingAll(true)
    try {
      const params = new URLSearchParams()
      if (selectedSession !== "all") params.append("session", selectedSession)
      const response = await instructorApiFetch(
        `/api/groups/approve-all${params.toString() ? `?${params.toString()}` : ""}`,
        {
          method: "POST",
          headers: { ...getInstructorScopeHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ ids: review }),
        },
      )
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setReview([])
        await fetchGroups()
        throw new Error(data.error || "Failed to approve groups")
      }
      const n = Number(data.approved) || 0
      toast({
        title: n === 1 ? "Group approved" : `${n} groups approved`,
        description:
          n === 0
            ? "There were no pending groups in this offering."
            : "Students can now create projects for these groups.",
      })
      setReview([])
      await fetchGroups()
    } catch (error: unknown) {
      toast({
        title: "Failed to approve groups",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setApprovingAll(false)
    }
  }

  const handleRejectGroup = async (groupId: number, groupName: string) => {
    try {
      const response = await instructorApiFetch(`/api/groups/${groupId}/reject`, {
        method: "POST",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to reject group")
      }

      toast({
        title: "Group Rejected",
        description: `Group "${groupName}" has been rejected.`,
      })

      await fetchGroups()
    } catch (error: unknown) {
      console.error("Failed to reject group:", error)
      toast({
        title: "Failed to Reject Group",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleDeleteGroup = (groupId: number) => {
    setSelectedGroup(groups.find((g) => g.id === groupId) || null)
    setDeleteDialogOpen(true)
  }

  const confirmDeleteGroup = async () => {
    if (!selectedGroup) return

    try {
      const response = await instructorApiFetch(`/api/groups/${selectedGroup.id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to delete group")
      }

      toast({
        title: "Group Deleted",
        description: `Group "${selectedGroup.name}" has been moved to deleted items. You can restore it later if needed.`,
      })

      setDeleteDialogOpen(false)
      setSelectedGroup(null)
      await fetchGroups()
    } catch (error: unknown) {
      console.error("Failed to delete group:", error)
      toast({
        title: "Failed to Delete Group",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleRestoreGroup = (groupId: number) => {
    setSelectedGroup(groups.find((g) => g.id === groupId) || null)
    setRestoreDialogOpen(true)
  }

  const confirmRestoreGroup = async () => {
    if (!selectedGroup) return

    try {
      const response = await instructorApiFetch(`/api/groups/${selectedGroup.id}/restore`, {
        method: "POST",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to restore group")
      }

      toast({
        title: "Group Restored",
        description: `Group "${selectedGroup.name}" has been restored successfully.`,
      })

      setRestoreDialogOpen(false)
      setSelectedGroup(null)
      await fetchGroups()
    } catch (error: unknown) {
      console.error("Failed to restore group:", error)
      toast({
        title: "Failed to Restore Group",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleRemoveMember = (groupId: number, studentId: number, studentName: string) => {
    setSelectedGroup(groups.find((g) => g.id === groupId) || null)
    setSelectedMember({ id: studentId, name: studentName })
    setRemoveMemberDialogOpen(true)
  }

  const confirmRemoveMember = async () => {
    if (!selectedGroup || !selectedMember) return

    try {
      const headers = { "Content-Type": "application/json" }
      const response = await instructorApiFetch("/api/groups/remove-member", {
        method: "DELETE",
        headers,
        body: JSON.stringify({
          groupId: selectedGroup.id,
          studentId: selectedMember.id,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to remove member")
      }

      toast({
        title: "Member Removed",
        description: `${selectedMember.name} has been removed from the group.`,
      })

      setRemoveMemberDialogOpen(false)
      setSelectedGroup(null)
      setSelectedMember(null)
      await fetchGroups()
    } catch (error: unknown) {
      console.error("Failed to remove member:", error)
      toast({
        title: "Failed to Remove Member",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleExportPDF = async () => {
    try {
      const params = new URLSearchParams()
      if (selectedSession !== "all") {
        params.append("session", selectedSession)
      }

      if (activeMenu === "rejected") params.set("status", "rejected")
      else if (activeMenu === "pending") {
        params.append("status", "pending")
      } else if (activeMenu === "approved") {
        params.append("status", "approved")
      } else if (activeMenu === "deleted") {
        params.append("status", "deleted")
      }

      const headers = getInstructorScopeHeaders()
      const url = `/api/groups/export${params.toString() ? `?${params.toString()}` : ""}`
      const response = await instructorApiFetch(url, { headers })

      if (!response.ok) {
        throw new Error("Failed to export groups")
      }

      // Download PDF
      const blob = await response.blob()
      const url_blob = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url_blob
      a.download = `groups-report-${selectedSession || "all"}-${Date.now()}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url_blob)
      document.body.removeChild(a)

      toast({
        title: "PDF Exported",
        description: "Groups report has been downloaded successfully.",
      })
    } catch (error: unknown) {
      console.error("Failed to export PDF:", error)
      toast({
        title: "Export Failed",
        description: error instanceof Error ? error.message : "Failed to export groups to PDF. Please try again.",
        variant: "destructive",
      })
    }
  }

  const getStatusBadge = (status: string, deleted_at?: string | null) => {
    if (deleted_at) {
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[var(--sidebar-accent)]/60 text-[var(--cc-text-muted)]">
          <Archive className="h-3 w-3" aria-hidden />
          Deleted
        </span>
      )
    }

    switch (status) {
      case "approved":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[var(--cc-sem-success)]/15 text-[var(--cc-sem-success)]">
            <CheckCircle className="h-3 w-3" aria-hidden />
            Approved
          </span>
        )
      case "pending":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[var(--cc-sem-warning)]/15 text-[var(--cc-sem-warning)]">
            <Clock className="h-3 w-3" aria-hidden />
            Pending
          </span>
        )
      case "pending_update":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[var(--cc-sem-warning)]/15 text-[var(--cc-sem-warning)]">
            <AlertCircle className="h-3 w-3" aria-hidden />
            Update
          </span>
        )
      case "rejected":
        return (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[var(--cc-sem-danger)]/15 text-[var(--cc-sem-danger)]">
            <XCircle className="h-3 w-3" aria-hidden />
            Rejected
          </span>
        )
      default:
        return null
    }
  }

  const cardActionClass =
    "h-9 w-9 text-[var(--cc-text-muted)] hover:bg-[var(--sidebar-accent)]/60 hover:text-[var(--cc-text)]"

  const filteredGroups = useMemo(() => {
    let filtered = groups.filter((g) =>
      activeMenu === "deleted"
        ? !!g.deleted_at
        : !g.deleted_at &&
          (activeMenu === "all" ||
            g.status === activeMenu ||
            (activeMenu === "pending" && g.status === "pending_update")),
    )
    if (size !== "all")
      filtered = filtered.filter((g) => (size === "single" ? g.member_count === 1 : g.member_count > 1))
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase()
      filtered = filtered.filter(
        (g) =>
          g.name.toLowerCase().includes(query) ||
          g.leader_name.toLowerCase().includes(query) ||
          g.session.toLowerCase().includes(query) ||
          g.members?.some(
            (m) =>
              m.full_name.toLowerCase().includes(query) ||
              String(m.student_id ?? "")
                .toLowerCase()
                .includes(query),
          ),
      )
    }
    return filtered
  }, [groups, searchQuery, activeMenu, size])
  const current = Math.min(page, Math.max(1, Math.ceil(filteredGroups.length / 12)))
  const visible = filteredGroups.slice((current - 1) * 12, current * 12)
  const filtered = !!searchQuery.trim() || size !== "all"
  const renderPendingChanges = (group: Group) => {
    if (!group.pending_changes || group.deleted_at) return null

    const changes = group.pending_changes
    const hasChanges = changes.name || changes.addMembers?.length || changes.removeMembers?.length

    if (!hasChanges) return null

    return (
      <div className="mt-2 rounded-lg border border-[var(--cc-sem-warning)]/25 bg-[var(--cc-sem-warning)]/10 p-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cc-sem-warning)]">
          Pending changes
        </p>
        <ul className={cn("mt-1 space-y-0.5 text-xs", PORTAL_TEXT_MUTED)}>
          {changes.name && (
            <li>
              Name: <span className={cn("font-medium", PORTAL_TEXT)}>{changes.name}</span>
            </li>
          )}
          {changes.addMembers && changes.addMembers.length > 0 && (
            <li>
              +{changes.addMembers.length} member{changes.addMembers.length !== 1 ? "s" : ""}
            </li>
          )}
          {changes.removeMembers && changes.removeMembers.length > 0 && (
            <li>
              −{changes.removeMembers.length} member{changes.removeMembers.length !== 1 ? "s" : ""}
            </li>
          )}
        </ul>
      </div>
    )
  }

  const openGroupDetail = (group: Group) => {
    setSelectedGroup(group)
    setMembersDialogOpen(true)
  }

  const renderGroupActions = (group: Group) => (
    <div className="flex flex-wrap items-center justify-end gap-0.5 sm:flex-nowrap">
      {group.members && group.members.length > 0 && group.status === "approved" && !group.deleted_at ? (
        <Button
          variant="ghost"
          size="icon"
          className={cardActionClass}
          onClick={(event) => {
            event.stopPropagation()
            openGroupDetail(group)
          }}
          title="Manage members"
        >
          <Users className="h-3.5 w-3.5" />
        </Button>
      ) : null}
      {group.deleted_at ? (
        <Button
          variant="ghost"
          size="icon"
          className={cardActionClass}
          onClick={(event) => {
            event.stopPropagation()
            handleRestoreGroup(group.id)
          }}
          title="Restore group"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <>
          {(group.status === "pending" || group.status === "pending_update") && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-[var(--cc-sem-success)] hover:bg-[var(--cc-sem-success)]/10"
                onClick={(event) => {
                  event.stopPropagation()
                  runOnce(() => handleApproveGroup(group.id, group.name))
                }}
                disabled={busy}
                title="Approve"
              >
                <CheckCircle className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-[var(--cc-sem-danger)] hover:bg-[var(--cc-sem-danger)]/10"
                onClick={(event) => {
                  event.stopPropagation()
                  runOnce(() => handleRejectGroup(group.id, group.name))
                }}
                disabled={busy}
                title="Reject"
              >
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-[var(--cc-text-muted)] hover:bg-[var(--cc-sem-danger)]/10 hover:text-[var(--cc-sem-danger)]"
            onClick={(event) => {
              event.stopPropagation()
              handleDeleteGroup(group.id)
            }}
            title="Delete group"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </>
      )}
    </div>
  )

  const renderGroup = (group: Group) => (
    <article
      key={group.id}
      className={cn(
        "flex min-w-0 flex-col rounded-2xl border border-[var(--border)] transition-colors hover:border-[var(--cc-accent)]/45",
        viewMode === "list" && "@[490px]/groups-panel:flex-row @[490px]/groups-panel:items-center",
      )}
    >
      <button
        type="button"
        onClick={() => openGroupDetail(group)}
        className="flex min-w-0 flex-1 flex-col gap-2 rounded-xl p-4 text-left focus-visible:outline-[var(--cc-accent)]"
      >
        <span className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xs text-[var(--cc-text-muted)]">
            <Users size={16} />
            {group.session}
          </span>
          {getStatusBadge(group.status, group.deleted_at)}
        </span>
        <span className="text-base font-semibold [overflow-wrap:anywhere]">{group.name}</span>
        <span className="flex items-center gap-2 text-sm text-[var(--cc-text-muted)] [overflow-wrap:anywhere]">
          <Crown aria-label="Leader" size={15} className="shrink-0 text-[var(--cc-accent)]" />
          {group.leader_name}
        </span>
      </button>
      {renderPendingChanges(group)}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-1 border-t border-[var(--border)] px-3 py-2",
          viewMode === "list" && "@[490px]/groups-panel:border-0",
        )}
      >
        <span className="text-xs font-medium tabular-nums">
          {group.member_count} {group.member_count === 1 ? "member" : "members"}
        </span>
        {renderGroupActions(group)}
      </div>
    </article>
  )
  return (
    <div
      className={
        embedInDashboard
          ? "flex min-h-0 w-full min-w-0 flex-1 flex-col"
          : "w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6"
      }
    >
      {!embedInDashboard && (
        <div className="flex justify-end mb-4">
          <Link href="/instructor/dashboard">
            <Button
              variant="outline"
              className="border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all rounded-xl"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      )}

      <FacultyModuleSplitLayout
        scrollMode={embedInDashboard ? "panel" : "page"}
        splitMode="viewport"
        menuWidthClass="lg:w-48 xl:w-52"
        className={embedInDashboard ? "min-h-0 flex-1" : undefined}
        menu={
          <FacultyModuleSideMenu
            moduleId="groups"
            title="Groups"
            {...facultyInnerMenuProps}
            activeId={activeMenu}
            onSelect={(id) =>
              startTransition(() => {
                setPage(1)
                resetSearch((v) => v + 1)
                setSearchQuery("")
                setSize("all")
                setActiveMenu(id as typeof activeMenu)
              })
            }
            items={[
              { id: "all", label: "All groups", section: "Directory", icon: Users, badge: menuCounts.all },
              { id: "pending", label: "Pending", icon: Clock, badge: menuCounts.pending },
              { id: "approved", label: "Approved", icon: CheckCircle, badge: menuCounts.approved },
              { id: "rejected", label: "Rejected", icon: XCircle, badge: menuCounts.rejected },
              { id: "deleted", label: "Deleted", icon: Archive, badge: menuCounts.deleted, tone: "destructive" },
              { id: "canvas", label: "eCourses", icon: Layers, section: "Course" },
              { id: "setup", label: "Group setup", icon: Settings },
            ]}
          />
        }
      >
        <div
          className={cn(
            "@container/groups-panel flex min-h-0 min-w-0 w-full flex-1 flex-col gap-3",
            !embedInDashboard && "max-w-full",
          )}
        >
          {directory ? (
            <FacultyIntegratedToolbar
              moduleId="groups"
              embedded={embedInDashboard}
              wrapControls
              searchResetToken={activeMenu + reset}
              searchFill
              className="shrink-0 [&>div:first-child>div:first-child]:min-w-[min(100%,16rem)] [&>div:first-child>div:last-child]:flex-wrap [&>div:first-child>div:last-child]:max-w-full"
              search={searchQuery}
              onSearchChange={(v) => {
                setSearchQuery(v)
                setPage(1)
              }}
              searchPlaceholder="Search groups or members…"
              viewMode={viewMode === "card" ? "grid" : "list"}
              onViewModeChange={(mode) => setViewMode(mode === "grid" ? "card" : "list")}
              filters={
                <Select
                  value={size}
                  onValueChange={(v) => {
                    setSize(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Group size" className="h-9 w-auto min-w-28 gap-2 shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All sizes</SelectItem>
                    <SelectItem value="single">One member</SelectItem>
                    <SelectItem value="team">2+ members</SelectItem>
                  </SelectContent>
                </Select>
              }
              trailing={
                <>
                  {pendingToApprove.length > 0 &&
                  !filtered &&
                  (activeMenu === "all" || activeMenu === "pending") ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setReview(pendingToApprove.map((g) => Number(g.id)))}
                      disabled={approvingAll || busy}
                      className={cn(
                        facultyToolbarFilterButtonClass(),
                        chrome.success,
                        "text-white hover:opacity-90",
                      )}
                    >
                      <CheckCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="hidden sm:inline">Approve all</span>
                      <span className="tabular-nums">({pendingToApprove.length})</span>
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Export PDF"
                    title={filtered ? "Clear filters to export" : "Export PDF"}
                    disabled={busy || filtered || !filteredGroups.length}
                    onClick={() => void runOnce(handleExportPDF)}
                    className={facultyToolbarFilterButtonClass()}
                  >
                    <Download className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    <span className="hidden sm:inline">Export</span>
                  </Button>
                  <Button
                    aria-label="Refresh groups"
                    title="Refresh groups"
                    variant="ghost"
                    size="icon"
                    disabled={result.isFetching || busy}
                    onClick={() => void result.refetch()}
                  >
                    <RefreshCw className={cn("size-4", result.isFetching && "animate-spin")} />
                  </Button>
                </>
              }
              meta={
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--cc-text-muted)]">
                  <span role="status">
                    {filteredGroups.length} {filteredGroups.length === 1 ? "group" : "groups"} ·{" "}
                    {selectedSession === "all" ? "Current offering" : selectedSession}
                  </span>
                  {filtered && (
                    <button
                      className="font-medium underline"
                      onClick={() => {
                        resetSearch((v) => v + 1)
                        setSearchQuery("")
                        setSize("all")
                        setPage(1)
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              }
            />
          ) : null}
          <div
            data-lecture-pane=""
            key={activeMenu}
            className={cn(
              "space-y-3",
              embedInDashboard && "min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1",
            )}
          >
            {activeMenu === "setup" ? (
              <InstructorGroupSetupPanel />
            ) : activeMenu === "canvas" ? (
              <GroupCanvas />
            ) : !options.enabled ? (
              <p>Select a course to view groups.</p>
            ) : result.isPending ? (
              <ModuleListSkeleton rows={5} />
            ) : (
              <>
                {result.isError && (
                  <div role="alert" className="rounded-xl border p-4 text-sm">
                    Could not refresh groups. {result.data ? "Showing the last loaded list." : ""}{" "}
                    <Button variant="outline" onClick={() => void result.refetch()}>
                      Retry
                    </Button>
                  </div>
                )}
                {visible.length ? (
                  <>
                    <div
                      className={
                        viewMode === "card"
                          ? "grid min-w-0 grid-cols-1 gap-3 @[510px]/groups-panel:grid-cols-2 @[820px]/groups-panel:grid-cols-3"
                          : "space-y-2"
                      }
                    >
                      {visible.map(renderGroup)}
                    </div>
                    <LecturePagination
                      label="Group"
                      count={filteredGroups.length}
                      size={12}
                      page={current}
                      change={setPage}
                    />
                  </>
                ) : !result.isError ? (
                  <div className="rounded-2xl border border-dashed px-4 py-12 text-center text-sm text-[var(--cc-text-muted)]">
                    <Users className="mx-auto mb-3 size-6" />
                    {filtered
                      ? "No groups match these filters."
                      : activeMenu === "all"
                        ? "Student groups will appear here."
                        : "No " + activeMenu + " groups."}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </FacultyModuleSplitLayout>

      <AlertDialog
        open={review.length > 0}
        onOpenChange={(open) => {
          if (!open) setReview([])
        }}
      >
        <AlertDialogContent className="rounded-2xl border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className={cn("rounded-lg p-2", chrome.p.softBg)}>
                <CheckCircle className={cn("h-5 w-5", chrome.p.iconText)} />
              </div>
              <AlertDialogTitle className="text-xl font-semibold text-slate-800 dark:text-slate-100">
                Approve all pending groups
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-slate-600 dark:text-slate-400">
              Approve {review.length} pending group{review.length === 1 ? "" : "s"}
              {selectedSession !== "all" ? ` in ${selectedSession}` : " in this offering"}? Students can then
              create projects.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 dark:text-slate-200 rounded-xl">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void runOnce(() => handleApproveAll())
              }}
              disabled={approvingAll || busy}
              className={cn("rounded-xl", chrome.success)}
            >
              {approvingAll ? "Approving…" : `Approve ${review.length}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Group Dialog */}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-2xl border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="rounded-lg bg-red-500/10 p-2">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <AlertDialogTitle className="text-xl font-semibold text-slate-800 dark:text-slate-100">
                Delete Group
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-slate-600 dark:text-slate-400">
              Are you sure you want to delete “{selectedGroup?.name}”? This will move it to deleted items. You can
              restore it later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 dark:text-slate-200 rounded-xl">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => void runOnce(confirmDeleteGroup)}
              className="rounded-xl bg-red-600 text-white hover:bg-red-700"
            >
              Delete Group
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Restore Group Dialog */}
      <AlertDialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
        <AlertDialogContent className="rounded-2xl border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-950/40 dark:to-indigo-950/30">
                <RotateCcw className="h-5 w-5 text-blue-600" />
              </div>
              <AlertDialogTitle className="text-xl font-semibold text-slate-800 dark:text-slate-100">
                Restore Group
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-slate-600 dark:text-slate-400">
              Are you sure you want to restore “{selectedGroup?.name}”? It will be moved back to active groups.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 dark:text-slate-200 rounded-xl">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => void runOnce(confirmRestoreGroup)}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg shadow-blue-500/25 rounded-xl"
            >
              Restore Group
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Group detail / members */}
      <Dialog open={membersDialogOpen} onOpenChange={setMembersDialogOpen}>
        <DialogContent className="max-h-[min(90dvh,640px)] w-[calc(100vw-2rem)] max-w-md overflow-y-auto sm:w-full">
          <DialogHeader>
            <DialogTitle>{selectedGroup?.name}</DialogTitle>
            <DialogDescription>
              {selectedGroup
                ? `${selectedGroup.session} · ${selectedGroup.leader_name} · ${selectedGroup.member_count} member${selectedGroup.member_count !== 1 ? "s" : ""}`
                : null}
            </DialogDescription>
          </DialogHeader>
          {selectedGroup ? (
            <div className="flex flex-wrap items-center gap-2">
              {getStatusBadge(selectedGroup.status, selectedGroup.deleted_at)}
            </div>
          ) : null}
          {selectedGroup?.status === "approved" && !selectedGroup.deleted_at ? (
            <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>Remove members from this approved group.</p>
          ) : null}
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {selectedGroup?.members?.length ? (
              selectedGroup.members.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--sidebar-accent)]/40"
                >
                  <div className="min-w-0">
                    <p className={cn("truncate text-sm", PORTAL_TEXT)}>
                      {member.id === selectedGroup.created_by ? (
                        <span className="inline-flex items-center gap-1">
                          <Crown className="h-3.5 w-3.5 text-[var(--cc-sem-warning)]" aria-hidden />
                          {member.full_name}
                        </span>
                      ) : (
                        member.full_name
                      )}
                    </p>
                    <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{member.student_id}</p>
                  </div>
                  {selectedGroup.status === "approved" &&
                  !selectedGroup.deleted_at &&
                  member.id !== selectedGroup.created_by ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0 text-[var(--cc-sem-danger)] hover:bg-[var(--cc-sem-danger)]/10"
                      onClick={() => {
                        if (!selectedGroup) return
                        handleRemoveMember(selectedGroup.id, member.id, member.full_name)
                        setMembersDialogOpen(false)
                      }}
                      title={`Remove ${member.full_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </li>
              ))
            ) : (
              <li className={cn("rounded-lg px-2 py-6 text-center text-sm", PORTAL_TEXT_MUTED)}>
                No members listed.
              </li>
            )}
          </ul>
        </DialogContent>
      </Dialog>

      {/* Remove Member Dialog */}
      <AlertDialog open={removeMemberDialogOpen} onOpenChange={setRemoveMemberDialogOpen}>
        <AlertDialogContent className="rounded-2xl border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="rounded-lg bg-red-500/10 p-2">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <AlertDialogTitle className="text-xl font-semibold text-slate-800 dark:text-slate-100">
                Remove Member
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-slate-600 dark:text-slate-400">
              Are you sure you want to remove {selectedMember?.name} from this group?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 dark:text-slate-200 rounded-xl">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => void runOnce(confirmRemoveMember)}
              className="rounded-xl bg-red-600 text-white hover:bg-red-700"
            >
              Remove Member
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
