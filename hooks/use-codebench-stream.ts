"use client"
import { useEffect, useRef } from "react"

export function useCodebenchStream<T>(
  url: string | null,
  request: typeof fetch,
  receive: (update: T) => void,
) {
  const current = useRef({ url, receive })
  current.current = { url, receive }
  useEffect(() => {
    if (!url) return
    let closed = false
    let retry: ReturnType<typeof setTimeout>
    const abort = new AbortController()
    async function connect() {
      let delay = 3000
      try {
        const response = await request(url!, { cache: "no-store", signal: abort.signal })
        if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("ndjson"))
          return
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
        let buffer = ""
        const started = Date.now()
        try {
          while (!closed) {
            const { value, done } = await reader.read()
            if (done || closed || current.current.url !== url) break
            buffer += value
            const lines = buffer.split("\n")
            buffer = lines.pop()!
            for (const line of lines) {
              if (!line) continue
              current.current.receive(JSON.parse(line))
              if (process.env.NODE_ENV === "development") {
                console.debug("[CodeBench stream] received", url?.split("?")[0])
              }
            }
          }
        } finally {
          await reader.cancel()
        }
        if (Date.now() - started > 20000) delay = 50
      } catch {
        /* Normal polling reconciles changes while disconnected. */
      } finally {
        if (!closed) retry = setTimeout(connect, delay)
      }
    }
    queueMicrotask(() => { if (!closed) void connect() })
    return () => {
      closed = true
      clearTimeout(retry)
      abort.abort()
    }
  }, [url, request])
}
