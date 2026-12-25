import { Check, Mail } from "lucide-react"
import type { ReactNode } from "react"

type Props = { title: string; status: string; instructor?: boolean; children?: ReactNode }

export function LetterJourney({ title, status, instructor, children }: Props) {
  const closed = ["withdrawn", "rejected"].includes(status)
  const stage = ["downloaded", "delivered"].includes(status) ? 5
    : status === "finalized" ? 4
    : ["student_selected", "instructor_review_pending"].includes(status) ? 3
    : status === "ai_generated" ? 2
    : ["approved", "revision_requested", "info_requested"].includes(status) ? 1 : 0
  const guidance = instructor
    ? ["Review the request and decide whether to proceed.", "Waiting for the student’s updates.", "The student is reviewing drafts.", "Check the letterhead and preview before approval.", "The letter is approved. Check the delivery method below.", "Delivery recorded."]
    : ["Your request is waiting for instructor approval.", "Complete your details to continue.", "Compare the drafts and choose the best fit.", "Your instructor is reviewing the letter.", "Your instructor has approved the letter.", "Delivery recorded."]
  return (
    <header className="min-w-0 rounded-3xl bg-[#191b39] p-5 text-white shadow-sm sm:p-6"
      style={{ backgroundImage: "radial-gradient(ellipse at top right, #423885, transparent 65%)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="hidden rounded-2xl bg-white/10 p-3 text-teal-200 ring-1 ring-white/15 sm:block"><Mail aria-hidden /></span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-teal-200">{instructor ? "Faculty review" : "Recommendation letter"} · {status === "student_selected" ? "Awaiting review" : status.replace(/_/g, " ")}</p>
            <h1 className="mt-1 break-words text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
            {!closed && <p className="mt-1 text-sm text-slate-200">{guidance[stage]}</p>}
          </div>
        </div>
        {children}
      </div>
      {!closed && <ol aria-label="Letter progress" className="mt-5 grid grid-cols-5 gap-1.5 sm:gap-3">
        {["Request", "Details", "Draft", "Review", "Delivery"].map((label, i) => (
          <li key={label} aria-current={i === stage ? "step" : undefined} className="min-w-0">
            <div className={`mb-2 h-1 rounded-full ${i < stage ? "bg-teal-300" : i === stage ? "bg-indigo-300" : "bg-white/15"}`} />
            <span className={`flex items-center gap-1 text-[10px] sm:text-xs ${i <= stage ? "text-white" : "text-slate-300"}`}>
              {i < stage && <Check className="hidden h-3 w-3 text-teal-200 sm:block" aria-hidden />}{label}
            </span>
          </li>
        ))}
      </ol>}
    </header>
  )
}
