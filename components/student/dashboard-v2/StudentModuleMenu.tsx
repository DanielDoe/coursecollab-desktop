"use client"

import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
  type FacultySideMenuItem,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { cn } from "@/lib/utils"

type Props = {
  moduleId: string
  title: string
  items: readonly FacultySideMenuItem[]
  activeId: string
  onSelect: (id: string) => void
  children: ReactNode
  fill?: boolean
  immersive?: boolean
}

/** Measure the card, since the outer dashboard rail and editor panes can resize independently. */
export function StudentModuleMenu({ moduleId, title, items, activeId, onSelect, children, fill, immersive }: Props) {
  const active = items.find(item => item.id === activeId)
  const Icon = active?.icon
  const tall = fill && "flex min-h-0 flex-1 flex-col"
  return (
    <div className={cn("min-w-0", !immersive && "@container/student-module", tall)}>
      <div className={cn("flex min-w-0 flex-col", fill && "min-h-0 flex-1", !immersive && "gap-3 @[740px]/student-module:flex-row @[740px]/student-module:gap-4")}>
        {!immersive && (
          <>
            <div className={cn(
              "hidden w-44 shrink-0 @[740px]/student-module:flex @[940px]/student-module:w-48",
              fill ? "min-h-0" : "sticky top-0 max-h-[calc(100dvh-10rem)] self-start",
            )}>
              <FacultyModuleSideMenu
                {...facultyInnerMenuProps}
                mobileHorizontal={false}
                moduleId={moduleId}
                title={title}
                items={[...items]}
                activeId={activeId}
                onSelect={onSelect}
                className={cn(facultyInnerMenuProps.className,
                  "w-full border-r pr-3 [&_nav]:min-h-0 [&_nav]:overflow-y-auto [&_nav_button]:w-full [&_nav_button]:whitespace-normal",
                  !fill && "h-auto max-h-[calc(100dvh-10rem)]")}
              />
            </div>
            <div className="relative flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground focus-within:ring-2 focus-within:ring-ring @[740px]/student-module:hidden">
              {Icon && <Icon aria-hidden className="size-4 shrink-0 text-[var(--cc-accent-dark)]" />}
              <span aria-hidden className="min-w-0 flex-1 truncate">{active?.label ?? title}</span>
              <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
              <select aria-label={title} value={activeId} onChange={event => onSelect(event.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0">
                {items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
          </>
        )}
        <div className={cn("min-w-0 flex-1", tall)}>{children}</div>
      </div>
    </div>
  )
}
