"use client"
import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  Check,
  ChevronDown,
  Layers,
  ChartNoAxesColumn,
  Coins,
  CalendarDays,
  RefreshCw,
  GraduationCap,
  Sparkles,
  Users,
} from "lucide-react"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import { accountQuery, planCatalog } from "@/lib/data/faculty-account"
import { Button } from "@/components/ui/button"
import { FacultyModuleSideMenu, facultyInnerMenuProps } from "./dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "./dashboard-v2/FacultyModuleSplitLayout"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
import { InstitutionalAccessBanner } from "@/components/membership/InstitutionalAccessBanner"
import { FACULTY_MEMBERSHIP_HREF, FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import type { InstructorBillingCadence, InstructorMembershipTier } from "@/lib/instructor-membership-constants"
import { cn } from "@/lib/utils"

const loading = () => (
  <div role="status" aria-label="Loading" className="grid gap-3 sm:grid-cols-3">
    {[1, 2, 3].map((k) => (
      <div key={k} className="h-52 motion-safe:animate-pulse rounded-2xl bg-[var(--muted)]" />
    ))}
  </div>
)
const Usage = dynamic(() => import("@/components/cora/CoraUsagePanel").then((m) => m.CoraUsagePanel), { loading })
const Packs = dynamic(() => import("@/components/cora/CoraCreditPacksPanel").then((m) => m.CoraCreditPacksPanel), {
  loading,
})
const items = [
  { id: "plans", label: "Compare plans", icon: Layers, section: "Membership" },
  { id: "billing", label: "Billing details", icon: CalendarDays, section: "Membership" },
  { id: "cora-usage", label: "Credit usage", icon: ChartNoAxesColumn, section: "Cora" },
  { id: "credits", label: "Credit packs", icon: Coins, section: "Cora" },
]
type Membership = {
  membership: {
    tier: InstructorMembershipTier
    effectiveFeatureTier?: InstructorMembershipTier
    status: string
    billingCadence: InstructorBillingCadence | null
    expiresAt: string | null
  }
  institutionalAccess?: {
    active: boolean
    providedBy?: string
    expiresAt?: string
    personalTier?: string
    sponsoredFeatureTier?: string
  } | null
}
const icons = { Free: GraduationCap, Pro: Sparkles, Teams: Users }
const muted = "text-sm text-[var(--cc-text-muted)]"
const card = "rounded-2xl border border-[var(--border)] p-4"
const price = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100)
export function FacultyMembershipPlansHub() {
  const [view, setView] = useState("plans")
  const [cadence, setCadence] = useState<InstructorBillingCadence>("semester")
  function chooseCadence(next: InstructorBillingCadence) {
    setCadence(next)
    const url = new URL(location.href)
    url.searchParams.set("cadence", next)
    history.replaceState(null, "", url)
  }
  useEffect(() => {
    setCadence(new URLSearchParams(location.search).get("cadence") === "annual" ? "annual" : "semester")
    const sync = () => setView(items.find((i) => "#" + i.id === location.hash)?.id ?? "plans")
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [])
  const id = buildInstructorApiHeaders()["x-instructor-id"] || null
  const catalog = useQuery({ ...planCatalog, enabled: view === "plans" })
  const status = useQuery(
    accountQuery<Membership>("membership", id, view === "plans" || view === "billing", 30000),
  )
  const member = status.data?.membership
  const access = status.data?.institutionalAccess
  const tier = member?.effectiveFeatureTier ?? member?.tier
  const expiry = member?.expiresAt ? new Date(member.expiresAt) : null
  const annual = cadence === "annual"
  const refresh = () => {
    void status.refetch()
    if (view === "plans") void catalog.refetch()
  }
  const busy = status.isFetching || catalog.isFetching
  const select = (value: string) => {
    setView(value)
    history.replaceState(null, "", location.pathname + location.search + (value === "plans" ? "" : "#" + value))
  }
  return (
    <PageEnter data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4 text-[var(--foreground)]">
        <FacultyModuleSplitLayout
          menuWidthClass="lg:w-48 xl:w-52"
          className="min-h-0 flex-1 lg:gap-4"
          menu={
            <FacultyModuleSideMenu
              {...facultyInnerMenuProps}
              mobileHorizontal
              title="Instructor plans"
              moduleId="membership"
              items={items}
              activeId={view}
              onSelect={select}
            />
          }
        >
          <div
            key={view}
            className="@container min-w-0 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1 motion-safe:animate-in motion-safe:fade-in"
          >
            {view === "cora-usage" ? (
              <Usage
                userId={id}
                role="instructor"
                historyHref={FACULTY_DASHBOARD_BASE + "/settings?section=cora-usage"}
              />
            ) : view === "credits" ? (
              <Packs
                audience="instructor"
                buyerId={id}
                title="Cora credit packs"
                subtitle="Purchased credits last 12 months."
              />
            ) : (
              <>
                <header className="flex flex-wrap items-center gap-3">
                  <div className="mr-auto">
                    <h2 className="text-lg font-semibold">
                      {view === "plans" ? "Compare plans" : "Billing details"}
                    </h2>
                    {tier && (
                      <p className={muted}>
                        {access?.active ? "Institutional access" : "Current plan"} · {tier}
                      </p>
                    )}
                  </div>
                  {view === "plans" && (
                    <div
                      role="group"
                      aria-label="Billing period"
                      className="relative isolate grid grid-cols-2 rounded-xl bg-[var(--muted)] p-1 text-sm"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-y-1 left-1 -z-10 w-[calc(50%-4px)] rounded-lg border border-[var(--border)] bg-[var(--card)] shadow-sm motion-safe:transition-transform",
                          annual && "translate-x-full",
                        )}
                      />
                      {(["semester", "annual"] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          className="h-8 rounded-lg px-3 font-medium aria-pressed:text-[var(--cc-accent)]"
                          aria-pressed={c === cadence}
                          onClick={() => chooseCadence(c)}
                        >
                          {c === "annual" ? "Annual" : "Semester"}
                        </button>
                      ))}
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Refresh membership"
                    disabled={busy || !id}
                    onClick={refresh}
                  >
                    <RefreshCw className={cn("size-4", busy && "animate-spin")} />
                  </Button>
                </header>
                {access?.active && <InstitutionalAccessBanner {...access} title="Institutional coverage" />}
                {!id ? (
                  <p>Sign in to view plans.</p>
                ) : status.isError || (view === "plans" && catalog.isError) || (!tier && !status.isLoading) ? (
                  <div className={card} role="alert">
                    Could not confirm membership or prices.{" "}
                    <Button variant="outline" onClick={refresh}>
                      Try again
                    </Button>
                  </div>
                ) : !member || !tier || (view === "plans" && !catalog.data) ? (
                  loading()
                ) : view === "billing" ? (
                  <div className="space-y-4">
                    <dl className={card}>
                      {[
                        ["Personal plan", member.tier],
                        ["Status", member.status],
                        ["Billing period", member.billingCadence ?? "—"],
                        [
                          "Valid until",
                          expiry && Number.isFinite(expiry.getTime())
                            ? expiry.toLocaleDateString(undefined, { dateStyle: "long" })
                            : "—",
                        ],
                      ].map(([key, value]) => (
                        <div
                          key={key}
                          className="flex flex-wrap justify-between gap-2 border-b border-[var(--border)] py-3 last:border-0"
                        >
                          <dt className={muted}>{key}</dt>
                          <dd className="font-medium capitalize">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className={muted}>
                      Semester access ends at the close of the term. Annual access covers three terms. Payments go
                      through Stripe and do not renew automatically.
                    </p>
                    <Button variant="outline" onClick={() => select("plans")}>
                      Compare plans
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-3 @[550px]:grid-cols-3">
                    {catalog.data?.map((plan) => {
                      const current = plan.id === tier
                      const upgrade = !current && plan.id !== "Free" && tier !== "Teams"
                      const Icon = icons[plan.id]
                      return (
                        <article
                          key={plan.id}
                          className={cn(
                            card,
                            "min-w-0 flex flex-col gap-4 @[550px]:px-3 @[790px]:px-5",
                            current && "border-[var(--cc-accent)] bg-[var(--cc-accent-soft)]/30",
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span className="grid size-9 place-items-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent)]">
                              <Icon className="size-5" />
                            </span>
                            <h3 className="text-base font-semibold">{plan.id}</h3>
                          </div>
                          <div className={annual ? "@[550px]:min-h-20" : ""}>
                            <strong className="text-2xl tracking-tight tabular-nums @[740px]:text-3xl">
                              {price(annual ? plan.annualPriceInCents : plan.semesterPriceInCents)}
                            </strong>{" "}
                            <span className={muted}>
                              {plan.id === "Free" ? "" : annual ? "/ year" : "/ semester"}
                            </span>
                            {annual && plan.annualSavingsCents > 0 && (
                              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                                Save {price(plan.annualSavingsCents)} over three terms
                              </p>
                            )}
                          </div>
                          {upgrade ? (
                            <Button asChild className="h-10 w-full rounded-xl">
                              <Link
                                prefetch={false}
                                href={
                                  FACULTY_MEMBERSHIP_HREF + "/checkout?plan=" + plan.id + "&cadence=" + cadence
                                }
                              >
                                Review {plan.id}
                              </Link>
                            </Button>
                          ) : (
                            <p className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--muted)] text-sm font-medium">
                              <Check className="size-4" />
                              {current ? "Current plan" : "Included"}
                            </p>
                          )}
                          <p className={cn(muted, "@[550px]:min-h-20 @[760px]:min-h-16")}>{plan.tagline}</p>
                          <ul className="space-y-3 border-t border-[var(--border)] pt-4">
                            {plan.featureBullets.slice(0, 4).map((f) => (
                              <li key={f} className="flex gap-2 text-[13px]">
                                <Check className="mt-0.5 size-4 shrink-0 text-[var(--cc-accent)]" />
                                {f}
                              </li>
                            ))}
                          </ul>
                          <details className="group mt-auto">
                            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
                              Plan details
                              <ChevronDown className="size-4 group-open:rotate-180" />
                            </summary>
                            <p className={cn(muted, "mt-3")}>{plan.description}</p>
                            {plan.featureBullets.slice(4).map((f) => (
                              <p key={f} className="mt-3 flex gap-2 text-sm">
                                <Check className="mt-0.5 size-4 shrink-0" />
                                {f}
                              </p>
                            ))}
                          </details>
                        </article>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </FacultyModuleSplitLayout>
      </EmbedModuleCard>
    </PageEnter>
  )
}
