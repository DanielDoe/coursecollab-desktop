import { useCallback, useEffect, useRef } from "react"

/** Debounce a callback; call `flush()` to run immediately. */
export function useDebouncedCallback<Args extends unknown[]>(
  fn: (...args: Args) => void,
  delayMs: number,
): ((...args: Args) => void) & { flush: () => void } {
  const fnRef = useRef(fn)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const argsRef = useRef<Args | null>(null)

  fnRef.current = fn

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (argsRef.current) {
      fnRef.current(...argsRef.current)
      argsRef.current = null
    }
  }, [])

  useEffect(() => () => flush(), [flush])

  const debounced = useCallback(
    (...args: Args) => {
      argsRef.current = args
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        if (argsRef.current) {
          fnRef.current(...argsRef.current)
          argsRef.current = null
        }
      }, delayMs)
    },
    [delayMs],
  ) as ((...args: Args) => void) & { flush: () => void }

  debounced.flush = flush
  return debounced
}
