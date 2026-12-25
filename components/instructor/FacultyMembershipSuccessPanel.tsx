"use client"
import { useQueryClient } from "@tanstack/react-query"

import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowRight, CheckCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InstructorPolicySurfaceCard } from "@/components/instructor/InstructorPolicySurfaceCard"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { readFacultySession } from "@/lib/faculty-auth-flow"
import { INSTRUCTOR_MEMBERSHIP_PLANS } from "@/lib/instructor-membership-constants"
import { PORTAL_CTA, PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

function SuccessContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [planName, setPlanName] = useState("")
  const client = useQueryClient()
  const [attempt, retry] = useState(0)
  const [verifying, setVerifying] = useState(true)

  useEffect(() => {
    const session = readFacultySession()
    const instructorId =
      session?.id != null
        ? String(session.id)
        : localStorage.getItem("instructorId") || sessionStorage.getItem("instructorId")
    const sessionId = searchParams.get("session_id")
    setVerifying(true)
    setPlanName("")
    let cancelled = false
    async function verify() {
      if (!instructorId || !sessionId) {
        setVerifying(false)
        return
      }
      try {
        const res = await instructorApiFetch("/api/instructor/membership/sync-stripe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instructorId: parseInt(instructorId, 10),
            sessionId,
          }),
        })
        if (res.ok) {
          const data = await res.json()
          if (!cancelled && data.success === true && (data.tier === "Teams" || data.tier === "Pro")) {
            void client.invalidateQueries({ queryKey: ["faculty-account"] })
            localStorage.setItem("instructorMembershipTier", data.tier)
            sessionStorage.setItem("instructorMembershipTier", data.tier)
            const plan = INSTRUCTOR_MEMBERSHIP_PLANS.find((p) => p.id === data.tier)
            if (plan) setPlanName(plan.displayName)
          }
        }
      } catch (e) {
        console.error(e)
      } finally {
        if (!cancelled) setVerifying(false)
      }
    }

    queueMicrotask(() => {
      if (!cancelled) void verify()
    })
    return () => {
      cancelled = true
    }
  }, [searchParams, attempt, client])

  return (
    <div className="mx-auto w-full max-w-lg py-4">
      <InstructorPolicySurfaceCard className="text-center">
        <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-2xl bg-[var(--cc-accent-soft)]">
          {verifying ? (
            <Loader2 className="h-8 w-8 animate-spin text-[var(--cc-accent)]" />
          ) : planName ? (
            <CheckCircle className="h-8 w-8 text-[var(--cc-accent)]" />
          ) : (
            <span aria-hidden>…</span>
          )}
        </div>
        <h1 className={cn("text-2xl font-bold mb-2", PORTAL_TEXT)}>
          {verifying ? "Activating your license…" : planName ? "License active" : "Activation unconfirmed"}
        </h1>
        <p className={cn("text-sm sm:text-base", PORTAL_TEXT_MUTED)}>
          {planName
            ? `Your ${planName} license is active. Cora Teaching Copilot and authoring tools are ready.`
            : verifying
              ? "Checking payment status…"
              : "We could not verify this purchase. Check your plan before making another payment."}
        </p>
        {!verifying && !planName && (
          <div className="flex flex-wrap justify-center gap-2 pt-4">
            <Button variant="outline" onClick={() => router.push(FACULTY_DASHBOARD_BASE + "/membership")}>
              View plans
            </Button>
            {searchParams.get("session_id") && <Button onClick={() => retry((v) => v + 1)}>Check again</Button>}
          </div>
        )}
        {!verifying && planName && (
          <Button
            className={cn("mt-6 h-12 w-full rounded-xl font-semibold", PORTAL_CTA)}
            onClick={() => router.push(FACULTY_DASHBOARD_BASE)}
          >
            Go to dashboard
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        )}
      </InstructorPolicySurfaceCard>
    </div>
  )
}

export function FacultyMembershipSuccessPanel() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  )
}
