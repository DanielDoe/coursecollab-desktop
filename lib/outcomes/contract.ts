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
export type OutcomeView = { state: "disabled" | "empty" | "ready"; items: OutcomeItem[] }
export const actions: Record<Decision, string> = {
  confirm: "Confirm review",
  return: "Return for correction",
  dispute: "Request a review",
}
export const emptyText = "No learning checks are registered for this selection."
export const unavailableText = "Learning checks are unavailable. Check your selection or try again."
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
export type Write = Review | Command | ExportRequest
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
