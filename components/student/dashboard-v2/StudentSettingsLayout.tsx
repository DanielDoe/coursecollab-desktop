"use client"

import { Suspense, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useSearchParams, useRouter } from "next/navigation"
import {
  UserRound,
  ShieldCheck,
  BellRing,
  CalendarClock,
  Palette,
  Link2,
  Receipt,
  Sparkles,
  LockKeyhole,
  History,
} from "lucide-react"
import { cn } from "@/lib/utils"

const base = "/student/dashboard-v2/settings"
const sections = [
  {
    group: "Account",
    entries: [
      { label: "Profile", icon: UserRound, path: "", color: "text-violet-600 dark:text-violet-300" },
      {
        label: "Sign-in & security",
        icon: ShieldCheck,
        path: "?panel=security",
        color: "text-teal-700 dark:text-teal-300",
      },
      { label: "Privacy & legal", icon: LockKeyhole, path: "/privacy", color: "text-blue-600 dark:text-blue-300" },
    ],
  },
  {
    group: "Preferences",
    entries: [
      { label: "Appearance", icon: Palette, path: "/appearance", color: "text-fuchsia-600 dark:text-fuchsia-300" },
      {
        label: "Notifications",
        icon: BellRing,
        path: "?panel=notifications",
        color: "text-amber-700 dark:text-amber-300",
      },
      {
        label: "Calendar & time",
        icon: CalendarClock,
        path: "?panel=calendar",
        color: "text-sky-700 dark:text-sky-300",
      },
      { label: "eCourses", icon: Link2, path: "/ecourses", color: "text-orange-700 dark:text-orange-300" },
    ],
  },
  {
    group: "Billing & usage",
    entries: [
      { label: "Purchases", icon: Receipt, path: "/purchases", color: "text-emerald-700 dark:text-emerald-300" },
      { label: "Cora usage", icon: History, path: "/cora-usage", color: "text-indigo-600 dark:text-indigo-300" },
      {
        label: "Cora Credits",
        icon: Sparkles,
        path: "/student/dashboard-v2/cora-credits",
        color: "text-violet-600 dark:text-violet-300",
      },
    ],
  },
]
const destination = (path: string) => (path.startsWith("/student/") ? path : base + path)

function SettingsNav() {
  const pathname = usePathname()
  const panel = useSearchParams().get("panel")
  const router = useRouter()
  const active =
    pathname === base
      ? ["security", "notifications", "calendar"].includes(panel ?? "")
        ? "?panel=" + panel
        : ""
      : pathname.startsWith(base + "/")
        ? pathname.slice(base.length)
        : pathname
  return (
    <nav
      aria-label="Student settings"
      className="min-w-0 @[830px]/settings:border-r border-[var(--border)] @[830px]/settings:pr-4"
    >
      <select
        aria-label="Settings section"
        className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--muted)] px-3 font-medium @[830px]/settings:hidden"
        value={active}
        onChange={(event) => router.push(destination(event.target.value))}
      >
        {sections.map(({ group, entries }) => (
          <optgroup key={group} label={group}>
            {entries.map((item) => (
              <option key={item.path} value={item.path}>
                {item.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="hidden space-y-6 @[830px]/settings:block">
        {sections.map(({ group, entries }) => (
          <div key={group} className="space-y-1">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-[var(--cc-text-muted)]">
              {group}
            </p>
            {entries.map(({ label, path, icon: Icon, color }) => (
              <Link
                key={path}
                href={destination(path)}
                prefetch={false}
                aria-current={active === path ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium motion-safe:transition-colors hover:bg-[var(--muted)]",
                  active === path && "bg-[var(--cc-accent)]/10 text-[var(--cc-accent)]",
                )}
              >
                <Icon aria-hidden className={cn("size-[18px]", color)} />
                {label}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </nav>
  )
}

export default function StudentSettingsLayout({ children }: { children: ReactNode }) {
  return (
    <section className="@container/settings min-w-0 [--cc-text-muted:var(--cc-text-secondary)] dark:[--cc-text-muted:var(--cc-text-secondary)] rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 text-[var(--cc-text)] shadow-sm sm:p-5">
      <div className="grid min-w-0 gap-4 @[830px]/settings:grid-cols-[13.5rem_minmax(0,1fr)] @[830px]/settings:gap-6">
        <Suspense fallback={<div className="h-12 rounded-xl bg-[var(--muted)]" />}>
          <SettingsNav />
        </Suspense>
        <div className="@container/prefs min-w-0 space-y-5 [overflow-wrap:anywhere]">{children}</div>
      </div>
    </section>
  )
}
