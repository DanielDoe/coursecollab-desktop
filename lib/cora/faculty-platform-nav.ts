import type { LucideIcon } from "lucide-react"
import {
  Home,
  Blocks,
  MessageSquare,
  Sparkles,
  Wand2,
  BarChart3,
  Lightbulb,
  Zap,
  CheckCircle2,
  TrendingUp,
  Settings,
} from "lucide-react"

export type FacultyCoraPlatformTab =
  | "home"
  | "workspace"
  | "tools"
  | "create"
  | "improve"
  | "analyze"
  | "explain"
  | "automate"
  | "review"
  | "assistant"
  | "insights"
  | "preferences"

export type FacultyCoraNavItem = {
  id: FacultyCoraPlatformTab
  label: string
  section: string
  icon: LucideIcon
}

export const FACULTY_CORA_PLATFORM_NAV: FacultyCoraNavItem[] = [
  { section: "Workspace", id: "home", label: "Overview", icon: Home },
  { section: "Workspace", id: "workspace", label: "Chat", icon: MessageSquare },
  { section: "Workspace", id: "tools", label: "Teaching tools", icon: Blocks },
  { section: "Prepare", id: "create", label: "Create materials", icon: Sparkles },
  { section: "Prepare", id: "improve", label: "Improve content", icon: Wand2 },
  { section: "Prepare", id: "explain", label: "Explain concepts", icon: Lightbulb },
  { section: "Prepare", id: "review", label: "Review drafts", icon: CheckCircle2 },
  { section: "Course", id: "analyze", label: "Analyze results", icon: BarChart3 },
  { section: "Course", id: "insights", label: "Course insights", icon: TrendingUp },
  { section: "Course", id: "automate", label: "Automations", icon: Zap },
  { section: "Course", id: "assistant", label: "Ask about course", icon: MessageSquare },
  { section: "Course", id: "preferences", label: "Preferences", icon: Settings },
]

export const FACULTY_CORA_CAPABILITY_TABS = [
  "create",
  "improve",
  "analyze",
  "explain",
  "automate",
  "review",
  "assistant",
  "insights",
] as const

export function isFacultyCoraCapabilityTab(
  tab: FacultyCoraPlatformTab,
): tab is (typeof FACULTY_CORA_CAPABILITY_TABS)[number] {
  return (FACULTY_CORA_CAPABILITY_TABS as readonly string[]).includes(tab)
}
