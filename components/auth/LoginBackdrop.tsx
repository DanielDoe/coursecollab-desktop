"use client"

import { useEffect, useRef } from "react"
import styles from "./login-backdrop.module.css"

export function LoginBackdrop() {
  const glow = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = glow.current
    if (!node) return
    const enabled = window.matchMedia("(prefers-reduced-motion: no-preference)")
    let frame = 0
    let x = 0
    let y = 0
    const hide = () => {
      cancelAnimationFrame(frame)
      frame = 0
      node.style.opacity = "0"
    }
    const move = (e: PointerEvent) => {
      if (!enabled.matches || e.pointerType === "touch") return
      x = e.clientX
      y = e.clientY
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
        node.style.opacity = "1"
      })
    }
    window.addEventListener("pointermove", move, { passive: true })
    document.documentElement.addEventListener("pointerleave", hide)
    window.addEventListener("blur", hide)
    enabled.addEventListener("change", hide)
    return () => {
      hide()
      window.removeEventListener("pointermove", move)
      document.documentElement.removeEventListener("pointerleave", hide)
      window.removeEventListener("blur", hide)
      enabled.removeEventListener("change", hide)
    }
  }, [])
  return (
    <div aria-hidden="true" className={styles.layer}>
      <span className={styles.violet} />
      <span className={styles.gold} />
      <span className={styles.center} />
      <span className={styles.shine} />
      <span ref={glow} className={styles.glow} />
    </div>
  )
}
