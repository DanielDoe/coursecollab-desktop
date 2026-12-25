"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Award, Check, ChevronDown, Compass, CreditCard, Crown, Loader2, Sparkles } from "lucide-react"
import { resolveStudentDatabaseId, studentApiFetch } from "@/lib/auth"
import { MEMBERSHIP_PLANS, type BillingCadence, type MembershipTier } from "@/lib/membership-constants"
import { formatSemesterPrice, studentPlanCardModel } from "@/lib/student-membership-catalog"
import { STUDENT_MEMBERSHIP_CHECKOUT_V2, STUDENT_MEMBERSHIP_MANAGE_V2 } from "@/lib/student-v2-routes"
import { MembershipDisclaimer } from "@/components/governance/MembershipDisclaimer"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
} from "@/components/ui/alert-dialog"

function Pending() {
  return (
    <div role="status" className="flex min-h-32 items-center justify-center gap-2">
      <Loader2 className="size-5 animate-spin" />
      Loading…
    </div>
  )
}
const Usage = dynamic(() => import("@/components/cora/CoraUsagePanel").then((m) => m.CoraUsagePanel), {
  loading: Pending,
})
const Packs = dynamic(() => import("@/components/cora/CoraCreditPacksPanel").then((m) => m.CoraCreditPacksPanel), {
  loading: Pending,
})
type Access = {
  tier: MembershipTier
  effectiveFeatureTier?: MembershipTier
  developmentAccess?: boolean
  status: string
  expiresAt: string | null
  autoRenew: boolean
  limits: { quizzes: number; lectures: number; forumPosts: number; aiChats: number }
}
const plans = MEMBERSHIP_PLANS.map((plan) => ({
  ...studentPlanCardModel(plan),
  monthly: plan.priceInCents,
  attempts: plan.features.quizAttempts,
}))
const colors = {
  Scholar: "bg-teal-100 text-teal-900 dark:bg-teal-400/20 dark:text-teal-200",
  Explorer: "bg-blue-100 text-blue-900 dark:bg-blue-400/20 dark:text-blue-200",
  Trailblazer: "bg-violet-100 text-violet-900 dark:bg-violet-400/20 dark:text-violet-200",
}
const symbols = { Scholar: Award, Explorer: Compass, Trailblazer: Crown }
const muted = "text-sm leading-relaxed text-[var(--cc-text)]/75"
const frame =
  "min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 text-[var(--cc-text)] sm:p-5 [overflow-wrap:anywhere]"
const tabs = ["Compare plans", "Cora usage", "Credit packs"]
function expiryLabel(value: string | null) {
  if (!value) return null
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: /^\d{4}-\d\d-\d\d$/.test(value) ? "UTC" : "America/Chicago",
  })
}
export default function Membership() {
  const router = useRouter()
  const [access, setAccess] = useState<Access>()
  const [owner, setOwner] = useState("")
  const [semesterOnly, setSemesterOnly] = useState(true)
  const [cadence, setCadence] = useState<BillingCadence>("semester")
  const [error, setError] = useState("")
  const [tab, setTab] = useState(0)
  const [choice, choose] = useState<(typeof plans)[number]>()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const controller = useRef<AbortController | null>(null)
  const load = useCallback(async () => {
    const id = resolveStudentDatabaseId()
    if (!id) {
      router.replace("/student/login")
      return
    }
    controller.current?.abort()
    const ctrl = new AbortController()
    controller.current = ctrl
    setError("")
    try {
      const response = await studentApiFetch("/api/student/membership?studentId=" + encodeURIComponent(id), {
        cache: "no-store",
        signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(20000)]),
      })
      if (!response.ok) throw Error()
      const data = await response.json()
      if (!data.membership?.limits || !plans.some((p) => p.id === data.membership.tier)) throw Error()
      if (ctrl.signal.aborted) return
      setOwner(id)
      setAccess(data.membership)
      setSemesterOnly(data.billing?.semesterOnly !== false)
      if (data.billing?.semesterOnly !== false) setCadence("semester")
    } catch {
      if (!ctrl.signal.aborted) setError("Couldn’t load your membership. Please try again.")
    }
  }, [router])
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      if (new URLSearchParams(window.location.search).get("cora_pack") === "success") setTab(2)
      void load()
    })
    return () => {
      active = false
      controller.current?.abort()
    }
  }, [load])
  const price = (plan: (typeof plans)[number]) =>
    formatSemesterPrice(cadence === "monthly" ? plan.monthly : plan.semesterPriceInCents)
  async function upgrade() {
    if (!choice || lock.current) return
    if (resolveStudentDatabaseId() !== owner) {
      choose(undefined)
      setAccess(undefined)
      void load()
      return
    }
    lock.current = true
    setBusy(true)
    setError("")
    try {
      const res = await studentApiFetch("/api/student/membership/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: Number(owner), tier: choice.id, billingCadence: cadence }),
        signal: AbortSignal.timeout(45000),
      })
      const result = await res.json()
      if (result.needsEmail) {
        router.push("/student/dashboard-v2/settings")
        return
      }
      if (result.code === "ALREADY_SUBSCRIBED" && result.redirectToManage) {
        router.push(STUDENT_MEMBERSHIP_MANAGE_V2)
        return
      }
      if (!res.ok || !result.success) throw Error()
      if (result.requiresPayment) {
        if (!result.clientSecret) throw Error()
        sessionStorage.setItem("checkoutClientSecret", result.clientSecret)
        sessionStorage.setItem("checkoutSessionId", result.sessionId || "")
        router.push(STUDENT_MEMBERSHIP_CHECKOUT_V2 + "?plan=" + choice.id + "&cadence=" + cadence)
      } else await load()
    } catch {
      setError("We couldn’t confirm the plan change. Check your billing before trying again.")
    } finally {
      lock.current = false
      setBusy(false)
      choose(undefined)
    }
  }
  if (!access)
    return (
      <section className={frame}>
        {error ? (
          <div role="alert" className="space-y-3">
            <p>{error}</p>
            <Button onClick={load}>Try again</Button>
          </div>
        ) : (
          <div role="status" aria-label="Loading plans" className="space-y-4 motion-safe:animate-pulse">
            <div className="h-44 rounded-2xl bg-[#171936]" />
            <div className="h-12 rounded-xl bg-[var(--muted)]" />
            <div className="grid gap-3 md:grid-cols-3">
              {plans.map((p) => (
                <div key={p.id} className="h-72 rounded-xl bg-[var(--muted)]" />
              ))}
            </div>
          </div>
        )}
      </section>
    )
  const tier = access.effectiveFeatureTier || access.tier
  const current = plans.findIndex((p) => p.id === tier)
  const Icon = symbols[tier] || Award
  const expires = expiryLabel(access.expiresAt)
  const included = access.developmentAccess
    ? "Local development access"
    : tier !== access.tier
      ? "Institution access"
      : "Your plan"
  const allowance = (n: number) => (n < 0 ? "Unlimited" : String(n))
  return (
    <section className={frame + " @container space-y-5"}>
      <header className="space-y-5 rounded-2xl bg-[#171936] p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="hidden size-14 place-items-center rounded-2xl border border-white/15 bg-white/10 text-amber-200 sm:grid">
              <Icon size={28} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">{included}</p>
              <h1 className="my-1 text-2xl font-bold tracking-tight sm:text-3xl">{tier}</h1>
              {expires && (
                <p className="text-sm text-slate-200">
                  Billing plan{" "}
                  {access.autoRenew
                    ? "renews"
                    : Date.parse(access.expiresAt!) < Date.now()
                      ? "expired"
                      : "expires"}{" "}
                  {expires} CT
                </p>
              )}
              {access.developmentAccess && (
                <p className="text-sm text-slate-200">Your billing plan is unchanged.</p>
              )}
            </div>
          </div>
          <Button
            variant="outline"
            className="min-h-11 rounded-xl border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
            onClick={() => router.push(STUDENT_MEMBERSHIP_MANAGE_V2)}
          >
            <CreditCard />
            Manage billing
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 border-t border-white/15 pt-4 md:grid-cols-4">
          {[
            ["Attempts per quiz", access.limits.quizzes],
            ["Lectures", allowance(access.limits.lectures)],
            ["Forum posts", allowance(access.limits.forumPosts)],
            ["Cora credits / month", plans[current]?.monthlyCoraCredits.toLocaleString("en-US")],
          ].map(([name, value]) => (
            <div key={name}>
              <p className="font-semibold tabular-nums sm:text-xl">{value}</p>
              <p className="mt-1 text-xs text-slate-300">{name}</p>
            </div>
          ))}
        </div>
      </header>
      <div
        role="group"
        aria-label="Plan views"
        className="relative grid grid-cols-3 rounded-2xl bg-[var(--muted)] p-1"
      >
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-xl bg-[var(--cc-accent)] shadow-sm motion-safe:transition-transform motion-safe:duration-300"
          style={{ transform: "translateX(" + tab * 100 + "%)" }}
        />
        {tabs.map((name, i) => (
          <button
            key={name}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
            className="relative min-h-11 rounded-xl px-1 text-xs font-semibold aria-pressed:text-white sm:text-sm"
          >
            {name}
          </button>
        ))}
      </div>
      {error && (
        <div role="alert" className="rounded-xl bg-[var(--muted)] p-4">
          {error}{" "}
          <Button variant="outline" onClick={load}>
            Refresh
          </Button>
        </div>
      )}
      {tab === 1 ? (
        <Usage userId={owner} role="student" />
      ) : tab === 2 ? (
        <Packs audience="student" buyerId={owner} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Plan benefits</h2>
            {semesterOnly ? (
              <span className={muted}>One payment per semester</span>
            ) : (
              <div className="flex gap-1 rounded-xl bg-[var(--muted)] p-1">
                {(["semester", "monthly"] as const).map((c) => (
                  <button
                    key={c}
                    aria-pressed={cadence === c}
                    onClick={() => setCadence(c)}
                    className="min-h-10 rounded-lg px-3 text-sm capitalize aria-pressed:bg-[var(--card)] aria-pressed:shadow-sm"
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-3 @min-[41rem]:grid-cols-3">
            {plans.map((plan, i) => {
              const Mark = symbols[plan.id]
              const selected = plan.id === tier
              return (
                <article
                  key={plan.id}
                  className={frame + " flex flex-col gap-4 " + (selected ? "ring-2 ring-indigo-400" : "")}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={"grid size-11 place-items-center rounded-xl " + colors[plan.id]}>
                      <Mark size={22} />
                    </span>
                    {selected && <strong className="text-xs text-[var(--cc-accent)]">Current access</strong>}
                  </div>
                  <div className="@min-[41rem]:min-h-[4.25rem] @min-[54rem]:min-h-0">
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    <p className={muted}>{plan.subtitle}</p>
                  </div>
                  <div className="@min-[41rem]:min-h-14">
                    <strong className="text-2xl tracking-tight">{price(plan)}</strong>
                    {plan.monthly > 0 && (
                      <span className={muted}> / {cadence === "monthly" ? "month" : "semester"}</span>
                    )}
                    {plan.listPriceInCents && cadence === "semester" && (
                      <p className={muted}>
                        <s>{formatSemesterPrice(plan.listPriceInCents)}</s> · Save{" "}
                        {formatSemesterPrice(plan.saveCents)}
                      </p>
                    )}
                  </div>
                  <ul className="space-y-2 text-sm">
                    {[
                      plan.attempts + " " + (plan.attempts === 1 ? "attempt" : "attempts") + " per quiz",
                      ...plan.highlights,
                    ].map((item) => (
                      <li key={item} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-teal-600 dark:text-teal-300" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <details className="group mt-auto text-sm">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 border-t border-[var(--border)] font-semibold">
                      More benefits
                      <ChevronDown className="size-4 group-open:rotate-180" />
                    </summary>
                    <ul className="list-disc space-y-2 pl-4">
                      {plan.secondaryBenefits.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </details>
                  {i > current && current >= 0 && !access.developmentAccess && plan.monthly > 0 && (
                    <Button disabled={busy} onClick={() => choose(plan)} className="min-h-11 rounded-xl">
                      Choose {plan.name}
                      <ArrowRight />
                    </Button>
                  )}
                </article>
              )
            })}
          </div>
          <MembershipDisclaimer variant="compact" />
        </>
      )}
      <AlertDialog
        open={!!choice}
        onOpenChange={(open) => {
          if (!open && !busy) choose(undefined)
        }}
      >
        <AlertDialogContent className="max-h-[85dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Choose {choice?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {choice && price(choice)} {cadence === "monthly" ? "per month" : "for this semester"}. Continuing may
              update an existing subscription immediately or open checkout.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault()
                void upgrade()
              }}
            >
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
