"use client"

import { useState, useEffect, Suspense } from "react"
import {
  User,
  Shield,
  Save,
  Eye,
  EyeOff,
  Loader2,
  Globe,
  ClipboardCheck,
  Clock3,
  NotebookPen,
  GraduationCap,
  Megaphone,
  MessagesSquare,
} from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { studentSettingsOptions } from "@/lib/data/resources/student-settings"
import { useSearchParams } from "next/navigation"
import dynamic from "next/dynamic"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/components/ui/use-toast"
import { useUserTimezoneOptional } from "@/components/providers/user-timezone-provider"
import { cn } from "@/lib/utils"
import { getStudentModuleTheme } from "@/lib/student-module-themes"
import { portalOutlineButtonClass } from "@/lib/portal-module-themes"
import { patchStudentSessionPasswordChanged, resolveStudentDatabaseId, studentApiFetch } from "@/lib/auth"

import { PORTAL_CTA } from "@/lib/appearance/portal-nav-classes"
import {
  ANOTHER_ETHNICITY,
  ANOTHER_GENDER,
  DEMOGRAPHIC_DISCLOSURE,
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
} from "@/lib/course-evaluation-survey"
import { Checkbox } from "@/components/ui/checkbox"

const settingsTheme = getStudentModuleTheme("settings")

const NOTIFICATION_KEYS = [
  { key: "quiz_reminders", label: "Quiz reminders", desc: "Before quizzes are due" },
  { key: "deadline_alerts", label: "Deadline alerts", desc: "Assignments and exams" },
  { key: "homework_alerts", label: "Homework alerts", desc: "New homework posted" },
  { key: "exam_alerts", label: "Exam alerts", desc: "Mid-terms and finals" },
  { key: "announcements", label: "Announcements", desc: "Course announcements" },
  { key: "forum_replies", label: "Forum replies", desc: "When someone replies" },
] as const

const preferencesKey = () => "cc_notification_prefs:" + resolveStudentDatabaseId()

const tones = [
  "text-violet-600 dark:text-violet-300",
  "text-amber-700 dark:text-amber-300",
  "text-sky-700 dark:text-sky-300",
  "text-teal-700 dark:text-teal-300",
  "text-orange-700 dark:text-orange-300",
  "text-fuchsia-700 dark:text-fuchsia-300",
]
const action = cn("h-11 rounded-xl px-5 text-white", settingsTheme.page.cta)

function LoadingPanel() {
  return (
    <div
      role="status"
      aria-label="Loading settings"
      className="h-40 rounded-2xl bg-[var(--muted)] motion-safe:animate-pulse"
    />
  )
}
const MfaSecurityStatusCard = dynamic(
  () => import("@/components/auth/MfaSecurityStatusCard").then((m) => m.MfaSecurityStatusCard),
  { loading: LoadingPanel },
)
const CalendarFeedSettingsCard = dynamic(
  () => import("@/components/calendar/CalendarFeedSettingsCard").then((m) => m.CalendarFeedSettingsCard),
  { loading: LoadingPanel },
)

function Heading({ title, detail }: { title: string; detail: string }) {
  return (
    <header>
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-[var(--cc-text-muted)]">{detail}</p>
    </header>
  )
}

export default function DashboardV2SettingsPage() {
  return (
    <Suspense fallback={<LoadingPanel />}>
      <SettingsContent />
    </Suspense>
  )
}
function SettingsContent() {
  const { toast } = useToast()
  const deviceTz = useUserTimezoneOptional()?.timezone
  const queryClient = useQueryClient()
  const panel = useSearchParams().get("panel")
  const [account, setAccount] = useState<string | null>(null)
  useEffect(() => {
    setAccount(resolveStudentDatabaseId())
  }, [])
  useEffect(() => {
    if (panel !== "security") {
      setShowPassword(false)
      setPassword({ current: "", new: "", confirm: "" })
      setPasswordError(null)
    }
  }, [panel])
  const [savedName, setSavedName] = useState("")
  const [savedPrefs, setSavedPrefs] = useState<Record<string, boolean>>({})

  const [profileAttempt, setProfileAttempt] = useState(0)
  const [profileUnavailable, setProfileUnavailable] = useState(false)
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileSaving, setProfileSaving] = useState(false)
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [studentIdCode, setStudentIdCode] = useState("")
  const [gender, setGender] = useState("")
  const [genderDetail, setGenderDetail] = useState("")
  const [ethnicity, setEthnicity] = useState("")
  const [ethnicityDetail, setEthnicityDetail] = useState("")
  const [demographicsConsent, setDemographicsConsent] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const [passwordSaving, setPasswordSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [password, setPassword] = useState({ current: "", new: "", confirm: "" })
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const [notifPrefs, setNotifPrefs] = useState<Record<string, boolean>>({})
  const [notifSaving, setNotifSaving] = useState(false)

  const profileVisible = !["security", "notifications", "calendar"].includes(panel ?? "")
  useEffect(() => {
    if (!profileVisible || !profileLoading) return
    const dbId = resolveStudentDatabaseId()
    if (!dbId) {
      setProfileLoading(false)
      setProfileUnavailable(true)
      setProfileError("Student session unavailable. Please sign in again.")
      return
    }
    setProfileUnavailable(false)
    setProfileLoading(true)
    setProfileError(null)
    let active = true
    void queryClient.fetchQuery(studentSettingsOptions(dbId))
        .then((s) => {
          if (!active) return
            setSavedName(s.full_name || "")
            setFullName(s.full_name || "")
            setEmail(s.email || "")
            setStudentIdCode(s.student_id || "")
            setGender(s.gender || "")
            setGenderDetail(s.gender_detail || "")
            setEthnicity(s.ethnicity || "")
            setEthnicityDetail(s.ethnicity_detail || "")
        })
        .catch(() => {
          if (active) setProfileUnavailable(true)
        })
        .finally(() => {
          if (active) setProfileLoading(false)
        })
    return () => { active = false }
  }, [profileAttempt, profileVisible, profileLoading, queryClient])

  useEffect(() => {
    try {
      const stored = localStorage.getItem(preferencesKey())
      const parsed = stored ? JSON.parse(stored) : {}
      const defaults: Record<string, boolean> = {}
      NOTIFICATION_KEYS.forEach(({ key }) => {
        defaults[key] = parsed[key] ?? true
      })
      setSavedPrefs(defaults)
      setNotifPrefs(defaults)
    } catch {
      const defaults = Object.fromEntries(NOTIFICATION_KEYS.map(({ key }) => [key, true]))
      setSavedPrefs(defaults)
      setNotifPrefs(defaults)
    }
  }, [])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    const dbId = resolveStudentDatabaseId()
    if (!dbId || dbId !== account) {
      toast({ title: "Session changed. Reload settings.", variant: "destructive" })
      return
    }
    if (fullName.trim().length < 2) {
      setProfileError("Enter at least two characters for your name.")
      return
    }
    if (!demographicsConsent) {
      setProfileError("Agree to the demographic disclosure before saving.")
      return
    }
    setProfileError(null)
    setProfileSaving(true)
    try {
      const res = await studentApiFetch("/api/student/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: parseInt(dbId),
          fullName: fullName.trim(),
          email: email.trim() || null,
          studentIdCode: studentIdCode.trim() || undefined,
          gender,
          genderDetail,
          ethnicity,
          ethnicityDetail,
          demographicsConsent: true,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to update")
      queryClient.removeQueries({queryKey: ["student-settings", dbId]})
      setDemographicsConsent(false)
      setSavedName(fullName.trim())
      try {
        const session = JSON.parse(localStorage.getItem("studentSession") || "null")
        if (session && String(session.databaseId) === dbId) {
          localStorage.setItem("studentSession", JSON.stringify({ ...session, name: fullName.trim() }))
          sessionStorage.setItem("studentName", fullName.trim())
        }
      } catch {
        /* profile already saved on server */
      }
      toast({
        title: "Profile updated",
        description: "Your changes have been saved successfully.",
        variant: "success",
      })
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to save")
      toast({ title: "Error", description: "Could not update profile", variant: "destructive" })
    } finally {
      setProfileSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError(null)
    if (password.new.length < 8) {
      setPasswordError("Password must be at least 8 characters")
      return
    }
    if (password.new !== password.confirm) {
      setPasswordError("Passwords do not match")
      return
    }
    if (!/\d/.test(password.new) || !/[!@#$%^&*(),.?":{}|<>]/.test(password.new)) {
      setPasswordError("Include a number and a special character such as !, @ or #.")
      return
    }
    const dbId = resolveStudentDatabaseId()
    if (!dbId || dbId !== account) {
      toast({ title: "Session changed. Reload settings.", variant: "destructive" })
      return
    }
    setPasswordSaving(true)
    try {
      const res = await studentApiFetch("/api/student/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: parseInt(dbId),
          currentPassword: password.current,
          newPassword: password.new,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to change password")
      patchStudentSessionPasswordChanged()
      setShowPassword(false)
      setPassword({ current: "", new: "", confirm: "" })
      toast({ title: "Success", description: "Password changed successfully" })
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to change password")
      toast({ title: "Error", description: "Could not change password", variant: "destructive" })
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleSaveNotifs = () => {
    setNotifSaving(true)
    try {
      if (!account || resolveStudentDatabaseId() !== account) throw new Error()
      localStorage.setItem(preferencesKey(), JSON.stringify(notifPrefs))
      setSavedPrefs(notifPrefs)
      toast({
        title: "Preferences saved",
        description: "Your preferences were saved for this account on this device.",
        variant: "success",
      })
    } catch {
      toast({ title: "Preferences could not be saved in this browser", variant: "destructive" })
    } finally {
      setNotifSaving(false)
    }
  }

  const setNotif = (key: string, value: boolean) => {
    setNotifPrefs((p) => ({ ...p, [key]: value }))
  }

  const count = NOTIFICATION_KEYS.filter(({ key }) => notifPrefs[key]).length

  if (panel === "security")
    return (
      <>
        <Heading title="Sign-in & security" detail="Manage your password and authenticator." />
        <form
          onSubmit={handleChangePassword}
          className="space-y-4 rounded-2xl border border-[var(--border)] p-4 sm:p-5"
        >
          <h2 className="font-semibold">Change password</h2>
          {(["current", "new", "confirm"] as const).map((key, i) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={key}>{["Current password", "New password", "Confirm new password"][i]}</Label>
              <Input
                id={key}
                required
                autoComplete={key === "current" ? "current-password" : "new-password"}
                type={showPassword ? "text" : "password"}
                value={password[key]}
                className="h-11 rounded-xl"
                onChange={(event) => {
                  setPassword({ ...password, [key]: event.target.value })
                  setPasswordError(null)
                }}
              />
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-[var(--cc-text-muted)]">
              Use 8+ characters, a number and a symbol such as !, @ or #.
            </span>
            <button
              className="inline-flex min-h-11 items-center gap-2 font-medium"
              type="button"
              aria-pressed={showPassword}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {showPassword ? "Hide passwords" : "Show passwords"}
            </button>
          </div>
          {passwordError && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {passwordError}
            </p>
          )}
          <Button
            disabled={passwordSaving || !password.current || !password.new || !password.confirm}
            className={action}
          >
            <Shield className="size-4" />
            {passwordSaving ? "Updating…" : "Update password"}
          </Button>
        </form>
        {account && <MfaSecurityStatusCard userType="student" userId={account} issuer="CourseCollab" />}
      </>
    )

  if (panel === "notifications")
    return (
      <>
        <Heading title="Notifications" detail="These preferences are stored for your account in this browser." />
        <div className="overflow-hidden rounded-2xl border border-[var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--muted)] px-4 py-3">
            <h2 className="font-semibold">Course alerts</h2>
            <span className="text-sm tabular-nums">
              {count} of {NOTIFICATION_KEYS.length} on
            </span>
          </div>
          <div className="divide-y divide-[var(--border)] px-4">
            {NOTIFICATION_KEYS.map(({ key, label, desc }, i) => {
              const Icon = [ClipboardCheck, Clock3, NotebookPen, GraduationCap, Megaphone, MessagesSquare][i]
              return (
                <label key={key} className="flex cursor-pointer items-center gap-3 py-4">
                  <span
                    className={cn("grid size-10 shrink-0 place-items-center rounded-xl bg-current/10", tones[i])}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-medium">
                    {label}
                    <span className="mt-0.5 block text-xs font-normal text-[var(--cc-text-muted)]">{desc}</span>
                  </span>
                  <Switch
                    aria-label={label}
                    checked={notifPrefs[key] ?? true}
                    onCheckedChange={(v) => setNotif(key, v)}
                    className="data-[state=checked]:bg-[var(--cc-accent)]"
                  />
                </label>
              )
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-xl"
            onClick={() => setNotifPrefs(savedPrefs)}
          >
            Discard changes
          </Button>
          <Button
            disabled={
              !account || notifSaving || NOTIFICATION_KEYS.every(({ key }) => savedPrefs[key] === notifPrefs[key])
            }
            className={action}
            onClick={handleSaveNotifs}
          >
            <Save className="size-4" />
            Save preferences
          </Button>
        </div>
      </>
    )

  if (panel === "calendar")
    return (
      <>
        <Heading title="Calendar & time" detail="Check your time zone and manage calendar subscriptions." />
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] p-4">
          <span className="grid size-11 place-items-center rounded-xl bg-teal-500/10 text-teal-700 dark:text-teal-300">
            <Globe />
          </span>
          <div>
            <h2 className="text-sm text-[var(--cc-text-muted)]">Device time zone</h2>
            <p className="font-semibold">{deviceTz ?? "Detecting…"}</p>
          </div>
        </div>
        <CalendarFeedSettingsCard
          portal="student"
          description="Subscribe with Google, Outlook or Apple Calendar to keep class times up to date."
          switchClass="data-[state=checked]:bg-[var(--cc-accent)]"
          ctaClass={PORTAL_CTA}
          quietClass={portalOutlineButtonClass(settingsTheme)}
        />
      </>
    )

  return (
    <>
      <header className="relative isolate flex min-w-0 items-center gap-4 overflow-hidden rounded-2xl bg-[#191b38] p-4 text-white sm:p-6">
        <svg
          aria-hidden
          viewBox="0 0 264 156"
          className="pointer-events-none absolute -right-8 -z-10 hidden h-full text-indigo-300/30 @[480px]/prefs:block"
        >
          {[40, 56, 72, 88, 104, 120].map((r) => (
            <circle key={r} cx="155" cy="90" r={r} fill="none" stroke="currentColor" />
          ))}
          <circle cx="99" cy="90" r="6" fill="#5eead4" />
          <circle cx="155" cy="18" r="5" fill="#b9aaff" />
        </svg>
        <span
          aria-hidden
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-indigo-400/20 text-lg font-semibold text-indigo-100 ring-1 ring-white/20 sm:size-16"
        >
          {savedName ? (
            savedName
              .split(/\s+/)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")
              .toUpperCase()
          ) : (
            <User />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-teal-200">Student profile</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{savedName || "Your account"}</h1>
        </div>
      </header>
      {profileLoading ? (
        <div role="status" aria-label="Loading profile" className="space-y-4 motion-safe:animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 rounded-xl bg-[var(--muted)]" />
          ))}
        </div>
      ) : profileUnavailable ? (
        <p role="alert" className="text-sm">
          Profile unavailable.{" "}
          <button
            className="min-h-11 underline"
            onClick={() => {
              setProfileLoading(true)
              setProfileAttempt((n) => n + 1)
            }}
          >
            Retry
          </button>
        </p>
      ) : (
        <form onSubmit={handleSaveProfile} className="space-y-5">
          <fieldset
            disabled={profileSaving}
            className="grid min-w-0 gap-4 rounded-2xl border border-[var(--border)] p-4 sm:p-5 @[530px]/prefs:grid-cols-2 [&>div]:min-w-0"
          >
            <h2 className="col-span-full font-semibold">Personal details</h2>
            <div className="col-span-full space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="studentIdCode">Student ID</Label>
              <Input
                id="studentIdCode"
                maxLength={50}
                value={studentIdCode}
                onChange={(e) => setStudentIdCode(e.target.value)}
                placeholder="Your student ID"
                className="h-11 rounded-xl"
              />
            </div>
          </fieldset>
          <fieldset
            disabled={profileSaving}
            className="grid min-w-0 gap-4 rounded-2xl border border-[var(--border)] p-4 sm:p-5 @[530px]/prefs:grid-cols-2 [&>div]:min-w-0"
          >
            <h2 className="col-span-full font-semibold">Demographic information</h2>
            <div className="space-y-2">
              <Label htmlFor="gender">Gender</Label>
              <select
                id="gender"
                required
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="h-11 min-w-0 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              >
                <option value="">Select gender</option>
                {GENDER_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            {gender === ANOTHER_GENDER ? (
              <div className="space-y-2">
                <Label htmlFor="genderDetail">Describe your gender</Label>
                <Input
                  id="genderDetail"
                  required
                  value={genderDetail}
                  onChange={(e) => setGenderDetail(e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="ethnicity">Ethnicity</Label>
              <select
                id="ethnicity"
                required
                value={ethnicity}
                onChange={(e) => setEthnicity(e.target.value)}
                className="h-11 min-w-0 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              >
                <option value="">Select ethnicity</option>
                {ETHNICITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            {ethnicity === ANOTHER_ETHNICITY ? (
              <div className="space-y-2">
                <Label htmlFor="ethnicityDetail">Describe your ethnicity</Label>
                <Input
                  id="ethnicityDetail"
                  required
                  value={ethnicityDetail}
                  onChange={(e) => setEthnicityDetail(e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>
            ) : null}
            <label
              htmlFor="demographics-consent"
              className="col-span-full flex items-start gap-3 rounded-lg bg-[var(--muted)] p-3 text-xs leading-relaxed"
            >
              <Checkbox
                id="demographics-consent"
                checked={demographicsConsent}
                onCheckedChange={(checked) => setDemographicsConsent(checked === true)}
                className="mt-0.5"
              />
              <span>{DEMOGRAPHIC_DISCLOSURE}</span>
            </label>
          </fieldset>
          {profileError ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {profileError}
            </p>
          ) : null}
          <Button type="submit" disabled={profileSaving} className={action}>
            {profileSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}
            Save profile
          </Button>
        </form>
      )}
    </>
  )
}
