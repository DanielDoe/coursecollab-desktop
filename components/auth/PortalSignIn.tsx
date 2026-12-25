"use client"

import styles from "./portal-sign-in.module.css"
import Link from "next/link"
import { GraduationCap, ChevronsUpDown, BriefcaseBusiness, Building2, House, ShieldCheck, Sun } from "lucide-react"
import { CourseCollabLogo } from "@/components/course-collab-logo"

import type { UniversityRecord } from "@/lib/universities-shared"
import { AuthGlassCard, AuthShell } from "./AuthShell"
import { UniversityLogo } from "./UniversityLogo"

const portals = {
  courses: { name: "My courses", icon: GraduationCap, color: "#552d86" },
  welcome: { name: "CourseCollab", icon: GraduationCap, color: "#552d86" },
  roster: { name: "Course access", icon: Building2, color: "#4f2d7f" },
  admin: { name: "Platform administration", icon: ShieldCheck, color: "#36357a" },
  institution: { name: "Institution workspace", icon: Building2, color: "#126369" },
  career: { name: "Career Member", icon: BriefcaseBusiness, color: "#5141a2" },
  camp: { name: "Summer Camp", icon: Sun, color: "#9b3d20" },
}

type Props = { children: React.ReactNode } & (
  | { university: UniversityRecord; changeHref: string; portal?: never }
  | { portal: keyof typeof portals; university?: never; changeHref?: never }
)

export function SignInBrand() {
  return (
    <Link href="/auth/welcome?change=1" aria-label="CourseCollab home" className="inline-flex min-h-11 items-center gap-2 rounded-xl align-top focus-visible:outline-2 focus-visible:outline-[var(--cc-accent)]">
      <CourseCollabLogo size="sm" withWordmark />
    </Link>
  )
}

export function PortalSignIn({ children, university, portal, changeHref }: Props) {

  const workspace = portal ? portals[portal] : null
  const school = university?.short_name.trim().toUpperCase()
  const color = university?.primary_color || workspace?.color || "#4f2d7f"
  const background = school === "PVAMU"
    ? "linear-gradient(135deg,#291748,#482777,#7752a1)"
    : `linear-gradient(145deg,color-mix(in srgb,${color} 32%,#100d24),color-mix(in srgb,${color} 68%,#141129) 58%,${color})`
  const artwork = school === "PVAMU" ? "bg-[url('/student-campus.svg')]" : "bg-[url('/city-campus.svg')]"

  return (
    <AuthShell showHeader={false} showBack={false} contentMaxWidth="max-w-md md:max-w-[56rem]">

        <AuthGlassCard className="grid overflow-hidden p-0 sm:p-0 md:grid-cols-[44%_1fr]">
          <div style={{ background }} className="relative isolate min-w-0 overflow-hidden p-4 text-white md:p-6 lg:p-10 md:pb-[17rem] lg:pb-[17rem]">
            {university ? (
              <Link
                href={changeHref}
                aria-label={`Change university, currently ${university.name}`}
                title="Change university"
                className="group -m-2 flex items-center gap-3 rounded-2xl p-2 text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white md:gap-4"
              >
                <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white shadow-sm md:size-16">
                  <UniversityLogo university={university} size="sm" variant="compact" />
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold leading-tight [overflow-wrap:anywhere] md:text-xl md:tracking-tight">
                  {university.name}
                </span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 transition-colors group-hover:bg-white/20">
                  <ChevronsUpDown size={17} aria-hidden />
                </span>
              </Link>
            ) : workspace && (
              <div className="flex items-center gap-3 md:flex-col md:items-start md:gap-5">
                <div aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white shadow-sm md:size-16">
                  {portal === "welcome" ? <CourseCollabLogo size="lg" framed={false} /> : <workspace.icon size={26} color={color} />}
                </div>
                <p className="text-sm font-semibold leading-tight text-white md:text-3xl md:tracking-tight">{workspace.name}</p>
              </div>
            )}
            <div aria-hidden className={`absolute inset-x-0 bottom-0 hidden aspect-[400/275] bg-cover md:block ${artwork}`} />
          </div>
          <div className={`${styles.form} my-auto min-w-0 p-5 sm:p-8 lg:px-12 md:py-9`}>
            {portal !== "welcome" && <Link
              href="/auth/welcome?change=1"
              aria-label="CourseCollab home"
              title="Back to home"
              className={`${styles.home} grid size-11 place-items-center rounded-full bg-[var(--cc-background)] text-[var(--cc-accent)] transition-colors hover:bg-[var(--cc-accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cc-accent)]`}
            >
              <House size={19} aria-hidden />
            </Link>}
            {children}
          </div>
        </AuthGlassCard>
    </AuthShell>
  )
}
