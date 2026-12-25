"use client"

type CacheEntry<T> = {
  value: T
  expiresAt: number
}

const cache = new Map<string, CacheEntry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()

// Keep only the active identity in memory. Reused section codes may span semesters.
const limit = 96
let activeScope = ""
function checkScope() {
  if (typeof window === "undefined") return
  try {
    const session = JSON.parse(window.localStorage.getItem("studentSession") || "null")
    const scope = session && session.expiresAt > Date.now()
      ? JSON.stringify([session.studentProgramRole, session.isPlatformGuest, session.universityId,
          session.id, session.databaseId, session.courseId, session.section, session.sessionId,
          session.academicTermId, session.enrollments?.map((e: { sessionId?: number; academicTermId?: number }) =>
            [e.sessionId, e.academicTermId])])
      : ""
    if (!scope || scope !== activeScope) invalidateClientCache()
    activeScope = scope
  } catch {
    invalidateClientCache()
    activeScope = ""
  }
}

function store(key: string, value: unknown, ttlMs: number) {
  cache.delete(key)
  if (cache.size >= limit) cache.delete(cache.keys().next().value!)
  cache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

export function primeClientCache<T>(key: string, value: T, ttlMs = 180_000): void {
  checkScope()
  inflight.delete(key)
  store(key, value, ttlMs)
}

export async function cachedFetchJson<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = 120_000,
): Promise<T> {
  checkScope()
  const now = Date.now()
  const hit = cache.get(key) as CacheEntry<T> | undefined
  if (hit && hit.expiresAt > now) {
    cache.delete(key)
    cache.set(key, hit)
    return hit.value
  }
  if (hit) cache.delete(key)

  const pending = inflight.get(key) as Promise<T> | undefined
  if (pending) return pending

  const promise = fetcher()
    .then((value) => {
      if (inflight.get(key) === promise) {
        store(key, value, ttlMs)
        inflight.delete(key)
      }
      return value
    })
    .catch((err) => {
      if (inflight.get(key) === promise) inflight.delete(key)
      throw err
    })

  inflight.set(key, promise)
  return promise
}

export function invalidateClientCache(prefix?: string): void {
  if (!prefix) {
    cache.clear()
    inflight.clear()
    return
  }
  for (const key of [...cache.keys()]) {
    if (key.startsWith(prefix)) cache.delete(key)
  }
  for (const key of [...inflight.keys()]) {
    if (key.startsWith(prefix)) inflight.delete(key)
  }
}

export async function fetchJsonCached(
  cacheKey: string,
  url: string,
  init?: RequestInit,
  ttlMs = 120_000,
): Promise<unknown> {
  return cachedFetchJson(
    cacheKey,
    async () => {
      const res = await fetch(url, init)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    },
    ttlMs,
  )
}

if (typeof window !== "undefined") {
  for (const event of ["cc-session-reset", "cc-course-switched", "student-data-refresh"]) {
    window.addEventListener(event, () => invalidateClientCache())
  }
  window.addEventListener("storage", event => {
    if (event.key === null || event.key === "studentSession") checkScope()
  })
  window.addEventListener("classroom-points-updated", () => {
    invalidateClientCache("classroom-points:")
  })
  window.addEventListener("camp-xp-updated", () => {
    invalidateClientCache("camp-xp:")
  })
  window.addEventListener("student-grades-updated", () => {
    invalidateClientCache("grades:")
    invalidateClientCache("dashboard-stats:")
  })
}
