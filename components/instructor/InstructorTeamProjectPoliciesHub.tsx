"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import { useState, useRef } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Users,
  Scale,
  Layers,
  Eye,
  RefreshCw,
  Save,
  Loader2,
  ArrowUpRight,
  UsersRound,
  Target,
  SlidersHorizontal,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
import { FacultyModuleSideMenu, facultyInnerMenuProps } from "./dashboard-v2/FacultyModuleSideMenu"
import { FacultyModuleSplitLayout } from "./dashboard-v2/FacultyModuleSplitLayout"
import { useInstructorDashboardV2 } from "./dashboard-v2/InstructorDashboardV2Context"
import { groupScope, groupQuery } from "@/lib/data/faculty-groups"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "@/lib/data/fetch-json"
import type { ProjectPolicy } from "@/lib/course-policy-settings"

const Canvas = dynamic(() => import("./GroupCanvas"), {
  ssr: false,
  loading: () => <ModuleListSkeleton rows={3} />,
})
const path = "instructor/courses/policies?view=teams"
const items = [
  { id: "teams", section: "Policies", label: "Team formation", icon: Users },
  { id: "grading", section: "Policies", label: "Project grading", icon: Scale },
  { id: "preview", section: "Review", label: "Student preview", icon: Eye },
  { id: "canvas", section: "Review", label: "eCourses", icon: Layers },
]
const links = [
  { label: "Manage groups", path: "management/groups", icon: UsersRound },
  { label: "Manage projects", path: "management/projects", icon: Target },
  { label: "Project settings", path: "administration/project-settings", icon: SlidersHorizontal },
]
type Data = { project_policy: ProjectPolicy; course_code: string }
const card = "rounded-2xl border border-[var(--border)] p-4 space-y-4"
const muted = "text-xs leading-relaxed text-[#475569] dark:text-[#cbd5e1]"
function draftOf(p: ProjectPolicy) {
  return {
    min_team_size: String(p.min_team_size),
    max_team_size: String(p.max_team_size),
    allow_self_form_groups: p.allow_self_form_groups,
    peer_review_required: p.peer_review_required,
    peer_review_weight_percent: String(p.peer_review_weight_percent),
    late_project_penalty_percent_per_day: String(p.late_project_penalty_percent_per_day),
  }
}
type Form = ReturnType<typeof draftOf>
type Field = keyof Form
function teamError(f: Form) {
  const min = Number(f.min_team_size),
    max = Number(f.max_team_size)
  if (!Number.isInteger(min) || min < 1 || min > 20)
    return "Minimum team size must be a whole number from 1 to 20."
  if (!Number.isInteger(max) || max < min || max > 30)
    return "Maximum team size must be a whole number from " + min + " to 30."
  return ""
}
function gradingError(f: Form) {
  if (
    [f.late_project_penalty_percent_per_day, f.peer_review_weight_percent].some(
      (v) => !v || !Number.isFinite(Number(v)) || Number(v) < 0 || Number(v) > 100,
    )
  )
    return "Enter percentages from 0 to 100 in Project grading."
  return ""
}
export function InstructorTeamProjectPoliciesHub() {
  const { courseScopeVersion, basePath } = useInstructorDashboardV2()
  const identity = JSON.stringify(groupScope())
  return <Workspace key={identity + courseScopeVersion} identity={identity} base={basePath} />
}
function Workspace({ identity, base }: { identity: string; base: string }) {
  const client = useQueryClient()
  const options = groupQuery<Data>(path, 60000)
  const result = useQuery(options)
  const [view, select] = useState("teams")
  const [draft, setDraft] = useState<{ original: Form; values: Form } | null>(null)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  if (!options.enabled) return <p className="p-5">Select a course to manage team policies.</p>
  if (result.isPending)
    return (
      <div className="p-4">
        <ModuleListSkeleton rows={4} />
      </div>
    )
  if (!result.data?.project_policy)
    return (
      <div className="p-5 space-y-3">
        <p role="alert">{result.error?.message || "Could not load the policy."}</p>
        <Button onClick={() => void result.refetch()}>Retry</Button>
      </div>
    )
  const original = draft?.original ?? draftOf(result.data.project_policy)
  const f = draft?.values ?? original
  const fields = Object.keys(f) as Field[]
  const changes = fields.filter((k) => f[k] !== original[k])
  const teamIssue = teamError(f)
  const issue = teamIssue || gradingError(f)
  const min = Number(f.min_team_size),
    max = Number(f.max_team_size)
  function edit(patch: Partial<Form>) {
    const values = { ...f, ...patch }
    if (
      !values.peer_review_required &&
      (!values.peer_review_weight_percent ||
        Number(values.peer_review_weight_percent) < 0 ||
        Number(values.peer_review_weight_percent) > 100)
    )
      values.peer_review_weight_percent = original.peer_review_weight_percent
    setDraft(fields.some((k) => values[k] !== original[k]) ? { original, values } : null)
    setError("")
    setSaved(false)
  }
  async function save() {
    if (!draft || lock.current || issue) return
    lock.current = true
    setBusy(true)
    setError("")
    try {
      if (JSON.stringify(groupScope()) !== identity) throw Error("Course changed. Reopen team policies.")
      const entries = (v: Form) =>
        Object.fromEntries(changes.map((k) => [k, typeof v[k] === "boolean" ? v[k] : Number(v[k])]))
      const patch = entries(f)
      const data = await readJson<Data>(
        await instructorApiFetch("/api/" + path, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ project_policy: patch, previous: entries(original) }),
        }),
      )
      if (!data.project_policy || changes.some((k) => data.project_policy[k] !== patch[k]))
        throw Error("Could not confirm the update. Refresh before retrying.")
      await client.cancelQueries({ queryKey: options.queryKey })
      client.setQueryData(options.queryKey, data)
      await client.invalidateQueries({ queryKey: ["faculty-policies"] })

      setDraft(null)
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save policies.")
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function field(
    key: Exclude<Field, "allow_self_form_groups" | "peer_review_required">,
    label: string,
    lower: number,
    upper: number,
    percent = false,
  ) {
    return (
      <label className="block min-w-0 space-y-2 font-medium">
        {label}
        <div className="relative">
          <Input
            type="number"
            aria-label={label}
            step={percent ? "any" : 1}
            min={lower}
            max={upper}
            required
            value={f[key]}
            onChange={(e) => edit({ [key]: e.target.value })}
            className="h-11 rounded-xl border-[var(--border)] bg-[var(--card)] pr-9 tabular-nums"
          />
          {percent && <span className="absolute right-3 top-3 pointer-events-none">%</span>}
        </div>
      </label>
    )
  }
  function toggle(key: "allow_self_form_groups" | "peer_review_required", label: string, hint: string) {
    return (
      <label className="flex items-center justify-between gap-4">
        <span>
          <strong className="block font-medium">{label}</strong>
          <span className={muted}>{hint}</span>
        </span>
        <Switch aria-label={label} checked={f[key]} disabled={busy} onCheckedChange={(v) => edit({ [key]: v })} />
      </label>
    )
  }
  const current = items.find((x) => x.id === view)!
  const range = min === max ? String(min) : min + "–" + max
  const weight = Number(f.peer_review_weight_percent)
  return (
    <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
      <FacultyModuleSplitLayout
        menuWidthClass="lg:w-48 xl:w-52"
        className="min-h-0 flex-1 lg:gap-4"
        menu={
          <FacultyModuleSideMenu
            {...facultyInnerMenuProps}
            mobileHorizontal
            moduleId="team-project-policies"
            title="Team policies"
            items={items}
            activeId={view}
            onSelect={select}
          />
        }
      >
        <section className="@container flex flex-col flex-1 min-w-0 min-h-0 overflow-y-auto gap-4 text-sm text-[var(--foreground)]">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-semibold">{current.label}</h1>
              <p className={muted}>
                {result.data.course_code} · {view === "canvas" ? "Compare group sizes" : "All sections"}
              </p>
            </div>
            {view !== "canvas" && (
              <Button
                variant="outline"
                aria-label="Refresh policy"
                disabled={!!draft || result.isFetching}
                title={draft ? "Save or discard your changes to refresh" : "Refresh policy"}
                onClick={() => {
                  setSaved(false)
                  void result.refetch()
                }}
              >
                <RefreshCw className={result.isFetching ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
            )}
          </header>
          <div
            key={view}
            data-lecture-pane=""
            className="min-h-32 flex-1 overflow-y-auto overscroll-contain space-y-4 pr-1 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1"
          >
            {result.isError && <p role="alert">Refresh failed. Showing the last loaded rules.</p>}
            {view === "teams" ? (
              <>
                <fieldset disabled={busy} className={card}>
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-[var(--cc-accent-soft)] text-[var(--cc-accent-dark)]">
                      <Users />
                    </span>
                    <div>
                      <h2 className="font-semibold">Team size</h2>
                      <p className={muted}>Limits for group projects</p>
                    </div>
                    <strong className="ml-auto shrink-0 whitespace-nowrap text-xl tabular-nums">
                      {teamIssue ? "—" : range}
                    </strong>
                  </div>
                  <div className="grid @min-[24rem]:grid-cols-2 gap-3">
                    {field("min_team_size", "Minimum members", 1, 20)}
                    {field("max_team_size", "Maximum members", min || 1, 30)}
                  </div>
                  <div className="border-t border-[var(--border)] pt-4">
                    {toggle(
                      "allow_self_form_groups",
                      "Student-created teams",
                      "Let students create and join their own groups.",
                    )}
                  </div>
                </fieldset>
                <div className="space-y-2">
                  <h2 className="font-semibold">Related tools</h2>
                  <div className="grid @min-[38rem]:grid-cols-3 gap-2">
                    {links.map((x) => (
                      <Link
                        key={x.path}
                        href={base + "/" + x.path}
                        prefetch={false}
                        className="flex items-center gap-2 rounded-xl border border-[var(--border)] p-3 font-medium hover:bg-[var(--cc-accent-soft)]"
                      >
                        <x.icon className="size-4 text-[var(--cc-accent-dark)]" />
                        {x.label}
                        <ArrowUpRight className="size-4 ml-auto" />
                      </Link>
                    ))}
                  </div>
                </div>
              </>
            ) : view === "grading" ? (
              <fieldset disabled={busy} className="space-y-4 min-w-0">
                <div className={card}>
                  {toggle(
                    "peer_review_required",
                    "Require peer review",
                    "Include teammate evaluations in the published course policy.",
                  )}
                  {f.peer_review_required && (
                    <>
                      {field("peer_review_weight_percent", "Peer review weight", 0, 100, true)}
                      {!issue && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap justify-between text-xs">
                            <span>Peer review {weight}%</span>
                            <span>Other grading {Number((100 - weight).toFixed(6))}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--muted)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--cc-accent)] transition-all"
                              style={{ width: weight + "%" }}
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  <p className={muted}>Set the actual grading mix in each project rubric.</p>
                </div>
                <div className={card}>
                  {field("late_project_penalty_percent_per_day", "Daily late penalty", 0, 100, true)}
                  <p className={muted}>
                    Default for new projects. Existing assignments keep their own late rules.
                  </p>
                </div>
              </fieldset>
            ) : view === "preview" ? (
              <div className={card}>
                <h2 className="font-semibold">{draft ? "Draft preview" : "Published policy"}</h2>
                {issue ? (
                  <p>Fix the highlighted policy before previewing.</p>
                ) : (
                  <dl className="divide-y divide-[var(--border)]">
                    {[
                      ["Team size", range + (max === 1 ? " member" : " members")],
                      ["Group formation", f.allow_self_form_groups ? "Student choice" : "Instructor assigned"],
                      ["Peer review", f.peer_review_required ? "Required · " + weight + "%" : "Not required"],
                      [
                        "Late penalty",
                        Number(f.late_project_penalty_percent_per_day)
                          ? f.late_project_penalty_percent_per_day + "% per day"
                          : "None",
                      ],
                    ].map(([label, value]) => (
                      <div className="flex flex-wrap justify-between gap-2 py-3" key={label}>
                        <dt>{label}</dt>
                        <dd className="font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            ) : (
              <>
                <Canvas limits={teamIssue ? undefined : { min, max }} />
                <Link
                  prefetch={false}
                  className="inline-flex items-center gap-2 underline underline-offset-4"
                  href={base + "/settings?section=ecourses"}
                >
                  Manage Canvas connection
                  <ArrowUpRight size={14} />
                </Link>
              </>
            )}
          </div>
          {(issue || error) && (
            <p role="alert" className="text-red-700 dark:text-red-300">
              {issue || error}
            </p>
          )}
          <footer className="flex justify-end items-center flex-wrap gap-2 pt-3 border-t border-[var(--border)]">
            <span role="status" className={muted + " mr-auto basis-full @[370px]:basis-auto"}>
              {draft
                ? changes.length + " unsaved " + (changes.length === 1 ? "change" : "changes")
                : saved
                  ? "Policy saved"
                  : "No pending changes"}
            </span>
            {draft && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDraft(null)
                  setError("")
                }}
              >
                Discard
              </Button>
            )}
            <Button disabled={busy || !!issue || !draft} onClick={() => void save()}>
              {busy ? <Loader2 className="animate-spin" /> : <Save />}Save policy
            </Button>
          </footer>
        </section>
      </FacultyModuleSplitLayout>
    </div>
  )
}
