import { formatInTimeZone, fromZonedTime } from "date-fns-tz"
import { getDisplayTimezone } from "@/lib/user-timezone"

export const CENTRAL_TIMEZONE = "America/Chicago"
export const TIMEZONE = CENTRAL_TIMEZONE

/** PostgreSQL timestamp without time zone is UTC in CourseCollab.
 * Only the instructor's unzoned form values are Central wall clocks. */
export function ensureUtcDate(value: Date | string | number): Date {
  if (value instanceof Date) return new Date(value.getTime())
  if (typeof value === "number") return new Date(value)
  if (typeof value !== "string" || !value.trim()) return new Date(NaN)
  let text = value.trim().replace(/^(\d{4}-\d\d-\d\d) /, "$1T")
  if (/^\d{4}-\d\d-\d\dT/.test(text)) {
    text = text.replace(/([+-]\d\d)$/, "$1:00").replace(/([+-]\d\d)(\d\d)$/, "$1:$2")
    if (!/(Z|[+-]\d\d:\d\d)$/i.test(text)) text += "Z"
  }
  return new Date(text)
}

export class ScheduleTimeError extends Error {}

type Boundary = "open" | "close"
const wallPattern = "yyyy-MM-dd'T'HH:mm:ss.SSS"

/** Offset-bearing strings already represent instants. A repeated fall hour
 * opens at its first occurrence and closes at its last unless explicitly zoned. */
export function scheduleInstant(input: string | null | undefined, boundary: Boundary): string | null {
  if (input == null || input === "") return null
  if (typeof input !== "string") throw new ScheduleTimeError("Enter a valid Central date and time.")
  const text = input.trim().replace(" ", "T")
  if (!text) return null
  const match =
    /^(\d{4}-\d\d-\d\d)(?:T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,9}))?)?(Z|[+-]\d\d(?::?\d\d)?)?)?$/i.exec(
      text,
    )
  if (
    !match ||
    !Number.isFinite(Date.parse(match[1])) ||
    new Date(match[1]).toISOString().slice(0, 10) !== match[1]
  )
    throw new ScheduleTimeError("Enter a valid Central date and time.")
  if (match[6]) {
    const instant = ensureUtcDate(text)
    if (!Number.isFinite(instant.getTime())) throw new ScheduleTimeError("Invalid time zone offset.")
    return instant.toISOString()
  }
  const clock = match[2]
    ? match[2] + ":" + match[3] + ":" + (match[4] || "00") + "." + (match[5] || "").slice(0, 3).padEnd(3, "0")
    : boundary === "close"
      ? "23:59:59.999"
      : "00:00:00.000"
  const wall = match[1] + "T" + clock
  const candidate = fromZonedTime(wall, CENTRAL_TIMEZONE).getTime()
  const other = candidate + (boundary === "close" ? 3600000 : -3600000)
  for (const ms of [other, candidate]) {
    if (Number.isFinite(ms) && formatInTimeZone(ms, CENTRAL_TIMEZONE, wallPattern) === wall)
      return new Date(ms).toISOString()
  }
  throw new ScheduleTimeError(
    "This Central time does not exist because clocks spring forward. Choose another time.",
  )
}

export function convertCentralDateTimeToUtcISO(date: string, time: string): string | null {
  if (!date || !time) return null
  return scheduleInstant(date + "T" + time, "open")
}

export function parseClientAvailabilityToUtcIso(
  input: string | null | undefined,
  boundary: Boundary = "open",
) {
  return scheduleInstant(input, boundary)
}

export function utcIsoToDbTimestamp(iso: string | null | undefined): string | null {
  if (!iso) return null
  return ensureUtcDate(iso)
    .toISOString()
    .replace("T", " ")
    .replace(/(?:\.000)?Z$/, "")
}

export function scheduleTimestamp(input: string | null | undefined, boundary: Boundary) {
  return utcIsoToDbTimestamp(scheduleInstant(input, boundary))
}

export function availabilityInstantFromDb(value: Date | string | number | null | undefined): Date | null {
  if (value == null) return null
  const date = ensureUtcDate(value)
  return Number.isFinite(date.getTime()) ? date : null
}

/** Course schedules always display Central Time, including on devices in other time zones. */
export function formatCentralDateTime(value: Date | string | number, pattern = "MMM d, yyyy • h:mm a z") {
  const date = ensureUtcDate(value)
  return Number.isFinite(date.getTime()) ? formatInTimeZone(date, CENTRAL_TIMEZONE, pattern) : "—"
}

export function formatAppDateTime(value: Date | string | number, pattern = "MMM d, yyyy • h:mm a z") {
  const date = ensureUtcDate(value)
  return Number.isFinite(date.getTime()) ? formatInTimeZone(date, getDisplayTimezone(), pattern) : "—"
}

/**
 * Convenience helper for formatting just the date portion in the user's display timezone.
 */
export function formatCentralDate(value: Date | string | number, pattern = "MMM d, yyyy") {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
    return formatInTimeZone(ensureUtcDate(value), "UTC", pattern)
  return formatCentralDateTime(value, pattern)
}

/**
 * Convenience helper for formatting just the time portion in Central Time.
 */
export function formatCentralTime(value: Date | string | number, pattern = "h:mm a z") {
  return formatCentralDateTime(value, pattern)
}

/**
 * Returns the Central Time date formatted for form inputs (yyyy-MM-dd).
 */
export function centralDateISO(value: Date | string | number) {
  const utcDate = ensureUtcDate(value)
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: CENTRAL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  const parts = formatter.formatToParts(utcDate)
  const year = parts.find((p) => p.type === "year")?.value
  const month = parts.find((p) => p.type === "month")?.value
  const day = parts.find((p) => p.type === "day")?.value
  return `${year}-${month}-${day}`
}

/**
 * Returns the Central Time clock value formatted for form inputs (HH:mm).
 */
export function centralTime24(value: Date | string | number) {
  const utcDate = ensureUtcDate(value)
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: CENTRAL_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
  return formatter.format(utcDate)
}

/**
 * Backwards compatible helper for existing components that expect the old dbTimeToCDT name.
 */
export function dbTimeToCDT(value: Date | string | number, pattern = "MMM d, yyyy • h:mm a z") {
  if (!value) {
    return "N/A"
  }
  return formatCentralDateTime(value, pattern)
}

/**
 * Format a date to CDT timezone using a general purpose string output.
 */
export function formatToCDT(date: Date | string, pattern = "M/d/yyyy, h:mm:ss a z"): string {
  return formatCentralDateTime(date, pattern)
}

/**
 * Format date with custom options in CDT by mapping Intl options to a best-effort pattern.
 */
export function formatDateCDT(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  if (!options) {
    return formatCentralDateTime(date, "MM/dd/yyyy, hh:mm a z")
  }

  const parts: string[] = []

  if (options.month === "short") parts.push("MMM")
  else if (options.month === "long") parts.push("MMMM")
  else if (options.month) parts.push("MM")

  if (options.day === "numeric") parts.push("d")
  else if (options.day === "2-digit") parts.push("dd")

  if (options.year === "numeric") parts.push("yyyy")

  let pattern = parts.filter(Boolean).join(" ")

  if (options.hour) {
    pattern += pattern ? " • " : ""
    pattern += options.hour === "2-digit" ? "hh" : "h"
    pattern += options.minute ? ":mm" : ""
    if (options.second) pattern += ":ss"
    pattern += options.hour12 === false ? "" : " a"
  }

  if (!pattern) {
    pattern = "MMM d, yyyy, h:mm a"
  }

  return formatCentralDateTime(date, pattern)
}

/**
 * Get current time in CDT as a Date instance.
 */
export function nowInCDT(): Date {
  const iso = formatInTimeZone(new Date(), CENTRAL_TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssXXX")
  return new Date(iso)
}

/**
 * Format for quiz availability times.
 */
export function formatQuizTime(dbTimestamp: string | Date): string {
  if (!dbTimestamp) return "Not set"
  return formatCentralDateTime(dbTimestamp, "MMM d • h:mm a z")
}

/** A legacy pool stored some starts as Central wall clocks. Use the paired
 * instant only when it independently matches that wall clock. Imported and
 * reopened attempts may have a different insertion timestamp. */
export function attemptStartInstant(start: Date | string, paired?: Date | string | null): Date {
  const raw = ensureUtcDate(start)
  const instant = availabilityInstantFromDb(paired)
  if (!instant || Math.abs(raw.getTime() - instant.getTime()) < 1000) return raw
  const centralWall = formatInTimeZone(instant, CENTRAL_TIMEZONE, wallPattern)
  return Math.abs(ensureUtcDate(centralWall).getTime() - raw.getTime()) < 1000 ? instant : raw
}
