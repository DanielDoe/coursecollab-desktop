"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { readView, type Audience, type OutcomeView, type Review } from "./contract"

export type Load = (signal: AbortSignal, review?: Review) => Promise<unknown>

/** Mount keyed by the full authenticated scope. No persisted cache or optimistic academic state. */
export function useOutcomeView(audience: Audience, load: Load) {
  const active = useRef<AbortController | null>(null)
  const [view, setView] = useState<OutcomeView>()
  const [busy, setBusy] = useState(true)
  const [failed, setFailed] = useState(false)
  const run = useCallback(async (review?: Review) => {
    if (active.current) return
    const op = new AbortController()
    active.current = op
    setBusy(true)
    setFailed(false)
    const timer = setTimeout(() => op.abort(), 15000)
    try {
      const result = readView(await load(op.signal, review), audience)
      if (active.current === op && !op.signal.aborted) setView(result)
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
  return { view, busy, failed, run }
}
