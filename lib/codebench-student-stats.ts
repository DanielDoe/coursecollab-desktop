import { studentApiFetch } from "@/lib/auth"
import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"

// StrictMode and adjacent tabs may ask for identical read-only stats.
// Keep only active requests. Never reuse responses for live snapshots or grades.
const pending = new Map<string, Promise<Response>>()
export async function readCodebenchStats(path: string) {
  const url = appendStudentCatalogScopeToUrl(path)
  let request = pending.get(url)
  if (!request) {
    request = studentApiFetch(url, { signal: AbortSignal.timeout(15000), cache: "no-store" })
    pending.set(url, request)
  }
  try {
    return (await request).clone()
  } finally {
    if (pending.get(url) === request) pending.delete(url)
  }
}
