"use client"

import { studentApiFetch } from "@/lib/auth"
import dynamic from "next/dynamic"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"
import { openDesktopUrl } from "@/lib/desktop-open-url"
import { Separator } from "@/components/ui/separator"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Plus,
  Edit,
  Trash2,
  AlertTriangle,
  BookOpen,
  FileText,
  MessageSquare,
  Loader2,
  Eye,
  Star,
  TrendingUp,
  ThumbsUp,
  Upload,
  ExternalLink,
  X,
  Presentation,
  Users,
  ArrowLeft,
} from "lucide-react"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
const AdminSlidesManagement = dynamic(
  () => import("@/components/admin-slides-management").then((m) => m.AdminSlidesManagement),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const LectureDeckFormSection = dynamic(
  () => import("@/components/lecture-deck-form-section").then((m) => m.LectureDeckFormSection),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
import {
  LECTURE_DIALOG_BODY,
  LECTURE_DIALOG_BODY_FIT,
  LECTURE_DIALOG_FOOTER,
  LECTURE_DIALOG_FOOTER_INSET,
  LECTURE_DIALOG_HEADER,
  LECTURE_DIALOG_SHELL,
  LECTURE_DIALOG_SHELL_COMPACT,
  LECTURE_DIALOG_SHELL_DECK_PREVIEW,
} from "@/components/lecture-modal-shell"
const LectureStatisticsTab = dynamic(
  () => import("@/components/lecture-statistics-tab").then((m) => m.LectureStatisticsTab),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const LectureSamplePracticeEditor = dynamic(
  () => import("@/components/lecture-sample-practice-editor").then((m) => m.LectureSamplePracticeEditor),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const LectureWorkspacePanel = dynamic(
  () => import("@/components/lecture-workspace-panel").then((m) => m.LectureWorkspacePanel),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)

import { formatLectureIndexLabel } from "@/lib/lecture-index-label"
import Link from "next/link"

import { useAppConfirm } from "@/components/providers/app-confirm-provider"
const LecturePdfViewer = dynamic(() => import("@/components/lecture-pdf-viewer").then((m) => m.LecturePdfViewer), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[280px] items-center justify-center text-slate-500">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  ),
})
import { useSessionCatalog } from "@/components/session-catalog-provider"
import {
  buildInstructorApiHeaders,
  usesInstructorScopedCourseApi,
  instructorApiFetch,
} from "@/lib/instructor-api-headers"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import { instructorLecturePreviewPath } from "@/lib/instructor-lecture-preview-path"
import {
  createAllSessionAccess,
  sessionAccessFromStoredArray,
  storedArrayFromSessionAccess,
  type SessionAccessState,
} from "@/lib/instructor-section-presets"
import { getFacultyModuleTheme } from "@/lib/faculty-module-themes"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"

import { cn } from "@/lib/utils"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
const InstructorModuleStudentActivityView = dynamic(
  () =>
    import("@/components/instructor/module-activity/InstructorModuleStudentActivityView").then(
      (m) => m.InstructorModuleStudentActivityView,
    ),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
import { LectureLibrary, DeletedLectures } from "@/components/instructor/lectures/lecture-library"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { finishLectureCreation, lectureOptions, type Lecture } from "@/lib/data/faculty-lectures"
import { useClientScope } from "@/lib/data/scope"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { readJson } from "@/lib/data/fetch-json"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { Layers } from "lucide-react"
const LectureCanvas = dynamic(
  () => import("@/components/instructor/lectures/lecture-canvas").then((m) => m.LectureCanvas),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const LectureCreatePanel = dynamic(
  () => import("@/components/instructor/lectures/lecture-create-panel").then((m) => m.LectureCreatePanel),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)
const LectureDetailPanel = dynamic(
  () => import("@/components/instructor/lectures/lecture-detail-panel").then((m) => m.LectureDetailPanel),
  { loading: () => <ModuleListSkeleton rows={3} /> },
)

interface Comment {
  student_name?: string
  id: number
  lecture_id: number
  student_id: number
  comment: string
  created_at: string
  first_name: string
  last_name: string
  email: string
  likes: number
}

interface Material {
  id: number
  lecture_id: number
  file_url: string
  title: string
  file_type: string
  view_count: number
  uploaded_at: string
}

interface EngagementData {
  topMaterial: Material | null
  topComment: Comment | null
  stats: {
    total_views: number
    total_comments: number
    total_bookmarks: number
  }
}

function LecturesTabPanel({
  embedInDashboard,
  children,
  hidden = false,
  scroll = false,
}: {
  embedInDashboard: boolean
  children: ReactNode
  hidden?: boolean
  scroll?: boolean
}) {
  if (!embedInDashboard) return <div hidden={hidden}>{children}</div>
  return (
    <div
      data-lecture-pane
      className={cn(
        hidden ? "hidden" : "flex min-h-0 flex-1 flex-col",
        scroll && "overflow-y-auto overscroll-contain pr-1 sm:pr-2",
      )}
    >
      {children}
    </div>
  )
}

export function LecturesManagement(props: { embedInDashboard?: boolean } = {}) {
  useClientScope()
  const { courseScopeVersion } = useInstructorDashboardV2()
  return <LibraryWorkspace {...props} key={JSON.stringify([courseScopeVersion, ...lectureOptions().queryKey])} />
}
const emptyRows: Lecture[] = []
function LibraryWorkspace({ embedInDashboard }: { embedInDashboard?: boolean } = {}) {
  const facultyTheme = getFacultyModuleTheme("lectures")
  const fp = facultyTheme.page
  const chrome = facultyEmbedChrome("lectures")

  const router = useRouter()

  const searchParams = useSearchParams()
  const { toast } = useToast()
  const { confirm } = useAppConfirm()
  const { basePath, setPageBreadcrumbTail } = useInstructorDashboardV2()
  const { codes, accessRows, selectOptions, defaultCode } = useSessionCatalog()
  const client = useQueryClient()
  const options = lectureOptions()
  const library = useQuery(options)
  const lectures = library.data ?? emptyRows
  const scope = options.queryKey.slice(0, -1)
  const storageKey = JSON.stringify(["lecture-templates", ...scope.slice(0, 4), ...scope.slice(5)])
  const faculty = usesInstructorScopedCourseApi()
  const fetchLectures = async () => {
    await client.invalidateQueries({ queryKey: scope })
  }
  const scopeCourseCode = useMemo(() => {
    if (typeof window === "undefined") return null
    try {
      const raw = localStorage.getItem("instructorSession")
      if (!raw) return null
      const s = JSON.parse(raw) as {
        selectedCatalogCourseCode?: string | null
        selectedCourseCode?: string | null
      }
      return s.selectedCatalogCourseCode ?? s.selectedCourseCode ?? null
    } catch {
      return null
    }
  }, [])
  const labelForIndex = (n: number, title?: string) =>
    formatLectureIndexLabel(n, { courseCode: scopeCourseCode, title: title ?? lectures[0]?.title })

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [lectureToDelete, setLectureToDelete] = useState<Lecture | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [lectureToEdit, setLectureToEdit] = useState<Lecture | null>(null)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [commentsDialogOpen, setCommentsDialogOpen] = useState(false)
  const [selectedLecture, setSelectedLecture] = useState<Lecture | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [loadingComments, setLoadingComments] = useState(false)

  const [materials, setMaterials] = useState<Record<number, Material[]>>({})
  const [engagement, setEngagement] = useState<Record<number, EngagementData>>({})
  const [materialsDialogOpen, setMaterialsDialogOpen] = useState(false)
  const [newMaterial, setNewMaterial] = useState({ title: "", fileUrl: "", fileType: "pdf" })
  const [uploadingMaterial, setUploadingMaterial] = useState(false)
  const [slidesDialogOpen, setSlidesDialogOpen] = useState(false)
  const [selectedLectureForSlides, setSelectedLectureForSlides] = useState<Lecture | null>(null)
  const [documentDialogOpen, setDocumentDialogOpen] = useState(false)
  const [lectureForDocument, setLectureForDocument] = useState<Lecture | null>(null)
  const [documentUploading, setDocumentUploading] = useState(false)
  const [samplePracticeOpen, setSamplePracticeOpen] = useState(false)
  const [lectureForSamplePractice, setLectureForSamplePractice] = useState<Lecture | null>(null)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [lectureForWorkspace, setLectureForWorkspace] = useState<Lecture | null>(null)
  /** Create-tab: new lecture + PDF/PPT upload (instructor only; matches row-level deck API) */
  const [deckQuickForm, setDeckQuickForm] = useState({
    week: "",
    title: "",
    description: "",
    published: false,
    allowDownload: false,
  })
  const [deckQuickFile, setDeckQuickFile] = useState<File | null>(null)
  const [deckQuickUploading, setDeckQuickUploading] = useState(false)
  const [deckQuickFileInputKey, setDeckQuickFileInputKey] = useState(0)

  // Active tab for side menu
  const [materialPage, setMaterialPage] = useState(1)
  const [commentPage, setCommentPage] = useState(1)
  const [activeTab, setActiveTab] = useState<string>("lectures")
  const [openedLecture, setOpenedLecture] = useState<Lecture | null>(null)
  const [creating, setCreating] = useState(false)
  const [formData, setFormData] = useState({
    week: "",
    title: "",
    session: "",
    description: "",
  })

  const [formDeckFile, setFormDeckFile] = useState<File | null>(null)
  const [formDeckInputKey, setFormDeckInputKey] = useState(0)
  const [formDeckAllowDownload, setFormDeckAllowDownload] = useState(false)
  const [formDeckPublished, setFormDeckPublished] = useState(true)
  const [formSaving, setFormSaving] = useState(false)

  const [sessionAccess, setSessionAccess] = useState<SessionAccessState>({ all: true })

  useEffect(() => {
    if (codes.length === 0) return
    setSessionAccess(createAllSessionAccess(codes, true))
  }, [codes])

  useEffect(() => {
    if (!defaultCode) return
    setFormData((fd) => (fd.session ? fd : { ...fd, session: defaultCode }))
  }, [defaultCode])

  const openLecturePreview = (lecture: Lecture) => {
    const path = usesInstructorScopedCourseApi()
      ? window.location.pathname.startsWith("/faculty/dashboard")
        ? `/faculty/dashboard/content/lectures/${lecture.id}`
        : instructorLecturePreviewPath(lecture.id)
      : `/student/dashboard-v2/lectures/${lecture.week}?lectureId=${lecture.id}`
    // Stay in the same desktop window — never spawn a popup BrowserWindow.
    router.push(path)
  }

  const getApiBasePath = () => {
    return usesInstructorScopedCourseApi() ? "/api/instructor" : "/api"
  }

  const getAuthHeaders = (): Record<string, string> => {
    if (JSON.stringify(lectureOptions().queryKey) !== JSON.stringify(options.queryKey))
      throw Error("The selected course changed. Reopen this tool.")
    if (!usesInstructorScopedCourseApi()) return {}
    const h = buildInstructorApiHeaders()
    const raw = localStorage.getItem("instructorSession")
    if (raw) h.authorization = raw
    return h
  }

  const lecturesListPath = embedInDashboard ? `${basePath}/content/lectures` : null

  const syncLectureRoute = (opts: { view?: "new"; lectureId?: number | null }) => {
    if (!lecturesListPath) return
    if (!opts.view && !opts.lectureId && !searchParams.has("view") && !searchParams.has("lecture")) return
    if (opts.view === "new") {
      router.replace(`${lecturesListPath}?view=new`, { scroll: false })
      return
    }
    if (opts.lectureId) {
      router.replace(`${lecturesListPath}?lecture=${opts.lectureId}`, { scroll: false })
      return
    }
    router.replace(lecturesListPath, { scroll: false })
  }

  const showLectureList = () => {
    setCreating(false)
    setOpenedLecture(null)
    syncLectureRoute({})
  }

  const showNewLecture = () => {
    setActiveTab("lectures")
    setOpenedLecture(null)
    setCreating(true)
    syncLectureRoute({ view: "new" })
  }

  const showLectureDetail = (lecture: Lecture) => {
    setActiveTab("lectures")
    setCreating(false)
    setOpenedLecture(lecture)
    syncLectureRoute({ lectureId: lecture.id })
  }

  useEffect(() => {
    if (!embedInDashboard || !lecturesListPath) return
    const view = searchParams.get("view")
    const lectureParam = searchParams.get("lecture")
    if (view === "new") {
      setCreating(true)
      setOpenedLecture(null)
      return
    }
    if (lectureParam) {
      const id = Number.parseInt(lectureParam, 10)
      if (Number.isFinite(id)) {
        const found = lectures.find((l) => l.id === id)
        if (found) {
          setOpenedLecture(found)
          setCreating(false)
        }
      }
      return
    }
    setCreating(false)
    setOpenedLecture(null)
  }, [searchParams, lectures, embedInDashboard, lecturesListPath])

  useEffect(() => {
    if (!embedInDashboard) return
    if (creating) setPageBreadcrumbTail("New lecture")
    else if (openedLecture) setPageBreadcrumbTail(openedLecture.title)
    else setPageBreadcrumbTail(null)
    return () => setPageBreadcrumbTail(null)
  }, [creating, openedLecture, embedInDashboard, setPageBreadcrumbTail])

  useEffect(() => {
    const closeNested = () => {
      setCreating(false)
      setOpenedLecture(null)
    }
    window.addEventListener("instructor-breadcrumb-module-home", closeNested)
    return () => window.removeEventListener("instructor-breadcrumb-module-home", closeNested)
  }, [])

  const handleJsonLectureUpload = async () => {
    const jsonInput = document.getElementById("json-file") as HTMLInputElement
    const imagesInput = document.getElementById("image-files") as HTMLInputElement

    const jsonFile = jsonInput?.files?.[0]
    if (!jsonFile) {
      toast({
        title: "JSON file required",
        description: "Please select a JSON file to upload",
        variant: "destructive",
      })
      return
    }

    try {
      const formData = new FormData()
      formData.append("json", jsonFile)

      if (imagesInput?.files) {
        Array.from(imagesInput.files).forEach((file) => {
          formData.append("images", file)
        })
      }

      const jsonText = await jsonFile.text()
      const jsonData = JSON.parse(jsonText)
      formData.append("title", jsonData.title || "Untitled Lecture")

      const response = await fetch(`${getApiBasePath()}/lectures/upload`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData,
      })

      const result = await response.json()

      if (response.ok) {
        toast({
          title: "Lecture uploaded successfully!",
          description: `Created "${result.lecture.title}" with ${result.uploadedImages} images`,
        })
        jsonInput.value = ""
        if (imagesInput) imagesInput.value = ""
        fetchLectures()
        showLectureList()
      } else {
        throw new Error(result.error || "Upload failed")
      }
    } catch (error) {
      console.error("Upload error:", error)
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Please check your JSON format",
        variant: "destructive",
      })
    }
  }

  useEffect(() => {
    // Check for both admin and instructor authentication
    const adminId = sessionStorage.getItem("adminId")
    const instructorId = localStorage.getItem("instructorId")

    if (!adminId && !instructorId) {
      const path = window.location.pathname
      if (path.startsWith("/faculty")) {
        router.push("/faculty/login")
      } else if (path.includes("/instructor")) {
        router.push("/instructor/login")
      } else {
        router.push("/admin/login")
      }
      return
    }
  }, [router])
  const [commentsError, setCommentsError] = useState(false)
  const fetchComments = async (lectureId: number) => {
    setLoadingComments(true)
    setComments([])
    setCommentsError(false)
    try {
      const result = await client.fetchQuery({
        queryKey: [...scope, "comments", lectureId],
        staleTime: 30000,
        gcTime: 180000,
        retry: false,
        queryFn: async () =>
          readJson<{ comments: Comment[] }>(
            faculty
              ? await instructorApiFetch("/api/instructor/lectures/library?view=comments&id=" + lectureId, {
                  headers: getAuthHeaders(),
                })
              : await studentApiFetch("/api/lectures/comments?lecture_id=" + lectureId),
          ),
      })
      setComments(result.comments || [])
    } catch {
      setCommentsError(true)
    } finally {
      setLoadingComments(false)
    }
  }
  const [materialsError, setMaterialsError] = useState(false)
  const [materialsBusy, setMaterialsBusy] = useState(false)
  const fetchMaterials = async (lectureId: number, force = true) => {
    setMaterialsBusy(true)
    setMaterialsError(false)
    try {
      const result = await client.fetchQuery({
        queryKey: [...scope, "materials", lectureId],
        staleTime: force ? 0 : 45000,
        gcTime: 300000,
        retry: false,
        queryFn: async () => {
          if (faculty)
            return readJson<{ materials: Material[]; stats: EngagementData["stats"] }>(
              await instructorApiFetch("/api/instructor/lectures/library?view=materials&id=" + lectureId, {
                headers: getAuthHeaders(),
              }),
            )
          const [files, stats] = await Promise.all([
            studentApiFetch("/api/lectures/materials?lectureId=" + lectureId),
            studentApiFetch("/api/lectures/engagement?lectureId=" + lectureId),
          ])
          return {
            materials: await readJson<Material[]>(files),
            stats: (await readJson<EngagementData>(stats)).stats,
          }
        },
      })
      setMaterials((prev) => ({ ...prev, [lectureId]: result.materials }))
      setEngagement((prev) => ({
        ...prev,
        [lectureId]: { stats: result.stats, topMaterial: null, topComment: null },
      }))
    } catch {
      setMaterialsError(true)
    } finally {
      setMaterialsBusy(false)
    }
  }
  const changeMaterial = (action: string, id: number, materialId?: number) =>
    instructorApiFetch("/api/instructor/lectures/library", {
      method: "POST",
      headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ action, id, materialId, ...(action === "add" ? newMaterial : {}) }),
    })
  const handleAddMaterial = async () => {
    if (!selectedLecture || !newMaterial.title || !newMaterial.fileUrl) {
      toast({ title: "Error", description: "Please fill all fields", variant: "destructive" })
      return
    }

    setUploadingMaterial(true)
    try {
      const response = faculty
        ? await changeMaterial("add", selectedLecture.id)
        : await studentApiFetch("/api/lectures/materials", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lectureId: selectedLecture.id,
              fileUrl: newMaterial.fileUrl,
              title: newMaterial.title,
              fileType: newMaterial.fileType,
            }),
          })

      if (response.ok) {
        toast({ title: "Success", description: "Material added successfully" })
        setNewMaterial({ title: "", fileUrl: "", fileType: "pdf" })
        await fetchMaterials(selectedLecture.id)
      } else {
        const data = await response.json()
        toast({ title: "Error", description: data.error || "Failed to add material", variant: "destructive" })
      }
    } catch (error) {
      console.error("Failed to add material:", error)
      toast({ title: "Error", description: "Failed to add material", variant: "destructive" })
    } finally {
      setUploadingMaterial(false)
    }
  }

  const handleDeleteMaterial = async (materialId: number, lectureId: number) => {
    try {
      if (
        !(await confirm({
          title: "Delete this material?",
          description: "This affects the selected lecture.",
          variant: "destructive",
        }))
      )
        return
      const response = faculty
        ? await changeMaterial("remove", lectureId, materialId)
        : await studentApiFetch(`/api/lectures/materials/${materialId}`, { method: "DELETE" })
      if (response.ok) {
        toast({ title: "Material deleted" })
        await fetchMaterials(lectureId)
      } else {
        const data = await response.json()
        toast({ title: "Error", description: data.error || "Failed to delete material", variant: "destructive" })
      }
    } catch (error) {
      console.error("Failed to delete material:", error)
      toast({ title: "Error", description: "Failed to delete material", variant: "destructive" })
    }
  }

  const handleResetViews = async (materialId: number, lectureId: number) => {
    try {
      if (
        !(await confirm({
          title: "Reset this material’s view count?",
          description: "This affects the selected lecture.",
          variant: "destructive",
        }))
      )
        return
      const response = faculty
        ? await changeMaterial("reset", lectureId, materialId)
        : await studentApiFetch(`/api/lectures/materials/${materialId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "reset-views" }),
          })
      if (response.ok) {
        toast({ title: "View count reset" })
        await fetchMaterials(lectureId)
      } else {
        const data = await response.json()
        toast({ title: "Error", description: data.error || "Failed to reset views", variant: "destructive" })
      }
    } catch (error) {
      console.error("Failed to reset views:", error)
      toast({ title: "Error", description: "Failed to reset views", variant: "destructive" })
    }
  }

  const openMaterialsDialog = async (lecture: Lecture) => {
    setMaterialPage(1)
    setSelectedLecture(lecture)
    setMaterialsDialogOpen(true)
    await fetchMaterials(lecture.id, false)
  }

  const openSlidesDialog = (lecture: Lecture) => {
    setSelectedLectureForSlides(lecture)
    setSlidesDialogOpen(true)
  }

  const openSamplePracticeDialog = (lecture: Lecture) => {
    setLectureForSamplePractice(lecture)
    setSamplePracticeOpen(true)
  }

  const openWorkspaceDialog = (lecture: Lecture) => {
    setLectureForWorkspace(lecture)
    setWorkspaceOpen(true)
  }

  const openDocumentDialog = (lecture: Lecture) => {
    setLectureForDocument(lecture)
    setDocumentDialogOpen(true)
  }

  const patchDeckLecture = async (lecture: Lecture, body: Record<string, boolean>) => {
    try {
      const response = await fetch(`${getApiBasePath()}/lectures/${lecture.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(body),
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Update failed")
      }
      toast({ title: "Saved" })
      await fetchLectures()
    } catch (e) {
      toast({
        title: "Update failed",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      })
    }
  }

  const uploadDeckToLecture = async (lectureId: number, file: File) => {
    const fd = new FormData()
    fd.append("file", file)
    const response = await instructorApiFetch(`/api/instructor/lectures/${lectureId}/document`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: fd,
    })
    const data = (await response.json()) as { error?: string; details?: string }
    if (!response.ok) {
      throw new Error(typeof data.details === "string" ? data.details : data.error || "Upload failed")
    }
  }

  const uploadLectureDocument = async (file: File | undefined) => {
    if (!file || !lectureForDocument) return
    setDocumentUploading(true)
    try {
      await uploadDeckToLecture(lectureForDocument.id, file)
      toast({
        title: "Slide deck uploaded",
        description: "Students see the PDF viewer when a deck is attached.",
      })
      await fetchLectures()
    } catch (e) {
      toast({
        title: "Upload failed",
        description: e instanceof Error ? e.message : "Could not upload file",
        variant: "destructive",
      })
    } finally {
      setDocumentUploading(false)
    }
  }

  const deleteLectureDocument = async () => {
    if (!lectureForDocument) return
    const ok = await confirm({
      title: "Remove uploaded slide deck?",
      description: "Interactive HTML slides are not deleted.",
      confirmLabel: "Remove",
      cancelLabel: "Cancel",
      variant: "destructive",
    })
    if (!ok) return
    setDocumentUploading(true)
    try {
      const response = await instructorApiFetch(`/api/instructor/lectures/${lectureForDocument.id}/document`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to remove deck")
      }
      toast({ title: "Slide deck removed" })
      await fetchLectures()
    } catch (e) {
      toast({
        title: "Could not remove deck",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      })
    } finally {
      setDocumentUploading(false)
    }
  }

  const handleCreateLecture = async () => {
    if (formSaving) return
    setFormSaving(true)
    try {
      const sessionAccessArray = storedArrayFromSessionAccess(sessionAccess, codes)
      const weekNum = Number.parseInt(formData.week, 10)
      const payload = usesInstructorScopedCourseApi()
        ? {
            title: formData.title.trim(),
            week: weekNum,
            description: formData.description ?? "",
            objectives: [] as string[],
            slides: [] as unknown[],
            session_access: sessionAccessArray,
            is_published: formDeckFile ? false : formDeckPublished,
          }
        : {
            week: weekNum,
            title: formData.title.trim(),
            session: formData.session || null,
            description: formData.description ?? "",
            session_access: sessionAccessArray?.length ? sessionAccessArray : null,
            is_published: formDeckPublished,
          }

      const response = await fetch(`${getApiBasePath()}/lectures`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (!response.ok) {
        toast({
          title: "Failed to create lecture",
          description: data.error || "An error occurred.",
          variant: "destructive",
        })
        return
      }

      const newId = data.lecture?.id as number | undefined
      const warning =
        faculty && newId
          ? await finishLectureCreation(
              newId,
              formDeckFile,
              formDeckPublished,
              formDeckAllowDownload,
              uploadDeckToLecture,
              getAuthHeaders,
            )
          : null
      toast(
        warning
          ? { title: "Lecture saved · check setup", description: warning, variant: "destructive" }
          : {
              title: "Lecture created",
              description: formDeckFile
                ? "Lecture saved and slide deck uploaded."
                : "The lecture has been added successfully.",
            },
      )
      setCreateDialogOpen(false)
      resetForm()
      showLectureList()
      fetchLectures()
    } catch (error) {
      console.error("Failed to create lecture:", error)
      toast({
        title: "Failed to create lecture",
        description: error instanceof Error ? error.message : "An error occurred. Please try again.",
        variant: "destructive",
      })
    } finally {
      setFormSaving(false)
    }
  }

  const handleCreateLectureWithDeck = async () => {
    if (!usesInstructorScopedCourseApi()) {
      toast({
        title: "Not available",
        description: "Slide deck upload is available from the instructor dashboard.",
        variant: "destructive",
      })
      return
    }
    const weekNum = Number.parseInt(deckQuickForm.week, 10)
    if (
      !deckQuickForm.week ||
      !Number.isSafeInteger(Number(deckQuickForm.week)) ||
      weekNum < 0 ||
      (!sessionAccess.all && !codes.some((code) => sessionAccess[code])) ||
      !deckQuickForm.title.trim() ||
      !deckQuickFile
    ) {
      toast({
        title: "Missing fields",
        description: "Week, title, and a PDF or PowerPoint file are required.",
        variant: "destructive",
      })
      return
    }

    if (deckQuickUploading) return
    setDeckQuickUploading(true)
    try {
      const sessionAccessArray = storedArrayFromSessionAccess(sessionAccess, codes)
      const createRes = await fetch(`${getApiBasePath()}/lectures`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          title: deckQuickForm.title.trim(),
          week: weekNum,
          description: deckQuickForm.description.trim() || "",
          objectives: [],
          slides: [],
          session_access: sessionAccessArray,
          is_published: false,
        }),
      })
      const createData = await createRes.json()
      if (!createRes.ok) {
        throw new Error(createData.error || "Failed to create lecture")
      }
      const newId = createData.lecture?.id as number | undefined
      if (!newId) throw new Error("No lecture id returned")

      const warning = await finishLectureCreation(
        newId,
        deckQuickFile,
        deckQuickForm.published,
        deckQuickForm.allowDownload,
        uploadDeckToLecture,
        getAuthHeaders,
      )
      toast(
        warning
          ? { title: "Lecture saved · check setup", description: warning, variant: "destructive" }
          : { title: "Lecture created", description: "Your slide deck was attached successfully." },
      )
      setDeckQuickForm({
        week: "",
        title: "",
        description: "",
        published: false,
        allowDownload: false,
      })
      setDeckQuickFile(null)
      setDeckQuickFileInputKey((k) => k + 1)
      await fetchLectures()
      showLectureList()
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Could not create lecture with deck",
        description: e instanceof Error ? e.message : "Please try again.",
      })
    } finally {
      setDeckQuickUploading(false)
    }
  }

  const handleUpdateLecture = async () => {
    if (formSaving) return
    if (!lectureToEdit) return

    setFormSaving(true)
    try {
      const sessionAccessArray = storedArrayFromSessionAccess(sessionAccess, codes)
      const weekNum = Number.parseInt(formData.week, 10)

      const patchBody = usesInstructorScopedCourseApi()
        ? {
            title: formData.title.trim(),
            week: weekNum,
            description: formData.description ?? "",
            session_access: sessionAccessArray,
            is_published: formDeckPublished,
            allow_download: formDeckAllowDownload,
          }
        : {
            ...formData,
            week: weekNum,
            session_access: sessionAccessArray,
            is_published: formDeckPublished,
          }

      if (usesInstructorScopedCourseApi() && formDeckFile) {
        await uploadDeckToLecture(lectureToEdit.id, formDeckFile)
      }
      const response = await fetch(`${getApiBasePath()}/lectures/${lectureToEdit.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(patchBody),
      })

      const data = await response.json()

      if (!response.ok) {
        toast({
          title: "Failed to update lecture",
          description: data.error || "An error occurred.",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Lecture updated",
        description: formDeckFile
          ? "Details saved and slide deck updated."
          : "The lecture has been updated successfully.",
      })
      setEditDialogOpen(false)
      setLectureToEdit(null)
      resetForm()
      fetchLectures()
    } catch (error) {
      console.error("Failed to update lecture:", error)
      toast({
        title: "Failed to update lecture",
        description: error instanceof Error ? error.message : "An error occurred. Please try again.",
        variant: "destructive",
      })
    } finally {
      setFormSaving(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!lectureToDelete || deleting) return

    setDeleting(true)

    try {
      const response = await instructorApiFetch(`/api/instructor/lectures?id=${lectureToDelete.id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        showLectureList()
        toast({
          title: "Lecture deleted",
          description: `${lectureToDelete.title} has been removed.`,
        })
        fetchLectures()
      } else {
        toast({
          title: "Failed to delete lecture",
          description: "An error occurred. Please try again.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to delete lecture:", error)
      toast({
        title: "Failed to delete lecture",
        description: "An error occurred. Please try again.",
        variant: "destructive",
      })
    } finally {
      setDeleting(false)
      setDeleteDialogOpen(false)
      if (openedLecture?.id === lectureToDelete?.id) showLectureList()
      setLectureToDelete(null)
    }
  }

  const openEditDialog = (lecture: Lecture) => {
    setLectureToEdit(lecture)
    setFormData({
      week: lecture.week.toString(),
      title: lecture.title,
      session: lecture.session || defaultCode || "",
      description: lecture.description,
    })
    setFormDeckFile(null)
    setFormDeckInputKey((k) => k + 1)
    setFormDeckAllowDownload(Boolean(lecture.allow_download))
    setFormDeckPublished(lecture.is_published !== false)
    setSessionAccess(sessionAccessFromStoredArray(lecture.session_access, codes))
    setEditDialogOpen(true)
  }

  const openCreateDialog = () => {
    setLectureToEdit(null)
    resetForm()
    setCreateDialogOpen(true)
  }

  const openCommentsDialog = async (lecture: Lecture) => {
    setCommentPage(1)
    setSelectedLecture(lecture)
    setCommentsDialogOpen(true)
    await fetchComments(lecture.id)
  }

  const startDraft = (seed: Pick<Lecture, "title" | "week" | "description">) => {
    openCreateDialog()
    setFormData({
      week: String(seed.week),
      title: seed.title,
      description: seed.description ?? "",
      session: defaultCode || "",
    })
    setFormDeckPublished(false)
    const current = buildInstructorApiHeaders()["x-session-code"]
    if (current && codes.includes(current)) setSessionAccess(sessionAccessFromStoredArray([current], codes))
  }
  const resetForm = () => {
    setFormData({
      week: "",
      title: "",
      session: defaultCode || "",
      description: "",
    })
    setFormDeckFile(null)
    setFormDeckInputKey((k) => k + 1)
    setFormDeckAllowDownload(false)
    setFormDeckPublished(false)
    setSessionAccess(codes.length ? createAllSessionAccess(codes, true) : { all: true })
  }

  const documentLectureId = lectureForDocument?.id
  useEffect(() => {
    if (!documentDialogOpen || documentLectureId == null) return
    const fresh = lectures.find((l) => l.id === documentLectureId)
    if (fresh) setLectureForDocument(fresh)
  }, [lectures, documentDialogOpen, documentLectureId])

  const editingLecture =
    lectureToEdit && editDialogOpen ? (lectures.find((l) => l.id === lectureToEdit.id) ?? lectureToEdit) : null

  const activeMaterials = materials[selectedLecture?.id || 0] ?? []
  const currentMaterialPage = Math.min(materialPage, Math.max(1, Math.ceil(activeMaterials.length / 6)))
  if (!options.enabled) return <p>Select a course to manage its lectures.</p>
  if (!library.data)
    return library.isError ? (
      <div role="alert">
        Couldn’t load lectures.{" "}
        <Button variant="outline" onClick={() => void library.refetch()}>
          Retry
        </Button>
      </div>
    ) : (
      <ModuleListSkeleton rows={5} />
    )
  const menuItems = [
    { id: "lectures", section: "Library", label: "All lectures", icon: BookOpen, badge: lectures.length },
    { id: "saved", section: "Library", label: "Saved templates", icon: Star },
    ...(faculty
      ? [
          { id: "canvas", section: "Library", label: "eCourses", icon: Layers },
          { id: "deleted", section: "Library", label: "Deleted lectures", icon: Trash2 },
        ]
      : []),
    {
      id: "issues",
      section: "Engagement",
      label: "Comments",
      icon: MessageSquare,
      badge: lectures.reduce((n, l) => n + (l.comments || 0), 0),
    },
    { id: "stats", section: "Engagement", label: "Lecture analytics", icon: TrendingUp },
    { id: "student-activity", section: "Engagement", label: "Student activity", icon: Users },
  ]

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
          <Link href={usesInstructorScopedCourseApi() ? basePath : "/admin/dashboard"}>
            <Button variant="outline" className="gap-2 rounded-xl border-slate-200 dark:border-white/10">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      )}

      <FacultyModuleSplitLayout
        splitMode="viewport"
        menuWidthClass="lg:w-48 xl:w-52"
        scrollMode={embedInDashboard ? "panel" : "page"}
        className={embedInDashboard ? "min-h-0 flex-1 lg:gap-4" : undefined}
        menu={
          <FacultyModuleSideMenu
            moduleId="lectures"
            {...facultyInnerMenuProps}
            title="Lectures"
            activeId={activeTab}
            onSelect={(id) => {
              showLectureList()
              setActiveTab(id)
            }}
            items={menuItems}
          />
        }
      >
        <div
          className={embedInDashboard ? "flex min-h-0 min-w-0 flex-1 flex-col gap-3" : "min-w-0 flex-1 space-y-6"}
        >
          {library.isError && <p role="alert">Refresh failed. Showing the last loaded lectures.</p>}
          {creating && (
            <button className="flex items-center gap-2 text-sm font-medium" onClick={showLectureList}>
              <ArrowLeft size={16} />
              Back to lectures
            </button>
          )}
          {creating ? (
            <div
              className={
                embedInDashboard ? "min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 sm:pr-2" : undefined
              }
            >
              <LectureCreatePanel
                chrome={chrome}
                fp={fp}
                showDeckUpload={usesInstructorScopedCourseApi()}
                onManualCreate={openCreateDialog}
                deckForm={deckQuickForm}
                setDeckForm={setDeckQuickForm}
                deckFile={deckQuickFile}
                setDeckFile={setDeckQuickFile}
                deckFileInputKey={deckQuickFileInputKey}
                deckUploading={deckQuickUploading}
                onCreateWithDeck={handleCreateLectureWithDeck}
                sessionAccess={sessionAccess}
                setSessionAccess={setSessionAccess}
                accessRows={accessRows}
                codes={codes}
                onJsonUpload={() => void handleJsonLectureUpload()}
              />
            </div>
          ) : null}

          {activeTab === "lectures" && !creating && openedLecture ? (
            <div
              className={
                embedInDashboard ? "min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 sm:pr-2" : undefined
              }
            >
              <LectureDetailPanel
                lecture={openedLecture}
                chrome={chrome}
                onBack={showLectureList}
                onPreview={() => openLecturePreview(openedLecture)}
                onSlideDeck={() => openDocumentDialog(openedLecture)}
                onSlides={() => openSlidesDialog(openedLecture)}
                onWorkspace={() => openWorkspaceDialog(openedLecture)}
                onMaterials={() => openMaterialsDialog(openedLecture)}
                onComments={() => void openCommentsDialog(openedLecture)}
                onEdit={() => openEditDialog(openedLecture)}
                onSamplePractice={() => openSamplePracticeDialog(openedLecture)}
                onDelete={() => {
                  setLectureToDelete(openedLecture)
                  setDeleteDialogOpen(true)
                }}
              />
            </div>
          ) : null}
          {["lectures", "saved", "issues"].includes(activeTab) && (
            <LecturesTabPanel embedInDashboard={!!embedInDashboard} scroll hidden={creating || !!openedLecture}>
              <LectureLibrary
                key={activeTab}
                rows={lectures}
                mode={activeTab}
                open={showLectureDetail}
                create={showNewLecture}
                comments={openCommentsDialog}
                copy={startDraft}
                label={labelForIndex}
                refresh={() => void library.refetch()}
                fetching={library.isFetching}
                sections={accessRows}
                storageKey={storageKey}
              />
            </LecturesTabPanel>
          )}
          {activeTab === "canvas" && (
            <LecturesTabPanel embedInDashboard={!!embedInDashboard} scroll>
              <LectureCanvas rows={lectures} copy={startDraft} />
            </LecturesTabPanel>
          )}
          {activeTab === "deleted" && (
            <LecturesTabPanel embedInDashboard={!!embedInDashboard} scroll>
              <DeletedLectures />
            </LecturesTabPanel>
          )}
          {activeTab === "stats" && (
            <LecturesTabPanel embedInDashboard={Boolean(embedInDashboard)} scroll>
              <LectureStatisticsTab lectureCountFallback={lectures.length} />
            </LecturesTabPanel>
          )}

          {activeTab === "student-activity" && (
            <LecturesTabPanel embedInDashboard={Boolean(embedInDashboard)} scroll>
              <InstructorModuleStudentActivityView module="lectures" moduleId="lectures" />
            </LecturesTabPanel>
          )}
        </div>
      </FacultyModuleSplitLayout>

      <Dialog open={materialsDialogOpen} onOpenChange={setMaterialsDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[88dvh] overflow-y-auto rounded-2xl border-[var(--border)]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Lecture materials
            </DialogTitle>
            <DialogDescription>{selectedLecture?.title}</DialogDescription>
          </DialogHeader>
          {materialsError && selectedLecture && (
            <Button onClick={() => void fetchMaterials(selectedLecture.id)}>Retry materials</Button>
          )}
          {materialsBusy && <p role="status">Loading materials…</p>}

          <div className="grid md:grid-cols-3 gap-6">
            {/* Left Column - Materials Management */}
            <div className="md:col-span-2 space-y-6">
              <div>
                <h4 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <Upload className="h-5 w-5 text-secondary" />
                  Course Materials
                </h4>

                {/* Add Material Form */}
                <Card className="mb-4 border shadow-none border-dashed">
                  <CardContent className="pt-6 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        placeholder="Material title"
                        value={newMaterial.title}
                        onChange={(e) => setNewMaterial({ ...newMaterial, title: e.target.value })}
                      />
                      <Select
                        value={newMaterial.fileType}
                        onValueChange={(value) => setNewMaterial({ ...newMaterial, fileType: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pdf">PDF</SelectItem>
                          <SelectItem value="pptx">PowerPoint</SelectItem>
                          <SelectItem value="video">Video</SelectItem>
                          <SelectItem value="link">Link</SelectItem>
                          <SelectItem value="file">Other File</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      placeholder="File URL"
                      value={newMaterial.fileUrl}
                      onChange={(e) => setNewMaterial({ ...newMaterial, fileUrl: e.target.value })}
                    />
                    <Button
                      onClick={handleAddMaterial}
                      disabled={uploadingMaterial}
                      className="w-full bg-gradient-to-r from-primary to-secondary"
                    >
                      {uploadingMaterial ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4 mr-2" />
                      )}
                      Add Material
                    </Button>
                  </CardContent>
                </Card>

                {/* Materials List */}
                <div className="space-y-2">
                  {materials[selectedLecture?.id || 0]?.length === 0 || !materials[selectedLecture?.id || 0] ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No materials uploaded yet</p>
                    </div>
                  ) : (
                    activeMaterials
                      .slice((currentMaterialPage - 1) * 6, currentMaterialPage * 6)
                      .map((material) => (
                        <Card key={material.id} className="border shadow-none">
                          <CardContent className="pt-4">
                            <div className="flex flex-wrap gap-2 items-center justify-between">
                              <div className="flex min-w-0 basis-48 items-center gap-3 flex-1">
                                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                  <FileText className="h-5 w-5 text-primary" />
                                </div>
                                <div className="flex-1">
                                  <p className="font-medium break-all">{material.title}</p>
                                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                    <span className="flex items-center gap-1">
                                      <Eye className="h-3 w-3" />
                                      {material.view_count} views
                                    </span>
                                    <Badge variant="outline" className="text-xs">
                                      {material.file_type}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={"Open " + material.title}
                                  onClick={() => void openDesktopUrl(material.file_url)}
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleResetViews(material.id, selectedLecture?.id || 0)}
                                >
                                  Reset
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={"Remove " + material.title}
                                  onClick={() => handleDeleteMaterial(material.id, selectedLecture?.id || 0)}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))
                  )}
                </div>
              </div>
              <LecturePagination
                count={materials[selectedLecture?.id || 0]?.length ?? 0}
                size={6}
                page={materialPage}
                change={setMaterialPage}
                label="Material"
              />{" "}
            </div>

            {/* Right Column - Engagement Stats */}
            <div className="space-y-4">
              <h4 className="font-semibold text-lg flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-success" />
                Engagement
              </h4>

              {/* Stats Cards */}
              <Card className="border border-[var(--border)] shadow-none">
                <CardContent className="pt-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Eye className="h-4 w-4" />
                        <span className="text-sm">Total Views</span>
                      </div>
                      <span className="text-2xl font-bold text-primary">
                        {engagement[selectedLecture?.id || 0]?.stats.total_views || 0}
                      </span>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <MessageSquare className="h-4 w-4" />
                        <span className="text-sm">Comments</span>
                      </div>
                      <span className="text-2xl font-bold text-secondary">
                        {engagement[selectedLecture?.id || 0]?.stats.total_comments || 0}
                      </span>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Star className="h-4 w-4" />
                        <span className="text-sm">Bookmarks</span>
                      </div>
                      <span className="text-2xl font-bold text-accent">
                        {engagement[selectedLecture?.id || 0]?.stats.total_bookmarks || 0}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Top Material */}
              {engagement[selectedLecture?.id || 0]?.topMaterial && (
                <Card className="border shadow-none border-secondary/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-secondary" />
                      Most Viewed Material
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="p-3 rounded-lg bg-secondary/10">
                      <p className="font-medium text-sm mb-1">
                        {engagement[selectedLecture?.id || 0]?.topMaterial?.title}
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {engagement[selectedLecture?.id || 0]?.topMaterial?.view_count} views
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Top Comment */}
              {engagement[selectedLecture?.id || 0]?.topComment && (
                <Card className="border shadow-none border-accent/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <ThumbsUp className="h-4 w-4 text-accent" />
                      Top Comment
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="p-3 rounded-lg bg-accent/10">
                      <p className="font-medium text-sm mb-1">
                        {engagement[selectedLecture?.id || 0]?.topComment?.first_name}{" "}
                        {engagement[selectedLecture?.id || 0]?.topComment?.last_name}
                      </p>
                      <p className="text-xs text-muted-foreground line-clamp-3 mb-2">
                        {engagement[selectedLecture?.id || 0]?.topComment?.comment}
                      </p>
                      <div className="flex items-center gap-1 text-accent">
                        <ThumbsUp className="h-3 w-3" />
                        <span className="text-xs font-medium">
                          {engagement[selectedLecture?.id || 0]?.topComment?.likes} likes
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create/Edit Dialog */}
      <Dialog
        open={createDialogOpen || editDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setCreateDialogOpen(false)
            setEditDialogOpen(false)
            setLectureToEdit(null)
            resetForm()
          }
        }}
      >
        <DialogContent className={LECTURE_DIALOG_SHELL}>
          <DialogHeader className={LECTURE_DIALOG_HEADER}>
            <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl pr-0">
              {lectureToEdit ? (
                <>
                  <Edit className={cn("h-5 w-5  shrink-0", fp.iconText)} />
                  Edit lecture
                </>
              ) : (
                <>
                  <Plus className={cn("h-5 w-5  shrink-0", fp.iconText)} />
                  Create new lecture
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed max-w-3xl">
              {lectureToEdit
                ? "Update week details, section access, and slide deck. Changes apply immediately for students in allowed sections."
                : "Add a weekly topic and optionally attach a PDF or PowerPoint slide deck in one step."}
            </DialogDescription>
          </DialogHeader>

          <div className={LECTURE_DIALOG_BODY}>
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:gap-8">
              <div className="xl:col-span-5 space-y-5 min-w-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="week">Lecture / week number</Label>
                    <Input
                      id="week"
                      type="number"
                      min="1"

                      value={formData.week}
                      onChange={(e) => setFormData({ ...formData, week: e.target.value })}
                      placeholder="1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="session">Session label</Label>
                    <Select
                      value={formData.session}
                      onValueChange={(value) => setFormData({ ...formData, session: value })}
                    >
                      <SelectTrigger id="session" className="w-full">
                        <SelectValue placeholder="Select session" />
                      </SelectTrigger>
                      <SelectContent>
                        {selectOptions.map(({ value, label }) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="title">Lecture title</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Introduction to Programming Concepts"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Course intro, syllabus review, learning objectives for this week."
                    rows={5}
                    className="resize-y min-h-[120px] max-h-[240px]"
                  />
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] p-4">
                  <div>
                    <Label className="text-sm font-semibold">Session access</Label>
                    <p className="text-xs text-muted-foreground mt-1">Which sections can see this lecture</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="all-sessions"
                      checked={sessionAccess.all}
                      onCheckedChange={(checked) => {
                        setSessionAccess(
                          codes.length ? createAllSessionAccess(codes, !!checked) : { all: !!checked },
                        )
                      }}
                    />
                    <Label htmlFor="all-sessions" className="text-sm font-normal leading-snug cursor-pointer">
                      All sessions in this course
                    </Label>
                  </div>
                  {!sessionAccess.all && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 dark:border-white/[0.08]">
                      {accessRows.map(({ code, label, dotClass }) => (
                        <div key={code} className="flex items-center space-x-2 min-w-0">
                          <Checkbox
                            id={`session-access-${code}`}
                            checked={!!sessionAccess[code]}
                            onCheckedChange={(checked) =>
                              setSessionAccess({ ...sessionAccess, [code]: !!checked })
                            }
                          />
                          <Label
                            htmlFor={`session-access-${code}`}
                            className="text-sm font-normal leading-snug cursor-pointer flex items-center gap-2 min-w-0"
                          >
                            <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
                            <span className="truncate">{label}</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {usesInstructorScopedCourseApi() ? (
                <div className="xl:col-span-7 min-w-0">
                  <LectureDeckFormSection
                    week={formData.week ? Number.parseInt(formData.week, 10) : undefined}
                    lectureTitle={formData.title || undefined}
                    pdfUrl={editingLecture?.pdf_url}
                    contentMode={editingLecture?.content_mode}
                    selectedFile={formDeckFile}
                    onSelectedFileChange={setFormDeckFile}
                    fileInputKey={formDeckInputKey}
                    allowDownload={formDeckAllowDownload}
                    onAllowDownloadChange={setFormDeckAllowDownload}
                    published={formDeckPublished}
                    onPublishedChange={setFormDeckPublished}
                    uploading={formSaving}
                    className="h-full"
                  />
                </div>
              ) : null}
            </div>
          </div>

          <DialogFooter className={LECTURE_DIALOG_FOOTER}>
            <Button
              variant="outline"
              disabled={formSaving}
              onClick={() => {
                setCreateDialogOpen(false)
                setEditDialogOpen(false)
                setLectureToEdit(null)
                resetForm()
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={
                formSaving ||
                !formData.title.trim() ||
                !formData.week ||
                !Number.isSafeInteger(Number(formData.week)) ||
                Number(formData.week) < 0 ||
                (!sessionAccess.all && !codes.some((code) => sessionAccess[code]))
              }
              onClick={lectureToEdit ? handleUpdateLecture : handleCreateLecture}
            >
              {formSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving…
                </>
              ) : lectureToEdit ? (
                formDeckFile ? (
                  "Save & update deck"
                ) : (
                  "Save changes"
                )
              ) : formDeckFile ? (
                "Create & upload deck"
              ) : (
                "Create lecture"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Comments Dialog */}
      <Dialog open={commentsDialogOpen} onOpenChange={setCommentsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[85dvh] overflow-y-auto rounded-2xl border-[var(--border)]">
          <DialogHeader>
            <DialogTitle>Student Comments</DialogTitle>
            <DialogDescription>
              {selectedLecture?.title} -{" "}
              {selectedLecture ? labelForIndex(selectedLecture.week, selectedLecture.title) : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {commentsError && selectedLecture ? (
              <Button onClick={() => void fetchComments(selectedLecture.id)}>Retry comments</Button>
            ) : loadingComments ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : comments.length === 0 ? (
              <div className="text-center py-12">
                <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No comments yet for this lecture.</p>
              </div>
            ) : (
              comments.slice((commentPage - 1) * 8, commentPage * 8).map((comment) => (
                <Card key={comment.id} className="bg-muted/50 border shadow-none">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="font-medium">
                          {comment.student_name ||
                            [comment.first_name, comment.last_name].filter(Boolean).join(" ") ||
                            "Student"}
                        </div>
                        <div className="text-xs text-muted-foreground">{comment.email}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 text-accent">
                          <ThumbsUp className="h-4 w-4" />
                          <span className="text-sm font-medium">{comment.likes || 0}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(comment.created_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                    <p className="break-words whitespace-pre-wrap text-sm leading-relaxed mt-3">
                      {comment.comment}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
          <LecturePagination
            count={comments.length}
            size={8}
            page={commentPage}
            change={setCommentPage}
            label="Comment"
          />
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <AlertDialogTitle className="text-xl">Delete Lecture</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-base leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">{lectureToDelete?.title}</span>?
              <br />
              <br />
              {faculty
                ? "This removes the lecture from student view. You can restore it as a draft from Deleted lectures."
                : "This will permanently delete the lecture and all associated comments. This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete Lecture"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={documentDialogOpen}
        onOpenChange={(o) => {
          setDocumentDialogOpen(o)
          if (!o) setLectureForDocument(null)
        }}
      >
        <DialogContent
          className={
            lectureForDocument?.pdf_url ? LECTURE_DIALOG_SHELL_DECK_PREVIEW : LECTURE_DIALOG_SHELL_COMPACT
          }
        >
          <DialogHeader className={LECTURE_DIALOG_HEADER}>
            <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl pr-0">
              <Presentation className={cn("h-5 w-5  shrink-0", fp.iconText)} />
              Manage slide deck
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              Upload or replace the PDF/PowerPoint students see in the lecture viewer. Legacy HTML slides are
              managed separately.
            </DialogDescription>
          </DialogHeader>
          {lectureForDocument ? (
            <>
              <div className={lectureForDocument.pdf_url ? LECTURE_DIALOG_BODY : LECTURE_DIALOG_BODY_FIT}>
                <div
                  className={
                    lectureForDocument.pdf_url
                      ? "grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start"
                      : "space-y-4"
                  }
                >
                  {lectureForDocument.pdf_url ? (
                    <div className="space-y-3 min-w-0 lg:sticky lg:top-0">
                      <div className="flex items-center justify-between gap-2">
                        <Label className="text-sm font-semibold">Live preview</Label>
                        <Badge variant="outline" className="text-[11px] shrink-0">
                          Student PDF viewer
                        </Badge>
                      </div>
                      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-950 overflow-hidden min-h-[280px] max-h-[min(52vh,520px)]">
                        <LecturePdfViewer
                          pdfUrl={lectureForDocument.pdf_url}
                          title={lectureForDocument.title}
                          allowDownload={Boolean(lectureForDocument.allow_download)}
                          lectureId={lectureForDocument.id}
                          studentIdString={null}
                          useInstructorPdfProxy
                          className="h-[min(52vh,520px)] min-h-[280px] rounded-none border-0 shadow-none"
                        />
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-4 min-w-0">
                    <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] p-3 sm:p-4 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          Week {lectureForDocument.week}
                        </Badge>
                        {lectureForDocument.is_published ? (
                          <Badge className="bg-emerald-600 hover:bg-emerald-600 text-xs">Published</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            Draft
                          </Badge>
                        )}
                        {lectureForDocument.pdf_url ? (
                          <Badge className={cn("text-xs", fp.cta)}>Deck attached</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            No deck yet
                          </Badge>
                        )}
                      </div>
                      <p className="font-semibold text-slate-900 dark:text-white text-base leading-snug break-words">
                        {lectureForDocument.title}
                      </p>
                    </div>

                    <LectureDeckFormSection
                      pdfUrl={lectureForDocument.pdf_url}
                      contentMode={lectureForDocument.content_mode}
                      selectedFile={null}
                      onSelectedFileChange={(file) => {
                        if (file) void uploadLectureDocument(file)
                      }}
                      allowDownload={Boolean(lectureForDocument.allow_download)}
                      onAllowDownloadChange={(v) =>
                        void patchDeckLecture(lectureForDocument, { allow_download: v })
                      }
                      published={Boolean(lectureForDocument.is_published)}
                      onPublishedChange={(v) => void patchDeckLecture(lectureForDocument, { is_published: v })}
                      uploading={documentUploading}
                      showVisibilityControls
                      canRemoveExisting={Boolean(lectureForDocument.pdf_url)}
                      onRemoveExisting={() => void deleteLectureDocument()}
                      compact={!lectureForDocument.pdf_url}
                    />
                  </div>
                </div>
              </div>
              <div className={LECTURE_DIALOG_FOOTER_INSET}>
                <p className="text-xs text-muted-foreground sm:mr-auto text-center sm:text-left">
                  Drop a file to upload instantly · PPT converts to PDF when the server supports it
                </p>
                <Button type="button" variant="outline" onClick={() => setDocumentDialogOpen(false)}>
                  Done
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Slides Management */}
      {slidesDialogOpen && selectedLectureForSlides && (
        <AdminSlidesManagement
          lectureId={selectedLectureForSlides.id}
          lectureTitle={selectedLectureForSlides.title}
          week={selectedLectureForSlides.week}
          onClose={() => {
            setSlidesDialogOpen(false)
            setSelectedLectureForSlides(null)
          }}
        />
      )}

      {lectureForSamplePractice ? (
        <LectureSamplePracticeEditor
          lectureId={lectureForSamplePractice.id}
          lectureTitle={lectureForSamplePractice.title}
          open={samplePracticeOpen}
          onOpenChange={(open) => {
            setSamplePracticeOpen(open)
            if (!open) setLectureForSamplePractice(null)
          }}
        />
      ) : null}

      {lectureForWorkspace ? (
        <LectureWorkspacePanel
          lectureId={lectureForWorkspace.id}
          open={workspaceOpen}
          onOpenChange={(open) => {
            setWorkspaceOpen(open)
            if (!open) setLectureForWorkspace(null)
          }}
          mode="instructor"
        />
      ) : null}
    </div>
  )
}
