"use client"

import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { RefreshCw } from "lucide-react"

export const rewardsBar =
  "!flex relative isolate w-full !h-auto !rounded-2xl border border-[var(--border)] !bg-[var(--card)] !p-1 shadow-sm"
export const rewardsTab =
  "relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 !rounded-xl !px-0 text-[10px] font-medium transition-colors sm:min-h-11 sm:flex-row sm:gap-2 sm:text-sm text-[var(--cc-text)] hover:bg-[var(--muted)] data-[state=active]:!bg-[var(--cc-accent)] data-[state=active]:!text-white"

export function RewardsNav<T extends string>({
  items,
  activeId,
  onSelect,
  label,
}: {
  items: Array<{ id: T; label: string; icon: LucideIcon; href?: string; badge?: number }>
  activeId: T
  onSelect?: (id: T) => void
  label: string
}) {
  const index = items.findIndex((item) => item.id === activeId)
  return (
    <nav aria-label={label} className={rewardsBar}>
      <div aria-hidden className="pointer-events-none absolute inset-1">
        {index >= 0 && (
          <div
            className="h-full rounded-xl bg-[var(--cc-accent)] shadow-sm motion-safe:transition-transform motion-safe:duration-300"
            style={{ width: 100 / items.length + "%", transform: "translateX(" + index * 100 + "%)" }}
          />
        )}
      </div>
      {items.map(({ id, label, icon: Icon, href, badge }) => {
        const selected = id === activeId
        const className = rewardsTab + (selected ? " !bg-transparent !text-white" : "")
        const content = (
          <>
            <Icon aria-hidden size={16} />
            {label}
            {!!badge && <span className="hidden rounded-md bg-current/10 px-1.5 text-xs md:inline">{badge}</span>}
          </>
        )
        return href ? (
          <Link key={id} className={className} href={href} aria-current={selected ? "page" : undefined}>
            {content}
          </Link>
        ) : (
          <button key={id} type="button" className={className} aria-pressed={selected} onClick={() => onSelect?.(id)}>
            {content}
          </button>
        )
      })}
    </nav>
  )
}

export function RewardsSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-12 rounded-2xl bg-[var(--muted)]" />
      <div className="h-44 rounded-2xl bg-[var(--muted)]" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-[var(--muted)]" />
        ))}
      </div>
    </div>
  )
}

export function RewardsError({ label, retry }: { label: string; retry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 text-sm text-[var(--cc-text)]"
    >
      <span>Couldn’t refresh {label}.</span>
      <button
        type="button"
        onClick={retry ?? (() => window.location.reload())}
        className="flex min-h-11 items-center gap-2 rounded-xl bg-[var(--cc-accent)] px-4 font-medium text-white"
      >
        <RefreshCw size={15} />
        Try again
      </button>
    </div>
  )
}
