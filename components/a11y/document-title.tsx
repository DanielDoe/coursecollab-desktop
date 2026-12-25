"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { documentTitleForPath } from "@/lib/a11y/titles"

/** Sets a contextual document title without student-identifying data. */
export function DocumentTitle() {
  const pathname = usePathname()
  useEffect(() => {
    document.title = documentTitleForPath(pathname)
  }, [pathname])
  return null
}
