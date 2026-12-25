import type { ProjectAiGradingSettings, ProjectCourseLevel } from "@/lib/projects/project-integrity-types"

export const RUBRIC_VERSION = "evidence-centered-2026-11"

export type ContributionInput = {
  studentId: number
  quality: number
}

export type SuggestedIndividualGrade = {
  studentId: number
  projectPercent: number
  quality: number
  averageQuality: number
  rawAdjustment: number
  appliedAdjustment: number
  suggestedPercent: number
  solo: boolean
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function round2(value: number) {
  return Math.round(value * 100) / 100
}

/** Suggested individual percent. Equal quality, or a solo project, stays at the group grade. */
export function suggestIndividualGrades(
  projectPercent: number,
  members: ContributionInput[],
  settings: Pick<
    ProjectAiGradingSettings,
    "contribution_mode" | "contribution_sensitivity" | "contribution_max_up" | "contribution_max_down"
  >,
): SuggestedIndividualGrade[] {
  const G = clamp(Number(projectPercent) || 0, 0, 100)
  if (members.length === 0) return []
  if (members.length === 1 || settings.contribution_mode !== "contribution_adjusted") {
    return members.map((member) => ({
      studentId: member.studentId,
      projectPercent: G,
      quality: clamp(member.quality, 0, 100),
      averageQuality: clamp(member.quality, 0, 100),
      rawAdjustment: 0,
      appliedAdjustment: 0,
      suggestedPercent: G,
      solo: members.length === 1,
    }))
  }
  const qualities = members.map((member) => clamp(Number(member.quality) || 0, 0, 100))
  const average = qualities.reduce((sum, value) => sum + value, 0) / qualities.length
  const k = Number(settings.contribution_sensitivity) || 0
  const up = Math.max(0, Number(settings.contribution_max_up) || 0)
  const down = Math.max(0, Number(settings.contribution_max_down) || 0)
  return members.map((member, index) => {
    const quality = qualities[index]
    const raw = k * (quality - average)
    const applied = clamp(raw, -down, up)
    return {
      studentId: member.studentId,
      projectPercent: G,
      quality,
      averageQuality: round2(average),
      rawAdjustment: round2(raw),
      appliedAdjustment: round2(applied),
      suggestedPercent: round2(clamp(G + applied, 0, 100)),
      solo: false,
    }
  })
}

export function rollupSectionScores(
  rows: Array<{ score: number; maxScore: number }>,
  assignmentMax: number,
) {
  const earned = round2(rows.reduce((sum, row) => sum + (Number(row.score) || 0), 0))
  const possible = round2(rows.reduce((sum, row) => sum + (Number(row.maxScore) || 0), 0))
  const cap = Number(assignmentMax) > 0 ? Number(assignmentMax) : possible
  const points = possible > 0 ? round2((earned / possible) * cap) : 0
  const percent = cap > 0 ? round2((points / cap) * 100) : 0
  return { earned, possible, cap, points, percent }
}

export function inferCourseLevel(courseCode: string | null | undefined): ProjectCourseLevel {
  const code = (courseCode || "").toUpperCase()
  if (code.includes("1301") || code.includes("1304")) return "introductory"
  if (code.includes("4325")) return "advanced"
  return "intermediate"
}

export function courseLevelGuidance(level: ProjectCourseLevel, courseCode?: string | null) {
  const code = (courseCode || "").toUpperCase()
  if (level === "introductory" || code.includes("1301") || code.includes("1304")) {
    return "Introductory software course. Credit meaningful programming, problem solving, algorithms, working features, interface design, debugging, and testing. Web, desktop, mobile, and console apps are all valid. Do not expect industrial architecture or production engineering practices unless this section's rubric explicitly requires them. Legitimate AI-assisted development still requires the student to show they understand the work."
  }
  if (level === "advanced" || code.includes("4325")) {
    return "Embedded systems course. Emphasize ARM microcontroller selection, hardware and software integration, the design that was actually built, technical correctness, experimental observations, testing evidence, and engineering explanation. Qualitative observations can earn partial credit when numbers are missing. Still deduct for inadequate measurements and unsupported performance claims."
  }
  return "Undergraduate course. Grade at the level of this course, not as a graduate thesis or a production release."
}

export function groupSizeGuidance(groupSize: number, settings: ProjectAiGradingSettings) {
  if (groupSize <= 1 && settings.apply_solo_expectations) {
    return "This is an individual project (1 student). Do not deduct for missing team coordination, peer contribution records, or work divided among members. Grade ownership, planning, integration, and reflection instead. Keep this section's maximum points. Do not add bonus points and do not excuse missing essential functionality. A meaningful partial implementation of an ambitious project earns partial credit."
  }
  if (groupSize === 2 && settings.apply_group_expectations) {
    return "Small group of 2. Collaboration criteria apply only where the rubric requires them. Do not expect the breadth of a larger team unless the rubric says so."
  }
  if (groupSize >= 3 && settings.apply_group_expectations) {
    return "Group of 3 or more. Collaboration and a broader implementation can be required when the rubric says so."
  }
  return "Grade the submitted work against this section's rubric."
}

export type CalibrationStats = {
  count: number
  mean: number | null
  median: number | null
  below70: number
  from80to89: number
  from90: number
  lowConfidence: number
}

export function calibrationStats(percents: number[], lowConfidence = 0): CalibrationStats {
  const values = percents.filter((value) => Number.isFinite(value)).map((value) => clamp(value, 0, 100)).sort((a, b) => a - b)
  if (!values.length) {
    return { count: 0, mean: null, median: null, below70: 0, from80to89: 0, from90: 0, lowConfidence }
  }
  const mean = round2(values.reduce((sum, value) => sum + value, 0) / values.length)
  const mid = Math.floor(values.length / 2)
  const median = values.length % 2 ? round2(values[mid]) : round2((values[mid - 1] + values[mid]) / 2)
  return {
    count: values.length,
    mean,
    median,
    below70: values.filter((value) => value < 70).length,
    from80to89: values.filter((value) => value >= 80 && value < 90).length,
    from90: values.filter((value) => value >= 90).length,
    lowConfidence,
  }
}
