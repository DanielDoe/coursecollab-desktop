import type { QueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/lib/data/query-keys"
import { readClientScope, scopeToken } from "@/lib/data/scope"
import { fetchFacultyQuestionBank } from "@/lib/data/resources/faculty-reads"
import {
  fetchStudentAnnouncements,
  progressReviewOptions,
  fetchStudentCourseNotes,
  fetchStudentFlashcards,
  fetchStudentLectures,
  fetchStudentLectureBookmarks,
  fetchStudentLectureReminders,
  fetchStudentNotes,
} from "@/lib/data/resources/student-reads"
import { staleMsFor } from "@/lib/data/cache-times"

const HOVER_DELAY_MS = 140

const STUDENT_PREFETCH: Record<string, (queryClient: QueryClient) => Promise<unknown>> = {
  "/student/dashboard-v2": async () => {
    if (readClientScope().role !== "student") return
    try {
      const { fetchCurrentStudentDashboard } = await import("@/lib/dashboard-v2/student-stats-client")
      await fetchCurrentStudentDashboard()
    } catch {
      // Navigation will retry and surface errors in the dashboard.
    }
  },
  "/student/dashboard-v2/practice": async (qc) => {
    const { studentPracticeOptions } = await import("@/lib/data/resources/student-practice")
    const scope = readClientScope()
    if (scope.role !== "student") return
    const { studentId, topics, config } = studentPracticeOptions(scope)
    if (!studentId || String(studentId) !== scope.userId) return
    await Promise.all([qc.prefetchQuery(topics), qc.prefetchQuery(config)])
  },
  "/student/dashboard-v2/settings": async (qc) => {
    const scope = readClientScope()
    if (scope.role !== "student" || !scope.userId) return
    const { studentSettingsOptions } = await import("@/lib/data/resources/student-settings")
    return qc.prefetchQuery(studentSettingsOptions(scope.userId))
  },
  "/student/dashboard-v2/notes": async (qc) => {
    const scope = readClientScope()
    return Promise.all([
      qc.prefetchQuery({
        queryKey: queryKeys.student.notes(scope),
        queryFn: () => fetchStudentNotes(),
        staleTime: 120_000,
        gcTime: 15 * 60_000,
      }),
      qc.prefetchQuery({
        queryKey: queryKeys.student.courseNotes(scope),
        queryFn: () => fetchStudentCourseNotes(),
        staleTime: 120_000,
        gcTime: 15 * 60_000,
      }),
    ])
  },
  "/student/dashboard-v2/flashcards": async (qc) => {
    const scope = readClientScope()
    return qc.prefetchQuery({
      queryKey: queryKeys.student.flashcards(scope, false),
      queryFn: () => fetchStudentFlashcards(false),
      staleTime: staleMsFor("dynamic"),
    })
  },
  "/student/dashboard-v2/course-info/policies": async () => {
    const scope = readClientScope()
    if (scope.role !== "student" || !scope.userId) return
    return (await import("./student-policies")).readPolicies(scope).catch(() => undefined)
  },
  "/student/dashboard-v2/timeline": async () => {
    const scope = readClientScope()
    if (scope.role !== "student" || !scope.userId) return
    const { resolveStudentDisplayId, resolveStudentSection } = await import("@/lib/auth")
    return (await import("@/lib/student-semester-timeline-client"))
      .getStudentSemesterTimeline(scope.userId, resolveStudentDisplayId() || scope.userId, resolveStudentSection())
      .catch(() => undefined)
  },
  "/student/dashboard-v2/office-hours": async (qc) => {
    const scope = readClientScope()
    if (scope.role !== "student" || !scope.userId) return
    const { officeRequests } = await import("./office-requests")
    return qc.prefetchQuery(officeRequests(scope))
  },
  "/student/dashboard-v2/calendar": async (qc) => {
    const scope = readClientScope()
    if (scope.role !== "student" || !scope.userId) return
    const [{ calendarQueries }, { centralDateISO }] = await Promise.all([
      import("./student-calendar"),
      import("@/lib/timezone"),
    ])
    const q = calendarQueries(scopeToken(scope), scope.userId, centralDateISO(Date.now()).slice(0, 7))
    return Promise.all([qc.prefetchQuery(q.events), qc.prefetchQuery(q.classes), qc.prefetchQuery(q.goals)])
  },
  "/student/dashboard-v2/syllabus": async (qc) => {
    const scope = readClientScope()
    if (scope.role !== "student" || !scope.userId) return
    const { studentSyllabusOptions } = await import("./student-syllabus")
    return qc.prefetchQuery(studentSyllabusOptions(scope, scope.userId))
  },
  "/student/dashboard-v2/progress-review": async (qc) => {
    const scope = readClientScope()
    if (scope.role !== "student" || !scope.userId) return
    return qc.prefetchQuery(progressReviewOptions(scope))
  },
  "/student/dashboard-v2/announcements": async (qc) => {
    const scope = readClientScope()
    const studentId = scope.userId
    if (!studentId) return
    return qc.prefetchQuery({
      queryKey: queryKeys.student.announcements(scope, studentId),
      queryFn: () => fetchStudentAnnouncements(studentId, true),
      staleTime: staleMsFor("dynamic"),
    })
  },
  "/student/dashboard-v2/lectures": async (qc) => {
    const scope = readClientScope()
    const studentId = scope.userId
    if (!studentId) return
    const staleTime = staleMsFor("normal")
    return Promise.all([
      qc.prefetchQuery({
        queryKey: queryKeys.student.lectures(scope, studentId),
        queryFn: () => fetchStudentLectures(studentId, true),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: queryKeys.student.lectureBookmarks(scope, studentId),
        queryFn: () => fetchStudentLectureBookmarks(studentId, true),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: queryKeys.student.lectureReminders(scope, studentId),
        queryFn: () => fetchStudentLectureReminders(studentId, true),
        staleTime,
      }),
    ])
  },
}

function assessmentPrefetch(kind: string) {
  return async (qc: QueryClient) => {
    const { assessmentQueries } = await import("./faculty-assessment-queries")
    const { list, sections } = assessmentQueries(kind)
    await Promise.all([list.enabled && qc.prefetchQuery(list), sections.enabled && qc.prefetchQuery(sections)])
  }
}

const letterPrefetch = async (qc: QueryClient) => {
  const opts = (await import("@/components/instructor/recommendations/use-letter-inbox")).letterInboxQuery()
  if (opts.enabled) await qc.prefetchQuery(opts)
}
const tradePrefetch = async (qc: QueryClient) => {
  const opts = (await import("./faculty-trades")).tradeOverview()
  if (opts.enabled) await qc.prefetchQuery(opts)
}
const officePrefetch = async (qc: QueryClient) => {
  const opts = (await import("./faculty-office-hours")).inboxQuery()
  if (opts.enabled) await qc.prefetchQuery(opts)
}
const campersPrefetch = async (qc: QueryClient) => {
  const opts = (await import("./faculty-campers")).campersQuery()
  if (opts.enabled) await qc.prefetchQuery(opts)
}
const directoryPrefetch = async (qc: QueryClient) => {
  const opts = (await import("./faculty-directory")).directoryQuery()
  if (opts.enabled) await qc.prefetchQuery(opts)
}
const attendancePrefetch = async (qc: QueryClient) => {
  const opts = (await import("./faculty-attendance")).attendanceAnalytics()
  if (opts.enabled) await qc.prefetchQuery(opts)
}
const evaluationPrefetch = async (qc: QueryClient) => {
  const opts = (await import("./faculty-evaluations")).evaluationOverview()
  if (opts.enabled) await qc.prefetchQuery(opts)
}
const pointsPrefetch = async (qc: QueryClient) => (await import("./faculty-classroom")).prefetchPoints(qc)
function accountPrefetch(path: "profile" | "membership") {
  return async (qc: QueryClient) => {
    const [{ accountQuery, planCatalog }, { facultyOfferingsQuery }] = await Promise.all([
      import("./faculty-account"),
      import("./faculty-offerings"),
    ])
    const actor = facultyOfferingsQuery().queryKey[1]
    if (!actor) return
    const plans = path === "membership"
    const options = accountQuery(path, String(actor), true, plans ? 30000 : 60000)
    await Promise.all([
      qc.prefetchQuery(options),
      plans && qc.prefetchQuery(planCatalog),
    ])
  }
}

const FACULTY_PREFETCH: Record<string, (queryClient: QueryClient) => Promise<unknown>> = {
  "/instructor/dashboard-v2/calendar": async (qc) => {
    const { calendarQuery } = await import("./faculty-calendar")
    const options = calendarQuery()
    if (options.enabled) await qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/management/sessions": async (qc) => {
    const { termWorkspaceQuery } = await import("@/lib/data/faculty-terms")
    return qc.prefetchQuery(termWorkspaceQuery())
  },
  "/instructor/dashboard-v2/cora": async () => {
    const { listFacultyTeachingTools } = await import("@/lib/cora/faculty-cora-client")
    return listFacultyTeachingTools().catch(() => undefined)
  },
  "/instructor/dashboard-v2": async (qc) => {
    const { primeFacultyDashboard } = await import("@/lib/dashboard-v2/faculty-queries")
    return primeFacultyDashboard(qc)
  },
  "/instructor/dashboard-v2/content/flashcards": async (qc) => {
    const { deckLibrary } = await import("./faculty-flashcards")
    const options = deckLibrary()
    if (options.enabled) await qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/content/practice": async (qc) => {
    const { practiceQuery } = await import("./faculty-practice")
    const options = practiceQuery("topics")
    if (options.enabled) return qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/content/lectures": async (qc) => {
    const { lectureOptions } = await import("@/lib/data/faculty-lectures")
    const options = lectureOptions()
    if (options.enabled && options.queryKey[0] === "faculty-lectures") return qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/content/syllabus": async (qc) => {
    const { syllabusQuery } = await import("@/lib/data/faculty-syllabus")
    const { buildInstructorApiHeaders } = await import("@/lib/instructor-api-headers")
    if (!buildInstructorApiHeaders()["x-session-id"]) return
    const options = syllabusQuery()
    if (options.enabled) return qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/communication/announcements": async (qc) => {
    const { feedOptions } = await import("@/hooks/data/use-faculty-announcements-query")
    const options = feedOptions()
    if (options.enabled) return qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/course/playground": async (qc) => {
    const { playgroundLibrary } = await import("./faculty-playground")
    const options = playgroundLibrary()
    if (options.enabled) await qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/content/notes": async (qc) => {
    const { notesLibrary } = await import("@/hooks/data/use-faculty-course-notes-query")
    const options = notesLibrary()
    if (options.enabled) await qc.prefetchQuery(options)
  },
  "/instructor/dashboard-v2/management/students": directoryPrefetch,
  "/instructor/dashboard-v2/campers": campersPrefetch,
  "/instructor/dashboard-v2/recommendations/all": letterPrefetch,
  "/instructor/dashboard-v2/learning-center/office-hours": officePrefetch,
  "/instructor/dashboard-v2/students/trade-center": tradePrefetch,
  "/instructor/dashboard-v2/assessments/attendance": attendancePrefetch,
  "/instructor/dashboard-v2/assessments/course-evaluations": evaluationPrefetch,
  "/instructor/dashboard-v2/assessments/classroom-points": pointsPrefetch,
  "/instructor/dashboard-v2/assessments/quizzes": assessmentPrefetch("quiz"),
  "/instructor/dashboard-v2/assessments/homework": assessmentPrefetch("homework"),
  "/instructor/dashboard-v2/assessments/mid-semester": assessmentPrefetch("mid_semester"),
  "/instructor/dashboard-v2/assessments/finals": assessmentPrefetch("final"),
  "/instructor/dashboard-v2/assessments/quizzes/question-bank": async (qc) => {
    const scope = readClientScope()
    return qc.prefetchQuery({
      queryKey: queryKeys.faculty.questionBank(scope),
      queryFn: fetchFacultyQuestionBank,
      staleTime: 90000,
    })
  },
}

const FACULTY_ALIASES: Record<string, (queryClient: QueryClient) => Promise<unknown>> = {
  "/faculty/dashboard/settings": accountPrefetch("profile"),
  "/faculty/dashboard/membership": accountPrefetch("membership"),
  "/faculty/dashboard/calendar": FACULTY_PREFETCH["/instructor/dashboard-v2/calendar"],
  "/faculty/dashboard/management/sessions": FACULTY_PREFETCH["/instructor/dashboard-v2/management/sessions"],
  "/faculty/dashboard/cora": FACULTY_PREFETCH["/instructor/dashboard-v2/cora"],
  "/faculty/dashboard": FACULTY_PREFETCH["/instructor/dashboard-v2"],
  "/faculty/dashboard/content/flashcards": FACULTY_PREFETCH["/instructor/dashboard-v2/content/flashcards"],
  "/faculty/dashboard/content/practice": FACULTY_PREFETCH["/instructor/dashboard-v2/content/practice"],
  "/faculty/dashboard/content/lectures": FACULTY_PREFETCH["/instructor/dashboard-v2/content/lectures"],
  "/faculty/dashboard/content/syllabus": FACULTY_PREFETCH["/instructor/dashboard-v2/content/syllabus"],
  "/faculty/dashboard/communication/announcements":
    FACULTY_PREFETCH["/instructor/dashboard-v2/communication/announcements"],
  "/faculty/dashboard/course/playground": FACULTY_PREFETCH["/instructor/dashboard-v2/course/playground"],
  "/faculty/dashboard/content/notes": FACULTY_PREFETCH["/instructor/dashboard-v2/content/notes"],
  "/faculty/dashboard/management/students": directoryPrefetch,
  "/faculty/dashboard/campers": campersPrefetch,
  "/faculty/dashboard/recommendations/all": letterPrefetch,
  "/faculty/dashboard/learning-center/office-hours": officePrefetch,
  "/faculty/dashboard/students/trade-center": tradePrefetch,
  "/faculty/dashboard/assessments/attendance": attendancePrefetch,
  "/faculty/dashboard/assessments/course-evaluations": evaluationPrefetch,
  "/faculty/dashboard/assessments/classroom-points": pointsPrefetch,
  "/faculty/dashboard/assessments/quizzes": assessmentPrefetch("quiz"),
  "/faculty/dashboard/assessments/homework": assessmentPrefetch("homework"),
  "/faculty/dashboard/assessments/mid-semester": assessmentPrefetch("mid_semester"),
  "/faculty/dashboard/assessments/finals": assessmentPrefetch("final"),
  "/faculty/dashboard/assessments/quizzes/question-bank":
    FACULTY_PREFETCH["/instructor/dashboard-v2/assessments/quizzes/question-bank"],
}

const ROUTE_PREFETCH = { ...STUDENT_PREFETCH, ...FACULTY_PREFETCH, ...FACULTY_ALIASES }

export function prefetchRouteData(queryClient: QueryClient, href: string) {
  const path = href.split(/[?#]/, 1)[0] ?? href
  if (typeof document !== "undefined" && document.hidden) return
  if (typeof navigator !== "undefined") {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
    if (navigator.onLine === false || connection?.saveData) return
  }
  const run = ROUTE_PREFETCH[path]
  if (!run) return
  // A failed speculative import must not interrupt navigation. The page retries normally.
  void run(queryClient).catch(() => undefined)
}

export function createHoverPrefetch(queryClient: QueryClient) {
  let timer: ReturnType<typeof setTimeout> | null = null
  let lastHref = ""

  return {
    onEnter(href: string) {
      if (timer) clearTimeout(timer)
      lastHref = href
      timer = setTimeout(() => {
        timer = null
        prefetchRouteData(queryClient, lastHref)
      }, HOVER_DELAY_MS)
    },
    onLeave() {
      if (timer) clearTimeout(timer)
      timer = null
    },
  }
}

export function isPrefetchableHref(href: string): boolean {
  const path = href.split(/[?#]/, 1)[0] ?? href
  return path in ROUTE_PREFETCH
}
