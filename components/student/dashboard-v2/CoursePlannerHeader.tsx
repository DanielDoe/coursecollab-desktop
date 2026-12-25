import Link from "next/link"
import { ArrowUpRight, type LucideIcon } from "lucide-react"

export function CoursePlannerHeader({ icon: Icon, title, subtitle, href, action }: {
  icon: LucideIcon
  title: string
  subtitle: string
  href: string
  action: string
}) {
  return <header className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#191b39] p-4 text-white sm:gap-4 sm:p-6">
    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-400/20 text-indigo-100 ring-1 ring-inset ring-white/15"><Icon aria-hidden className="size-5" /></span>
    <div className="min-w-0 flex-[1_1_10rem] sm:flex-[1_1_14rem]">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
      <p className="mt-1 text-sm text-slate-300">{subtitle}</p>
    </div>
    <Link href={href} className="inline-flex w-full sm:w-auto min-h-11 items-center justify-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:bg-white/20">{action} <ArrowUpRight className="size-4" /></Link>
  </header>
}
