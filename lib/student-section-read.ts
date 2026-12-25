import { getStudentData, studentApiFetch } from "@/lib/auth"

export class SectionSignInRequired extends Error {}

// Only replay idempotent reads, using the same in-flight refresh as the 401 guard.
export async function readStudentSection(url: string, studentId: number, options: { signal: AbortSignal }) {
  const response = await studentApiFetch(url, options)
  if (response.status !== 401) return response

  const { tryKeepAliveServerSession } = await import("@/lib/session-keepalive")
  const recovered = await tryKeepAliveServerSession({ force: true })
  options.signal.throwIfAborted()
  if (!recovered || Number(getStudentData()?.databaseId) !== studentId) throw new SectionSignInRequired()

  const retry = await studentApiFetch(url, options)
  if (retry.status === 401) throw new SectionSignInRequired()
  return retry
}
