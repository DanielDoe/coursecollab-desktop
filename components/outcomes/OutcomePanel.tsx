"use client"

import { useCallback, useState } from "react"
import { useClientScope, scopeToken } from "@/lib/data/scope"
import { withStudentApiInit, getStudentData } from "@/lib/auth"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { actions, emptyText, notice, unavailableText, type Audience, type Review } from "@/lib/outcomes/contract"
import { useOutcomeView, type Load } from "@/lib/outcomes/use-outcome-view"

type Props = { audience: Audience; filters?: string }
const button = "min-h-11 rounded-lg border border-[var(--border)] px-3 text-sm font-semibold hover:underline disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"

export function OutcomePanel({ audience, filters = "" }: Props) {
  const scope = useClientScope()
  const headers = audience === "faculty" ? buildInstructorApiHeaders() : {}
  const key = [audience, filters, scopeToken(scope), headers["x-session-id"], headers["x-academic-term-id"]]
  if (audience !== "institution" && audience !== scope.role) return null
  return <ScopedPanel key={JSON.stringify(key)} audience={audience} filters={filters} />
}

function ScopedPanel({ audience, filters }: Required<Props>) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState<Review>()
  const load = useCallback<Load>(async (signal, review) => {
    const qs = new URLSearchParams({ as: audience })
    const source = new URLSearchParams(filters)
    for (const name of ["courseId", "organizationUnitId", "instructorId"]) {
      if (source.has(name)) qs.set(name, source.get(name)!)
    }
    const path = "/api/outcomes/v1?" + qs.toString()
    const init: RequestInit = { credentials: "include", signal, cache: "no-store" }
    const headers = new Headers()
    if (review) {
      headers.set("Content-Type", "application/json")
      init.method = "POST"
      init.body = JSON.stringify(review)
    }
    if (audience === "student") {
      const student = getStudentData()
      if (student?.courseId) headers.set("x-course-id", String(student.courseId))
      const match = student?.enrollments?.filter(e => e.courseId === student.courseId &&
        String(e.studentRowId) === String(student.databaseId))
      if (match?.length === 1) {
        if (match[0].sessionId) headers.set("x-session-id", String(match[0].sessionId))
        if (match[0].academicTermId) headers.set("x-academic-term-id", String(match[0].academicTermId))
      }
    }
    init.headers = headers
    const result = audience === "faculty" ? await instructorApiFetch(path, init) :
      await fetch(path, audience === "student" ? withStudentApiInit(init) : init)
    if (!result.ok) throw new Error("Unavailable")
    return result.json()
  }, [audience, filters])
  const { view, failed, busy, run } = useOutcomeView(audience, load)
  if (view?.state === "disabled") return null
  return (
    <section aria-label="Learning checks" aria-busy={busy}
      className="mb-4 min-w-0 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm text-[var(--cc-text)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Learning checks</h2>
        {view?.state === "ready" && (
          <button type="button" className={button} aria-expanded={open} onClick={() => { setPending(undefined); setOpen(!open) }}>
            {open ? "Hide evidence" : "View evidence"}
          </button>
        )}
      </div>
      <p role="status" className="text-[var(--cc-text-secondary)]">
        {failed ? unavailableText : busy ? "Checking evidence…" : view?.state === "empty" ? emptyText : notice}
      </p>
      {view?.state === "ready" && !open && <p>{view.items[0].title} · {view.items.length} {view.items.length === 1 ? "record" : "records"}</p>}
      {open && view?.items.map(item => (
        <article key={item.id} className="min-w-0 space-y-2 border-t border-[var(--border)] pt-3 [overflow-wrap:anywhere]">
          <h3 className="font-semibold">{item.title}</h3>
          <p>{item.subtitle}</p>
          <ul className="list-disc space-y-1 pl-5">{item.evidence.map(line => <li key={line}>{line}</li>)}</ul>
          <p>{item.next}</p>
          <div className="flex flex-wrap gap-2">
            {pending?.id === item.id ? (
              <>
                <button className={button} type="button" disabled={busy} onClick={() => {
                  void run(pending)
                  setPending(undefined)
                }}>Submit · {actions[pending.decision]}</button>
                <button className={button} type="button" disabled={busy} onClick={() => setPending(undefined)}>Cancel</button>
              </>
            ) : item.actions.map(decision => (
              <button className={button} type="button" disabled={busy} key={decision}
                onClick={() => setPending({ id: item.id, revision: item.revision, decision })}>{actions[decision]}</button>
            ))}
          </div>
        </article>
      ))}
      {(failed || open || view?.state === "empty") && (
        <button type="button" className={button} disabled={busy} onClick={() => { setPending(undefined); void run() }}>
          {failed ? "Try again" : "Refresh checks"}
        </button>
      )}
    </section>
  )
}
