export type Slot = { dayOfWeek: number; startTime: string; endTime: string }
export function slotIssue(slots: Slot[]) {
  if (!Array.isArray(slots)) return "Choose valid office hours."
  const times = /^([01]\d|2[0-3]):[0-5]\d$/
  const byDay = new Map<number, Slot[]>()
  for (const slot of slots) {
    if (
      !slot ||
      !Number.isInteger(slot.dayOfWeek) ||
      slot.dayOfWeek < 0 ||
      slot.dayOfWeek > 6 ||
      !times.test(slot.startTime) ||
      !times.test(slot.endTime) ||
      slot.endTime <= slot.startTime
    )
      return "Choose a day and an end time after the start."
    const day = byDay.get(slot.dayOfWeek) ?? []
    if (day.some((other) => slot.startTime < other.endTime && other.startTime < slot.endTime))
      return "Times overlap on the same day."
    day.push(slot)
    byDay.set(slot.dayOfWeek, day)
  }
  return null
}
export function safeMeetingLink(value: string) {
  try {
    const u = new URL(value)
    return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password
  } catch {
    return false
  }
}
