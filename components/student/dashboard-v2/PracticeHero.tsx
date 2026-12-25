import { Zap } from "lucide-react"
export function PracticeHero({
  title,
  detail,
  value,
  label,
  percent,
}: {
  title: string
  detail: string
  value: string
  label: string
  percent: number
}) {
  return (
    <header className="relative isolate flex items-center justify-between gap-3 overflow-hidden rounded-2xl bg-[#191938] p-5 text-white shadow-sm sm:px-7 sm:py-6">
      <svg
        aria-hidden
        className="absolute right-0 top-0 -z-10 h-full w-1/2 opacity-50"
        viewBox="0 0 460 160"
        preserveAspectRatio="xMaxYMid slice"
      >
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse
            key={i}
            cx="345"
            cy="70"
            rx={95 + i * 17}
            ry={55 + i * 10}
            transform="rotate(-25 345 70)"
            stroke="#9484ff"
            strokeOpacity=".46"
            fill="none"
          />
        ))}
        <path
          d="M215 28l3 10 10 3-10 3-3 10-3-10-10-3 10-3zM420 100l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"
          fill="#ffd783"
        />
      </svg>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.14em] text-[#91ebd6]">
          <Zap size={15} />
          Practice Hub
        </div>
        <h1 className="my-2 text-xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-md text-xs leading-relaxed text-[#dad9f5] sm:text-sm">{detail}</p>
      </div>
      <div className="relative grid size-[86px] shrink-0 place-items-center rounded-full bg-[#232342] sm:mr-[5%] sm:size-28">
        <svg aria-hidden className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill="none" stroke="#45436d" strokeWidth="6" />
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="#7ce4cb"
            strokeWidth="6"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - Math.min(100, Math.max(0, percent))}
            strokeLinecap="round"
            className="motion-safe:transition-all"
          />
        </svg>
        <div className="text-center">
          <strong className="block text-lg tabular-nums sm:text-2xl">{value}</strong>
          <span className="block text-[10px] font-medium text-[#bfbbe8] sm:text-xs">{label}</span>
        </div>
      </div>
    </header>
  )
}
export function PracticeLoading() {
  return (
    <div role="status" aria-label="Loading practice" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-32 rounded-2xl bg-[var(--muted)]" />
      <div className="h-11 rounded-xl bg-[var(--muted)]" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-[var(--muted)]" />
        ))}
      </div>
    </div>
  )
}
