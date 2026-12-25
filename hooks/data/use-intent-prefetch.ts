"use client"

import { useQueryClient } from "@tanstack/react-query"
import { prefetchPageModule } from "@/src/router/page-resolver"
import { useEffect, useMemo } from "react"
import { createHoverPrefetch, isPrefetchableHref } from "@/lib/data/prefetch"

export function useIntentPrefetch() {
  const queryClient = useQueryClient()
  const hover = useMemo(() => {
    const data = createHoverPrefetch(queryClient)
    let timer: ReturnType<typeof setTimeout> | undefined
    function cancel() {
      clearTimeout(timer)
      data.onLeave()
    }
    return {
      onIntentEnter(href: string) {
        cancel()
        if (isPrefetchableHref(href)) data.onEnter(href)
        timer = setTimeout(() => prefetchPageModule(href), 100)
      },
      onIntentLeave: cancel,
    }
  }, [queryClient])
  useEffect(() => hover.onIntentLeave, [hover])
  return hover
}
