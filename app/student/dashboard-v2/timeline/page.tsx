"use client"

import { motion } from "@/components/student/dashboard-v2/light-motion"
import { SemesterTimeline } from "@/components/student/dashboard-v2/SemesterTimeline"
import { ListTree } from "lucide-react"
import { CoursePlannerHeader } from "@/components/student/dashboard-v2/CoursePlannerHeader"

export default function SemesterTimelinePage() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 sm:space-y-5 md:space-y-6 w-full min-w-0 overflow-x-hidden pb-[max(2rem,env(safe-area-inset-bottom))]"
    >
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="mb-4">
          <CoursePlannerHeader icon={ListTree} title="Semester timeline" subtitle="Compare posted work with the original course plan." href="/student/dashboard-v2/calendar" action="Calendar" />
        </div>
        <SemesterTimeline showFilters />
      </div>
    </motion.div>
  )
}
