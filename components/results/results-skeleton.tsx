function Bar({ size }: { size: string }) {
  return <span className={"block rounded-md bg-[var(--foreground)]/[.08] " + size} />
}

export function ResultsSkeleton({ detail = false }: { detail?: boolean }) {
  return (
    <div
      role="status"
      aria-label={detail ? "Loading assessment report" : "Loading results"}
      className="mx-auto w-full min-w-0 max-w-[1240px] space-y-4 motion-safe:animate-pulse"
    >
      {detail && (
        <>
          <div className="flex justify-between gap-2">
            <Bar size="h-9 w-24" />
            <Bar size="h-9 w-44" />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-3xl bg-indigo-500/10 p-6 sm:p-9">
            <div className="flex-1 space-y-4">
              <Bar size="h-6 w-32" />
              <Bar size="h-8 w-3/4" />
              <Bar size="h-4 w-1/2" />
            </div>
            <div className="size-20 shrink-0 rounded-full border-[10px] border-indigo-500/15 sm:size-28" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div className="space-y-3 rounded-2xl border border-[var(--border)] p-4" key={i}>
                <Bar size="h-3 w-2/3" />
                <Bar size="h-6 w-1/2" />
              </div>
            ))}
          </div>
        </>
      )}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)]">
        <div className="flex justify-between bg-[var(--muted)]/40 p-4">
          <Bar size="h-4 w-32" />
          <Bar size="h-4 w-16" />
        </div>
        {Array.from({ length: detail ? 4 : 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-[var(--border)] p-4">
            <Bar size="size-8 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Bar size={i % 2 ? "h-4 w-1/2" : "h-4 w-2/3"} />
              <Bar size="h-3 w-1/3" />
            </div>
            <Bar size="hidden h-4 w-16 sm:block" />
            <Bar size="h-6 w-16 rounded-full" />
            <Bar size="size-7" />
          </div>
        ))}
      </div>
    </div>
  )
}
