"use client"

import { Award, Code, LayoutDashboard, PenLine, Trophy } from "lucide-react"
import { RewardsNav } from "./RewardsUI"

export type ClassroomPointsBrowseId = "overview" | "code" | "solutions" | "history" | "leaderboard"

export function ClassroomPointsBrowseNav({
  activeId,
  onSelect,
  counts,
  showCode,
  showSolutions,
}: {
  activeId: ClassroomPointsBrowseId
  onSelect: (id: ClassroomPointsBrowseId) => void
  counts?: {
    history?: number
    code?: number
    solutions?: number
  }
  showCode?: boolean
  showSolutions?: boolean
}) {
  const items = [
    { id: "overview" as const, label: "Overview", icon: LayoutDashboard },
    ...(showCode ? [{ id: "code" as const, label: "Code", icon: Code, badge: counts?.code }] : []),
    ...(showSolutions
      ? [
          {
            id: "solutions" as const,
            label: "Solutions",
            icon: PenLine,
            badge: counts?.solutions,
          },
        ]
      : []),
    {
      id: "history" as const,
      label: "History",
      icon: Award,
      badge: counts?.history,
    },
    { id: "leaderboard" as const, label: "Leaders", icon: Trophy },
  ]

  return <RewardsNav label="Classroom points" activeId={activeId} onSelect={onSelect} items={items} />
}
