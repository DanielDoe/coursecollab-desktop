"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

function Result() {
  const params = useSearchParams()
  const connected = params?.get("status") === "connected"
  const message = params?.get("message")
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-lg flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold text-[var(--cc-text)]">
        {connected ? "eCourses is connected" : "eCourses was not connected"}
      </h1>
      <p className="text-sm leading-relaxed text-[var(--cc-text-muted)]">
        {connected
          ? "CourseCollab stored the university access token in encrypted form. Posted grades were not changed."
          : message || "The university eCourses connection did not finish."}
      </p>
      <div className="flex gap-4 text-sm">
        <Link className="font-medium text-[var(--cc-accent)] underline-offset-2 hover:underline" href="/faculty/dashboard/settings">
          Faculty settings
        </Link>
        <Link className="font-medium text-[var(--cc-accent)] underline-offset-2 hover:underline" href="/student/dashboard-v2/settings">
          Student settings
        </Link>
      </div>
    </main>
  )
}

export default function CanvasOauthResultPage() {
  return (
    <Suspense fallback={<main className="min-h-[40vh]" />}>
      <Result />
    </Suspense>
  )
}
