"use client"

import { useEffect, useState } from "react"
import { CoraUsageHistory } from "@/components/cora/CoraUsageHistory"
import { resolveStudentDatabaseId } from "@/lib/auth"

export default function StudentCoraUsageHistoryPage() {
  const [studentId, setStudentId] = useState<string | null>(null)

  useEffect(() => {
    setStudentId(resolveStudentDatabaseId())
  }, [])

  return (
    <>
      <h1 className="sr-only">Cora usage</h1>
      <CoraUsageHistory
        userId={studentId}
        role="student"
        className="border-0 bg-transparent! pt-0 shadow-none [&>div]:px-0"
      />
    </>
  )
}
