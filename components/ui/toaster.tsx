"use client"

import { useToast } from "@/hooks/use-toast"
import { SystemAlertShell } from "@/components/ui/system-alert-shell"
import { radixVariantToAlert } from "@/lib/system-alert-theme"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()
  // Radix keeps the pause flag on the provider. Replacing a focused toast
  // can unmount it without a focusout event, so each delivery owns its clock.
  const active = toasts[0]
  return (
    <ToastProvider
      key={active ? JSON.stringify([active.id, active.delivery, active.duration]) : "empty"}
      swipeDirection="right"
      label="Notification"
    >
      {toasts.map(
        ({ id, delivery, title, description, action, variant, tone, duration, customContent, ...props }) => {
          const kind = tone ?? radixVariantToAlert(variant)
          const timeout = duration ?? (action ? 6500 : kind === "error" ? 4800 : description ? 3600 : 2600)
          return (
            <Toast key={delivery ?? id} data-cc-notice={kind} variant={variant} duration={timeout} {...props}>
              {customContent ?? (
                <SystemAlertShell
                  variant={kind}
                  duration={timeout}
                  title={title != null ? <ToastTitle>{title}</ToastTitle> : undefined}
                  description={
                    description != null ? <ToastDescription>{description}</ToastDescription> : undefined
                  }
                  action={action}
                  onClose={
                    <ToastClose
                      aria-label="Dismiss notification"
                      className="static grid size-8 shrink-0 place-items-center rounded-full text-current hover:bg-current/10"
                    />
                  }
                />
              )}
            </Toast>
          )
        },
      )}
      <ToastViewport />
    </ToastProvider>
  )
}
