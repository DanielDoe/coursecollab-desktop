// Compile read routes alongside the page on local Next development servers.
// OPTIONS never reads student records or submits forms. Production routes are prebuilt.
const prepared = new Map<string, number>()
export function prepareStudentModule(href: string) {
  if (process.env.NODE_ENV !== "development") return
  const routes: Record<string, string[]> = {
    "schedule-adjustment": ["student/schedule-adjustments"],
    "course-info/course-evaluation": ["student/course-evaluation"],
    recommendations: ["student/recommendations", "student/recommendations/meta"],
    settings: ["student/profile","student/calendar/feed"],
  }
  const key = href.split("?")[0].replace(/^\/student\/dashboard-v2\//, "")
  for (const path of routes[key] ?? []) {
    if (Date.now() - (prepared.get(path) ?? 0) < 60000) continue
    prepared.set(path, Date.now())
    void fetch("/api/" + path, {
      method:"OPTIONS", credentials:"omit", redirect:"manual", signal:AbortSignal.timeout(15000),
    }).catch(() => prepared.delete(path))
  }
}
