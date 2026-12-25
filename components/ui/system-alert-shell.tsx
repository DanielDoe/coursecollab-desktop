"use client"

import type { ReactNode } from "react"
import { SYSTEM_ALERT_ICONS, type SystemAlertVariant } from "@/lib/system-alert-theme"

type Props = {
  variant?: SystemAlertVariant
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  onClose: ReactNode
  duration: number
}

export function SystemAlertShell({
  variant = "default",
  title,
  description,
  action,
  onClose,
  duration,
}: Props) {
  const Icon = SYSTEM_ALERT_ICONS[variant]
  return (
    <div className="cc-notice">
      <span className="cc-notice-icon" aria-hidden>
        <Icon
          size={19}
          strokeWidth={2.4}
          className={variant === "loading" ? "motion-safe:animate-spin" : undefined}
        />
        {Number.isFinite(duration) && duration > 0 && (
          <svg viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90">
            <circle
              cx="20"
              cy="20"
              r="19"
              pathLength="1"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="1"
              style={{ animationDuration: duration + "ms" }}
            />
          </svg>
        )}
      </span>
      <div className="cc-notice-body">
        {title}
        {description}
        {action && <div className="mt-2 flex flex-wrap gap-2">{action}</div>}
      </div>
      {onClose}
    </div>
  )
}
