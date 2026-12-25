"use client"

import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { upload } from "@vercel/blob/client"
import { studentApiFetch, getStudentAuthHeaders } from "@/lib/auth"
import { compressUploadImageFile } from "@/lib/media/compress-image-client"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  Upload,
  Loader2,
  CheckCircle2,
  Clock,
  XCircle,
  X,
  FileText,
  ImageIcon,
  ClipboardCheck,
  Sparkles,
  Target,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import { PASS_EXPECTATION_GRADE_OPTIONS } from "@/lib/grade-utils"
import {
  ANOTHER_ETHNICITY,
  ANOTHER_GENDER,
  isValidEthnicity,
  isValidGender,
} from "@/lib/course-evaluation-survey"
import {
  CourseEvaluationSurveyFields,
  emptySurveyFormState,
  type SurveyFormState,
} from "@/components/student/course-evaluation-survey-fields"
import { CourseEvaluationProofPreview } from "@/components/course-evaluation-proof-preview"
import { CourseEvaluationSubmissionDetail } from "@/components/student/course-evaluation-submission-detail"
import { CourseDesk } from "@/components/student/dashboard-v2/CourseDesk"
import {
  createProofImagePreviewUrl,
  getPendingProofPreviewKind,
  pendingProofFileKey,
  type PendingProofPreviewKind,
} from "@/lib/course-evaluation-proof-preview-client"

type Proof = { id: number; url: string; file_name?: string; mime?: string }
type Evaluation = {
  id: number
  course_rating: number
  platform_helpfulness?: number | null
  favorite_features?: string[]
  favorite_features_other?: string | null
  feature_to_improve?: string | null
  feature_to_improve_other?: string | null
  improvement_suggestions: string
  instructor_clarity?: number | null
  workload?: string | null
  ai_tutor_usage?: string | null
  nps_score?: number | null
  missing_features?: string | null
  gender?: string | null
  gender_detail?: string | null
  ethnicity?: string | null
  ethnicity_detail?: string | null
  self_assessed_letter_grade?: string | null
  status: string
  instructor_note?: string | null
  submitted_at?: string
  reviewed_at?: string
  proofs?: Proof[]
}



const JEANS = "rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm"

const TITLE = "text-gray-800 dark:text-[var(--cc-text)]"
const BODY = "text-gray-700 dark:text-[var(--cc-text-muted)]"
const LABEL = "text-sm font-medium text-gray-800 dark:text-[var(--cc-text)]"
const INPUT =
  "bg-white text-gray-800 border-gray-200 dark:bg-[var(--muted)] dark:text-[var(--cc-text)] dark:border-[var(--border)]"

function draftStorageKey(studentId: number, session: string): string {
  return `course-eval-draft:${studentId}:${session}`
}

type DraftPayload = { survey: SurveyFormState; selfAssessedGrade: string }

function readDraft(studentId: number, session: string): DraftPayload | null {
  if (typeof window === "undefined") return null
  try {
    const raw = sessionStorage.getItem(draftStorageKey(studentId, session))
    if (!raw) return null
    const parsed = JSON.parse(raw) as DraftPayload
    if (!parsed?.survey || typeof parsed.selfAssessedGrade !== "string") return null
    return parsed
  } catch {
    return null
  }
}

function writeDraft(studentId: number, session: string, payload: DraftPayload) {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(draftStorageKey(studentId, session), JSON.stringify(payload))
  } catch {
    // Quota or private mode — ignore
  }
}

function clearDraft(studentId: number, session: string) {
  if (typeof window === "undefined") return
  try {
    sessionStorage.removeItem(draftStorageKey(studentId, session))
  } catch {
    // ignore
  }
}

function authHeaderRecord(): Record<string, string> {
  const raw = getStudentAuthHeaders()
  if (raw instanceof Headers) {
    const headers: Record<string, string> = {}
    raw.forEach((value, key) => {
      headers[key] = value
    })
    return headers
  }
  if (Array.isArray(raw)) return Object.fromEntries(raw)
  return { ...(raw as Record<string, string>) }
}

async function uploadEvaluationProof(file: File, studentId: number) {
  const prepared = file.type.startsWith("image/") ? await compressUploadImageFile(file) : file
  const safe = prepared.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "proof"
  const pathname = `course-evaluations/student-${studentId}/${Date.now()}-${safe}`
  const blob = await upload(pathname, prepared, {
    access: "public",
    handleUploadUrl: `${window.location.origin}/api/student/course-evaluation/blob`,
    headers: authHeaderRecord(),
    contentType:
      prepared.type ||
      (prepared.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream"),
    multipart: prepared.size > 4 * 1024 * 1024,
    clientPayload: JSON.stringify({ fileName: prepared.name, byteSize: prepared.size }),
  })
  if (!blob.url) throw new Error("The proof file did not upload. Choose it again.")
  return { url: blob.url, name: prepared.name, mime: prepared.type || blob.contentType || "" }
}

function completeSurvey(survey: Partial<SurveyFormState> | null | undefined): SurveyFormState {
  const base = emptySurveyFormState()
  if (!survey) return base
  return {
    ...base,
    ...survey,
    favoriteFeatures: Array.isArray(survey.favoriteFeatures) ? survey.favoriteFeatures : [],
    favoriteFeaturesOther: survey.favoriteFeaturesOther || "",
    featureToImprove: survey.featureToImprove || "",
    featureToImproveOther: survey.featureToImproveOther || "",
    openFeedback: survey.openFeedback || "",
    missingFeatures: survey.missingFeatures || "",
    gender: survey.gender || "",
    genderDetail: survey.genderDetail || "",
    ethnicity: survey.ethnicity || "",
    ethnicityDetail: survey.ethnicityDetail || "",
    workload: survey.workload || "",
    aiTutorUsage: survey.aiTutorUsage || "",
  }
}

function evaluationToSurvey(e: Evaluation): SurveyFormState {
  return {
    overallExperience: e.course_rating || 0,
    platformHelpfulness: e.platform_helpfulness || 0,
    favoriteFeatures: e.favorite_features ?? [],
    favoriteFeaturesOther: e.favorite_features_other || "",
    featureToImprove: e.feature_to_improve || "",
    featureToImproveOther: e.feature_to_improve_other || "",
    openFeedback: e.improvement_suggestions || "",
    instructorClarity: e.instructor_clarity || 0,
    workload: e.workload || "",
    aiTutorUsage: e.ai_tutor_usage || "",
    npsScore: e.nps_score ?? null,
    missingFeatures: e.missing_features || "",
    gender: e.gender || "",
    genderDetail: e.gender_detail || "",
    ethnicity: e.ethnicity || "",
    ethnicityDetail: e.ethnicity_detail || "",
    demographicsConsent: false,
  }
}

export function CourseEvaluationPanel({
  studentId,
  session,
}: {
  studentId: number
  session: string
}) {
  const { toast } = useToast()
  const toastRef = useRef(toast)
  toastRef.current = toast
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [engagementCredits, setEngagementCredits] = useState(50)
  const [survey, setSurvey] = useState<SurveyFormState>(emptySurveyFormState())
  const savedDemographics = useRef({ gender: "", genderDetail: "", ethnicity: "", ethnicityDetail: "" })
  const demographicSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [selfAssessedGrade, setSelfAssessedGrade] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [previewGenerating, setPreviewGenerating] = useState(false)
  const [pendingPreviews, setPendingPreviews] = useState<
    Array<{ file: File; url: string | null; kind: PendingProofPreviewKind; broken?: boolean }>
  >([])
  const previewUrlsRef = useRef<string[]>([])

  const [loadFailed, setLoadFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const load = useCallback(async (signal: AbortSignal) => {
    setLoadFailed(false)
    setLoading(true)
    try {
      const res = await studentApiFetch(
        `/api/student/course-evaluation?studentId=${studentId}&session=${encodeURIComponent(session)}`,
        { signal, cache: "no-store" },
      )
      if (!res.ok) throw new Error("Evaluation unavailable")
      const data = await res.json()
      if (signal.aborted) return
      if (data.engagementCreditsOnApproval) setEngagementCredits(data.engagementCreditsOnApproval)
      const saved = data.demographics as
        | {
            gender?: string | null
            gender_detail?: string | null
            ethnicity?: string | null
            ethnicity_detail?: string | null
            demographics_consent?: boolean
          }
        | null
      const withSaved = (surveyState: SurveyFormState): SurveyFormState => {
        const next: SurveyFormState = {
          ...surveyState,
          gender: surveyState.gender || saved?.gender || "",
          genderDetail: surveyState.genderDetail || saved?.gender_detail || "",
          ethnicity: surveyState.ethnicity || saved?.ethnicity || "",
          ethnicityDetail: surveyState.ethnicityDetail || saved?.ethnicity_detail || "",
          demographicsConsent: surveyState.demographicsConsent === true || saved?.demographics_consent === true,
        }
        savedDemographics.current = {
          gender: next.gender,
          genderDetail: next.genderDetail,
          ethnicity: next.ethnicity,
          ethnicityDetail: next.ethnicityDetail,
        }
        return next
      }
      if (data.evaluation) {
        setEvaluation(data.evaluation)
        setSurvey(withSaved(completeSurvey(evaluationToSurvey(data.evaluation))))
        setSelfAssessedGrade(data.evaluation.self_assessed_letter_grade || "")
      } else {
        const draft = readDraft(studentId, session)
        setSurvey(withSaved(completeSurvey(draft?.survey)))
        if (draft) setSelfAssessedGrade(draft.selfAssessedGrade)
      }
    } catch {
      if (!signal.aborted) setLoadFailed(true)
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [studentId, session])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => {
      controller.abort()
      setLoadFailed(true)
      setLoading(false)
    }, 15000)
    queueMicrotask(() => { if (!controller.signal.aborted) void load(controller.signal).finally(() => clearTimeout(timeout)) })
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [load, retry])

  const persistDemographics = useCallback(
    (next: SurveyFormState) => {
      if (!next.demographicsConsent) return
      if (evaluation?.status === "approved" || evaluation?.status === "pending") return
      const genderReady =
        isValidGender(next.gender) &&
        (next.gender !== ANOTHER_GENDER || next.genderDetail.trim().length >= 2)
      const ethnicityReady =
        isValidEthnicity(next.ethnicity) &&
        (next.ethnicity !== ANOTHER_ETHNICITY || next.ethnicityDetail.trim().length >= 2)
      if (!genderReady && !ethnicityReady) return
      const previous = savedDemographics.current
      const genderChanged = genderReady && (next.gender !== previous.gender || next.genderDetail !== previous.genderDetail)
      const ethnicityChanged =
        ethnicityReady && (next.ethnicity !== previous.ethnicity || next.ethnicityDetail !== previous.ethnicityDetail)
      if (!genderChanged && !ethnicityChanged) return
      if (demographicSaveTimer.current) clearTimeout(demographicSaveTimer.current)
      demographicSaveTimer.current = setTimeout(() => {
        const body: Record<string, unknown> = { studentId, demographicsConsent: true }
        if (genderChanged) {
          body.gender = next.gender
          body.genderDetail = next.genderDetail.trim()
        }
        if (ethnicityChanged) {
          body.ethnicity = next.ethnicity
          body.ethnicityDetail = next.ethnicityDetail.trim()
        }
        void studentApiFetch("/api/student/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
          .then(async (res) => {
            if (!res.ok) {
              const data = await res.json().catch(() => ({}))
              throw new Error(typeof data.error === "string" ? data.error : "Could not save demographics")
            }
            savedDemographics.current = {
              gender: genderChanged ? next.gender : previous.gender,
              genderDetail: genderChanged ? next.genderDetail.trim() : previous.genderDetail,
              ethnicity: ethnicityChanged ? next.ethnicity : previous.ethnicity,
              ethnicityDetail: ethnicityChanged ? next.ethnicityDetail.trim() : previous.ethnicityDetail,
            }
          })
          .catch((error: unknown) => {
            toastRef.current({
              title: "Demographics not saved",
              description: error instanceof Error ? error.message : "Try again.",
              variant: "destructive",
            })
          })
      }, 400)
    },
    [evaluation?.status, studentId],
  )

  const updateSurvey = useCallback(
    (next: SurveyFormState) => {
      setSurvey(next)
      persistDemographics(next)
    },
    [persistDemographics],
  )

  const locked = evaluation?.status === "approved" || evaluation?.status === "pending"
  const showSubmissionDetail =
    Boolean(evaluation) &&
    (evaluation?.status === "pending" ||
      evaluation?.status === "approved" ||
      evaluation?.status === "rejected")

  useEffect(() => {
    if (loading || loadFailed || locked) return
    writeDraft(studentId, session, { survey, selfAssessedGrade })
  }, [studentId, session, survey, selfAssessedGrade, locked, loading, loadFailed])

  const appendFiles = (picked: File[]) => {
    if (picked.length === 0) return
    const accepted = picked.filter((file) => {
      const name = file.name.toLowerCase()
      const type = (file.type || "").toLowerCase()
      return (
        type.startsWith("image/") ||
        type === "application/pdf" ||
        /\.(png|jpe?g|webp|gif|heic|heif|pdf)$/.test(name)
      )
    })
    if (accepted.length === 0) {
      toast({
        title: "Use a screenshot or PDF",
        description: "Choose a PNG, JPEG, or PDF of your Canvas course evaluation.",
        variant: "destructive",
      })
      return
    }
    setFiles((prev) => [...prev, ...accepted].slice(0, 10))
  }

  const onImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    appendFiles(Array.from(e.target.files ?? []))
    e.target.value = ""
  }

  const onPdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    appendFiles(Array.from(e.target.files ?? []))
    e.target.value = ""
  }

  const removePendingFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  useEffect(() => {
    if (files.length === 0) {
      for (const url of previewUrlsRef.current) URL.revokeObjectURL(url)
      previewUrlsRef.current = []
      setPendingPreviews([])
      setPreviewGenerating(false)
      return
    }

    let cancelled = false
    setPreviewGenerating(true)

    void (async () => {
      const next: Array<{
        file: File
        url: string | null
        kind: PendingProofPreviewKind
        broken?: boolean
      }> = []

      for (const file of files) {
        if (cancelled) return
        const kind = getPendingProofPreviewKind(file)
        if (kind !== "image") {
          next.push({ file, url: null, kind })
          continue
        }
        try {
          const url = await createProofImagePreviewUrl(file)
          next.push({ file, url, kind, broken: url == null })
        } catch {
          next.push({ file, url: null, kind, broken: true })
        }
      }

      if (cancelled) {
        for (const item of next) {
          if (item.url) URL.revokeObjectURL(item.url)
        }
        return
      }

      for (const url of previewUrlsRef.current) URL.revokeObjectURL(url)
      previewUrlsRef.current = next.flatMap((item) => (item.url ? [item.url] : []))
      setPendingPreviews(next)
      setPreviewGenerating(false)
    })()

    return () => {
      cancelled = true
    }
  }, [files])

  useEffect(() => {
    return () => {
      for (const url of previewUrlsRef.current) URL.revokeObjectURL(url)
      previewUrlsRef.current = []
    }
  }, [])

  const totalProofCount = files.length + (evaluation?.proofs?.length ?? 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (locked) return
    if (!survey.gender || !survey.ethnicity) {
      toast({ title: "Demographics required", description: "Select your gender and ethnicity.", variant: "destructive" })
      return
    }
    if (survey.gender === "Another gender" && survey.genderDetail.trim().length < 2) {
      toast({ title: "Gender required", description: "Describe your gender.", variant: "destructive" })
      return
    }
    if (survey.ethnicity === "Another ethnicity" && survey.ethnicityDetail.trim().length < 2) {
      toast({ title: "Ethnicity required", description: "Describe your ethnicity.", variant: "destructive" })
      return
    }
    if (!survey.demographicsConsent) {
      toast({ title: "Agreement required", description: "Agree to the demographic disclosure before submitting.", variant: "destructive" })
      return
    }
    if (!survey.overallExperience || !survey.platformHelpfulness || !survey.instructorClarity) {
      toast({ title: "Ratings required", description: "Answer every rating question.", variant: "destructive" })
      return
    }
    if (survey.favoriteFeatures.length === 0 || !survey.featureToImprove || !survey.workload || !survey.aiTutorUsage) {
      toast({ title: "All questions are required", description: "Select a feature, a workload, and AI Tutor use.", variant: "destructive" })
      return
    }
    if (survey.npsScore == null || survey.openFeedback.trim().length < 10 || survey.missingFeatures.trim().length < 2) {
      toast({ title: "Written answers required", description: "Complete the feedback, recommendation score, and missing-feature questions.", variant: "destructive" })
      return
    }
    if (!selfAssessedGrade) {
      toast({
        title: "Pass expectation required",
        description: "Select the grade that would feel like a pass for you in this course.",
        variant: "destructive",
      })
      return
    }
    if (files.length === 0 && !(evaluation?.proofs?.length)) {
      toast({
        title: "Proof required",
        description: "Upload screenshots or a PDF showing you completed the Canvas course evaluation.",
        variant: "destructive",
      })
      return
    }

    setSubmitting(true)
    try {
      const form = new FormData()
      form.append("studentId", String(studentId))
      form.append("session", session)
      form.append("overallExperience", String(survey.overallExperience))
      form.append("platformHelpfulness", String(survey.platformHelpfulness))
      for (const f of survey.favoriteFeatures) form.append("favoriteFeatures", f)
      if (survey.favoriteFeaturesOther.trim()) {
        form.append("favoriteFeaturesOther", survey.favoriteFeaturesOther.trim())
      }
      form.append("featureToImprove", survey.featureToImprove)
      if (survey.featureToImproveOther.trim()) {
        form.append("featureToImproveOther", survey.featureToImproveOther.trim())
      }
      form.append("openFeedback", survey.openFeedback)
      form.append("selfAssessedLetterGrade", selfAssessedGrade)
      form.append("gender", survey.gender)
      form.append("genderDetail", survey.genderDetail.trim())
      form.append("ethnicity", survey.ethnicity)
      form.append("ethnicityDetail", survey.ethnicityDetail.trim())
      form.append("demographicsConsent", survey.demographicsConsent ? "true" : "false")
      form.append("instructorClarity", String(survey.instructorClarity))
      form.append("workload", survey.workload)
      form.append("aiTutorUsage", survey.aiTutorUsage)
      form.append("npsScore", String(survey.npsScore))
      form.append("missingFeatures", survey.missingFeatures.trim())
      if (files.length > 0) {
        const uploaded = []
        for (const file of files) uploaded.push(await uploadEvaluationProof(file, studentId))
        form.append("proofUrls", JSON.stringify(uploaded))
      }

      const res = await studentApiFetch("/api/student/course-evaluation", { method: "POST", body: form })
      const text = await res.text()
      let data: { error?: string; evaluation?: Evaluation } = {}
      try {
        data = text ? JSON.parse(text) : {}
      } catch {
        throw new Error("The evaluation could not be sent. Choose the proof file again and submit.")
      }
      if (!res.ok || !data.evaluation) throw new Error(data.error || "Submit failed")

      setFiles([])
      clearDraft(studentId, session)
      setEvaluation(data.evaluation)
      setSurvey(evaluationToSurvey(data.evaluation))
      toast({
        title: "Submitted for review",
        description: "Your instructor will acknowledge your Canvas evaluation proof.",
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : "Try again"
      toast({
        title: "Submit failed",
        description: /expected pattern/i.test(message)
          ? "That file could not be sent from this browser. Choose a PNG, JPEG, or PDF and submit again."
          : message,
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <ModuleListSkeleton rows={5} />
  if (loadFailed) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5">
        <p>Couldn’t load the course evaluation. Your saved draft hasn’t been changed.</p>
        <Button variant="outline" className="h-11 rounded-xl" onClick={() => setRetry(n => n + 1)}>
          Try again
        </Button>
      </div>
    )
  }

  const statusTone =
    evaluation?.status === "approved"
      ? {
          icon: CheckCircle2,
          label: `Approved — ${engagementCredits} engagement credits earned`,
          crest: "bg-emerald-500",
          soft: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
        }
      : evaluation?.status === "pending"
        ? {
            icon: Clock,
            label: "Awaiting instructor acknowledgment",
            crest: "bg-amber-500",
            soft: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
          }
        : evaluation?.status === "rejected"
          ? {
              icon: XCircle,
              label: "Returned — please revise and resubmit",
              crest: "bg-rose-500",
              soft: "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200",
            }
          : null

  const StatusIcon = statusTone?.icon

  return (
    <div className="w-full min-w-0 space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 sm:p-5">
      <CourseDesk kind="feedback">
        {session && session !== "ALL" && <span className="rounded-lg bg-white/10 px-3 py-2 text-white">{session}</span>}
        <span className="inline-flex items-center gap-1.5"><Sparkles className="size-4"/>{engagementCredits} credits on approval</span>
      </CourseDesk>
      <div>
        {statusTone && StatusIcon ? (
          <div className={cn("mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium", statusTone.soft)}>
            <StatusIcon className="size-4 shrink-0" />
            {statusTone.label}
          </div>
        ) : null}

        {evaluation?.status === "rejected" && evaluation.instructor_note ? (
          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--cc-text)]">
            <strong className="font-semibold">Instructor note:</strong> {evaluation.instructor_note}
          </div>
        ) : null}
      </div>

      {!locked && (
        <nav aria-label="Evaluation steps" className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--muted)] p-1.5 sm:gap-2">
          {([
            ["Feedback","survey",ClipboardCheck,"Course survey"],
            ["Goal","goal",Target,selfAssessedGrade || "Target grade"],
            ["Proof","proof",Upload,totalProofCount ? totalProofCount+" attached" : "Canvas receipt"],
          ] as const).map(([title,id,Icon,hint],index)=>(
            <a key={id} href={"#evaluation-"+id} className="flex flex-col items-center gap-2 rounded-xl bg-[var(--card)] p-2 shadow-sm transition-colors hover:bg-indigo-500/10 sm:flex-row sm:p-4">
              <Icon className="size-5 shrink-0 text-indigo-600 dark:text-indigo-300"/>
              <span className="text-xs font-semibold sm:text-sm">{index+1}. {title}<span className="mt-0.5 hidden text-xs font-normal text-[var(--cc-text-muted)] sm:block">{hint}</span></span>
            </a>
          ))}
        </nav>
      )}

      {showSubmissionDetail && evaluation ? (
        <CourseEvaluationSubmissionDetail evaluation={evaluation} />
      ) : null}

      {!locked ? (
        <form noValidate onSubmit={handleSubmit} className="space-y-5">
          <div id="evaluation-survey" tabIndex={-1} className={cn(JEANS, "scroll-mt-24 p-4 sm:p-5")}>
            <div className="mb-5">
              <h3 className={cn("text-base font-semibold sm:text-lg", TITLE)}>
                {evaluation?.status === "rejected" ? "Revise and resubmit" : "Your feedback"}
              </h3>
              <p className={cn("pt-1.5 text-sm", BODY)}>
                {evaluation?.status === "rejected"
                  ? "Update your responses or proof below, then submit again for instructor review."
                  : "Answer the survey questions, then upload Canvas completion proof."}
              </p>
            </div>
            <CourseEvaluationSurveyFields value={survey} onChange={updateSurvey} />
          </div>

          <div id="evaluation-goal" tabIndex={-1} className={cn(JEANS, "scroll-mt-24 p-4 sm:p-5")}>
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><Target className="size-5 text-indigo-500"/>Your grade goal</h3>
            <Label htmlFor="self-grade" className={LABEL}>
              What does a pass look like for you in this course?
            </Label>
            <p className={cn("mt-1 mb-3 text-sm", BODY)}>
              Pick the letter grade that would feel like success — not what you think you have now,
              but what you are aiming for.
            </p>
            <Select value={selfAssessedGrade} onValueChange={setSelfAssessedGrade}>
              <SelectTrigger id="self-grade" className={cn("w-full sm:max-w-xs", INPUT)}>
                <SelectValue placeholder="What grade would feel like a pass?" />
              </SelectTrigger>
              <SelectContent className="bg-white text-gray-800 border-gray-200 dark:bg-[var(--card)] dark:text-[var(--cc-text)] dark:border-[var(--border)]">
                {PASS_EXPECTATION_GRADE_OPTIONS.map((grade) => (
                  <SelectItem key={grade} value={grade} className="focus:bg-gray-50 dark:focus:bg-[var(--muted)]">
                    {grade}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div id="evaluation-proof" tabIndex={-1} className={cn(JEANS, "scroll-mt-24 p-4 sm:p-5")}>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-500 text-white shadow-sm">
                <Upload className="size-4" />
              </span>
              <div>
                <h3 className={cn("text-base font-semibold", TITLE)}>Canvas evaluation proof</h3>
                <p className={cn("text-xs", BODY)}>PNG, JPEG, WebP, GIF, HEIC, or PDF — up to 25 MB each</p>
              </div>
            </div>
            <p className={cn("mb-4 text-sm", BODY)}>
              Upload screenshots and/or a PDF of your completed Canvas course evaluation report. At
              least one file is required before submit.
            </p>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <label
                className={cn(
                  "inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 bg-white px-4 py-3.5 text-sm font-medium text-gray-800 transition-shadow hover:shadow-md",
                  "dark:border-white/20 dark:bg-transparent dark:text-[var(--cc-text)]",
                )}
              >
                <ImageIcon className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                Add screenshots
                <input
                  type="file"
                  name="proofImages" accept="image/png,image/jpeg,image/webp,image/gif,.heic,.heif"
                  multiple
                  className="sr-only"
                  onChange={onImageChange}
                />
              </label>
              <label
                className={cn(
                  "inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3.5 text-sm font-medium transition-shadow hover:shadow-md",
                  "border-sky-300 bg-sky-50 text-sky-900",
                  "dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-200",
                )}
              >
                <FileText className="h-4 w-4 shrink-0" />
                Upload PDF report
                <input
                  type="file"
                  name="proofPdf" accept=".pdf,application/pdf"
                  multiple
                  className="sr-only"
                  onChange={onPdfChange}
                />
              </label>
            </div>

            {(evaluation?.proofs?.length ?? 0) > 0 && (
              <div className="mt-4 space-y-2">
                <p className={cn("text-xs font-semibold uppercase tracking-wide", BODY)}>
                  Previously uploaded ({evaluation!.proofs!.length})
                </p>
                <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
                  {evaluation!.proofs!.map((p) => (
                    <a
                      key={p.id}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative block aspect-video overflow-hidden rounded-xl border border-gray-200 bg-gray-50 dark:border-white/15 dark:bg-white/5"
                    >
                      <CourseEvaluationProofPreview
                        url={p.url}
                        fileName={p.file_name}
                        mime={p.mime}
                        compact
                      />
                    </a>
                  ))}
                </div>
                <p className={cn("text-xs", BODY)}>Upload new proof below to replace these on resubmit.</p>
              </div>
            )}

            {files.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className={cn("text-xs font-semibold uppercase tracking-wide", BODY)}>
                  Ready to upload ({files.length})
                  {previewGenerating ? " — preparing preview…" : ""}
                </p>
                <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
                  {pendingPreviews.map((preview, i) => (
                    <div
                      key={pendingProofFileKey(preview.file, i)}
                      className="relative aspect-video overflow-hidden rounded-xl border border-gray-200 bg-gray-50 dark:border-white/15 dark:bg-white/5"
                    >
                      {preview.url && !preview.broken ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={preview.url}
                          alt={preview.file.name}
                          className="h-full w-full object-cover"
                          decoding="async"
                          onError={() => {
                            setPendingPreviews((prev) =>
                              prev.map((item, idx) =>
                                idx === i ? { ...item, broken: true, url: null } : item,
                              ),
                            )
                          }}
                        />
                      ) : preview.kind === "pdf" ? (
                        <div className="flex h-full flex-col items-center justify-center gap-1 bg-sky-50 p-2 text-center dark:bg-sky-500/10">
                          <FileText className="h-6 w-6 text-sky-700 dark:text-sky-300" />
                          <span className="text-[10px] font-semibold uppercase text-sky-800 dark:text-sky-200">
                            PDF
                          </span>
                          <span className="line-clamp-2 text-xs text-gray-800 dark:text-[var(--cc-text)]">
                            {preview.file.name}
                          </span>
                        </div>
                      ) : preview.kind === "heic" ? (
                        <div className="flex h-full flex-col items-center justify-center gap-1 bg-sky-50 p-2 text-center dark:bg-sky-500/10">
                          <ImageIcon className="h-6 w-6 text-sky-700 dark:text-sky-300" />
                          <span className="text-[10px] font-semibold uppercase text-sky-800 dark:text-sky-200">
                            HEIC
                          </span>
                          <span className="line-clamp-2 text-xs text-gray-800 dark:text-[var(--cc-text)]">
                            {preview.file.name}
                          </span>
                        </div>
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center">
                          <ImageIcon className="h-6 w-6 text-gray-500" />
                          <span className="line-clamp-2 text-xs text-gray-800 dark:text-[var(--cc-text)]">
                            {preview.file.name}
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => removePendingFile(i)}
                        className="absolute top-1.5 right-1.5 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                        aria-label={`Remove ${preview.file.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className={cn("mt-3 text-xs", BODY)}>
              {totalProofCount > 0
                ? `${totalProofCount} proof file(s) will be included with your submission.`
                : "No proof files selected yet."}
            </p>
          </div>

          <div className={cn(JEANS, "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5")}>
            <p className={cn("text-sm", BODY)}>
              Submitting sends your survey and proof for instructor review.
            </p>
            <Button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto bg-[var(--cc-accent)] hover:bg-[var(--cc-accent-hover)] text-white shadow-md"
            >
              {submitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              Submit for instructor review
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
