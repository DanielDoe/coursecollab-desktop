import Link from "next/link"
import { ChevronsUpDown } from "lucide-react"
import { UniversityLogo } from "./UniversityLogo"
import type { UniversityRecord } from "@/lib/universities-shared"

export function SignInHeading({ university, title, changeHref }: {
  university: UniversityRecord
  title: string
  changeHref: string
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <UniversityLogo university={university} size="sm" variant="compact" />
        <span className="min-w-0 flex-1 text-sm font-semibold leading-snug [overflow-wrap:anywhere]">
          {university.name}
        </span>
        <Link href={changeHref} aria-label="Change university" className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-2 text-xs font-medium text-[var(--cc-accent)] hover:bg-[var(--cc-accent-soft)]">
          Change <ChevronsUpDown size={14} aria-hidden />
        </Link>
      </div>
      <h1 className="text-2xl font-bold tracking-tight sm:text-[1.75rem]">{title}</h1>
    </div>
  )
}
