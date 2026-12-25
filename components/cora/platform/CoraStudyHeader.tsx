import type { ReactNode } from "react"
import { BookOpen, Brain, CalendarDays, ChartNoAxesCombined, Code2 } from "lucide-react"

const icons = {
  solve: Brain,
  learn: BookOpen,
  code: Code2,
  insights: ChartNoAxesCombined,
  plan: CalendarDays,
}

export function CoraStudyHeader({
  section,
  title,
  description,
  children,
  actions,
}: {
  section: keyof typeof icons
  title: ReactNode
  description: ReactNode
  children?: ReactNode
  actions?: ReactNode
}) {
  const Icon = icons[section]
  return (
    <header className="flex min-w-0 flex-col gap-4 py-2 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 items-start gap-3 sm:gap-4">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 sm:size-12">
          <Icon aria-hidden size={22} strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h2 className="text-xl font-semibold leading-tight tracking-tight text-[var(--cc-text)] sm:text-2xl">
            {title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-[var(--cc-text-secondary)]">{description}</p>
          {children}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 [&>*]:flex-auto [&>*]:justify-center [&>*]:rounded-xl [&>*]:min-h-11">
          {actions}
        </div>
      )}
    </header>
  )
}
