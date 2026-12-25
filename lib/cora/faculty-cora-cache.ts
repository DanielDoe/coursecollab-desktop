"use client"

import { getInstructorData } from "@/lib/auth"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"

// Keep response bodies in memory only, never in the persisted student cache.
type Entry = { expires: number; value: Promise<unknown> }
const reads = new Map<string, Entry>()
export function facultyCoraScope() {
  const actor = getInstructorData()
  if (!actor?.selectedCourseId) return ""
  const headers = buildInstructorApiHeaders()
  if (headers["x-course-id"] !== String(actor.selectedCourseId)) return ""
  return JSON.stringify([actor.id, actor.loginTime, actor.role, actor.staffRoleForCourse,
    actor.assignedInstructorId, actor.coursePermissions, actor.taPermissions, headers])
}

export function invalidateFacultyReads(scope: string, paths: string[]) {
  for (const key of reads.keys()) {
    if (paths.some(path => key.startsWith(scope + "/api/instructor/cora/" + path))) reads.delete(key)
  }
}

export function cachedFacultyRead<T>(path: string, read: () => Promise<T>): Promise<T> {
  const scope = facultyCoraScope()
  const key = scope + path
  const now = Date.now()
  for (const [id, entry] of reads) if (entry.expires <= now) reads.delete(id)
  const existing = reads.get(key)
  if (existing) return existing.value as Promise<T>
  const ttl = path.endsWith("/threads") ? 15_000 : path.endsWith("/context") ? 120_000 : 60_000
  const entry: Entry = { expires: Infinity, value: Promise.resolve() }
  const value = read().then(data => {
    if (scope !== facultyCoraScope()) throw new Error("Course selection changed")
    entry.expires = Date.now() + ttl
    return data
  }).catch(error => {
    if (reads.get(key) === entry) reads.delete(key)
    throw error
  })
  entry.value = value
  if (scope) {
    if (reads.size >= 40) reads.delete(reads.keys().next().value!)
    reads.set(key, entry)
  }
  return value
}
