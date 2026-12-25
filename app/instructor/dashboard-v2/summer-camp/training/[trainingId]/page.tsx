"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import {
  FileCheck,
  MessageCircle,
  Pencil,
  Trophy,
  MessageSquare,
  FolderKanban,
  Info,
  Users,
  BookOpen,
  CalendarDays,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { campKey, campQuery, campWrite } from "@/lib/data/faculty-camp"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { LayoutGroup, motion, useReducedMotion } from "framer-motion"
import { toast } from "sonner"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import Link from "next/link"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { portalThemeStripe } from "@/lib/portal-module-themes"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"
import { FacultySummerCampShell } from "@/components/instructor/FacultySummerCampShell"
import { FacultyCampDiscussions } from "@/components/summer-camp/FacultyCampDiscussions"
import {
  FacultyTrainingProjectsPanel,
  type FacultyCampProject,
} from "@/components/summer-camp/FacultyTrainingProjectsPanel"
import { FacultyCampModuleSchedulePanel } from "@/components/summer-camp/FacultyCampModuleSchedulePanel"
import { CampStatusBadge } from "@/components/summer-camp/CampPublishControls"

type Tab = "overview" | "modules" | "projects" | "submissions" | "discussions" | "awards" | "feedback"

type TrainingDetail = {
  id: number
  title: string
  slug: string
  description: string | null
  status: string
  published_at: string | null
  camp_title: string
  camp_status: string
  camp_start_date: string | null
  camp_end_date: string | null
  enrollment_count: number
  project_count: number
  capstone_count: number
  module_count: number
  curriculum_module_count: number
  submission_count: number
  pending_submission_count: number
  open_discussion_count: number
  faculty_count: number
  module_completions: number
}

type TrainingCatalogOverview = {
  title: string
  summary: string
  overview: string
  duration: string
  difficulty: string
  audience: string
  format: string
  outcomes: string[]
  tags: string[]
  comingSoon: boolean
}

type TrainingFacultyMember = {
  instructor_id: number
  training_role: string
  name: string
  email: string
  instructor_role: string
  job_title?: string | null
  institution?: string | null
  phone?: string | null
  office?: string | null
}

const FACULTY_AWARD_TYPES = [
  { id: "best_technical_demo", label: "Best Technical Demo Award" },
  { id: "best_engineering_reflection", label: "Best Engineering Reflection Award" },
  { id: "most_creative_edge_ai", label: "Most Creative Edge AI Application Award" },
] as const

function trainingFacultyRoleLabel(role: string) {
  if (role === "lead") return "Lead instructor"
  if (role === "dean") return "Dean"
  if (role === "assistant") return "Co-instructor"
  return role.replace(/_/g, " ")
}

export default function InstructorSummerCampTrainingPage() {
  const chrome = facultyEmbedChrome("summer-camp")
  const { p: fp, card, solid, warning } = chrome
  const params = useParams()
  const searchParams = useSearchParams()
  const trainingId = params.trainingId as string
  const initialTab = searchParams.get("tab")
  const tab: Tab =
    initialTab === "modules" ||
    initialTab === "projects" ||
    initialTab === "submissions" ||
    initialTab === "discussions" ||
    initialTab === "awards" ||
    initialTab === "feedback"
      ? initialTab
      : "overview"
  const setTab = (next: Tab) => {
    const url = new URL(window.location.href)
    if (next === "overview") url.searchParams.delete("tab")
    else url.searchParams.set("tab", next)
    window.history.replaceState(null, "", url.pathname + url.search)
  }

  const [confirmAward, setConfirmAward] = useState(false)
  const [review, setReview] = useState<{ id: number; name: string; status: string } | null>(null)
  const [note, setNote] = useState("")
  const [term, setTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [awardStudentId, setAwardStudentId] = useState("")
  const [awardType, setAwardType] = useState<string>(FACULTY_AWARD_TYPES[0].id)
  const [feedbackStudentId, setFeedbackStudentId] = useState("")
  const [feedbackTitle, setFeedbackTitle] = useState("")
  const [feedbackStrengths, setFeedbackStrengths] = useState("")
  const [feedbackImprovements, setFeedbackImprovements] = useState("")
  const [feedbackMessage, setFeedbackMessage] = useState("")

  const client = useQueryClient(),
    scope = campKey()
  const reduce = useReducedMotion()
  const [writing, setWriting] = useState(false)
  const [submissionId, setSubmissionId] = useState<number>()
  const [page, setPage] = useState(1)
  const suffix = "?trainingId=" + encodeURIComponent(trainingId)
  const overview = useQuery(
    campQuery<{ training: TrainingDetail; catalog: TrainingCatalogOverview; faculty: TrainingFacultyMember[] }>(
      "trainings/" + encodeURIComponent(trainingId),
    ),
  )
  const projectQ = useQuery(campQuery<{ projects: FacultyCampProject[] }>("projects" + suffix, tab === "projects"))
  const submissionsQ = useQuery(
    campQuery<{ submissions: Record<string, unknown>[] }>("submissions" + suffix, tab === "submissions", 15000),
  )
  const awardsQ = useQuery(
    campQuery<{ awards: Record<string, unknown>[] }>("awards" + suffix, tab === "awards", 20000),
  )
  const roster = useQuery(
    campQuery<{ recipients: { id: number; name: string }[] }>(
      "awards" + suffix + "&view=recipients",
      tab === "feedback" || tab === "awards",
      30000,
    ),
  )
  const training = overview.data?.training,
    catalog = overview.data?.catalog,
    faculty = overview.data?.faculty ?? [],
    openDiscussionCount = training?.open_discussion_count ?? 0
  const projects = projectQ.data?.projects ?? [],
    awards = awardsQ.data?.awards ?? [],
    submissions = submissionsQ.data?.submissions ?? [],
    enrolledStudents = roster.data?.recipients ?? []
  const matches = submissions.filter(
    (row) =>
      (statusFilter === "all" || String(row.status) === statusFilter) &&
      [row.student_name, row.module_title, row.file_name]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase().trim()),
  )
  const currentPage = Math.min(page, Math.max(1, Math.ceil(matches.length / 10)))
  const active =
    tab === "projects"
      ? [projectQ]
      : tab === "submissions"
        ? [submissionsQ]
        : tab === "awards"
          ? [roster, awardsQ]
          : tab === "feedback"
            ? [roster]
            : []
  const loading = overview.isLoading
  const load = () => client.invalidateQueries({ queryKey: scope })
  async function perform(write: () => Promise<void>, message: string) {
    if (writing) return
    setWriting(true)
    try {
      await write()
      toast.success(message)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save. Please retry.")
    } finally {
      setWriting(false)
    }
  }
  const reviewSubmission = async (id: number, status: string, feedback: string) => {
    await perform(async () => {
      await campWrite("submissions", "PATCH", { submission_id: id, status, feedback })
      setReview(null)
      await load()
    }, "Review saved")
  }
  const assignAward = async () => {
    if (!awardStudentId) return
    await perform(async () => {
      await campWrite("awards", "POST", {
        training_id: Number(trainingId),
        student_id: Number(awardStudentId),
        award_type: awardType,
      })
      setConfirmAward(false)
      setAwardStudentId("")
      await awardsQ.refetch()
    }, "Award assigned")
  }
  const sendFeedbackCard = async () => {
    if (!feedbackStudentId || !feedbackTitle.trim() || !feedbackMessage.trim()) return
    await perform(async () => {
      await campWrite("feedback-cards", "POST", {
        training_id: Number(trainingId),
        student_id: Number(feedbackStudentId),
        submission_id: submissionId,
        title: feedbackTitle.trim(),
        strengths: feedbackStrengths || undefined,
        improvements: feedbackImprovements || undefined,
        message: feedbackMessage.trim(),
        card_type: "showcase",
      })
      setFeedbackTitle("")
      setFeedbackStrengths("")
      setFeedbackImprovements("")
      setFeedbackMessage("")
      setFeedbackStudentId("")
      setSubmissionId(undefined)
    }, "Feedback card saved")
  }
  if (loading) {
    return (
      <FacultySummerCampShell>
        <div className="space-y-4">
          <Skeleton className="h-5 w-28" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-40 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        </div>
      </FacultySummerCampShell>
    )
  }

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <Info className="h-3.5 w-3.5 mr-1" /> },
    { id: "modules", label: "Modules", icon: <Pencil className="h-3.5 w-3.5 mr-1" /> },
    {
      id: "projects",
      label: training?.capstone_count ? `Projects (${training.capstone_count})` : "Projects",
      icon: <FolderKanban className="h-3.5 w-3.5 mr-1" />,
    },
    { id: "submissions", label: "Submissions", icon: <FileCheck className="h-3.5 w-3.5 mr-1" /> },
    {
      id: "discussions",
      label: openDiscussionCount > 0 ? `Discussions (${openDiscussionCount})` : "Discussions",
      icon: <MessageCircle className="h-3.5 w-3.5 mr-1" />,
    },
    { id: "awards", label: "Awards", icon: <Trophy className="h-3.5 w-3.5 mr-1" /> },
    { id: "feedback", label: "Feedback Cards", icon: <MessageSquare className="h-3.5 w-3.5 mr-1" /> },
  ]

  return (
    <FacultySummerCampShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link href={FACULTY_DASHBOARD_BASE + "/summer-camp"} className="text-sm font-medium hover:underline">
          ← Programs &amp; tracks
        </Link>
        {tab !== "overview" && <h1 className="text-base font-semibold">{training?.title}</h1>}
      </div>
      <LayoutGroup>
        <nav
          aria-label="Track tools"
          className="sticky top-0 z-20 mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1 scrollbar-themed"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              ref={(el) => {
                if (
                  el &&
                  tab === t.id &&
                  el.parentElement &&
                  el.parentElement.scrollWidth > el.parentElement.clientWidth
                )
                  el.parentElement.scrollLeft = el.offsetLeft - (el.parentElement.clientWidth - el.offsetWidth) / 2
              }}
              onClick={(e) => {
                setTab(t.id)
                e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })
              }}
              className={cn(
                "relative isolate flex shrink-0 grow items-center justify-center rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                tab === t.id
                  ? "text-[var(--cc-text)]"
                  : "text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]",
              )}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="camp-tool"
                  className="absolute inset-0 -z-10 rounded-xl bg-[color-mix(in_srgb,var(--cc-accent)_16%,transparent)]"
                  transition={{ duration: reduce ? 0 : 0.19 }}
                />
              )}
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
      </LayoutGroup>
      {overview.isError || active.some((q) => q.isError) ? (
        <div className="space-y-2 p-4 text-sm" role="alert">
          <p>
            {overview.error?.message ||
              active.find((q) => q.isError)?.error?.message ||
              "Unable to load this track."}
          </p>
          <Button variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : active.some((q) => q.isLoading) ? (
        <Skeleton className="h-44 rounded-xl" />
      ) : (
        <>
          {tab === "overview" && (
            <div className="space-y-6">
              {training == null ? (
                <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Training details unavailable.</p>
              ) : (
                <>
                  <section className={cn(card, "space-y-4 p-4 sm:p-5")}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h1 className={cn("text-xl font-semibold", PORTAL_TEXT)}>
                          {catalog?.title ?? training.title}
                        </h1>
                        <p className={cn("mt-1 text-sm", PORTAL_TEXT_MUTED)}>
                          {training.camp_title}
                          {training.camp_start_date && training.camp_end_date && (
                            <>
                              {" · "}
                              <CalendarDays className="inline h-3.5 w-3.5 -mt-0.5 mr-0.5" />
                              {new Date(training.camp_start_date).toLocaleDateString()} –{" "}
                              {new Date(training.camp_end_date).toLocaleDateString()}
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {catalog?.comingSoon ? <Badge variant="secondary">Coming soon</Badge> : null}
                        <CampStatusBadge status={training.status} className="shrink-0" />
                      </div>
                    </div>

                    {(catalog?.summary || training.description) && (
                      <p className={cn("text-sm leading-relaxed", PORTAL_TEXT)}>
                        {catalog?.summary || training.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {catalog?.duration && (
                        <Badge className="border-0 bg-[var(--cc-accent)] !text-white">{catalog.duration}</Badge>
                      )}
                      {catalog?.difficulty && (
                        <Badge className="border-0 bg-[var(--cc-accent)] !text-white">{catalog.difficulty}</Badge>
                      )}
                      {catalog?.tags?.map((tag) => (
                        <Badge key={tag} className="border-0 bg-[var(--cc-accent)] !text-white">
                          {tag}
                        </Badge>
                      ))}
                    </div>

                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      {catalog?.audience && (
                        <div
                          className={cn(
                            "rounded-xl border p-3",
                            portalThemeStripe(0).row,
                            portalThemeStripe(0).border,
                          )}
                        >
                          <p className={cn("mb-1 text-xs font-medium", "text-[var(--cc-text-secondary)]")}>
                            Audience
                          </p>
                          <p className={PORTAL_TEXT}>{catalog.audience}</p>
                        </div>
                      )}
                      {catalog?.format && (
                        <div
                          className={cn(
                            "rounded-xl border p-3",
                            portalThemeStripe(1).row,
                            portalThemeStripe(1).border,
                          )}
                        >
                          <p className={cn("mb-1 text-xs font-medium", "text-[var(--cc-text-secondary)]")}>
                            Format
                          </p>
                          <p className={PORTAL_TEXT}>{catalog.format}</p>
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h2 className={cn("font-semibold", PORTAL_TEXT)}>At a glance</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {[
                        {
                          label: "Curriculum modules",
                          value: training.curriculum_module_count ?? training.module_count,
                          Icon: BookOpen,
                        },
                        {
                          label: "Capstone projects",
                          value: training.capstone_count ?? 0,
                          Icon: FolderKanban,
                        },
                        { label: "Active campers", value: training.enrollment_count, Icon: Users },
                        {
                          label: "Module completions",
                          value: training.module_completions ?? 0,
                          Icon: FileCheck,
                        },
                        {
                          label: "Submissions",
                          value: training.submission_count ?? 0,
                          Icon: FileCheck,
                        },
                        {
                          label: "Pending review",
                          value: training.pending_submission_count ?? 0,
                          Icon: FileCheck,
                        },
                        {
                          label: "Open discussions",
                          value: training.open_discussion_count ?? openDiscussionCount,
                          Icon: MessageCircle,
                        },
                        {
                          label: "Faculty",
                          value: training.faculty_count ?? faculty.length,
                          Icon: Users,
                        },
                      ].map((stat) => {
                        const Icon = stat.Icon
                        return (
                          <div
                            key={stat.label}
                            className={cn("rounded-2xl border p-3 sm:p-4", "border-[var(--border)]")}
                          >
                            <div className={cn("flex items-center gap-2 text-xs", PORTAL_TEXT_MUTED)}>
                              <span
                                className={cn(
                                  "flex h-7 w-7 items-center justify-center rounded-lg",
                                  "bg-[color-mix(in_srgb,var(--cc-accent)_14%,transparent)]",
                                )}
                              >
                                <Icon className={cn("h-3.5 w-3.5", "text-[var(--cc-accent)]")} />
                              </span>
                              {stat.label}
                            </div>
                            <p className={cn("mt-2 text-2xl font-semibold tabular-nums", PORTAL_TEXT)}>
                              {stat.value}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  </section>
                  <details className="group">
                    <summary className="cursor-pointer py-3 font-medium">Training details and outcomes</summary>
                    <div className="space-y-3">
                      {" "}
                      <section className={cn(card, "space-y-3 p-4 sm:p-5")}>
                        <h2 className={cn("font-semibold", PORTAL_TEXT)}>About this training</h2>
                        <p className={cn("whitespace-pre-line text-sm leading-relaxed", PORTAL_TEXT)}>
                          {catalog?.overview ||
                            training.description ||
                            "No detailed description has been configured for this training yet."}
                        </p>
                      </section>
                      {catalog?.outcomes && catalog.outcomes.length > 0 && (
                        <section className={cn(card, "p-4 sm:p-5")}>
                          <h2 className={cn("mb-3 font-semibold", PORTAL_TEXT)}>Learning outcomes</h2>
                          <ul className="space-y-2">
                            {catalog.outcomes.map((outcome) => {
                              return (
                                <li
                                  key={outcome}
                                  className={cn(
                                    "flex items-start gap-2 rounded-xl border px-3 py-2 text-sm",
                                    "border-[var(--border)]",
                                    PORTAL_TEXT,
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                                      "bg-[color-mix(in_srgb,var(--cc-accent)_14%,transparent)]",
                                    )}
                                  />
                                  {outcome}
                                </li>
                              )
                            })}
                          </ul>
                        </section>
                      )}
                    </div>
                  </details>

                  <section className={cn(card, "p-4 sm:p-5")}>
                    <h2 className={cn("mb-4 flex items-center gap-2 font-semibold", PORTAL_TEXT)}>
                      <Users className={cn("h-4 w-4", fp.iconText)} />
                      Training faculty
                    </h2>
                    {faculty.length === 0 ? (
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                        No faculty assigned to this training yet. Admins can assign faculty from the camp
                        management page.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {faculty.map((member) => {
                          return (
                            <li
                              key={member.instructor_id}
                              className={cn(
                                "flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-3",
                                "border-[var(--border)]",
                              )}
                            >
                              <div className="min-w-0 space-y-0.5">
                                <p className={cn("font-medium", PORTAL_TEXT)}>{member.name}</p>
                                {member.job_title && (
                                  <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>{member.job_title}</p>
                                )}
                                {member.institution && (
                                  <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{member.institution}</p>
                                )}
                                {member.office && (
                                  <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{member.office}</p>
                                )}
                                {member.phone && (
                                  <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{member.phone}</p>
                                )}
                                <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{member.email}</p>
                              </div>
                              <Badge
                                variant={
                                  member.training_role === "lead" || member.training_role === "dean"
                                    ? "default"
                                    : "secondary"
                                }
                              >
                                {trainingFacultyRoleLabel(member.training_role)}
                              </Badge>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {tab === "modules" && <FacultyCampModuleSchedulePanel trainingId={Number(trainingId)} />}

          {tab === "projects" && <FacultyTrainingProjectsPanel projects={projects} onRefresh={load} />}

          {tab === "submissions" && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Input
                  className="min-w-0 flex-1 basis-48"
                  aria-label="Search submissions"
                  placeholder="Search camper, module or file"
                  value={term}
                  onChange={(e) => {
                    setTerm(e.target.value)
                    setPage(1)
                  }}
                />
                <Select
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="w-44" aria-label="Review status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All reviews</SelectItem>
                    {Array.from(new Set(submissions.map((r) => String(r.status)))).map((v) => (
                      <SelectItem key={v} value={v}>
                        {v.replaceAll("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Dialog
                open={!!review}
                onOpenChange={(v) => {
                  if (!v && !writing) setReview(null)
                }}
              >
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {review?.status === "approved" ? "Approve submission" : "Request revision"}
                    </DialogTitle>
                    <DialogDescription>{review?.name}</DialogDescription>
                  </DialogHeader>
                  <Textarea
                    aria-label="Review comments"
                    placeholder="Feedback for this camper"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <Button
                    disabled={writing || !note.trim()}
                    onClick={() => review && void reviewSubmission(review.id, review.status, note.trim())}
                  >
                    Save review
                  </Button>
                </DialogContent>
              </Dialog>
              {matches.length === 0 ? (
                <div className={cn(card, "p-8 text-center")}>
                  <FileCheck className={cn("mx-auto mb-2 h-8 w-8", fp.iconText)} />
                  <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                    {submissions.length ? "No matching submissions." : "No submissions yet."}
                  </p>
                </div>
              ) : (
                matches.slice((currentPage - 1) * 10, currentPage * 10).map((s) => {
                  return (
                    <div key={String(s.id)} className={cn("rounded-2xl border p-4", "border-[var(--border)]")}>
                      <p className={cn("font-medium", PORTAL_TEXT)}>{String(s.student_name)}</p>
                      <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>{String(s.module_title)}</p>
                      {typeof s.file_url === "string" && /^https:\/\//i.test(s.file_url) ? (
                        <a
                          className="mt-2 inline-block break-all text-sm underline"
                          href={s.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {String(s.file_name || "Open submission")}
                        </a>
                      ) : s.file_name ? (
                        <p className="text-sm">{String(s.file_name)}</p>
                      ) : null}
                      {s.content != null && (
                        <details className="my-2 text-sm">
                          <summary className="cursor-pointer">Submitted work</summary>
                          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--muted)] p-3">
                            {typeof s.content === "string" ? s.content : JSON.stringify(s.content, null, 2)}
                          </pre>
                        </details>
                      )}
                      <Badge className="mt-2">{String(s.status)}</Badge>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          className={cn("h-8 rounded-lg", solid)}
                          disabled={writing}
                          onClick={() => {
                            setNote(String(s.feedback ?? ""))
                            setReview({
                              id: Number(s.id),
                              name: [s.student_name, s.module_title].join(" · "),
                              status: "approved",
                            })
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          className={cn("h-8 rounded-lg", warning)}
                          disabled={writing}
                          onClick={() => {
                            setNote(String(s.feedback ?? ""))
                            setReview({
                              id: Number(s.id),
                              name: [s.student_name, s.module_title].join(" · "),
                              status: "revision_needed",
                            })
                          }}
                        >
                          Request revision
                        </Button>
                        <Button
                          size="sm"
                          className={cn("h-8 rounded-lg", solid)}
                          onClick={() => {
                            setSubmissionId(Number(s.id))
                            setFeedbackStudentId(String(s.student_id))
                            setFeedbackStrengths("")
                            setFeedbackImprovements("")
                            setFeedbackMessage("")
                            setFeedbackTitle(`Feedback: ${String(s.module_title)}`)
                            setTab("feedback")
                          }}
                        >
                          Send feedback card
                        </Button>
                      </div>
                    </div>
                  )
                })
              )}
              <LecturePagination
                count={matches.length}
                page={currentPage}
                change={setPage}
                size={10}
                label="Submissions"
              />
            </div>
          )}

          {tab === "discussions" && <FacultyCampDiscussions trainingId={Number(trainingId)} />}

          {tab === "awards" && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] items-start gap-4">
              <section className={cn(card, "space-y-3 p-4 sm:p-5")}>
                <h2 className={cn("font-semibold", PORTAL_TEXT)}>Assign faculty award</h2>
                <fieldset className="grid gap-2">
                  <legend className="mb-2 text-xs font-medium">Recognition</legend>
                  {FACULTY_AWARD_TYPES.map((t) => (
                    <label
                      key={t.id}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border px-3 py-3 cursor-pointer text-sm font-medium",
                        awardType === t.id
                          ? "border-[var(--cc-accent)] bg-[color-mix(in_srgb,var(--cc-accent)_10%,transparent)]"
                          : "border-[var(--border)]",
                      )}
                    >
                      <Trophy className="size-4 text-[var(--cc-accent)]" />
                      {t.label}
                      <input
                        type="radio"
                        name="award"
                        className="ml-auto accent-[var(--cc-accent)]"
                        checked={awardType === t.id}
                        onChange={() => setAwardType(t.id)}
                      />
                    </label>
                  ))}
                </fieldset>
                <Dialog
                  open={confirmAward}
                  onOpenChange={(v) => {
                    if (!writing) setConfirmAward(v)
                  }}
                >
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Confirm award</DialogTitle>
                      <DialogDescription>
                        Assign {FACULTY_AWARD_TYPES.find((t) => t.id === awardType)?.label} to{" "}
                        {enrolledStudents.find((st) => String(st.id) === awardStudentId)?.name} in{" "}
                        {training?.title}?
                      </DialogDescription>
                    </DialogHeader>
                    <Button disabled={writing} onClick={() => void assignAward()}>
                      Confirm assignment
                    </Button>
                  </DialogContent>
                </Dialog>
                <p className="text-xs font-medium">Recipient</p>
                <Select value={awardStudentId} onValueChange={setAwardStudentId}>
                  <SelectTrigger aria-label="Recipient" className="h-10 w-full rounded-lg">
                    <SelectValue placeholder={enrolledStudents.length ? "Select camper" : "No active campers"} />
                  </SelectTrigger>
                  <SelectContent>
                    {enrolledStudents.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  className={cn("h-9 rounded-lg", solid)}
                  onClick={() => setConfirmAward(true)}
                  disabled={writing || !enrolledStudents.some((s) => String(s.id) === awardStudentId)}
                >
                  Review award
                </Button>
              </section>
              <div className="space-y-4">
                <section className={cn(card, "p-4 sm:p-5")}>
                  <h2 className={cn("mb-3 font-semibold", PORTAL_TEXT)}>Current awards</h2>
                  {awards.length === 0 ? (
                    <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                      No awards assigned yet. People&apos;s Choice is auto-assigned from gallery votes.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {awards.map((a) => {
                        return (
                          <li
                            key={String(a.id)}
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm",
                              "border-[var(--border)]",
                            )}
                          >
                            <span className={PORTAL_TEXT}>{String(a.award_label ?? a.award_type)}</span>
                            <Badge>{String(a.student_name)}</Badge>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>

                <Link
                  prefetch={false}
                  href={FACULTY_DASHBOARD_BASE + "/summer-camp/certificates?trainingId=" + trainingId}
                  className={cn(card, "flex gap-3 items-center p-4 text-sm font-medium hover:underline")}
                >
                  <Trophy className="size-5 text-[var(--cc-accent)]" />
                  Design completion certificate →
                </Link>
              </div>
            </div>
          )}

          {tab === "feedback" && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] items-start gap-4">
              <section className={cn(card, "space-y-3 p-4 sm:p-5")}>
                <h2 className={cn("font-semibold", PORTAL_TEXT)}>Create faculty feedback card</h2>
                <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
                  Structured feedback students see on their Camp Graduation dashboard.
                </p>
                <Select
                  value={feedbackStudentId}
                  onValueChange={(v) => {
                    if (v === feedbackStudentId) return
                    if (
                      (feedbackTitle || feedbackMessage || feedbackStrengths || feedbackImprovements) &&
                      !window.confirm("Discard this feedback draft and switch campers?")
                    )
                      return
                    setFeedbackTitle("")
                    setFeedbackMessage("")
                    setFeedbackStrengths("")
                    setFeedbackImprovements("")
                    setFeedbackStudentId(v)
                    setSubmissionId(undefined)
                  }}
                >
                  <SelectTrigger aria-label="Recipient" className="h-10 w-full rounded-lg">
                    <SelectValue placeholder={enrolledStudents.length ? "Select camper" : "No active campers"} />
                  </SelectTrigger>
                  <SelectContent>
                    {enrolledStudents.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="block text-xs font-medium space-y-1.5">
                  <span>Card title</span>
                  <Input
                    placeholder="Card title"
                    value={feedbackTitle}
                    onChange={(e) => setFeedbackTitle(e.target.value)}
                  />
                </label>
                <label className="block text-xs font-medium space-y-1.5">
                  <span>Strengths (optional)</span>
                  <Input
                    placeholder="Strengths (optional)"
                    value={feedbackStrengths}
                    onChange={(e) => setFeedbackStrengths(e.target.value)}
                  />
                </label>
                <label className="block text-xs font-medium space-y-1.5">
                  <span>Areas for growth (optional)</span>
                  <Input
                    placeholder="Areas for growth (optional)"
                    value={feedbackImprovements}
                    onChange={(e) => setFeedbackImprovements(e.target.value)}
                  />
                </label>
                <label className="block text-xs font-medium space-y-1.5">
                  <span>Your message to the student</span>
                  <Textarea
                    className="min-h-[100px]"
                    placeholder="Your message to the student"
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                  />
                </label>
                <Button
                  size="sm"
                  className={cn("h-9 rounded-lg", solid)}
                  onClick={() => void sendFeedbackCard()}
                  disabled={
                    writing ||
                    !enrolledStudents.some((s) => String(s.id) === feedbackStudentId) ||
                    !feedbackTitle.trim() ||
                    !feedbackMessage.trim()
                  }
                >
                  Send feedback card
                </Button>
              </section>
              <aside className={cn(card, "break-words space-y-4 p-5")}>
                <p className="text-xs uppercase tracking-widest text-[var(--cc-accent)]">Card preview</p>
                <h3 className="text-xl font-semibold">{feedbackTitle || "Your card title"}</h3>
                <p className="text-sm font-medium">
                  {enrolledStudents.find((st) => String(st.id) === feedbackStudentId)?.name || "Select a camper"}
                </p>
                <p className="whitespace-pre-wrap text-sm">
                  {feedbackMessage || "Your message will appear here."}
                </p>
                {[
                  ["Strengths", feedbackStrengths],
                  ["Areas for growth", feedbackImprovements],
                ].map(
                  ([label, val]) =>
                    val && (
                      <div key={label} className="text-sm">
                        <strong>{label}</strong>
                        <p>{val}</p>
                      </div>
                    ),
                )}
              </aside>
            </div>
          )}
        </>
      )}
    </FacultySummerCampShell>
  )
}
