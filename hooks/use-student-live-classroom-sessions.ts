"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { studentApiFetch } from "@/lib/auth"
import type { StudentLiveClassroomSession } from "@/lib/codebench-live-classroom-types"
import { readCodebenchLiveClientId } from "@/lib/codebench-live-client"
import type { LiveEditorHeldBy } from "@/lib/codebench-live-handoff"
import { LIVE_STUDENT_SESSIONS_POLL_MS } from "@/lib/codebench-live-timing"
import { useImmediateLivePoll } from "@/hooks/use-immediate-live-poll"
import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"

export type LiveEditorHoldNotice = LiveEditorHeldBy & {
  title: string
  yours: boolean
}

type State = {
  sessions: StudentLiveClassroomSession[]
  editorHold: LiveEditorHoldNotice | null
  savedAssignmentIds: number[]
  loading: boolean
  error: string | null
  /** False when the live-session list API is not deployed (404/405). */
  listSupported: boolean | null
}

const requests = new Map<string,Promise<State>>()
function sessionsFor(url:string) {
  const existing=requests.get(url)
  if(existing) return existing
  const request = (async ():Promise<State>=>{
    const response = await studentApiFetch(url,{cache:"no-store", signal:AbortSignal.timeout(8000)})
    if ([404,405].includes(response.status)) return {editorHold:null,savedAssignmentIds:[],sessions:[],loading:false,error:null,listSupported:false}
    if(!response.ok) throw new Error("Unable to refresh live sessions.")
    const data = await response.json()
    if(!Array.isArray(data.sessions)) throw new Error("Live session list unavailable.")
    return {editorHold:data.editorHold ?? null,savedAssignmentIds:Array.isArray(data.savedAssignmentIds) ? data.savedAssignmentIds : [],sessions:data.sessions,loading:false,error:null,listSupported:true}
  })()
  requests.set(url,request)
  const clear=()=>{if(requests.get(url)===request) requests.delete(url)}
  void request.then(()=>window.setTimeout(clear,650),clear)
  return request
}

export function useStudentLiveClassroomSessions(studentId: string | null) {
  const [state, setState] = useState<State>({
    sessions: [],
    editorHold: null,
    savedAssignmentIds: [],
    loading: Boolean(studentId),
    error: null,
    listSupported: null,
  })

  const seq=useRef(0)
  const reload = useCallback(async (silent = false) => {
    const currentRequest=++seq.current
    if (!studentId) {
      setState({ sessions: [], editorHold: null, savedAssignmentIds: [], loading: false, error: null, listSupported: null })
      return
    }
    if (!silent) setState((current) => ({ ...current, loading: true, error: null }))
    try {
      const result = await sessionsFor(appendStudentCatalogScopeToUrl(`/api/codebench/live-sessions?studentId=${encodeURIComponent(studentId)}&clientId=${encodeURIComponent(readCodebenchLiveClientId())}`))
      if(seq.current===currentRequest) setState(result)
    } catch (error) {
      if(seq.current!==currentRequest) return
      setState((current) => ({
        sessions: current.sessions,
        editorHold: current.editorHold,
        savedAssignmentIds: current.savedAssignmentIds,
        loading: false,
        listSupported: current.listSupported,
        error: error instanceof Error ? error.message : "Failed to load live sessions",
      }))
    }
  }, [studentId])

  useEffect(() => {
    void reload()
  }, [reload])

  useImmediateLivePoll(() => void reload(true), LIVE_STUDENT_SESSIONS_POLL_MS, Boolean(studentId))

  return { ...state, reload }
}
