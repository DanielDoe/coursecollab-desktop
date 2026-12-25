"use client"

import { Children, isValidElement, useState, type ReactNode } from "react"
import { Settings2, SlidersHorizontal, ListChecks, ShieldCheck, BookOpen, Gauge, ExternalLink } from "lucide-react"
import { FacultyModuleSideMenu, facultyInnerMenuProps } from "./dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "./dashboard-v2/FacultyModuleSplitLayout"

const labels: Record<string, string> = {
  "Student submission blocks": "Submission limits",
  "Automation & integrity": "Automation",
  "AI feedback backfill": "AI feedback",
  "Grade weight configuration": "Grade weights",
  "Results finalization": "Finalization",
  "Rollover & retake grace period": "Retakes",
  "Multi-part question grading": "Multi-part grading",
  "Optional section question pools": "Question pools",
  "Where students may take assessments": "Locations",
  "Student visibility": "Visibility",
  "Engagement & Trade Center": "Trade Center",
  "Learning experience": "Learning",
  "Leaderboard & privacy": "Leaderboard",
  "Leaderboard privacy (FERPA)": "Privacy",
  "Scoring & engagement": "Scoring",
  "Default section access": "Section access",
}
const icons = [Settings2, SlidersHorizontal, ListChecks, ShieldCheck, BookOpen, Gauge]

export function PolicyRetry({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="m-auto space-y-3 p-6 text-center text-sm">
      <p>Settings could not be loaded.</p>
      <button
        type="button"
        className="rounded-xl border border-[var(--border)] px-4 py-2 hover:bg-[var(--muted)]"
        onClick={retry}
      >
        Try again
      </button>
    </div>
  )
}

// Direct children are titled settings panels. Keep visited editors mounted to preserve drafts.
export function PolicyWorkspace({
  moduleId,
  children,
  footer,
  summary,
  embedded,
}: {
  moduleId: string
  children: ReactNode
  footer?: ReactNode
  summary?: ReactNode
  embedded?: boolean
}) {
  const panels = Children.toArray(children).filter(isValidElement<{ title: string }>)
  const items = panels.map(({ props: { title } }, index) => ({
    id: title,
    label: labels[title] ?? title,
    icon: title === "Related" ? ExternalLink : icons[index % icons.length],
    section: title === "Related" ? "Resources" : "Settings",
  }))
  const [visited, setVisited] = useState<string[]>(() => (items.length ? [items[0].id] : []))
  const active = items.find((item) => item.id === visited.at(-1))?.id ?? items[0]?.id
  if (embedded)
    return (
      <div className="space-y-4">
        {summary}
        {children}
        {footer}
      </div>
    )
  return (
    <FacultyModuleSplitLayout
      menuWidthClass="lg:w-48 xl:w-52"
      className="min-h-0 flex-1 lg:gap-4"
      menu={
        <FacultyModuleSideMenu
          {...facultyInnerMenuProps}
          mobileHorizontal
          moduleId={moduleId}
          title="Settings"
          items={items}
          activeId={active}
          onSelect={(id) => setVisited((old) => [...old.filter((v) => v !== id), id])}
        />
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
        {panels.map((panel) => {
          const id = panel.props.title
          if (id !== active && !visited.includes(id)) return null
          return (
            <section
              key={id}
              hidden={active !== id}
              className="space-y-4 motion-safe:animate-in motion-safe:fade-in"
            >
              {summary && <p className="text-xs text-[var(--cc-text-muted)]">{summary}</p>}
              {panel}
            </section>
          )
        })}
        {footer && (
          <div className="sticky bottom-0 z-10 mt-4 border-t border-[var(--border)] bg-[var(--card)] py-3">
            {footer}
          </div>
        )}
      </div>
    </FacultyModuleSplitLayout>
  )
}
