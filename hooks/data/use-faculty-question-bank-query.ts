"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/lib/data/query-keys"
import { fetchFacultyQuestionBank, fetchFacultyQuestionBankDeleted } from "@/lib/data/resources/faculty-reads"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyReadScope } from "@/lib/data/faculty-read"
import { useClientScope } from "@/lib/data/scope"

const empty: unknown[] = []
export function useBankInvalidation() {
  const client = useQueryClient()
  const scope = useClientScope()
  return () => {
    for (const queryKey of [
      queryKeys.faculty.questionBank(scope),
      queryKeys.faculty.questionBankTopics(scope),
      queryKeys.faculty.questionBankDeleted(scope),
      facultyReadScope("assessment-bank"),
    ])
      void client.invalidateQueries({ queryKey })
  }
}
export function useFacultyQuestionBankQuery(menu: string) {
  const scope = useClientScope()
  const invalidate = useBankInvalidation()
  const enabled = scope.role === "faculty"

  const settings = { staleTime: 90000, gcTime: 300000, refetchOnWindowFocus: false, retry: 1 }
  const questions = useQuery({
    ...settings,
    enabled: enabled && menu !== "ecourses" && menu !== "deleted",
    queryKey: queryKeys.faculty.questionBank(scope),
    queryFn: fetchFacultyQuestionBank,
  })
  const deleted = useQuery({
    ...settings,
    enabled: enabled && menu === "deleted",
    queryKey: queryKeys.faculty.questionBankDeleted(scope),
    queryFn: fetchFacultyQuestionBankDeleted,
  })
  const stats = useQuery({
    ...settings,
    enabled: enabled && menu === "topics",
    queryKey: [...queryKeys.faculty.questionBankTopics(scope), "verification"],
    queryFn: async () => {
      const response = await instructorApiFetch("/api/instructor/question-bank/topics/verification-stats")
      if (!response.ok) throw new Error("Could not load verification history")
      return (await response.json()).stats as Record<string, { verifiedCount: number; lastVerified: string }>
    },
  })
  const active = menu === "deleted" ? [deleted] : menu === "ecourses" ? [] : [questions]
  return {
    questions: questions.data ?? empty,

    deleted: deleted.data ?? empty,
    stats: stats.data ?? {},
    isLoading: active.some((q) => q.isPending),
    isRefreshing: active.some((q) => q.isFetching),
    error: active.some((q) => q.isError && !q.data),
    refreshFailed: active.some((q) => q.isError && q.data),
    refetchAll: () => {
      active.forEach((q) => void q.refetch())
      if (menu === "topics") void stats.refetch()
    },
    invalidate,
    key: queryKeys.faculty.questionBank(scope),
  }
}
