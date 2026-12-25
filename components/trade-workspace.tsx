"use client"

import { useRef, useState, type ReactNode } from "react"
import {
  ArrowRight,
  ArrowRightLeft,
  Clock3,
  RotateCcw,
  Wallet,
  Check,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { formatCentralDateTime } from "@/lib/timezone"

export const surface =
  "min-w-0 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm p-4 sm:p-6"
export const subtle = "text-[var(--cc-text-secondary)] text-sm leading-relaxed"
export const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
export const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 })

export function Review({
  children,
  title,
  detail,
  disabled,
  commit,
  className = primary,
}: {
  children: ReactNode
  title: string
  detail: string
  disabled?: boolean
  commit: () => Promise<void>
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const lock = useRef(false)
  return (
    <>
      <button
        type="button"
        disabled={disabled || pending}
        className={className}
        onClick={() => setOpen(true)}
      >
        {pending ? "Processing…" : children}
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="max-w-[min(92vw,430px)] rounded-2xl">
          <AlertDialogHeader>
            <ShieldCheck className="mb-2 size-9 rounded-xl bg-teal-500/15 p-2 text-teal-700 dark:text-teal-300" />
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription className="whitespace-pre-line break-words text-sm leading-6 text-[var(--cc-text-secondary)]">
              {detail}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={primary}
              disabled={disabled || pending}
              onClick={async () => {
                if (lock.current || disabled) return
                lock.current = true
                setPending(true)
                setOpen(false)
                try {
                  await commit()
                } finally {
                  lock.current = false
                  setPending(false)
                }
              }}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export function Heading({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="rounded-xl bg-indigo-500/10 p-3 text-indigo-600 dark:text-indigo-300">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <div className={subtle}>{children}</div>
      </div>
    </div>
  )
}

function Coins() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute right-0 top-0 h-full w-[38%] sm:w-[44%]"
      viewBox="0 0 270 200"
    >
      <circle cx="147" cy="101" r="88" fill="#25274f" />
      <circle cx="147" cy="101" r="66" fill="#313568" />
      <ellipse
        cx="145"
        cy="100"
        rx="130"
        ry="47"
        transform="rotate(-24 145 100)"
        stroke="#9199ed"
        strokeOpacity=".5"
        fill="none"
      />
      <ellipse cx="143" cy="165" rx="82" ry="11" fill="#12132e" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={"translate(123 " + (150 - i * 13) + ")"}>
          <path d="M-45-10V0a45 15 0 0 0 90 0v-10" fill="#5859c7" stroke="#303478" strokeWidth="2" />
          <path d="M-26 0v11M-18 0v13M13 0v14" stroke="#858afa" strokeWidth="4" />
          <ellipse cy="-10" rx="45" ry="14" fill="#a8adff" stroke="#d0d3ff" strokeWidth="2" />
        </g>
      ))}
      <g transform="translate(163 89) rotate(19)">
        <ellipse cx="9" rx="41" ry="51" fill="#da862e" stroke="#ffbc51" strokeWidth="3" />
        <ellipse rx="41" ry="51" fill="#ffc85b" stroke="#ffe7a5" strokeWidth="4" />
        <ellipse rx="32" ry="42" stroke="#d98a32" strokeWidth="3" fill="none" />
        <path d="M0-28 6-8 23 0 6 8 0 28-6 8-23 0-6-8Z" fill="#fff4cf" />
      </g>
      <g fill="#74efd8">
        {[
          [82, 52],
          [218, 132],
          [53, 105],
          [211, 32],
        ].map(([x, y]) => (
          <path key={x} transform={`translate(${x} ${y})`} d="M0-9 2-2 8 0 2 2 0 9-2 2-8 0-2-2Z" />
        ))}
      </g>
    </svg>
  )
}

export function WalletPanel({
  total,
  weekly,
  carry,
  rate,
  room,
  maxTrade,
  enabled,
  traded,
  limit,
  credits,
  convert,
}: {
  total: number
  weekly: number
  carry: number
  rate: number
  room: number
  maxTrade: number
  enabled: boolean
  traded: number
  limit: number
  credits: number
  convert: () => void
}) {
  const available = maxTrade / rate
  return (
    <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
      <section className="relative isolate overflow-hidden rounded-2xl bg-[#181a39] p-5 text-white sm:p-6">
        <Coins />
        <div className="relative">
          <h2 className="flex items-center gap-2 text-sm font-medium text-indigo-100">
            <Wallet className="size-4 text-teal-200" />
            Activity balance
          </h2>
          <div className="my-3 max-w-[65%] break-words text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">
            {fmt(total)} <span className="text-base font-medium text-indigo-200">pts</span>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-indigo-100">
            <div>
              <b className="block text-lg text-teal-200">{fmt(weekly)}</b>This week
            </div>
            <div>
              <b className="block text-lg text-white">{fmt(carry)}</b>Carried over
            </div>
          </div>
        </div>
      </section>
      <section className={surface + " flex flex-col justify-between gap-3"}>
        <div>
          <h2 className="font-semibold">Engagement credits</h2>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1">
            <strong className="text-2xl tracking-tight">
              {fmt(credits)} <span className={subtle}>/ 100</span>
            </strong>
            <span className="text-xs">
              {fmt(traded)} / {limit} from trades
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--muted)]">
            <div
              className="h-full rounded-full bg-teal-500"
              style={{ width: Math.max(0, Math.min(credits, 100)) + "%" }}
            />
          </div>
        </div>
        <button type="button" onClick={convert} className={primary}>
          {!enabled || !room
            ? "View trade limits"
            : available
              ? "Convert up to " + available + " EC"
              : "View conversion rate"}
          <ArrowRight className="size-4" />
        </button>
        <p className="text-center text-xs text-[var(--cc-text-secondary)]">
          {rate} activity points = 1 credit
        </p>
      </section>
    </div>
  )
}

export function Converter({
  total,
  rate,
  credits,
  max,
  enabled,
  amount,
  setAmount,
  valid,
  commit,
  busy,
  room,
}: {
  total: number
  rate: number
  credits: number
  max: number
  enabled: boolean
  amount: string
  setAmount: (s: string) => void
  valid: boolean
  commit: () => Promise<void>
  busy: boolean
  room: number
}) {
  const pts = valid ? Number(amount) : 0
  const gain = pts / rate
  const reason = !enabled
    ? "Conversions are disabled for this section."
    : !room
      ? "You’ve reached the trade or course credit limit."
      : !max
        ? `Earn ${fmt(rate - total)} more points to convert one credit.`
        : ""
  return (
    <section className={surface + " space-y-5"}>
      <Heading icon={ArrowRightLeft} title="Convert activity points">
        Exchange {rate} points for one engagement credit.{!reason && ` You can convert up to ${fmt(max)} points now.` }
      </Heading>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <label htmlFor="pointsToTrade" className="text-sm font-semibold">
            Points to convert
          </label>
          <div className="flex items-center rounded-xl border border-[var(--border)] px-4 focus-within:ring-2 focus-within:ring-indigo-500">
            <input
              id="pointsToTrade"
              inputMode="numeric"
              type="number"
              min={rate}
              max={max}
              step={rate}
              className="h-16 w-full min-w-0 border-0 bg-transparent text-2xl font-semibold outline-none"
              disabled={busy || !!reason}
              value={amount}
              placeholder="0"
              onChange={(e) => setAmount(e.target.value)}
            />
            <span className={subtle}>pts</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 5]
              .filter((n) => n * rate < max)
              .map((n) => (
                <button
                  type="button"
                  disabled={busy || !!reason}
                  key={n}
                  className="min-h-11 rounded-xl bg-indigo-500/10 px-4 text-sm font-semibold hover:bg-indigo-500/20"
                  onClick={() => setAmount(String(n * rate))}
                >
                  {n * rate}
                </button>
              ))}
            <button
              type="button"
              disabled={busy || !!reason}
              className="min-h-11 rounded-xl bg-indigo-500/10 px-4 text-sm font-semibold hover:bg-indigo-500/20"
              onClick={() => setAmount(String(max))}
            >
              Max
            </button>
          </div>
          <p className={subtle}>Available balance · {fmt(total)} pts</p>
          {reason ? (
            <p className={subtle}>{reason}</p>
          ) : amount && !valid ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              Use multiples of {rate}, up to {max} points.
            </p>
          ) : null}
        </div>
        <div className="space-y-4 rounded-xl bg-[var(--muted)] p-4 sm:p-5" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            You receive <strong className="text-2xl text-teal-700 dark:text-teal-300">{gain} EC</strong>
          </div>
          <div className="flex flex-wrap justify-between gap-1 text-sm">
            Balance after trade <strong>{fmt(total - pts)} pts</strong>
          </div>
          <div className="flex flex-wrap justify-between gap-1 text-sm">
            Credits after trade <strong>{fmt(credits + gain)} / 100</strong>
          </div>
          <Review
            title="Confirm conversion"
            detail={`Spend ${pts} activity points for ${gain} engagement credit${gain === 1 ? "" : "s"}. Your remaining activity balance will be ${fmt(total - pts)} points.`}
            disabled={!valid || busy || !!reason}
            commit={commit}
            className={primary + " w-full"}
          >
            Review conversion <ArrowRight className="size-4" />
          </Review>
        </div>
      </div>
    </section>
  )
}

type Options = {
  categories: Record<string, { available: number }>
  assessments: { id: number; title: string; assessment_type: string; available_until?: string | null }[]
  costs: Record<string, number>
}
export function AssessmentExchange({
  data,
  extension,
  selected,
  onSelect,
  category,
  onCategory,
  amount,
  onAmount,
  blocked,
  commit,
  busy,
  label,
}: {
  data: Options
  extension?: boolean
  selected: string
  onSelect: (s: string) => void
  category: string
  onCategory: (s: string) => void
  amount: number
  onAmount: (v: number) => void
  blocked: boolean
  commit: () => Promise<void>
  busy: boolean
  label: (s: string) => string
}) {
  const choices = extension ? [12, 24] : [1, 2]
  const cost = Number(data.costs?.[amount])
  const assessment = data.assessments.find((a) => String(a.id) === selected)
  const balance = Number(data.categories[category]?.available)
  const enough = Number.isFinite(balance) && balance >= cost && cost > 0
  const unit = (n: number) => (extension ? n + " hours" : n === 1 ? "1 attempt" : "2 attempts")
  const title = extension ? "Extend a deadline" : "Get extra attempts"
  return (
    <section className={surface + " space-y-5"}>
      <Heading icon={extension ? Clock3 : RotateCcw} title={title}>
        This trade deducts grade points from a category you choose. Your activity balance stays the same.
      </Heading>
      {data.assessments.length === 0 ? (
        <div className="rounded-xl bg-[var(--muted)] p-5 text-center text-sm">
          {extension
            ? "No past-due assessments are eligible for an extension."
            : "No assessments are eligible for more attempts."}
        </div>
      ) : (
        <div className="grid min-w-0 gap-5 md:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <p className="text-sm font-medium">Assessment</p>
            <Select value={selected} onValueChange={onSelect}>
              <SelectTrigger aria-label="Assessment" className="min-h-11 w-full min-w-0 [&>span]:truncate">
                <SelectValue placeholder="Choose an assessment" />
              </SelectTrigger>
              <SelectContent>
                {data.assessments.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.title} · {a.assessment_type.replaceAll("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {assessment?.available_until && !extension && (
              <p className={subtle}>
                Closes {formatCentralDateTime(assessment.available_until, "MMM d, yyyy · h:mm a z")}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {choices.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === amount}
                  onClick={() => onAmount(n)}
                  className="rounded-xl border border-[var(--border)] p-3 text-left text-sm aria-pressed:border-indigo-500 aria-pressed:bg-indigo-500/10"
                >
                  <span className="flex items-center justify-between gap-1 font-semibold">
                    {unit(n)}
                    {amount === n && <Check className="size-4" />}
                  </span>
                  <span className={subtle}>{data.costs?.[n] ?? "—"} grade pts</span>
                </button>
              ))}
            </div>
            <p className="text-sm font-medium">Deduct from</p>
            <Select value={category} onValueChange={onCategory}>
              <SelectTrigger aria-label="Grade category" className="min-h-11 w-full">
                <SelectValue placeholder="Choose a grade category" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(data.categories).map(([cat, row]) => (
                  <SelectItem key={cat} disabled={row.available < cost} value={cat}>
                    {label(cat)} · {fmt(Number(row.available))} pts
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-0 flex-col gap-4 rounded-xl bg-[var(--muted)] p-5">
            <h3 className="font-semibold">Trade preview</h3>
            <div aria-live="polite" className="space-y-3 text-sm">
              <p className="break-words">{assessment?.title || "Select an assessment to continue"}</p>
              <p className="flex justify-between gap-2">
                {unit(amount)}
                <strong>−{cost || "—"} grade pts</strong>
              </p>
              {category && Number.isFinite(balance) && (
                <p>
                  {enough
                    ? `${label(category)} score · ${fmt(balance)} → ${fmt(balance - cost)} out of 100`
                    : "Choose a category with enough points."}
                </p>
              )}
              <p className={subtle}>
                Your weighted course grade will change.{" "}
                {extension ? "The extension starts when you confirm." : ""}
              </p>
            </div>
            <Review
              disabled={!enough || !assessment || blocked || busy}
              title={title + "?"}
              detail={`${assessment?.title} · ${extension ? "At least " : ""}${unit(amount)}\nDeduct ${cost} points from ${label(category)}. This changes your category score from ${fmt(balance)} to ${fmt(balance - cost)} out of 100.`}
              className={primary + " mt-auto w-full"}
              commit={commit}
            >
              Review trade <ArrowRight className="size-4" />
            </Review>
          </div>
        </div>
      )}
    </section>
  )
}
