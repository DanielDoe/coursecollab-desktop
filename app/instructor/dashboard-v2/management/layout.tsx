"use client"
import { usePathname } from "next/navigation"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"
export default function ManagementLayout({ children }: { children: React.ReactNode }) {
  const panel = usePathname().endsWith("/management/students")
  if (panel)
    return (
      <div data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
        {children}
      </div>
    )
  return <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-x-hidden">{children}</div>
}
