"use client"

import Link from "next/link"
import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  History,
  Lightbulb,
  Loader2,
  Mail,
  MessagesSquare,
  Paperclip,
  Search,
  Send,
  ShieldCheck,
  X,
} from "lucide-react"
import { studentApiFetch, resolveStudentDatabaseId } from "@/lib/auth"
import { Button } from "@/components/ui/button"

const root = "/student/dashboard-v2/"
const api = "/api/student/support-tickets"
const views = {
  help: {
    name: "Help Center",
    path: "help",
    icon: CircleHelp,
    text: "Find an answer or get in touch with support.",
    tone: "bg-indigo-100 text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-200",
  },
  ticket: {
    name: "Submit a ticket",
    path: "submit-ticket",
    icon: MessagesSquare,
    text: "What do you need help with?",
    tone: "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200",
  },
  bug: {
    name: "Report a bug",
    path: "report-bug",
    icon: Bug,
    text: "Help us reproduce what went wrong.",
    tone: "bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-200",
  },
  feature: {
    name: "Request a feature",
    path: "feature-requests",
    icon: Lightbulb,
    text: "Tell us how you’d improve CourseCollab.",
    tone: "bg-teal-100 text-teal-800 dark:bg-teal-400/15 dark:text-teal-200",
  },
}
type Kind = keyof typeof views
type FormKind = Exclude<Kind, "help">
const field =
  "min-h-11 w-full min-w-0 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-base sm:text-sm font-normal text-[var(--cc-text)] placeholder:text-[var(--cc-text)]/75 focus-visible:outline-2 focus-visible:outline-primary"
const label = "grid min-w-0 gap-2 text-sm font-semibold"
const muted = "text-sm leading-relaxed text-[var(--cc-text)]/75"
const topics = [
  [
    "Account",
    "How do I change my password?",
    "Open Settings and choose the password option. Enter your current password, then save the new one.",
    "settings",
    "Open settings",
  ],
  [
    "Billing",
    "Where can I compare plans and Cora credits?",
    "View Plans shows Scholar, Explorer and Trailblazer. Check your current access and open Cora usage for your credit balance.",
    "membership",
    "View plans",
  ],
  [
    "Billing",
    "How do I get an invoice or request a refund?",
    "Find the payment in Purchases. Choose Invoice to download it or Request Refund if the payment is eligible.",
    "settings/purchases",
    "Open purchases",
  ],
  [
    "Assessments",
    "How do I submit a quiz?",
    "Review your answers and use Submit Quiz before the timer ends. Check History for your recorded attempt.",
    "quiz-history",
    "Check history",
  ],
  [
    "Assessments",
    "Can I retake a quiz?",
    "Check the quiz details for remaining attempts and availability. Your plan allowance and the instructor’s assessment rules both apply.",
    "quizzes",
    "Open quizzes",
  ],
  [
    "Learning",
    "Where are my lecture slides?",
    "Choose your course section, open Lectures and select the lecture you want to review.",
    "lectures",
    "Open lectures",
  ],
  [
    "Learning",
    "How do I study with Cora?",
    "Ask about a concept in Tutor, or use Solve for a guided problem. Include what you have already tried.",
    "ai-tutor",
    "Ask Cora",
  ],
  [
    "Learning",
    "How do I join a project group?",
    "Use Discover in Groups to find a team in your section and send a request.",
    "groups",
    "Find a group",
  ],
  [
    "Technical",
    "What should I do if a page won’t load?",
    "Check your connection and use an up-to-date browser. Save any draft before reloading. During a timed assessment, contact your instructor before leaving the page.",
    "report-bug",
    "Report a bug",
  ],
]
function Answers() {
  const [query, setQuery] = useState("")
  const [topic, setTopic] = useState("All")
  const results = topics.filter(
    ([cat, q, a]) =>
      (topic === "All" || cat === topic) &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((word) => (cat + " " + q + " " + a).toLowerCase().includes(word)),
  )
  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-4 size-5 text-[var(--cc-text)]/75" />
        <input
          aria-label="Search help"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={field + " h-[52px] pl-12 pr-12"}
          placeholder="Search help articles"
        />
        {query && (
          <button
            className="absolute right-1 top-1 grid size-11 place-items-center"
            aria-label="Clear search"
            onClick={() => setQuery("")}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <div role="group" aria-label="Topics" className="flex flex-wrap gap-1.5">
        {["All", ...new Set(topics.map((t) => t[0]))].map((t) => (
          <button
            key={t}
            aria-pressed={topic === t}
            onClick={() => setTopic(t)}
            className="min-h-10 rounded-full bg-[var(--muted)] px-3 text-sm font-medium transition-colors aria-pressed:bg-[var(--cc-accent)] aria-pressed:text-white"
          >
            {t}
          </button>
        ))}
      </div>
      <p role="status" className={muted}>
        {results.length === 1 ? "1 answer" : results.length + " answers"}
      </p>
      <div className="divide-y divide-[var(--border)]">
        {results.map(([cat, q, a, path, action]) => (
          <details key={q} className="group py-1">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 text-sm font-semibold">
              <span className="flex-1">{q}</span>
              <span className="hidden text-xs font-normal text-[var(--cc-text)]/75 sm:block">{cat}</span>
              <ChevronDown className="size-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
            </summary>
            <p className={muted}>{a}</p>
            <Link
              href={root + path}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--cc-accent)]"
            >
              {action}
              <ArrowRight size={15} />
            </Link>
          </details>
        ))}
      </div>
      {!results.length && (
        <div className="space-y-3 rounded-xl bg-[var(--muted)] p-5">
          <p>Try a shorter search or choose another topic.</p>
          <Button
            variant="outline"
            onClick={() => {
              setTopic("All")
              setQuery("")
            }}
          >
            Reset search
          </Button>
        </div>
      )}
    </div>
  )
}

type Ticket = { id: string; subject: string; status: string; createdAt: string }
function Requests() {
  const [items, setItems] = useState<Ticket[]>()
  const [failed, setFailed] = useState(false)
  const [version, reload] = useState(0)
  const [page, setPage] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    void Promise.resolve().then(async () => {
      if (abort.signal.aborted) return
      try {
        const res = await studentApiFetch(api, {
          cache: "no-store",
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
        })
        const data = await res.json()
        if (!res.ok || !Array.isArray(data.tickets)) throw Error()
        if (!abort.signal.aborted) setItems(data.tickets)
      } catch {
        if (!abort.signal.aborted) setFailed(true)
      }
    })
    return () => abort.abort()
  }, [version])
  if (failed)
    return (
      <div role="alert">
        Couldn’t load requests.{" "}
        <Button
          variant="outline"
          onClick={() => {
            setFailed(false)
            reload(version + 1)
          }}
        >
          Try again
        </Button>
      </div>
    )
  if (!items) return <p role="status">Loading requests…</p>
  if (!items.length) return <p className={muted}>No requests yet.</p>
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-[var(--border)]">
        {items.slice(page * 4, page * 4 + 4).map((t) => (
          <li key={t.id} className="space-y-1 py-3 text-sm">
            <strong>{t.subject}</strong>
            <div className={muted}>
              {t.status.replaceAll("_", " ")} ·{" "}
              {new Date(t.createdAt).toLocaleDateString("en-US", { timeZone: "America/Chicago" })}
            </div>
            <small className="select-all">{t.id}</small>
          </li>
        ))}
      </ul>
      {items.length > 4 && (
        <div className="flex flex-wrap items-center justify-between gap-1">
          <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
            Prev
          </Button>
          {page + 1} / {Math.ceil(items.length / 4)}
          <Button variant="outline" disabled={(page + 1) * 4 >= items.length} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  )
}

const copy = {
  bug: [
    "Bug title",
    "What went wrong?",
    "Steps to reproduce",
    "Include the steps you took, what you expected and what happened instead.",
    "Send bug report",
  ],
  ticket: [
    "Subject",
    "Summarize your question",
    "Details",
    "Describe the issue and what you’ve tried so far.",
    "Submit ticket",
  ],
  feature: [
    "Idea title",
    "What would you add?",
    "How would it help?",
    "Describe the problem, your idea and how you would use it.",
    "Send idea",
  ],
}
const categories = {
  general: "General",
  technical: "Technical",
  billing: "Billing",
  bug: "Bug report",
  feature: "Feature request",
}
const areas = {
  general: "General",
  quizzes: "Quizzes",
  lectures: "Lectures",
  forum: "Forum",
  ai: "Cora",
  ui: "Interface",
  other: "Other",
}
type Upload = { url: string; name: string; mime: string; size: number }

function RequestForm({ kind, onSaved }: { kind: FormKind; onSaved: () => void }) {
  const [title, setTitle] = useState("")
  const [details, setDetails] = useState("")
  const [page, setPage] = useState("")
  const [priority, setPriority] = useState("medium")
  const [category, setCategory] = useState("general")
  const [file, setFile] = useState<File>()
  const [error, setError] = useState("")
  const [receipt, setReceipt] = useState("")
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const uploaded = useRef<Upload | null>(null)
  const success = useRef<HTMLHeadingElement>(null)
  const [subject, placeholder, body, hint, action] = copy[kind]
  const feature = kind === "feature",
    bug = kind === "bug"
  useEffect(() => {
    if (receipt) success.current?.focus()
  }, [receipt])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (lock.current) return
    if (!title.trim() || !details.trim()) {
      setError("Enter a title and description before sending.")
      return
    }
    const studentId = resolveStudentDatabaseId()
    if (!studentId) {
      setError("Sign in again before sending your request.")
      return
    }
    lock.current = true
    setBusy(true)
    setError("")
    try {
      if (file && !uploaded.current) {
        const form = new FormData()
        form.append("file", file)
        form.append("studentId", studentId)
        const response = await studentApiFetch(api + "/attachments", {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(60000),
        })
        const attachment = await response.json().catch(() => null)
        if (!response.ok || !attachment?.url) {
          setError("The attachment didn’t upload. Try again or remove it.")
          return
        }
        uploaded.current = attachment
      }
      const prefix = bug ? "[Bug] " : feature ? "[Feature] " : ""
      const context = bug
        ? "Page/URL: " + (page.trim() || "N/A") + "\nSeverity: " + priority + "\n\n"
        : feature
          ? "Area: " + category + "\n\n"
          : ""
      const res = await studentApiFetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          studentId,
          subject: prefix + title.trim(),
          description: context + details.trim(),
          category: bug ? "bug" : feature ? "feature" : category,
          priority: priority === "critical" ? "urgent" : priority,
          attachments: uploaded.current ? [uploaded.current] : [],
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.success || !data.ticket?.id || !data.ticket.logId) {
        setError(
          res.status === 401 || res.status === 403
            ? "Your session needs attention. Sign in before retrying."
            : "We couldn’t confirm your request. Check recent requests before retrying.",
        )
        return
      }
      setReceipt(data.ticket.id)
      onSaved()
    } catch {
      setError("Connection interrupted. Your draft is here. Check recent requests before retrying.")
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  if (receipt)
    return (
      <div role="status" className="space-y-4 py-6">
        <CheckCircle2 className="size-10 text-teal-600 dark:text-teal-300" />
        <h2 ref={success} tabIndex={-1} className="text-xl font-bold">
          Request received
        </h2>
        <p>{title}</p>
        <p className={muted}>Your reference number</p>
        <code className="block select-all rounded-xl bg-[var(--muted)] p-3 text-sm">{receipt}</code>
        <Button
          onClick={() => {
            setReceipt("")
            setTitle("")
            setDetails("")
            setPage("")
            setPriority("medium")
            setCategory("general")
            setFile(undefined)
            uploaded.current = null
          }}
        >
          Start another request
        </Button>
      </div>
    )
  return (
    <form onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <label className={label}>
          {subject}
          <input
            required
            maxLength={140}
            className={field}
            placeholder={placeholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className={"grid gap-4 " + (feature ? "" : "sm:grid-cols-2")}>
          {bug ? (
            <label className={label}>
              Page or URL (optional)
              <input
                maxLength={300}
                className={field}
                placeholder="e.g. Practice Hub"
                value={page}
                onChange={(e) => setPage(e.target.value)}
              />
            </label>
          ) : (
            <label className={label}>
              {feature ? "Product area" : "Category"}
              <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
                {Object.entries(feature ? areas : categories).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!feature && (
            <label className={label}>
              {bug ? "Severity" : "Priority"}
              <select className={field} value={priority} onChange={(e) => setPriority(e.target.value)}>
                {["low", "medium", "high", bug ? "critical" : "urgent"].map((v) => (
                  <option key={v} value={v}>
                    {v[0].toUpperCase() + v.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <label className={label}>
          <span className="flex justify-between gap-2">
            {body}
            <span aria-hidden className="text-xs font-normal tabular-nums text-[var(--cc-text)]/75">
              {details.length} / 4000
            </span>
          </span>
          <textarea
            required
            maxLength={4000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className={field + " min-h-36 resize-y leading-relaxed"}
            placeholder={hint}
          />
        </label>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] border-dashed p-3">
          {file ? (
            <>
              <span className="min-w-0 flex-1 text-sm">{file.name}</span>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFile(undefined)
                  uploaded.current = null
                  setError("")
                }}
              >
                Remove
              </Button>
            </>
          ) : (
            <>
              <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-[var(--muted)] px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-primary">
                <Paperclip size={16} />
                Attach file
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/gif,image/webp"
                  className="absolute inset-0 w-full cursor-pointer opacity-0"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    if (
                      !["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"].includes(
                        f.type,
                      ) ||
                      !f.size ||
                      f.size > 15 * 1024 * 1024
                    ) {
                      setError("Choose a PDF or supported image up to 15 MB.")
                      e.target.value = ""
                      return
                    }
                    setFile(f)
                    setError("")
                  }}
                />
              </label>
              <span className="text-xs text-[var(--cc-text)]/75">PDF, PNG, JPG, GIF or WebP · 15 MB max</span>
            </>
          )}
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex max-w-xs items-center gap-2 text-xs leading-5 text-[var(--cc-text)]/75">
            <ShieldCheck className="size-5 shrink-0" />
            Leave out passwords, private links and payment details.
          </p>
          <Button type="submit" className="min-h-11 w-full rounded-xl sm:w-auto">
            {busy ? <Loader2 className="animate-spin" /> : <Send />}
            {busy ? "Sending…" : action}
          </Button>
        </div>
      </fieldset>
    </form>
  )
}

export function SupportWorkspace({ kind }: { kind: Kind }) {
  const view = views[kind]
  const [history, setHistory] = useState(false)
  const [revision, setRevision] = useState(0)
  return (
    <section className="min-w-0 space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 text-[var(--cc-text)] shadow-sm [overflow-wrap:anywhere] sm:p-5">
      <header className="flex items-center justify-between gap-4 rounded-2xl bg-[#171936] px-5 py-6 text-white sm:px-7">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-teal-200">
            <view.icon size={17} /> STUDENT SUPPORT
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{view.name}</h1>
          <p className="mt-2 text-sm text-slate-200">{view.text}</p>
        </div>
        <svg aria-hidden viewBox="0 0 180 108" className="hidden w-40 shrink-0 sm:block">
          <ellipse cx="88" cy="56" rx="84" ry="33" fill="none" stroke="#726fab" transform="rotate(-18 88 56)" />
          <path
            d="M35 32Q35 20 48 20H107Q120 20 120 33V63Q120 75 107 75H73L49 91V75H47Q35 75 35 63Z"
            fill="#b6b2ff"
            transform="rotate(-8 77 53)"
          />
          <path d="M53 42L97 36M55 55L83 51" stroke="#40369d" strokeWidth="5" strokeLinecap="round" />
          <path
            d="M97 46H145Q154 46 154 55V78Q154 87 145 87H141V99L122 87H97Q88 87 88 78V55Q88 46 97 46"
            fill="#64e5cd"
          />
          {[107, 121, 135].map((x) => (
            <circle key={x} cx={x} cy="66" r="3.5" fill="#174843" />
          ))}
          <path d="M145 6L148 16L158 19L148 22L145 32L142 22L132 19L142 16Z" fill="#ffd887" />
        </svg>
      </header>
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(235px,31%)]">
        <div className="min-w-0 sm:px-2">
          {kind === "help" ? <Answers /> : <RequestForm kind={kind} onSaved={() => setRevision((n) => n + 1)} />}
        </div>
        <aside className="min-w-0 space-y-4 rounded-2xl bg-[var(--muted)] p-3 sm:p-4">
          <h2 className="px-1 text-sm font-bold">More ways to get help</h2>
          <nav aria-label="Support options">
            {Object.entries(views)
              .filter(([key]) => key !== kind)
              .map(([key, v]) => (
                <Link
                  key={key}
                  prefetch={false}
                  href={root + v.path}
                  className="group flex min-h-14 items-center gap-3 rounded-xl p-2 text-sm font-semibold hover:bg-[var(--card)]"
                >
                  <span className={"grid size-9 shrink-0 place-items-center rounded-xl " + v.tone}>
                    <v.icon size={19} />
                  </span>
                  {v.name}
                  <ArrowRight
                    size={16}
                    className="ml-auto shrink-0 motion-safe:transition-transform group-hover:translate-x-1"
                  />
                </Link>
              ))}
          </nav>
          <div className="border-t pt-3">
            <button
              aria-expanded={history}
              onClick={() => setHistory(!history)}
              className="flex min-h-11 w-full items-center gap-2 text-sm font-semibold"
            >
              <History size={17} />
              Recent requests
              <ChevronDown className={"ml-auto size-4 " + (history ? "rotate-180" : "")} />
            </button>
            {history && <Requests key={revision} />}
          </div>
          <a
            className="flex min-h-11 items-center gap-2 text-sm text-[var(--cc-accent)]"
            href="mailto:support@coursecollab.com"
          >
            <Mail size={16} className="shrink-0" />
            support@coursecollab.com
          </a>
        </aside>
      </div>
    </section>
  )
}
