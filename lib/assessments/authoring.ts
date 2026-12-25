import { scheduleInstant, ScheduleTimeError, ensureUtcDate, CENTRAL_TIMEZONE } from "@/lib/timezone"
import { formatInTimeZone } from "date-fns-tz"
export const DEFAULT_TIME_LIMITS: Record<string, number> = {
  true_false: 30,
  mcq: 50,
  select_all: 60,
  fill_blank: 45,
  code_output: 75,
  code_debug: 90,
  fill_code: 60,
  trace_logic: 80,
  scenario_match: 70,
  multi_output: 80,
  code_reorder: 100,
  code_problem: 150,
  trace_output: 90,
  debug_code: 120,
  code_write: 420,
  code_explain: 120,
}

export function windowError(start?: string | null, end?: string | null) {
  try {
    const a = scheduleInstant(start, "open"),
      b = scheduleInstant(end, "close")
    if (a && b && Date.parse(a) >= Date.parse(b)) return "Closing time must be after opening time."
    return ""
  } catch (error) {
    return error instanceof ScheduleTimeError ? error.message : "Invalid schedule."
  }
}
export function wallTime(date?: string | null) {
  return date ? formatInTimeZone(ensureUtcDate(date), CENTRAL_TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss") : ""
}
export function preserveInstant(input: string, original?: string | null) {
  if (!input) return null
  return original && wallTime(original) === input ? ensureUtcDate(original).toISOString() : input
}
export function scheduleLabel(input: string | null | undefined, boundary: "open" | "close", locale?: string) {
  const instant = scheduleInstant(input, boundary)
  if (!instant) return boundary === "open" ? "When published" : "No deadline"
  return new Intl.DateTimeFormat(locale, {
    timeZone: CENTRAL_TIMEZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(instant))
}

/** Compact, plain text for search lists. Keep Markdown and code intact in the actual editor. */
export function questionSummary(value: string | null | undefined) {
  return (
    (value ?? "")
      .replace(/```[\w+-]*|`|\*\*|^#{1,6}\s+/gm, "")
      .replace(/\\r\\n|\\n(?=\\n|\s|[A-Za-z#])/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "Untitled question"
  )
}
