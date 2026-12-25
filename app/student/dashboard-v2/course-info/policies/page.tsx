"use client"


import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { useClientScope } from "@/lib/data/scope"
import { readPolicies } from "@/lib/data/student-policies"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "@/components/student/dashboard-v2/light-motion"
import {
  StudentCoursePoliciesPanel,
  type StudentCoursePoliciesData,
} from "@/components/governance/StudentCoursePoliciesPanel"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"

export default function CoursePoliciesPage() {
  const router = useRouter()
  const [attempt,setAttempt] = useState(0)
  const [loading,setLoading] = useState(true)
  const [data,setData] = useState<StudentCoursePoliciesData | null>(null)
  const scope = useClientScope()
  const studentId = scope.userId
  useEffect(() => {
    if (!studentId) { router.replace("/student/login"); return }
    let active = true
    setLoading(true)
    setData(null)
    void readPolicies(scope).then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [router,scope,studentId,attempt])

  if (!studentId || loading) {
    return <ModuleListSkeleton rows={5} />
  }

  if (!data) {
    return (
      <p className="text-sm text-red-600 dark:text-red-400 rounded-lg border border-red-200/80 dark:border-red-900/40 bg-red-50/90 dark:bg-red-950/25 px-3 py-2.5">
        Course policies unavailable. <button className="min-h-11 underline" onClick={()=>setAttempt(n=>n+1)}>Retry</button>
      </p>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full min-w-0 pb-8"
    >
      <EmbedModuleCard>
        <div className="p-4 sm:p-5">
          <StudentCoursePoliciesPanel data={data} />
        </div>
      </EmbedModuleCard>
    </motion.div>
  )
}
