/**
 * Document titles for major routes. Never interpolate student names, emails, or scores.
 */
export type TitleRule = { prefix: string; title: string }

export const DOCUMENT_TITLE_RULES: readonly TitleRule[] = [
  { prefix: "/student/login", title: "Student sign in" },
  { prefix: "/faculty/login", title: "Faculty sign in" },
  { prefix: "/instructor/login", title: "Faculty sign in" },
  { prefix: "/admin/login", title: "Platform sign in" },
  { prefix: "/institution/login", title: "Institution sign in" },
  { prefix: "/institution/signup", title: "Institution sign up" },
  { prefix: "/student/forgot-password", title: "Reset password" },
  { prefix: "/student/reset-password", title: "Reset password" },
  { prefix: "/student/change-password", title: "Change password" },
  { prefix: "/student/dashboard-v2/cora", title: "Cora" },
  { prefix: "/student/dashboard-v2/codebench", title: "CodeBench" },
  { prefix: "/student/dashboard-v2/lectures", title: "Lectures" },
  { prefix: "/student/dashboard-v2/practice", title: "Practice" },
  { prefix: "/student/dashboard-v2/grades", title: "Grades" },
  { prefix: "/student/take-quiz", title: "Assessment" },
  { prefix: "/student/quiz", title: "Assessment" },
  { prefix: "/student/dashboard-v2", title: "Student dashboard" },
  { prefix: "/instructor/dashboard-v2/cora", title: "Cora" },
  { prefix: "/instructor/dashboard-v2/codebench", title: "CodeBench" },
  { prefix: "/instructor/dashboard-v2", title: "Faculty dashboard" },
  { prefix: "/admin/dashboard-v2", title: "Platform admin" },
  { prefix: "/institution/dashboard", title: "Institution dashboard" },
  { prefix: "/guest", title: "Career dashboard" },
]

export function documentTitleForPath(pathname: string | null | undefined): string {
  const path = (pathname || "/").split("?")[0] || "/"
  const match = DOCUMENT_TITLE_RULES.find((rule) => path === rule.prefix || path.startsWith(`${rule.prefix}/`))
  return match ? `${match.title} · CourseCollab` : "CourseCollab"
}

export function titleExposesSensitiveData(title: string): boolean {
  return /@|score\s*\d|attempt\s*#?\d{3,}/i.test(title)
}
