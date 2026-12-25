"use client"

import { useId, useLayoutEffect, useRef } from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"
import { motion, useReducedMotion } from "framer-motion"

type Props = {
  label: string
  active: string
  options: ReadonlyArray<{ value: string; label: string; count?: number }>
}

export function AssessmentPillTabs({ label, active, options }: Props) {
  const id = useId()
  const reduced = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const list = track.current
    const selected = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !selected) return
    // Only pan the tab strip. Moving focus must not scroll the editor.
    const reveal = () => {
      const left = selected.offsetLeft
      const right = left + selected.offsetWidth
      if (left < list.scrollLeft + 4 || right > list.scrollLeft + list.clientWidth - 4)
        list.scrollLeft = left - (list.clientWidth - selected.offsetWidth) / 2
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(list)
    return () => observer.disconnect()
  }, [active])
  return (
    <TabsPrimitive.List
      ref={track}
      aria-label={label}
      className="relative isolate flex w-full min-w-0 gap-1 overflow-x-auto overscroll-x-contain rounded-full border border-[var(--border)] bg-[var(--muted)] p-1 [scrollbar-width:none]"
    >
      {options.map(({ value, label: title, count }) => (
        <TabsPrimitive.Trigger
          key={value}
          value={value}
          className="group relative flex min-h-9 flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 transition-colors hover:text-[var(--cc-text)] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-current data-[state=active]:!text-white motion-reduce:transition-none"
        >
          {active === value && (
            <motion.span
              aria-hidden
              layoutId={id}
              initial={false}
              transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
              className="pointer-events-none absolute inset-0 rounded-full bg-[#5847d7]"
            />
          )}
          <span className="relative">{title}</span>
          {count !== undefined && (
            <span className="relative rounded-full bg-black/5 px-1.5 text-xs tabular-nums dark:bg-white/10 group-data-[state=active]:bg-white/20">
              {count}
            </span>
          )}
        </TabsPrimitive.Trigger>
      ))}
    </TabsPrimitive.List>
  )
}
