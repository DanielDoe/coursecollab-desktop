import type { LucideIcon } from "lucide-react"
import { AlertCircle, Check, Info, Loader2, Sparkles, CircleX } from "lucide-react"

export type SystemAlertVariant = "default" | "success" | "warning" | "error" | "info" | "loading"

export const SYSTEM_ALERT_ICONS: Record<SystemAlertVariant, LucideIcon> = {
  default: Sparkles,
  success: Check,
  warning: AlertCircle,
  error: CircleX,
  info: Info,
  loading: Loader2,
}

export function radixVariantToAlert(
  variant?: "default" | "destructive" | "success" | "warning" | null,
): SystemAlertVariant {
  if (variant === "destructive") return "error"
  if (variant === "success") return "success"
  if (variant === "warning") return "warning"
  return "default"
}
