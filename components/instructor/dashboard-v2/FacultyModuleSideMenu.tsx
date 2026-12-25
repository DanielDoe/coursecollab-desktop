"use client"

import { useEffect, useRef, type ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import Link from "next/link"
import { LayoutGroup, motion, useReducedMotion } from "framer-motion"
import { cn } from "@/lib/utils"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { PORTAL_CARD, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"

export type FacultySideMenuTone = "default" | "warning" | "destructive"

export type FacultySideMenuItem = {
  id: string
  label: string
  icon: LucideIcon
  onIntent?: () => void
  badge?: number | string
  tone?: FacultySideMenuTone
  href?: string
  section?: string
}

function toneItemClass(tone: FacultySideMenuTone | undefined, active: boolean): string | null {
  if (tone === "destructive") {
    return active
      ? "bg-red-500/15 dark:bg-red-500/25 text-red-700 dark:text-red-300 font-medium"
      : "text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
  }
  if (tone === "warning") {
    return active
      ? "bg-amber-500/15 dark:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-medium"
      : "text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
  }
  return null
}

function toneBadgeClass(
  tone: FacultySideMenuTone | undefined,
  active: boolean,
  moduleIconText: string,
): string {
  if (tone === "destructive") {
    return active ? "text-red-600 dark:text-red-400" : "text-red-700 dark:text-red-300"
  }
  if (tone === "warning") {
    return active ? "text-amber-800 dark:text-amber-300" : "text-amber-800 dark:text-amber-300"
  }
  return active ? moduleIconText : "text-[var(--cc-text-muted)]"
}

type FacultyModuleSideMenuProps = {
  moduleId: string
  title: string
  items: FacultySideMenuItem[]
  activeId: string
  onSelect?: (id: string) => void
  footer?: ReactNode
  className?: string
  /** Horizontal scroll on small screens (default true). */
  mobileHorizontal?: boolean
  /** Flat nav when nested inside CardWrapper / embed shell */
  embedded?: boolean
  /** Hide the uppercase section title (breadcrumbs already identify the module). */
  hideTitle?: boolean
  /** Theme tokens, muted gray, custom swatch, or faculty module chrome. */
  accent?: "theme" | "neutral" | { soft: string; ink: string }
}

export function FacultyModuleSideMenu({
  moduleId,
  title,
  items,
  activeId,
  onSelect,
  footer,
  className,
  mobileHorizontal = true,
  embedded = false,
  hideTitle = false,
  accent,
}: FacultyModuleSideMenuProps) {
  const { p: fp } = facultyEmbedChrome(moduleId)

  const reduceMotion = useReducedMotion()
  const navRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector('[aria-current="page"]')
    if (!nav || !active) return
    const box = nav.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft += Math.min(0, item.left - box.left) || Math.max(0, item.right - box.right)
    }
    if (nav.scrollHeight > nav.clientHeight) {
      nav.scrollTop += Math.min(0, item.top - box.top) || Math.max(0, item.bottom - box.bottom)
    }
  }, [activeId, items.length])

  const renderItem = (item: FacultySideMenuItem) => {
    const isActive = activeId === item.id
    const toneClass = toneItemClass(item.tone, isActive)
    const swatch = typeof accent === "object" && accent != null ? accent : null
    const useTheme = accent === "theme" && !toneClass
    const useNeutral = accent === "neutral" && !toneClass
    const useSwatch = swatch != null && !toneClass
    const className = cn(
      "group relative isolate flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm whitespace-nowrap shrink-0",
      embedded && "@[720px]/faculty-split:w-full @[720px]/faculty-split:shrink",
      "lg:w-full lg:shrink",
      "transition-[color,transform] duration-200 ease-out motion-reduce:transition-none motion-reduce:transform-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cc-accent)]",
      !isActive && "hover:translate-x-0.5 hover:text-[var(--cc-text)] active:scale-[0.98]",
      toneClass ??
        (isActive
          ? useNeutral
            ? "font-semibold text-[var(--cc-text)] dark:font-medium dark:text-white"
            : useTheme || !useSwatch
              ? "font-medium text-[var(--cc-accent-dark)]"
              : "font-medium"
          : "text-[var(--cc-text-muted)]"),
    )
    const pillClass = cn(
      "absolute inset-0 -z-10 rounded-lg",
      toneClass
        ? null
        : useNeutral
          ? "bg-[var(--muted)]"
          : "bg-[var(--cc-accent-soft)] dark:bg-[var(--cc-accent-soft-strong)]",
    )
    const accentStyle =
      useSwatch && isActive && swatch
        ? { backgroundColor: swatch.soft, color: swatch.ink }
        : undefined

    const inner = (
      <>
        {isActive ? (
          <motion.span
            layoutId={reduceMotion ? undefined : `faculty-sidemenu-pill-${moduleId}`}
            className={pillClass}
            style={useSwatch && swatch ? { backgroundColor: swatch.soft } : undefined}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          />
        ) : (
          <span className="absolute inset-0 -z-10 rounded-lg bg-transparent transition-colors duration-200 group-hover:bg-[var(--muted)]" />
        )}
        <div className="relative flex items-center gap-2 min-w-0">
          <item.icon
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
              isActive && "scale-110",
              !toneClass && (isActive ? fp.iconText : "text-[var(--cc-text)]"),
            )}
          />
          <span
            className={cn(
              "min-w-0 truncate",
              embedded && "@[720px]/faculty-split:whitespace-normal @[720px]/faculty-split:line-clamp-2 @[720px]/faculty-split:leading-snug",
              "lg:whitespace-normal lg:line-clamp-2 lg:leading-snug",
            )}
          >
            {item.label}
          </span>
        </div>
        {item.badge !== undefined && item.badge !== null && (typeof item.badge !== "number" || item.badge > 0) ? (
          typeof item.badge === "number" ? (
            <span
              className={cn(
                "inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
                item.tone === "destructive"
                  ? "bg-red-700 text-white"
                  : item.tone === "warning"
                    ? "bg-amber-500 text-amber-950"
                    : isActive
                      ? cn(fp.softBg, fp.iconText, "font-semibold")
                      : "bg-[var(--muted)] text-[var(--cc-text-secondary)]",
              )}
            >
              {item.badge > 99 ? "99+" : item.badge}
            </span>
          ) : (
          <span
            className={cn(
              "text-xs tabular-nums shrink-0",
              useNeutral && isActive
                ? "text-[var(--cc-text)]"
                : useTheme && isActive
                  ? "text-[var(--cc-accent-dark)]"
                  : useSwatch && isActive
                    ? undefined
                    : toneBadgeClass(item.tone, isActive, fp.iconText),
            )}
            style={
              useSwatch && isActive && swatch
                ? { color: swatch.ink }
                : undefined
            }
          >
            {item.badge}
          </span>
          )
        ) : null}
      </>
    )

    const navigationProps = {
      title: item.label,
      "aria-current": isActive ? ("page" as const) : undefined,
      onFocus: item.onIntent,
      onPointerEnter: item.onIntent,
    }
    if (item.href) {
      return (
        <Link key={item.id} {...navigationProps} href={item.href} className={className} style={accentStyle}>
          {inner}
        </Link>
      )
    }

    return (
      <button key={item.id} type="button" {...navigationProps} onClick={() => onSelect?.(item.id)} className={className} style={accentStyle}>
        {inner}
      </button>
    )
  }

  return (
    <div className={cn(embedded ? "flex h-full min-h-0 min-w-0 flex-col" : cn(PORTAL_CARD, "overflow-hidden"), className)}>
      {!hideTitle ? (
        <div
          className={cn(
            "px-3 py-2.5",
            embedded ? "px-0 pt-0 pb-2.5" : "border-b border-[var(--border)]",
          )}
        >
          <p className={cn("text-xs font-semibold uppercase tracking-wider", PORTAL_TEXT_MUTED)}>{title}</p>
        </div>
      ) : null}
      <LayoutGroup id={`faculty-sidemenu-${moduleId}`}>
      <nav ref={navRef} aria-label={title || moduleId}
        className={cn(
          embedded ? "p-0" : "p-1.5",
          mobileHorizontal
            ? cn(
                "flex flex-row gap-1 overflow-x-auto",
                embedded &&
                  "@[720px]/faculty-split:min-h-0 @[720px]/faculty-split:flex-1 @[720px]/faculty-split:flex-col @[720px]/faculty-split:overflow-x-hidden @[720px]/faculty-split:overflow-y-auto @[720px]/faculty-split:overscroll-contain @[720px]/faculty-split:space-y-0.5",
                "lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:overscroll-contain lg:space-y-0.5",
              )
            : "space-y-0.5",
        )}
      >
        {items.map((item, index) => {
          const previous = items[index - 1]
          const showSection = Boolean(item.section && item.section !== previous?.section)
          return (
            <div key={item.id} className="contents">
              {showSection ? (
                <p
                  className={cn(
                    "px-2.5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em]",
                    PORTAL_TEXT_MUTED,
                    mobileHorizontal && "hidden @[720px]/faculty-split:block lg:block",
                  )}
                >
                  {item.section}
                </p>
              ) : null}
              {renderItem(item)}
            </div>
          )
        })}
      </nav>
      </LayoutGroup>
      {footer ? <div className="shrink-0 border-t border-[var(--border)] p-3">{footer}</div> : null}
    </div>
  )
}

export const facultyInnerMenuProps = {
  embedded: true,
  hideTitle: true,
  accent: "theme",
  className:
    "lg:border-r @[720px]/faculty-split:border-r border-[var(--border)] lg:pr-3 @[720px]/faculty-split:pr-3 [&_nav]:overscroll-contain [&_nav_button]:min-h-10 [&_nav_button]:shrink-0 [&_nav_button]:rounded-xl [&_nav_button]:text-left",
} as const
