"use client"
import { usePathname } from "next/navigation"
export default function LearningCenterLayout({ children }: { children: React.ReactNode }) {
  if (usePathname().endsWith("/office-hours"))
    return (
      <div data-scroll-mode="panel" className="flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </div>
    )
  return <div className="space-y-4 sm:space-y-6 w-full min-w-0 overflow-x-hidden">{children}</div>
}
