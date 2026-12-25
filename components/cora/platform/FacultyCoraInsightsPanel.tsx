"use client"

import { useEffect, useState, useRef } from "react"
import { AlertTriangle, CheckCircle2, Info, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CardWrapper } from "@/components/student/dashboard-v2/CardWrapper"
import { fetchFacultyCoraInsights, type FacultyCoraInsight } from "@/lib/cora/faculty-cora-client"
import type { FacultyCoraCapability } from "@/lib/cora/faculty-capabilities"

type Props = {
  initialInsights?: FacultyCoraInsight[]
  capabilities: FacultyCoraCapability[]
  onStartCapability: (capability: FacultyCoraCapability, prompt?: string) => void
}

function severityIcon(severity?: FacultyCoraInsight["severity"]) {
  if (severity === "warning") return AlertTriangle
  if (severity === "success") return CheckCircle2
  return Info
}

export function FacultyCoraInsightsPanel({
  initialInsights = [],
  capabilities,
  onStartCapability,
}: Props) {
  const [fresh, setFresh] = useState<FacultyCoraInsight[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const insights = fresh ?? initialInsights
  const hasActivity = insights.length > 0

  const refresh = async () => {
    if (inFlight.current) return
    inFlight.current = true
    setLoading(true)
    setError(null)
    try {
      const res = await fetchFacultyCoraInsights()
      if (!Array.isArray(res.insights)) throw new Error("Invalid course insights")
      setFresh(res.insights)
    } catch {
      setError("Couldn’t refresh course activity. Please retry.")
    } finally {
      inFlight.current = false
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!initialInsights.length) void refresh()
  }, [initialInsights.length])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{fresh ? "Cora activity · Last 7 days" : "Course recommendations"}</h3>
        <Button type="button" variant="outline" size="sm" disabled={loading} className="rounded-xl shadow-none" onClick={() => void refresh()}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-1.5">Refresh activity</span>
        </Button>
      </div>

      {fresh && initialInsights.length > 0 && (
        <button type="button" className="text-sm text-[var(--cc-accent)] hover:underline" onClick={() => setFresh(null)}>
          Back to course recommendations
        </button>
      )}
      {error ? <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p> : null}

      {loading && !hasActivity && <p role="status" className="text-sm">Loading course activity…</p>}
      {!hasActivity && !loading && !error ? (
        <CardWrapper variant="inner" hover={false}>
          <div className="p-6 text-sm text-[var(--cc-text-muted)]">
            No Cora questions were recorded for this course in the last seven days.
          </div>
        </CardWrapper>
      ) : (
        <div className="space-y-3">
          {insights.map((insight, index) => {
            const Icon = severityIcon(insight.severity)
            const capability = capabilities.find((c) => c.id === insight.capabilityId) ?? capabilities.find(c => c.id === "analyze")
            return (
              <article key={insight.id || `insight-${index}`} className="rounded-2xl border border-[var(--border)] bg-[var(--card)]">
                <div className="flex items-start gap-3 p-4">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cc-text-muted)]" />
                  <div className="min-w-0 flex-1">
                    {insight.title !== "Course insight" && <h4 className="text-sm font-semibold text-[var(--cc-text)]">{insight.title}</h4>}
                    {insight.body && <p className="text-sm leading-relaxed text-[var(--cc-text)]">{insight.body}</p>}
                    {capability ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-2 rounded-xl shadow-none"
                        onClick={() =>
                          onStartCapability(capability, `Help me act on this insight. ${insight.title === "Course insight" ? "" : insight.title} ${insight.body}`)
                        }
                      >
                        Ask Cora to help
                      </Button>
                    ) : null}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
