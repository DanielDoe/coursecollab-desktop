"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  DEFAULT_USER_TIMEZONE,
  getDeviceTimezone,
  normalizeTimezone,
  resolveUserIdentity,
  USER_TIMEZONE_STORAGE_KEY,
  setDisplayTimezone,
} from "@/lib/user-timezone"

type UserTimezoneContextValue = {
  timezone: string
  refreshDeviceTimezone: () => void
  setTimezone: (zone: string, options?: { persist?: boolean }) => Promise<void>
}

const UserTimezoneContext = createContext<UserTimezoneContextValue | null>(null)

export function UserTimezoneProvider({
  children,
  initialTimezone = DEFAULT_USER_TIMEZONE,
}: {
  children: ReactNode
  initialTimezone?: string
}) {
  const [timezone, setTimezoneState] = useState(initialTimezone)

  const refreshDeviceTimezone = useCallback(() => {
    const deviceTz = setDisplayTimezone(getDeviceTimezone())
    setTimezoneState(deviceTz)
  }, [])

  const setTimezone = useCallback(async (zone: string, options?: { persist?: boolean }) => {
    const tz = normalizeTimezone(zone)
    const identity = resolveUserIdentity()
    if (options?.persist && identity) {
      const response = await fetch("/api/user/timezone", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...identity, timezone: tz }),
      })
      if (!response.ok) throw new Error("Could not save timezone")
    }
    setTimezoneState(setDisplayTimezone(tz))
  }, [])
  useEffect(() => {
    // Old versions wrote the device timezone automatically. Only restore explicit choices.
    let selected = initialTimezone
    try {
      selected = localStorage.getItem(USER_TIMEZONE_STORAGE_KEY + ".selected") || initialTimezone
    } catch {}
    setTimezoneState(normalizeTimezone(selected))
  }, [initialTimezone])

  const value = useMemo(
    () => ({ timezone, refreshDeviceTimezone, setTimezone }),
    [timezone, refreshDeviceTimezone, setTimezone],
  )

  return <UserTimezoneContext.Provider value={value}>{children}</UserTimezoneContext.Provider>
}

export function useUserTimezone() {
  const ctx = useContext(UserTimezoneContext)
  if (!ctx) {
    throw new Error("useUserTimezone must be used within UserTimezoneProvider")
  }
  return ctx
}

export function useUserTimezoneOptional() {
  return useContext(UserTimezoneContext)
}
