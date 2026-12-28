"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { requestOutcome, type OutcomeLoad, type Audience, type OutcomeView, type Write } from "./contract"

export type Load = OutcomeLoad

/** Mount keyed by the full authenticated scope. No persisted cache or optimistic academic state. */
export function useOutcomeView(audience: Audience, load: Load) {
  const shift = useRef<string | undefined>(undefined)
  const active = useRef<AbortController | null>(null)
  const [view, setView] = useState<OutcomeView>()
  const [busy, setBusy] = useState(true)
  const [conflict, setConflict] = useState(false)
  const [failed, setFailed] = useState(false)
  const run = useCallback(async (review?: Write) => {
    if (active.current) return
    const op = new AbortController()
    active.current = op
    setBusy(true)
    setFailed(false)
    setConflict(false)
    const timer = setTimeout(() => op.abort(), 15000)
    try {
      const { view: result, conflict } = await requestOutcome(load, audience, op.signal, review, shift.current)
      if (active.current === op && !op.signal.aborted) {
        shift.current = result.supervision?.shift
        setConflict(conflict)
        setView(result)
      }
    } catch {
      if (active.current === op) {
        setView(undefined)
        setFailed(true)
      }
    } finally {
      clearTimeout(timer)
      if (active.current === op) {
        if (op.signal.aborted) {
          setView(undefined)
          setFailed(true)
        }
        active.current = null
        setBusy(false)
      }
    }
  }, [audience, load])
  useEffect(() => {
    void run()
    return () => {
      active.current?.abort()
      active.current = null
    }
  }, [run])
  // The server evaluates due times. Re-read on the nearest transition and
  // cap long sleeps so a device clock change cannot make a task available.
  useEffect(() => {
    if (!view || busy) return
    const next = Math.min(view.supervision ?
      Math.min(30000, Math.max(1000, Math.min(view.supervision.until ?? Infinity,
        view.supervision.validation ? Date.parse(view.supervision.validation.expires) : Infinity) - Date.now())) : Infinity, ...view.items.map(item => item.program ?
      Math.max(1000, Math.min(60000, Date.parse(item.program.expires) - Date.now())) :
      item.guide?.refreshMs ?? Infinity))
    if (!Number.isFinite(next)) return
    const timer = setTimeout(() => void run(), Math.min(3600000, next + 100))
    return () => clearTimeout(timer)
  }, [view, busy, run])
  return { view, busy, failed, conflict, run }
}
