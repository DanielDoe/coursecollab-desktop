"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { staleMsFor } from "@/lib/data/cache-times"
import { queryKeys } from "@/lib/data/query-keys"
import {
  fetchStudentAnnouncements,
  type StudentAnnouncement,
} from "@/lib/data/resources/student-reads"
import { useClientScope } from "@/lib/data/scope"

export function useStudentAnnouncementsQuery(studentId: string) {
  const scope = useClientScope()
  const queryClient = useQueryClient()
  const key = queryKeys.student.announcements(scope, studentId)

  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchStudentAnnouncements(studentId, queryClient.getQueryState(key)?.data !== undefined),
    staleTime: staleMsFor("dynamic"),
    gcTime: 10 * 60_000,
    enabled: Boolean(studentId && (scope.role === "student" || scope.role === "guest")),
    retry: false,
  })

  const setAnnouncements = (next: StudentAnnouncement[] | ((previous: StudentAnnouncement[]) => StudentAnnouncement[])) => {
    queryClient.setQueryData<StudentAnnouncement[]>(key, old => typeof next === "function" ? next(old ?? []) : next)
  }

  return {
    announcements: query.data ?? [],
    isLoading: query.isLoading && !query.data,
    isRefreshing: query.isFetching,
    refreshFailed: query.isError && Boolean(query.data),
    error: !query.data ? query.error : null,
    refetch: query.refetch,
    setAnnouncements,
  }
}
