"use client"

import { useEffect, useState } from "react"
import { isDesktopAppShell } from "@/lib/desktop-auth-policy"

/** Client-only desktop chrome flag — stays false through SSR/hydration, then matches the shell. */
export function useDesktopAppChrome(): boolean {
  const [desktopChrome, setDesktopChrome] = useState(false)
  useEffect(() => {
    setDesktopChrome(isDesktopAppShell())
  }, [])
  return desktopChrome
}
