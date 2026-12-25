"use client"

import type { ReactNode } from "react"
import { useLetterInbox, groupLetters } from "./use-letter-inbox"
import { usePathname } from "next/navigation"
import { ClipboardList, Layers, FileText, Inbox, ListChecks, Settings, UserPlus } from "lucide-react"
import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"

export const INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE = "/faculty/dashboard/recommendations"

const NAV = [
  { id: "all", href: `${INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE}/all`, label: "All letters", icon: FileText },
  { id: "pending", href: `${INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE}/pending`, label: "Pending", icon: Inbox },
  { id: "active", href: `${INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE}/active`, label: "Active", icon: ListChecks },
  { id: "done", href: `${INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE}/done`, label: "Completed", icon: ClipboardList },
  {
    id: "guest-account-requests",
    href: `${INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE}/guest-account-requests`,
    label: "Career members",
    icon: UserPlus,
  },
  { id: "ecourses", href: INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE + "/ecourses", label: "eCourses", icon: Layers },
  {
    id: "settings",
    href: `${INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE}/settings`,
    label: "Letter settings",
    icon: Settings,
  },
] as const

export function InstructorRecommendationModuleShell({ children }: { children: ReactNode }) {
  const pathname = (usePathname() ?? "")
    .replace("/instructor/dashboard-v2/", "/faculty/dashboard/")
    .replace(/\/$/, "")
  const activeId =
    NAV.find(({ href, id }) => {
      if (id === "all") {
        return pathname === href || pathname === INSTRUCTOR_RECOMMENDATIONS_MODULE_BASE
      }
      return pathname === href || pathname.startsWith(`${href}/`)
    })?.id ?? "all"

  const inWorkspace = /\/recommendations\/\d+\/?$/.test(pathname)
  const inbox = useLetterInbox(!inWorkspace && activeId !== "settings" && activeId !== "guest-account-requests")
  const counts = groupLetters(inbox.data ?? [])

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 overflow-hidden h-[calc(100dvh-10rem)] lg:p-4">
      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        scrollMode="panel"
        menu={
          <FacultyModuleSideMenu
            moduleId="recommendations"
            {...facultyInnerMenuProps}
            mobileHorizontal
            title="Letters"
            activeId={activeId}
            items={NAV.map(({ id, href, label, icon }) => ({
              id,
              label,
              icon,
              href,
              badge: id in counts ? counts[id as keyof typeof counts].length : undefined,
              section:
                id === "ecourses" || id === "settings" || id === "guest-account-requests" ? "Manage" : "Requests",
            }))}
          />
        }
      >
        <div
          key={pathname}
          className="@container min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1 text-[var(--cc-text)]"
        >
          {children}
        </div>
      </FacultyModuleSplitLayout>
    </div>
  )
}
