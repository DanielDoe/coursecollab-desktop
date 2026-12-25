export function SyllabusSkeleton() {
  return (
    <div role="status" aria-label="Loading syllabus" className="w-full min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] motion-safe:animate-pulse">
      <div className="space-y-3 border-b border-[var(--border)] p-4">
        <div className="flex flex-wrap gap-2">
          <div className="h-11 min-w-40 flex-1 rounded-xl bg-[var(--muted)]" />
          <div className="h-11 w-48 rounded-xl bg-[var(--muted)]" />
        </div>
        <div className="h-11 w-full rounded-xl bg-[var(--muted)] lg:hidden" />
        <div className="h-3 w-44 rounded bg-[var(--muted)]" />
      </div>
      <div className="space-y-4 p-4">
        <div className="flex items-center gap-4 rounded-2xl bg-[var(--muted)]/60 p-5">
          <div className="size-14 rounded-xl bg-[var(--border)]" />
          <div className="flex-1 space-y-3"><div className="h-5 w-3/4 rounded bg-[var(--border)]" /><div className="h-3 w-1/2 rounded bg-[var(--border)]" /></div>
        </div>
        {[1,2,3].map(n => <div key={n} className="space-y-3 rounded-xl border border-[var(--border)] p-4">
          <div className="h-5 w-40 rounded bg-[var(--muted)]" /><div className="h-3 rounded bg-[var(--muted)]" /><div className="h-3 w-2/3 rounded bg-[var(--muted)]" />
        </div>)}
      </div>
    </div>
  )
}
