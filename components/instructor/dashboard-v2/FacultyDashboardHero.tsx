"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { BarChart3, ClipboardList, GraduationCap, Settings2, Sparkles, UsersRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getInstructorData } from "@/lib/auth"
import { readRememberedFacultyUniversity } from "@/lib/remembered-auth"
import { FACULTY_CORA_NAV_LABEL } from "@/lib/cora/constants"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { cn } from "@/lib/utils"

function firstName(fullName: string | undefined): string {
  const part = fullName?.trim().split(/\s+/)[0]
  return part || "there"
}

function greetingPrefix(hour: number): string {
  if (hour < 5) return "Welcome back"
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function formatToday(now: Date): string {
  return now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  })
}

const LAUNCHERS = [
  {
    href: `${FACULTY_DASHBOARD_BASE}/cora`,
    label: FACULTY_CORA_NAV_LABEL,
    icon: Sparkles,
  },
  {
    href: `${FACULTY_DASHBOARD_BASE}/assessments/quizzes`,
    label: "Quizzes",
    icon: ClipboardList,
  },
  {
    href: `${FACULTY_DASHBOARD_BASE}/analytics?section=results`,
    label: "Results",
    icon: BarChart3,
  },
  {
    href: `${FACULTY_DASHBOARD_BASE}/analytics?section=class-grades`,
    label: "Class Grades",
    icon: GraduationCap,
  },
  {
    href: `${FACULTY_DASHBOARD_BASE}/management/students`,
    label: "Students",
    icon: UsersRound,
  },
] as const

export function FacultyDashboardHero({ onCustomize }: { onCustomize: () => void }) {
  const [now, setNow] = useState(() => new Date())
  const faculty = getInstructorData()
  const university = readRememberedFacultyUniversity()

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const name = firstName(faculty?.name)
  const courseLabel = [faculty?.selectedSessionCode || faculty?.selectedCourseCode, faculty?.selectedCourseTitle].filter(Boolean).join(" · ")
  const school = university?.short_name || university?.name

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)]">
      <div className="@container p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--cc-text-secondary)]">
              {[school, formatToday(now)].filter(Boolean).join(" · ")}
            </p>
            <h1 className="my-1 break-words text-xl font-semibold tracking-tight text-[var(--cc-text)] sm:text-2xl">
              {greetingPrefix(now.getHours())}, {name}
            </h1>
            {courseLabel && <p className="text-sm text-[var(--cc-text-secondary)] [overflow-wrap:anywhere]">{courseLabel}</p>}
          </div>
          <Button type="button" variant="outline" onClick={onCustomize} aria-label="Customize dashboard"
            className="h-11 shrink-0 gap-2 rounded-xl px-3" title="Customize dashboard">
            <Settings2 className="size-4" aria-hidden />
            <span className="hidden @[420px]:inline">Customize</span>
          </Button>
        </div>

        <nav aria-label="Teaching shortcuts" className="mt-4 flex flex-wrap gap-2">
          {LAUNCHERS.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)]/80 px-3 text-xs sm:text-sm font-medium text-[var(--cc-text)]",
                  "transition-colors hover:border-[color-mix(in_srgb,var(--cc-accent)_40%,var(--border))] hover:bg-[var(--cc-accent-soft)]",
                )}
              >
                <Icon className="size-4 text-[var(--cc-accent)]" />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </section>
  )
}
