"use client"

import { useCallback, useEffect, useState } from "react"
import { useClientScope, scopeToken } from "@/lib/data/scope"
import { withStudentApiInit, getStudentData } from "@/lib/auth"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { liveBrief, serviceSections, reviewTitle, conflictText, pilotDetails, pilotSummary, stopLabels, stopWarnings, sections, outcomePath, actions, emptyText, notice, unavailableText, type Audience, type Review } from "@/lib/outcomes/contract"
import { useOutcomeView, type Load } from "@/lib/outcomes/use-outcome-view"

type Props = { guidedOnly?: boolean; audience: Audience; filters?: string }
const button = "min-h-11 rounded-lg border border-[var(--border)] px-3 text-sm font-semibold hover:underline disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"

export function OutcomePanel({ guidedOnly = false, audience, filters = "" }: Props) {
  const scope = useClientScope()
  const headers = audience === "faculty" ? buildInstructorApiHeaders() : {}
  const [visible, setVisible] = useState(true)
  const [generation, setGeneration] = useState(0)
  useEffect(() => {
    const visibility = () => setVisible(!document.hidden)
    const reset = () => setGeneration(n => n + 1)
    document.addEventListener("visibilitychange", visibility)
    window.addEventListener("cc-session-reset", reset)
    return () => {
      document.removeEventListener("visibilitychange", visibility)
      window.removeEventListener("cc-session-reset", reset)
    }
  }, [audience])
  if (!visible) return null
  const key = [generation, audience, filters, scopeToken(scope), headers["x-session-id"], headers["x-academic-term-id"]]
  if (audience !== "institution" && audience !== scope.role) return null
  return <ScopedPanel guidedOnly={guidedOnly} key={JSON.stringify(key)} audience={audience} filters={filters} />
}

function ScopedPanel({ guidedOnly, audience, filters }: Required<Props>) {
  const [showPilot, setShowPilot] = useState(false)
  const [confirmStop, setConfirmStop] = useState("")
  const [explanation, setExplanation] = useState("")
  const [detail, setDetail] = useState("")
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState<Review>()
  const load = useCallback<Load>(async (signal, review, shift) => {
    const qs = new URLSearchParams({ as: audience })
    const source = new URLSearchParams(filters)
    for (const name of ["courseId", "organizationUnitId", "instructorId"]) {
      if (source.has(name)) qs.set(name, source.get(name)!)
    }
    const path = outcomePath(review) + qs.toString()
    const init: RequestInit = { credentials: "include", signal, cache: "no-store" }
    const headers = new Headers()
    if (review) {
      headers.set("Content-Type", "application/json")
      init.method = "POST"
      init.body = JSON.stringify(shift && !("operation" in review) ? { shift, write: review } : review)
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
    if (!result.ok) throw Object.assign(new Error("Unavailable"), { status: result.status })
    return result.json()
  }, [audience, filters])
  const { view, failed, busy, conflict, run } = useOutcomeView(audience, load)
  const pilot = view?.supervision
  useEffect(() => {
    setPending(undefined)
    setConfirmStop("")
  }, [pilot?.shift, pilot?.status, failed, conflict])
  const brief = pilot && liveBrief(pilot)
  const report = pilot?.validation
  const stop = pilot?.stop
  const stopping = stop && confirmStop === stop.token
  const items = view?.items.filter(item => !guidedOnly || item.guide)
  if (view?.state === "disabled" || (guidedOnly && !pilot && !failed && !items?.length)) return null
  const first = items?.find(item => item.guide)?.guide
  const published = items?.some(item => item.program)
  const expand = published ? "Review releases" : first ? (audience === "student" ? "Open practice" : "Review queue") : "View evidence"
  const summary = first ? first.heading + (first.due ? " · " + new Date(first.due).toLocaleString() : "") : ""
  return (
    <section aria-label="Learning checks" aria-busy={busy}
      className="mb-4 min-w-0 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm text-[var(--cc-text)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{pilot ? "Supervised pilot" : published ? "Program evidence" : "Learning checks"}</h2>
        {!!items?.length && (
          <button type="button" className={button} aria-expanded={open} onClick={() => { setPending(undefined); setOpen(!open) }}>
            {open ? "Hide evidence" : expand}
          </button>
        )}
      </div>
      <p role="status" className="text-[var(--cc-text-secondary)]">
        {failed ? unavailableText : busy ? "Checking evidence…" : pilot ? pilotSummary(pilot) : view?.state === "empty" ? emptyText : published ? "Approved aggregates · Refresh to check for corrections." : notice}
      </p>
      {conflict && <p role="status">{conflictText}</p>}
      {pilot && (
        <div className="space-y-3 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy} aria-expanded={showPilot}
              onClick={() => { setConfirmStop(""); setShowPilot(!showPilot) }}>
              {showPilot ? "Hide pilot details" : "Pilot details"}
            </button>
            {stop && !stopping && (
              <button type="button" className={button} disabled={busy}
                onClick={() => { setPending(undefined); setConfirmStop(stop.token) }}>
                {stopLabels[stop.operation]}
              </button>
            )}
          </div>
          {stop && stopping && (
            <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--border)] p-3">
              <p role="alert" className="w-full">{stopWarnings[stop.operation]}</p>
              <button type="button" className={button} disabled={busy}
                onClick={() => setConfirmStop("")}>Keep current status</button>
              <button type="button" className={button} disabled={busy}
                onClick={() => { setConfirmStop(""); void run(stop) }}>Confirm · {stopLabels[stop.operation]}</button>
            </div>
          )}
          {showPilot && (
            <ul className="list-disc space-y-2 pl-5">
              {pilotDetails(pilot).map(line => <li key={line}>{line}</li>)}
            </ul>
          )}
        </div>
      )}
      {brief && (
        <section aria-label="Pilot schedule" className="space-y-3 [overflow-wrap:anywhere]">
          <h3 className="font-semibold">{brief.window}</h3>
          <p>{brief.next}</p>
          {brief.services && (
            <>
              <h3 className="font-semibold">Service readiness</h3>
              <ul className="grid gap-2 md:grid-cols-2">
                {brief.services.map(service => (
                  <li key={service.title} className="space-y-1 rounded-xl border border-[var(--border)] p-3">
                    <h4 className="font-semibold">{service.title}</h4>
                    <p>{service.status} · {service.detail}</p>
                  </li>
                ))}
              </ul>
              <p>Client rehearsal · {brief.clients}</p>
              {brief.renewal && <p>{brief.renewal}</p>}
            </>
          )}
        </section>
      )}
      {report && (
        <section aria-label="Service outcomes" className="space-y-3 border-t border-[var(--border)] pt-4">
          <h3 className="text-base font-semibold">Service outcomes</h3>
          <p role="status" className="font-semibold">{reviewTitle(report)}</p>
          <ul className="space-y-1">{report.checks.map(line => <li key={line}>{line}</li>)}</ul>
          {serviceSections(report).map(({ title, lines }) => {
            const id = report.version + "/" + title
            const active = detail === id
            return (
              <div key={id} className="space-y-2">
                <button type="button" aria-expanded={active} disabled={busy}
                  className={button + " w-full text-left aria-expanded:bg-[var(--cc-text)] aria-expanded:text-[var(--card)]"}
                  onClick={() => setDetail(active ? "" : id)}>{title}</button>
                {active && <ul className="space-y-2 px-3 pb-2 [overflow-wrap:anywhere]">
                  {lines.map(line => <li key={line}>{line}</li>)}
                </ul>}
              </div>
            )
          })}
          <p className="text-[var(--cc-text-secondary)]">Review {report.version} · Expires {new Date(report.expires).toLocaleDateString()}</p>
        </section>
      )}
      {!!items?.length && !open && <p className="[overflow-wrap:anywhere]">
        {summary || items[0].title} · {items?.length} {items?.length === 1 ? "record" : "records"}</p>}
      {open && items?.map(item => (
        <article key={item.id} className="min-w-0 space-y-2 border-t border-[var(--border)] pt-3 [overflow-wrap:anywhere]">
          <h3 className="font-semibold">{item.title}</h3>
          <p>{item.subtitle}</p>
          <ul className="list-disc space-y-1 pl-5">{item.evidence.map(line => <li key={line}>{line}</li>)}</ul>
          <p>{item.next}</p>
          {item.program && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {sections(item.program).map(({ title }) => {
                  const id = [item.id, item.revision, title].join("/")
                  return (
                    <button type="button" key={title} className={button + " aria-expanded:bg-[var(--cc-text)] aria-expanded:text-[var(--card)]"}
                      aria-expanded={detail === id} onClick={() => setDetail(detail === id ? "" : id)}>{title}</button>
                  )
                })}
              </div>
              {sections(item.program).map(({ title, lines }) => detail === [item.id,item.revision,title].join("/") && (
                <section key={title} className="space-y-2 rounded-xl border border-[var(--border)] p-3">
                  <h4 className="font-semibold">{title}</h4>
                  {lines.map((line,i) => <p key={i}>{line}</p>)}
                </section>
              ))}
              {item.program.canExport && (
                <button type="button" className={button} disabled={busy} onClick={() => {
                  void run({ id:item.id, revision:item.revision, purpose:"program_review" })
                }}>Prepare review CSV</button>
              )}
              {item.program.export && (
                <div className="space-y-2">
                  <p role="status">Export receipt · {item.program.export.receipt}</p>
                  <pre className="max-w-full select-text whitespace-pre-wrap break-all text-xs">{item.program.export.csv}</pre>
                </div>
              )}
            </div>
          )}
          {item.guide && (
            <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 sm:p-4">
              <h4 aria-live="polite" className="text-base font-semibold">{item.guide.heading}</h4>
              {item.guide.advice && (
                <aside className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--card)] p-3">
                  <h5 className="font-semibold">Optional teaching suggestion</h5>
                  <p role="status">{item.guide.advice[0]}</p>
                  <button type="button" className={button + " max-w-full whitespace-normal"} aria-expanded={explanation === item.id}
                    onClick={() => setExplanation(explanation === item.id ? "" : item.id)}>Why this suggestion?</button>
                  {explanation === item.id && item.guide.advice.slice(1).map(line => <p key={line}>{line}</p>)}
                </aside>
              )}
              {item.guide.lines.map(line => <p key={line}>{line}</p>)}
              {item.guide.due && <time dateTime={item.guide.due} className="block font-semibold">
                {new Date(item.guide.due).toLocaleString()}
              </time>}
              <div className="flex flex-wrap gap-2">
                {item.guide.controls.map(({ label, command }) => (
                  <button key={command.action} type="button" disabled={busy}
                    className={button + " max-w-full whitespace-normal py-2 first:bg-[var(--cc-text)] first:text-[var(--card)]"}
                    onClick={() => { setPending(undefined); void run(command) }}>{label}</button>
                ))}
              </div>
            </section>
          )}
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
      {(failed || open || showPilot || (!pilot && view?.state === "empty")) && (
        <button type="button" className={button} disabled={busy} onClick={() => { setPending(undefined); void run() }}>
          {failed ? "Try again" : "Refresh checks"}
        </button>
      )}
    </section>
  )
}
