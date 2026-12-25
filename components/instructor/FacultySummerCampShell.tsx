"use client"

import type { ReactNode } from "react"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { cn } from "@/lib/utils"

type Props = {
  children: ReactNode
  className?: string
}

/** Lightweight wrapper for summer-camp sub-routes (training editor, module pages). */
export function FacultySummerCampShell({ children, className }: Props) {
  return (
    <PageEnter className="flex min-h-0 w-full min-w-0 flex-1 flex-col" data-scroll-mode="panel">
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          className={cn(
            "w-full min-w-0 min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-themed p-3 sm:p-4 md:p-5",
            className,
          )}
        >
          {children}
        </div>
      </EmbedModuleCard>
    </PageEnter>
  )
}
