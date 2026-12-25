import { cn } from "@/lib/utils"

const block = "rounded-md bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]"

export function ModulePageSkeleton({ className, label = "Loading module" }: { className?: string; label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label}
      className={cn("flex min-h-44 min-w-0 w-full flex-col gap-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5", className)}>
      <div aria-hidden className="flex items-center justify-between gap-4 motion-safe:animate-pulse">
        <div className={cn(block, "h-4 w-2/5 max-w-52")} />
        <div className={cn(block, "h-7 w-16 rounded-lg")} />
      </div>
      <div aria-hidden className="flex flex-1 flex-col justify-evenly gap-4 motion-safe:animate-pulse">
        {[68, 46, 57].map(width => (
          <div key={width} className="flex items-center gap-3">
            <div className={cn(block, "size-9 shrink-0 rounded-xl")} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className={cn(block, "h-3")} style={{ width: width + "%" }} />
              <div className={cn(block, "h-2 w-1/4")} />
            </div>
            <div className={cn(block, "h-4 w-10")} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="w-full min-w-0 space-y-5" role="status" aria-label="Loading dashboard" aria-busy="true">
      <div aria-hidden className="space-y-3 py-3 motion-safe:animate-pulse">
        <div className={cn(block, "h-3 w-1/3")} />
        <div className={cn(block, "h-8 w-2/3 max-w-sm")} />
      </div>
      <div aria-hidden className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <div className={cn(block, "h-3 w-3/4 motion-safe:animate-pulse")} />
            <div className={cn(block, "h-7 w-1/2 motion-safe:animate-pulse")} />
          </div>
        ))}
      </div>
      <div aria-hidden className="grid gap-4 lg:grid-cols-2"><ModulePageSkeleton /><ModulePageSkeleton /></div>
    </div>
  )
}
