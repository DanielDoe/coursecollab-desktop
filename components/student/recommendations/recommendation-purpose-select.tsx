"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { RECOMMENDATION_PURPOSES, purposeLabel } from "@/lib/recommendation-letters-shared"

/** Ring + blur + tinted shadow — use on triggers in recommendation flows (course, instructor, purpose). */
export function recommendSelectTriggerCn(extra?: string) {
  return cn(
    "!w-full min-w-0 justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-sm",
    "px-3.5 py-2 h-11 min-h-11 text-sm text-[var(--cc-text)] motion-safe:transition-colors",
    "hover:bg-[var(--muted)] data-[state=open]:bg-[var(--cc-accent-soft)]",
    "[&>[data-slot=select-value]_span]:truncate [&>[data-slot=select-value]_span]:text-left",
    "[&>*:last-child_svg]:shrink-0 [&>*:last-child_svg]:text-[var(--cc-accent-dark)]",
    "[&>*:last-child_svg]:transition-transform [&>*:last-child_svg]:duration-300 [&>*:last-child_svg]:ease-[cubic-bezier(0.34,1.56,0.64,1)]",
    "data-[state=open]:[&>*:last-child_svg]:rotate-180",
    extra,
  )
}

/** Popover panel for dropdown lists */
export function recommendSelectContentCn(extra?: string) {
  return cn(
    "rounded-xl border border-[var(--border)] bg-[var(--cc-modal-surface)] text-[var(--cc-text)] shadow-lg",
    "!p-1.5 max-h-[min(320px,var(--radix-select-content-available-height))]",
    extra,
  )
}

/** List row — keyboard + hover */
export function recommendSelectItemCn(extra?: string) {
  return cn(
    "rounded-[0.55rem] !py-2.5 !pl-2 !pr-8 text-[13px] leading-snug whitespace-normal break-words",
    "outline-none cursor-pointer motion-safe:transition-[background,color] motion-safe:duration-150",
    "data-[highlighted]:bg-[var(--cc-accent-soft)] data-[highlighted]:text-[var(--cc-accent-dark)]",
    extra,
  )
}

export function RecommendationPurposeSelect(props: {
  id?: string
  /** Current purpose key (`scholarship`, `other`, …). Pair `id` with `<Label htmlFor>`. */
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
}) {
  const { id, value, onChange, disabled, className } = props

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} className={recommendSelectTriggerCn(className)}>
        <SelectValue placeholder="Purpose" />
      </SelectTrigger>
      <SelectContent position="popper" sideOffset={6} align="start" className={recommendSelectContentCn()}>
        {RECOMMENDATION_PURPOSES.map((p) => (
          <SelectItem key={p} value={p} className={recommendSelectItemCn()}>
            {purposeLabel(p)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
