"use client"

import { isValidElement, type ReactNode } from "react"
import type { ExternalToast } from "sonner"
import { dismissToast, toast as publish } from "@/hooks/use-toast"
import type { SystemAlertVariant } from "@/lib/system-alert-theme"

type Options = Omit<ExternalToast, "description"> & { description?: ReactNode; variant?: SystemAlertVariant }
type Input = ReactNode | Options
const key = (id: string | number) => "alert-" + id
let serial = 0

function options(input: Input): Options {
  if (
    input &&
    typeof input === "object" &&
    !isValidElement(input) &&
    !Array.isArray(input) &&
    !(Symbol.iterator in input)
  ) {
    return input as Options
  }
  return { description: input as ReactNode }
}

function actionButton(value: Options["action"], id: string) {
  if (value && typeof value === "object" && "label" in value && "onClick" in value) {
    return (
      <button
        type="button"
        className="rounded-lg border bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
        onClick={(event) => {
          value.onClick(event)
          if (!event.defaultPrevented) dismissToast(id)
        }}
      >
        {value.label}
      </button>
    )
  }
  return value
}

function show(title: ReactNode, input?: Input, tone?: SystemAlertVariant) {
  const opts = options(input)
  const variant = tone ?? opts.variant ?? "default"
  const id = opts.id ?? ++serial
  const action = opts.action || opts.cancel
  publish(
    {
      title,
      description: opts.description,
      tone: variant,
      duration: variant === "loading" ? Infinity : opts.duration,
      action: action ? (
        <>
          {actionButton(opts.action, key(id))}
          {actionButton(opts.cancel, key(id))}
        </>
      ) : undefined,
      onOpenChange: (open) => {
        if (!open) opts.onDismiss?.({ id, title })
      },
    },
    key(id),
  )
  return id
}
const typed = (tone: SystemAlertVariant) => (title: ReactNode, input?: Input) => show(title, input, tone)
function dismiss(id?: string | number) {
  dismissToast(id == null ? undefined : key(id))
}

type Result<T> = ReactNode | ((value: T) => ReactNode | Promise<ReactNode>)
function promise<T>(
  input: Promise<T> | (() => Promise<T>),
  config: Options & {
    loading?: ReactNode
    success?: Result<T>
    error?: Result<unknown>
    finally?: () => void
  } = {},
) {
  const id = config.id ?? ++serial
  const task = typeof input === "function" ? Promise.resolve().then(input) : input
  if (config.loading != null) show(config.loading, { ...config, id }, "loading")
  const done = async <V,>(kind: "error" | "success", result: Result<V>, value: V) => {
    const message = typeof result === "function" ? await result(value) : result
    if (message == null) dismiss(id)
    else show(message, { ...config, id }, kind)
  }
  void task
    .then(
      (value) => done("success", config.success, value),
      (error) => done("error", config.error, error),
    )
    .finally(config.finally)
  return Object.assign(Object(id), { unwrap: () => task })
}

export const toast = Object.assign((title: ReactNode, input?: Input) => show(title, input), {
  success: typed("success"),
  error: typed("error"),
  info: typed("info"),
  warning: typed("warning"),
  loading: typed("loading"),
  message: typed("default"),
  dismiss,
  promise,
  custom: (render: (id: string | number) => React.ReactElement, opts: Options = {}) => {
    const id = opts.id ?? ++serial
    publish({ customContent: render(id), duration: opts.duration }, key(id))
    return id
  },
})
export default toast
