"use client"

import { loader } from "@monaco-editor/react"

let monacoInit: Promise<unknown> | null = null

/** Use the bundled monaco-editor instead of the jsDelivr CDN (which can hang the skeleton for minutes). */
export function ensureLocalMonaco(): Promise<unknown> {
  if (typeof window === "undefined") return Promise.resolve(null)
  if (monacoInit) return monacoInit
  monacoInit = import("monaco-editor").then((monaco) => {
    loader.config({ monaco })
    return loader.init()
  })
  return monacoInit
}
