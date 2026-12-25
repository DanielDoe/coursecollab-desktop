import { CalendarClock, FileBadge, MessagesSquare, ShieldCheck, ArrowDown, PenLine, Inbox } from "lucide-react"
import type { ReactNode } from "react"

const desk = {
  meetings: [CalendarClock,"Office hours","Suggest a time to meet with your instructor. All times are Central."],
  letters: [FileBadge,"Recommendation letters","Give your instructor at least seven days before your deadline."],
  policies: [ShieldCheck,"Course policies","Find the rules that apply to your section."],
  feedback: [MessagesSquare,"Course evaluation","Share feedback and attach proof of your Canvas evaluation."],
} as const

export function CourseDesk({kind,children}:{kind:keyof typeof desk;children?:ReactNode}) {
  const [Icon,title,subtitle] = desk[kind]
  return <header className="relative isolate flex flex-wrap items-center gap-4 overflow-hidden rounded-2xl bg-[#191b39] p-5 text-white sm:p-6">
    <div className="min-w-0 flex-[1_1_16rem]">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
      <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-300">{subtitle}</p>
      {children && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-teal-200">{children}</div>}
    </div>
    <div aria-hidden className="relative mr-3 hidden h-24 w-40 shrink-0 items-center justify-center sm:flex">
      <svg viewBox="0 0 160 96" className="absolute inset-0 size-full fill-none stroke-indigo-300/50">
        <ellipse cx="80" cy="48" rx="80" ry="28" transform="rotate(-19 80 48)" />
        <ellipse cx="80" cy="48" rx="76" ry="34" transform="rotate(14 80 48)" strokeDasharray="2 5"/>
        <path d="M18 19l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM138 55l2 8 8 2-8 2-2 8-2-8-8-2 8-2Z" className="fill-teal-200 stroke-none"/>
      </svg>
      <span className="absolute h-[76px] w-16 -translate-x-2 -rotate-12 rounded-xl bg-indigo-400 ring-2 ring-indigo-200"/>
      <span className="grid h-[76px] w-16 rotate-6 place-items-center rounded-xl bg-indigo-50 text-indigo-700 shadow-lg ring-2 ring-white"><Icon className="size-8" strokeWidth={1.6}/></span>
    </div>
  </header>
}

export function RequestHeading({history=false,children}:{history?:boolean;children:ReactNode}) {
  const Icon=history?Inbox:PenLine
  return <h2 className="mb-2 flex items-center gap-2.5 text-base font-semibold tracking-tight">
    <span className={history?"rounded-xl bg-teal-500/15 p-2 text-teal-700 dark:text-teal-300":"rounded-xl bg-indigo-500/15 p-2 text-indigo-700 dark:text-indigo-300"}><Icon aria-hidden className="size-4"/></span>{children}
  </h2>
}

export function RequestJump({count}:{count?:number}) {
  return <a href="#request-history" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-3 text-sm text-white hover:bg-white/20">
    My requests {count!=null && <span className="rounded-lg bg-white/15 px-2 text-xs leading-6">{count}</span>}<ArrowDown aria-hidden className="size-4"/>
  </a>
}
