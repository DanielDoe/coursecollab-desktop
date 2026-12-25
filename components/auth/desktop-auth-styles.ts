export const desktopAuth = {
  title: "text-[18px] leading-[1.35] font-semibold tracking-[-0.01em] text-[var(--cc-text)]",
  subtitle: "text-[13px] leading-snug text-[var(--cc-text-secondary)]",
  label: "text-[13px] font-medium text-[var(--cc-text)]",
  input:
    "h-9 rounded-md border border-[var(--border)] bg-[var(--cc-background)] px-3 text-[13px] text-[var(--cc-text)] placeholder:text-[var(--cc-text-muted)] shadow-none selection:bg-[var(--cc-auth-field-selection-bg,var(--cc-accent-soft))] selection:text-[var(--cc-auth-field-selection-text,var(--cc-text))] focus-visible:border-[var(--cc-accent)] focus-visible:ring-1 focus-visible:ring-[var(--cc-accent)]/25",
  button:
    "h-9 w-full rounded-md bg-[var(--cc-accent)] text-[13px] font-semibold text-white shadow-none transition-colors hover:bg-[var(--cc-accent-hover)] active:scale-[0.995]",
  /** Wrap primary CTA + DesktopAuthBackLink. Keeps Back tight under Sign in / Continue. */
  actionStack: "mt-4 space-y-1.5 border-t border-[var(--border)] pt-4",
  hint: "text-[12px] leading-snug text-[var(--cc-text-secondary)]",
  footerLink: "text-[12px] font-medium text-[var(--cc-accent)] hover:text-[var(--cc-accent-hover)]",
  alert: "rounded-md border p-2.5 text-[13px]",
  /** Brand-locked auth surfaces — use --cc-auth-alert-* (see globals.css), not --cc-sem-danger-*. */
  alertError:
    "border-[var(--cc-auth-alert-error-border)] bg-[var(--cc-auth-alert-error-bg)] text-[var(--cc-auth-alert-error-text)]",
  alertWarning:
    "border-[var(--cc-auth-alert-warning-border)] bg-[var(--cc-auth-alert-warning-bg)] text-[var(--cc-auth-alert-warning-text)]",
  alertInfo:
    "border-[var(--cc-auth-alert-info-border)] bg-[var(--cc-auth-alert-info-bg)] text-[var(--cc-auth-alert-info-text)]",
  alertSuccess:
    "border-[var(--cc-auth-alert-success-border)] bg-[var(--cc-auth-alert-success-bg)] text-[var(--cc-auth-alert-success-text)]",
  identityMedia: "flex shrink-0 items-center justify-center",
  identityMediaFramed:
    "h-8 w-8 rounded-md bg-[var(--cc-accent-soft)] ring-1 ring-inset ring-[var(--border)]",
  identityContext: "text-[13px] font-medium leading-snug text-[var(--cc-text-secondary)]",
  footerShell: "overflow-hidden rounded-md border border-[var(--border)] bg-[var(--cc-surface)]",
  footerSectionLabel:
    "text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--cc-text-muted)]",
  footerAction:
    "flex w-full items-center rounded-md px-2 py-1.5 text-left text-[12px] font-medium text-[var(--cc-text)] transition-colors hover:bg-[color-mix(in_srgb,var(--cc-accent-soft)_80%,transparent)] hover:text-[var(--cc-accent)]",
  segmentedList:
    "mb-4 grid h-9 w-full grid-cols-2 gap-1 rounded-md border border-[var(--border)] bg-[var(--cc-background)] p-0.5",
  segmentedTrigger:
    "h-full rounded-[5px] text-[12px] font-medium transition-colors data-[state=active]:bg-[var(--cc-surface)] data-[state=active]:text-[var(--cc-text)] data-[state=active]:shadow-sm data-[state=inactive]:text-[var(--cc-text-secondary)] data-[state=inactive]:hover:text-[var(--cc-text)]",
  stepProgress: "text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--cc-text-muted)]",
  panelCard:
    "rounded-lg border border-[var(--border)] bg-[var(--cc-surface)] p-5 text-[var(--cc-text)] shadow-[0_1px_2px_rgba(15,10,40,0.04)] sm:p-5",
  /** Place immediately after Sign in / Continue inside the card — never in shell chrome. */
  backLink:
    "flex h-9 w-full items-center justify-center gap-1 rounded-md text-[13px] font-medium text-[var(--cc-text-muted)] transition-colors hover:bg-[var(--cc-accent-soft)] hover:text-[var(--cc-text)]",
} as const

/** Shared horizontal rhythm — compact centered auth column (readable, not stretched). */
export const desktopAuthLayout = {
  insetX: "px-4",
  contentWidth: "w-full max-w-[28rem]",
  contentColumn: "mx-auto w-full max-w-[28rem]",
  /** Welcome / multi-portal picker — slightly wider than sign-in forms. */
  contentColumnWide: "mx-auto w-full max-w-[30rem]",
} as const
