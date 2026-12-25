const MAX_CACHED_CHARS = 750_000

const READ_PREFIXES = [
  "/api/announcements",
  "/api/calendar/",
  "/api/classroom-points",
  "/api/grades/",
  "/api/lectures",
  "/api/student/announcements",
  "/api/student/calendar",
  "/api/student/course-notes",
  "/api/student/dashboard",
  "/api/student/digital-notes",
  "/api/student/finals",
  "/api/student/flashcards",
  "/api/student/homework-history",
  "/api/student/info",
  "/api/student/lectures",
  "/api/student/membership",
  "/api/student/mid-semesters",
  "/api/student/office-hours",
  "/api/student/profile",
  "/api/student/projects",
  "/api/student/quiz-history",
  "/api/student/quizzes",
  "/api/student/syllabus",
  "/api/syllabus",
]

type CachedGet = {
  body: string
  status: number
  statusText: string
  headers: [string, string][]
}

const cache = new Map<string, CachedGet>()

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input
  if (input instanceof URL) return input.toString()
  return input.url
}

function pathnameOf(url: string): string {
  try {
    return url.startsWith("http") ? new URL(url).pathname : url.split("?")[0]
  } catch {
    return url.split("?")[0]
  }
}

function isReadPath(pathname: string): boolean {
  if (pathname.includes("heartbeat") || pathname.includes("attempt") || pathname.includes("save-answer")) {
    return false
  }
  return READ_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))
}

function wantsBypass(init?: RequestInit): boolean {
  if (init?.cache === "reload" || init?.cache === "no-store") return true
  const headers = new Headers(init?.headers)
  return headers.get("x-cc-refresh") === "1"
}

export function clearStudentReadCache(): void {
  cache.clear()
}

export function dropStudentReadsFor(url: string): void {
  const path = pathnameOf(url)
  const prefix = READ_PREFIXES.find((item) => path === item || path.startsWith(item))
  if (!prefix) return
  for (const key of cache.keys()) {
    const keyPath = pathnameOf(key)
    if (keyPath === prefix || keyPath.startsWith(prefix)) cache.delete(key)
  }
}

export function readCachedStudentGet(input: RequestInfo | URL, init?: RequestInit): Response | null {
  if (typeof window === "undefined" || wantsBypass(init)) return null
  const url = requestUrl(input)
  if (!isReadPath(pathnameOf(url))) return null
  const hit = cache.get(url)
  if (!hit) return null
  return new Response(hit.body, {
    status: hit.status,
    statusText: hit.statusText,
    headers: hit.headers,
  })
}

export async function storeCachedStudentGet(
  input: RequestInfo | URL,
  _init: RequestInit | undefined,
  response: Response,
): Promise<void> {
  if (typeof window === "undefined" || !response.ok) return
  const url = requestUrl(input)
  if (!isReadPath(pathnameOf(url))) return
  const type = response.headers.get("content-type") ?? ""
  if (!type.includes("json")) return
  const body = await response.clone().text()
  if (body.length > MAX_CACHED_CHARS) return
  cache.set(url, {
    body,
    status: response.status,
    statusText: response.statusText,
    headers: [["content-type", "application/json"]],
  })
}

if (typeof window !== "undefined") {
  const clear = () => clearStudentReadCache()
  window.addEventListener("cc-course-switched", clear)
  window.addEventListener("cc-session-reset", clear)
  window.addEventListener("student-data-refresh", clear)
  window.addEventListener("classroom-points-updated", () => dropStudentReadsFor("/api/classroom-points"))
  window.addEventListener("student-grades-updated", () => {
    dropStudentReadsFor("/api/grades/")
    dropStudentReadsFor("/api/student/quiz-history")
    dropStudentReadsFor("/api/student/homework-history")
    dropStudentReadsFor("/api/student/quizzes")
    dropStudentReadsFor("/api/student/finals")
    dropStudentReadsFor("/api/student/mid-semesters")
  })
  window.addEventListener("student-assessments-updated", () => {
    dropStudentReadsFor("/api/student/quizzes")
    dropStudentReadsFor("/api/student/homework-history")
    dropStudentReadsFor("/api/student/quiz-history")
    dropStudentReadsFor("/api/student/finals")
    dropStudentReadsFor("/api/student/mid-semesters")
  })
}
