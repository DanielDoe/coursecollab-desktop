/** Portable presentation contract. Never send task keys, course rosters or raw answers to a renderer. */
export type Audience = "student" | "faculty" | "institution"
export type Decision = "confirm" | "return" | "dispute"
export type Review = { id: string; revision: number; decision: Decision }
export type OutcomeItem = {
  id: string
  revision: number
  title: string
  subtitle: string
  evidence: string[]
  next: string
  actions: Decision[]
  guide?: Guide
  program?: Program
}
export type OutcomeView = { supervision?: Supervision; state: "disabled" | "empty" | "ready"; items: OutcomeItem[] }
export const actions: Record<Decision, string> = {
  confirm: "Confirm review",
  return: "Return for correction",
  dispute: "Request a review",
}
export const emptyText = "No learning checks are registered for this selection."
export const unavailableText = "Learning checks are unavailable. Check your selection or try again."
export const conflictText = "The record changed. Your last action was not applied. Review the latest status below."
export const notice = "Pilot evidence only. These checks do not change grades."
export function isReview(input: unknown): input is Review {
  if (!input || typeof input !== "object") return false
  const r = input as Review
  return Object.keys(input).length === 3 && typeof r.id === "string" &&
    /^[a-zA-Z0-9_-]{1,64}$/.test(r.id) && Number.isSafeInteger(r.revision) && r.revision > 0 &&
    (r.decision === "confirm" || r.decision === "return" || r.decision === "dispute")
}
export function readView(value: unknown, audience: Audience): OutcomeView {
  const view = value as OutcomeView
  if (!view || !["disabled", "empty", "ready"].includes(view.state) || !Array.isArray(view.items) ||
      (view.state === "ready") !== (view.items.length > 0)) throw new Error("Unexpected response")
  if (view.supervision !== undefined && (!validSupervision(view.supervision, audience) ||
      view.state === "disabled" || (view.items.length && (audience === "institution" ||
      view.supervision.status !== "active" || view.items.some(item => item?.program || item?.guide?.advice))))) {
    throw new Error("Invalid pilot scope")
  }
  for (const item of view.items) {
    if (!item || (item.program !== undefined && !validProgram(item.program,audience)) ||
        (item.guide !== undefined && !validGuide(item.guide, item, audience)) || ![item.title, item.subtitle, item.next, item.id].every(s => typeof s === "string" && s.trim()) ||
        !Number.isSafeInteger(item.revision) || !Array.isArray(item.evidence) ||
        !item.evidence.every(s => typeof s === "string") || !Array.isArray(item.actions) ||
        !item.actions.every(a => audience === "student" ? a === "dispute" :
          audience === "faculty" && (a === "confirm" || a === "return"))) throw new Error("Invalid evidence")
  }
  return view
}

const staff = ["adopt", "override", "preview", "change", "cancel", "send", "dismiss", "withdraw", "meet", "two", "five", "ten"] as const
const learner = ["start", "local", "decline", "later", "confident", "unsure", "trace", "example",
  "practice", "retry", "help", "left", "middle", "right", "move", "original"] as const
export type Action = typeof staff[number] | typeof learner[number]
export type Command = {
  id: string
  revision: number
  version: number
  assignment: string | null
  attempt: string | null
  action: Action
  suggestion?: string
}
export type Write = Stop | Review | Command | ExportRequest
export type Guide = {
  advice?: string[]
  priority: 0 | 1 | 2 | 3
  heading: string
  lines: string[]
  due?: string
  refreshMs?: number
  controls: { label: string; command: Command }[]
}

const token = (id: unknown) => id === null || (typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))

export function isCommand(value: unknown, role: Audience): value is Command {
  if (!value || typeof value !== "object" || role === "institution") return false
  const c = value as Command
  const allowed: readonly string[] = role === "faculty" ? staff : learner
  const bound = c.suggestion !== undefined
  if (bound && (role !== "faculty" || !token(c.suggestion) || c.suggestion === null ||
      !["adopt","override","send"].includes(c.action))) return false
  if (!bound && (c.action === "adopt" || c.action === "override")) return false
  return Object.keys(value).length === (bound ? 7 : 6) && allowed.includes(c.action) &&
    isReview({ id: c.id, revision: c.revision, decision: "confirm" }) &&
    Number.isSafeInteger(c.version) && c.version >= 0 && token(c.assignment) && token(c.attempt) &&
    (c.attempt !== null) === ["left", "middle", "right"].includes(c.action) &&
    (role !== "student" || c.assignment !== null)
}

function validGuide(g: Guide, item: OutcomeItem, role: Audience) {
  return role !== "institution" && g && [0,1,2,3].includes(g.priority) && typeof g.heading === "string" &&
    (g.advice === undefined || (role === "faculty" && Array.isArray(g.advice) &&
      g.advice.length>0 && g.advice.every(line=>typeof line==="string" && line.trim()))) &&
    Array.isArray(g.lines) && g.lines.every(line => typeof line === "string") &&
    (g.due === undefined || (typeof g.due === "string" && Number.isFinite(Date.parse(g.due)))) &&
    (g.refreshMs === undefined || (Number.isSafeInteger(g.refreshMs) && g.refreshMs > 0)) &&
    Array.isArray(g.controls) && g.controls.every(button => button && typeof button.label === "string" &&
      isCommand(button.command, role) && button.command.id === item.id && button.command.revision === item.revision)
}

export function outcomePath(write?: Write) {
  return write && "attempt" in write && write.attempt ? "/api/student/practice/submit?" : "/api/outcomes/v1?"
}

export type ExportRequest = { id: string; revision: number; purpose: "program_review" }
export type Program = {
  expires: string
  review: string[]
  mapping: string[]
  manifest: string[]
  comparison?: string[]
  finance?: string[]
  canExport: boolean
  export?: { receipt: string; csv: string }
}
export function isExportRequest(value: unknown): value is ExportRequest {
  const r=value as ExportRequest
  return !!r && typeof r==="object" && Object.keys(r).length===3 && r.purpose==="program_review" &&
    isReview({id:r.id,revision:r.revision,decision:"confirm"})
}
function validProgram(p:Program, role:Audience) {
  const lines=(a:unknown)=>Array.isArray(a) && a.length>0 && a.every(l=>typeof l==="string" && l.trim())
  return role==="institution" && p && typeof p.expires==="string" && Date.parse(p.expires)>Date.now() &&
    typeof p.canExport==="boolean" && lines(p.mapping) && lines(p.review) && lines(p.manifest) &&
    (p.comparison===undefined || lines(p.comparison)) &&
    (p.finance===undefined || lines(p.finance)) &&
    (p.export===undefined || (p.canExport && p.export && typeof p.export.receipt==="string" &&
      typeof p.export.csv==="string" && p.export.csv.startsWith("Section,Finding")))
}
export function sections(p:Program) {
  const entries = [
    { title:"Review priorities", lines:p.review },
    { title:"Curriculum map", lines:p.mapping },
    { title:"Release details", lines:p.manifest },
  ]
  if (p.comparison) entries.push({title:"Support comparison",lines:p.comparison})
  if (p.finance) entries.push({title:"Service costs",lines:p.finance})
  return entries
}

export const gates = {
  roster: "Eligibility and identity checks",
  consent: "Consent and withdrawal process",
  scoring: "Reserved forms and scoring guide",
  accessibility: "Equivalent accessible sittings",
  staffing: "Staff coverage and escalation",
  rehearsal: "Three-platform rehearsal",
  privacy: "Privacy and recovery review",
}
export const pilotStates = {
  pending: "Awaiting sign-off",
  waiting: "Waiting for a supervisor",
  active: "Supervisor on duty",
  paused: "Paused by the instructor",
  hold: "Quality review required",
  closed: "Pilot closed",
  withdrawn: "You have left the pilot",
}
export const stopLabels = { leave: "Leave pilot", pause: "Pause pilot" }
export const stopWarnings = {
  leave: "This stops new pilot activity for you and hides your checks. You cannot rejoin here. Ask your instructor about existing records or other support.",
  pause: "This stops checks and guided practice for everyone in this offering. Only the pilot steward can reopen the pilot.",
}
export type Stop = { operation: keyof typeof stopLabels; token: string }
export const serviceTitles = {
  mastery: "Learning Mastery Service",
  recovery: "Student Recovery Service",
  productivity: "Faculty Productivity Service",
  evidence: "Institutional Evidence Service",
}
export type ServiceKey = keyof typeof serviceTitles
export type ServiceReview = {
  version: number
  expires: string
  decision: "hold" | "review" | "approved"
  checks: string[]
  services: Record<ServiceKey, string[]>
}

export function serviceSections(report: ServiceReview) {
  return (Object.keys(serviceTitles) as ServiceKey[]).map(key => ({
    title: serviceTitles[key], lines: report.services[key],
  }))
}

export function reviewTitle(report: ServiceReview) {
  return { hold: "Expansion on hold", review: "Ready for committee review",
    approved: "Next supervised offering approved" }[report.decision]
}

function validReport(report: ServiceReview, role: Audience) {
  const lines = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every(s => typeof s === "string" && s.trim())
  return role === "institution" && report && Object.keys(report).length === 5 &&
    Number.isSafeInteger(report.version) && report.version > 0 &&
    typeof report.expires === "string" && Date.parse(report.expires) > Date.now() &&
    ["hold", "review", "approved"].includes(report.decision) && lines(report.checks) &&
    !!report.services && Object.keys(report.services).length === 4 &&
    serviceSections(report).every(section => lines(section.lines))
}

export const clientTitles = { web: "Web", desktop: "Desktop", mobile: "Mobile" }
export type LiveCheck = ServiceKey | keyof typeof clientTitles
const liveKeys = Object.keys({ ...serviceTitles, ...clientTitles })
type Live = { now: number; verified?: LiveCheck[]; renewBy?: number | null }

export type Supervision = {
  live?: Live
  objective?: "loop-bounds/v1" | "linear-equations/v1"
  validation?: ServiceReview
  status: keyof typeof pilotStates
  anchor: number
  shift?: string
  until?: number
  stop?: Stop
  approvals?: (keyof typeof gates)[]
}

export function isStop(value: unknown, role: Audience): value is Stop {
  const s = value as Stop
  return !!s && typeof s === "object" && Object.keys(s).length === 2 && token(s.token) && s.token !== null &&
    ((role === "student" && s.operation === "leave") || (role === "faculty" && s.operation === "pause"))
}

function validSupervision(p: Supervision, role: Audience) {
  const time = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n <= 8.64e15
  if (!p || !Object.prototype.hasOwnProperty.call(pilotStates, p.status) || typeof p.status !== "string" ||
      !time(p.anchor) || (p.status === "active" ? !time(p.until) : p.until !== undefined)) return false
  if (p.status === "active" && role !== "institution" ? !p.shift || !token(p.shift) : p.shift !== undefined) return false
  if (p.objective !== undefined && !["loop-bounds/v1", "linear-equations/v1"].includes(p.objective)) return false
  if (p.validation !== undefined && !validReport(p.validation, role)) return false
  if (p.live !== undefined) {
    if (!p.live || !p.objective || p.status === "withdrawn" || !time(p.live.now)) return false
    const { now, verified, renewBy } = p.live
    if (p.status === "active" && p.until! <= now) return false
    if (role === "student") {
      if (Object.keys(p.live).length !== 1) return false
    } else if (Object.keys(p.live).length !== 3 || !Array.isArray(verified) ||
        !verified.every(k => liveKeys.includes(k)) || new Set(verified).size !== verified.length ||
        (renewBy !== null && !time(renewBy)) ||
        (p.status === "active" && (verified.length !== liveKeys.length || !renewBy || renewBy < p.until!))) return false
  }
  const canStop = role === "student" ? !["withdrawn", "closed"].includes(p.status) :
    role === "faculty" && p.status === "active"
  if (canStop ? !isStop(p.stop, role) : p.stop !== undefined) return false
  if (role === "student") return p.approvals === undefined
  return p.status !== "withdrawn" && Array.isArray(p.approvals) &&
    p.approvals.every(key => typeof key === "string" && Object.prototype.hasOwnProperty.call(gates, key)) &&
    new Set(p.approvals).size === p.approvals.length &&
    (p.status !== "active" || p.approvals.length === Object.keys(gates).length)
}

// Use the server's clock. Windows describe the offering, never a learner's eligibility.
export function liveBrief(p: Supervision) {
  if (!p.live) return
  const { verified, now, renewBy } = p.live
  const day = 86400000
  const elapsed = now - p.anchor
  const window = p.status === "closed" ? "Pilot closed" : elapsed < -7 * day ? "Before the starting check" :
    elapsed < 0 ? "Starting check and practice" :
    elapsed <= 2 * day ? "Independent transfer" : elapsed < 7 * day ? "Between checks" :
    elapsed <= 14 * day ? "Retention check" : "Evidence review"
  const next = p.status === "closed" ? "Contact the steward for record questions." :
    p.status !== "active" ? "Wait for a staffed shift. Regular course support remains available." :
    elapsed < -7 * day ? "Schedule the starting check during the week before practice ends." :
    elapsed < 0 ? "Complete the supervised starting check before any assigned practice." :
    elapsed <= 2 * day ? "Use a fresh supervised problem within 48 hours of the end of practice." :
    elapsed < 7 * day ? "Schedule the follow-up for day 7 through day 14." :
    elapsed <= 14 * day ? "Take a different supervised problem even if the first check was missed." :
    "The check windows have ended. Ask the instructor about corrections or support."
  if (!verified) return { window, next }
  const tasks = {
    mastery: "Reserve distinct tasks for baseline, transfer and retention.",
    recovery: "Check practice offers and arrange requested human support.",
    productivity: "Log preparation, review, appeals and rework. Record audit time separately.",
    evidence: "Reconcile identities, submission receipts and blinded scores against the approved map.",
  }
  const services = (Object.keys(serviceTitles) as ServiceKey[]).map(key => ({
    title: serviceTitles[key], detail: tasks[key], status: verified.includes(key) ? "Verified" : "Pending",
  }))
  const clients = (Object.keys(clientTitles) as (keyof typeof clientTitles)[]).map(key =>
    clientTitles[key] + (verified.includes(key) ? " verified" : " pending")).join(" · ")
  const ready = verified.length === liveKeys.length && p.approvals?.length === Object.keys(gates).length
  const action = p.status === "closed" ? "Review the signed evidence and retention schedule." :
    p.status === "paused" || p.status === "hold" ? "Stop delivery and refer the incident to the pilot steward." :
    !ready ? "Resolve pending checks with the steward before opening a shift." :
    p.status === "waiting" ? "The steward must open a signed shift before delivery." : next
  return { window, next: action, services, clients,
    renewal: renewBy ? "Earliest approval expiry · " + new Date(renewBy).toLocaleString() : undefined }
}

export function pilotDetails(p: Supervision) {
  const date = (ms: number) => new Date(ms).toLocaleString()
  const day = 86400000
  const details = [
    (p.objective === "linear-equations/v1" ? "Linear equations" : "Loop bounds") + " · We are checking whether supervised tasks work fairly. Grades stay unchanged.",
    "Take the starting check before guided practice. Complete each check with a supervisor and without Cora.",
    "New problem · Within 48 hours after " + date(p.anchor),
    "Follow-up · " + date(p.anchor + 7 * day) + " – " + date(p.anchor + 14 * day),
    "Ask your instructor for an accessible sitting, another support option or a record review.",
  ]
  if (p.status === "withdrawn") return ["New pilot activity has stopped. Ask your instructor about existing records or other support."]
  if (p.approvals) {
    details.push(...Object.entries(gates).map(([key, label]) =>
      (p.approvals!.includes(key as keyof typeof gates) ? "Verified · " : "Pending · ") + label))
    details.push("Stop for a privacy, accessibility, task exposure or grading incident. Contact the pilot steward.")
  }
  return details
}

export function pilotSummary(p: Supervision) {
  return pilotStates[p.status] + (p.until ? " until " + new Date(p.until).toLocaleString() : "")
}

export type OutcomeLoad = (signal: AbortSignal, write?: Write, shift?: string) => Promise<unknown>

/** A conflict requires one fresh scoped read. Never replay a write from a stale device. */
export async function requestOutcome(load: OutcomeLoad, role: Audience, signal: AbortSignal,
  write?: Write, shift?: string) {
  let data: unknown
  try {
    data = await load(signal, write, shift)
  } catch (error) {
    if (!write || signal.aborted || (error as { status?: number } | null)?.status !== 409) throw error
    return { view: readView(await load(signal), role), conflict: true }
  }
  return { view: readView(data, role), conflict: false }
}
