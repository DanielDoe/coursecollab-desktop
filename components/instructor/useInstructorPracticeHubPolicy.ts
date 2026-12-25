"use client"
import { readPolicies, invalidatePolicies } from "@/lib/data/faculty-policy-resource"

import { useQueryClient } from "@tanstack/react-query"
import { practiceKey } from "@/lib/data/faculty-practice"
import { useCallback, useEffect, useState, useRef } from "react"
import { useToast } from "@/components/ui/use-toast"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { useInstructorDashboardV2 } from "@/components/instructor/dashboard-v2/InstructorDashboardV2Context"
import {
  DEFAULT_PRACTICE_HUB_POLICY,
  parsePracticeHubPolicy,
  type PracticeHubPolicy,
} from "@/lib/practice-hub-policy-settings"

export function useInstructorPracticeHubPolicy(active = true) {
  const { toast } = useToast()
  const client = useQueryClient()
  const generation = useRef(0)
  const { courseScopeVersion } = useInstructorDashboardV2()
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [policy, setPolicy] = useState<PracticeHubPolicy>({ ...DEFAULT_PRACTICE_HUB_POLICY })

  const load = useCallback(async () => {
    const request = ++generation.current
    setFailed(false)
    setLoading(true)
    try {
      const next = parsePracticeHubPolicy((await readPolicies(client)).practice_hub_policy)
      if (generation.current === request) setPolicy(next)
    } catch (e) {
      if (generation.current !== request) return
      setFailed(true)
      toast({
        title: "Could not load practice rules",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      })
    } finally {
      if (generation.current === request) setLoading(false)
    }
  }, [toast, client])

  const cancelLoad = useCallback(() => {
    generation.current += 1
  }, [])
  useEffect(() => {
    if (active) void load()
    else setLoading(true)
    return cancelLoad
  }, [active, load, courseScopeVersion, cancelLoad])

  const save = async (patch?: Partial<PracticeHubPolicy>) => {
    setSaving(true)
    try {
      const scope = practiceKey()
      const payload = patch ? { ...policy, ...patch } : policy
      const res = await instructorApiFetch("/api/instructor/courses/policies", {
        method: "PATCH",
        headers: { ...buildInstructorApiHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ practice_hub_policy: payload }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save")
      await invalidatePolicies(client)
      const next = parsePracticeHubPolicy(data.practice_hub_policy)
      client.setQueryData([...scope, "policy"], next)
      if (JSON.stringify(scope) === JSON.stringify(practiceKey())) setPolicy(next)
      toast({ title: "Practice rules saved", description: "Course Practice Hub policy updated." })
      return true
    } catch (e) {
      toast({
        title: "Could not save",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      })
      return false
    } finally {
      setSaving(false)
    }
  }

  return { policy, setPolicy, loading, saving, save, failed, reload: load }
}
