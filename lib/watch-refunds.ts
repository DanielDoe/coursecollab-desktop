// Fetch preserves the portal-specific authentication headers. Retry only
// after a dropped stream, with backoff for unavailable listeners.
export function watchRefunds(url: string, read: typeof fetch, refresh: (account: boolean) => void, signal: AbortSignal) {
  let backoff = 500
  let retry: ReturnType<typeof setTimeout>
  signal.addEventListener("abort", () => clearTimeout(retry), { once: true })
  async function connect() {
    if (signal.aborted) return
    try {
      const response = await read(url + "?watch=1", {
        cache: "no-store", signal, headers: { Accept: "text/event-stream" },
      })
      if ([401, 403].includes(response.status)) return
      if (response.ok && response.body && response.headers.get("content-type")?.startsWith("text/event-stream")) {
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
        let pending = ""
        while (!signal.aborted) {
          const { done, value } = await reader.read()
          if (done) break
          const frames = (pending + value).split("\n\n")
          pending = frames.pop() ?? ""
          const account = frames.includes("data: account")
          if ((account || frames.includes("data: refresh")) && !signal.aborted) {
            backoff = 500
            refresh(account)
          }
        }
      }
    } catch { /* Reconnect after a network interruption. */ }
    if (signal.aborted) return
    retry = setTimeout(connect, backoff + Math.random() * 250)
    backoff = Math.min(30000, backoff * 2)
  }
  void connect()
}
