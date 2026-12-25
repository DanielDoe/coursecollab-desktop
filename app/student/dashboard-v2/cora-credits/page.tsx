"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { Calendar, Crown, Sparkles, Zap } from "lucide-react"
import { CoraCreditPacksPanel } from "@/components/cora/CoraCreditPacksPanel"

import StudentSettingsLayout from "@/components/student/dashboard-v2/StudentSettingsLayout"
import { resolveStudentDatabaseId, studentApiFetch } from "@/lib/auth"
import { Button } from "@/components/ui/button"

type Balance = {
  credits: number
  includedBalance: number
  purchasedBalance: number
  includedCapHint: number
  membershipTier: string | null
  nextReset: string | null
  warning: string | null
  coraMode: "premium" | "lite"
  month?: { creditsUsed: number; byFeature?: { feature: string; credits: number }[] }
}

const FEATURE_LABELS: Record<string, string> = {
  rag: "Course material search",
  chat: "Cora Chat",
  walkthrough: "Interactive Walkthroughs",
  agent: "Agent Actions",
  codebench: "CodeBench",
  notes: "Notes/Flashcards",
  flashcards: "Notes/Flashcards",
  other: "Other",
}

function featureLabel(key: string) {
  const k = key.toLowerCase()
  for (const [id, label] of Object.entries(FEATURE_LABELS)) {
    if (k.includes(id)) return label
  }
  return k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())
}

export default function StudentCoraCreditsPage() {
  const [studentId, setStudentId] = useState<string | null>(null)
  const [balance, setBalance] = useState<Balance | null>(null)

  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((v) => v + 1), [])
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    queueMicrotask(async () => {
      if (signal.aborted) return
      setFailed(false)
      const id = resolveStudentDatabaseId()
      setStudentId(id)
      try {
        if (!id) throw Error()
        const res = await studentApiFetch("/api/cora/credits/balance?role=student", {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        })
        if (!res.ok) throw Error()
        const data = await res.json()
        if (![data?.credits, data?.includedCapHint, data?.purchasedBalance].every(Number.isFinite)) throw Error()
        if (!signal.aborted) setBalance(data)
      } catch {
        if (!signal.aborted) {
          setBalance(null)
          setFailed(true)
        }
      }
    })
    return () => controller.abort()
  }, [revision])

  const resetLabel = balance?.nextReset
    ? new Date(balance.nextReset).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      })
    : "—"

  return (
    <StudentSettingsLayout>
      <div className="space-y-5">
        <h1 className="text-xl font-semibold tracking-tight">Cora Credits</h1>
        {failed ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl bg-[var(--muted)] p-4 text-sm"
          >
            Your balance is unavailable.
            <Button variant="outline" onClick={refresh}>
              Retry
            </Button>
          </div>
        ) : !balance ? (
          <div
            role="status"
            aria-label="Loading credit balance"
            className="h-52 rounded-2xl bg-[var(--muted)] motion-safe:animate-pulse"
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-gradient-to-br from-[#242449] to-[#13132c] p-5 text-white">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium text-teal-200">
                  <Zap size={17} />
                  Premium credits remaining
                </div>
                <p className="my-2 text-4xl font-semibold tracking-tight tabular-nums">
                  {balance.credits.toLocaleString()}
                </p>
                <p className="text-sm text-indigo-100">
                  {balance.membershipTier ?? "Scholar"} ·{" "}
                  {balance.coraMode === "lite" ? "Cora Lite" : "Cora Premium"}
                </p>
              </div>
              <a
                className="inline-flex min-h-11 items-center rounded-xl bg-teal-200 px-4 text-sm font-semibold !text-slate-950 hover:bg-teal-100"
                href="#add-cora-credits"
              >
                Add credits
              </a>
            </div>
            {balance?.warning && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-100">
                {balance.warning}
              </div>
            )}

            <div className="grid gap-3 @[520px]/prefs:grid-cols-3">
              <Stat label="Monthly allowance" value={balance.includedCapHint.toLocaleString()} icon={Sparkles} />
              <Stat label="Purchased credits" value={balance.purchasedBalance.toLocaleString()} icon={Crown} />
              <Stat label="Next reset (UTC)" value={resetLabel} icon={Calendar} />
            </div>
            <div>
              <h2 className="mb-2 text-sm font-semibold">Usage this period</h2>
              <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] px-4">
                {(balance?.month?.byFeature ?? []).length === 0 ? (
                  <p className="py-3 text-sm text-[var(--cc-text-muted)]">No Cora usage yet this period.</p>
                ) : (
                  (balance?.month?.byFeature ?? []).map((row) => (
                    <div key={row.feature} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <span>{featureLabel(row.feature)}</span>
                      <span className="tabular-nums text-muted-foreground">{row.credits.toLocaleString()} cr</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {balance?.coraMode === "lite" && (
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <Link href="/student/dashboard-v2/ai-tutor">Continue with Cora Lite</Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <div id="add-cora-credits" className="scroll-mt-24">
        <CoraCreditPacksPanel
          audience="student"
          buyerId={studentId}
          onConfirmed={refresh}
          title="Add Cora Credits"
          subtitle="Purchased credits do not expire with your monthly allowance reset."
        />
      </div>

      <Link
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--cc-accent)]"
        href="/student/dashboard-v2/settings/cora-usage"
      >
        View full usage history →
      </Link>
    </StudentSettingsLayout>
  )
}

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Zap }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
      <div className="mb-1 flex items-center gap-1.5 text-sm font-medium text-[var(--cc-text-secondary)]">
        <Icon className="size-4 text-[var(--cc-accent)]" />
        {label}
      </div>
      <p className="text-lg font-semibold tabular-nums text-[var(--cc-text)]">{value}</p>
    </div>
  )
}
