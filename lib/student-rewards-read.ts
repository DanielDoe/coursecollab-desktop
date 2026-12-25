"use client"

import { studentApiFetch } from "@/lib/auth"

// Share in-flight GETs. Only attendance summaries survive navigation, for up to 15s.
type Entry = { pending: Promise<Response>; until: number }
const reads = new Map<string, Entry>()

export function invalidateRewardsReads() {
  reads.clear()
}

export async function rewardsRead(url: string, init?: RequestInit) {
  // Reading scope for a background poll must not refresh the student's session.
  const student = JSON.parse(localStorage.getItem("studentSession") ?? "null") as ReturnType<
    typeof import("@/lib/auth").getStudentData
  >
  if (!student?.databaseId) throw new Error("Student session unavailable")
  const enrollment = student.enrollments?.find((row) => String(row.studentRowId) === String(student.databaseId))
  const key = JSON.stringify([
    student.universityId,
    student.databaseId,
    student.courseId,
    student.section,
    enrollment?.academicTermId,
    enrollment?.sessionId,
    url,
  ])
  for (const [id, entry] of reads) if (entry.until <= Date.now()) reads.delete(id)
  const found = reads.get(key)
  if (found) return (await found.pending).clone()

  const pending = studentApiFetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(30000) })
  const entry = { pending, until: Date.now() + 30000 }
  if (reads.size >= 32) reads.delete(reads.keys().next().value!)
  reads.set(key, entry)
  try {
    const response = await pending
    if (response.ok && /^\/api\/attendance\/(records|score|leaderboard|streaks)\?/.test(url)) {
      entry.until = Date.now() + 15000
    } else if (reads.get(key) === entry) reads.delete(key)
    return response.clone()
  } catch (error) {
    if (reads.get(key) === entry) reads.delete(key)
    throw error
  }
}
