"use client"
import dynamic from "next/dynamic"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { accountQuery } from "@/lib/data/faculty-account"
import { readJson } from "@/lib/data/fetch-json"
import { EmbedModuleCard } from "@/components/student/dashboard-v2/embed-module-ui"
import { PageEnter } from "@/components/student/dashboard-v2/light-motion"
import { dashboardV2ModuleShellClass } from "@/lib/dashboard-v2-layout"

import { useCallback, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Bell,
  HelpCircle,
  History,
  Key,
  Link2,
  Shield,
  Loader2,
  Palette,
  RefreshCw,
  Save,
  User,
  UserCircle,
  Calendar,
  Mail,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"

import { FacultyModuleSplitLayout } from "@/components/instructor/dashboard-v2/FacultyModuleSplitLayout"
import {
  FacultyModuleSideMenu,
  facultyInnerMenuProps,
} from "@/components/instructor/dashboard-v2/FacultyModuleSideMenu"
import { InstructorPolicySurfaceCard } from "@/components/instructor/InstructorPolicySurfaceCard"
import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { facultyModuleSpinnerClass } from "@/lib/faculty-module-themes"
import { CC_FIELD } from "@/lib/appearance/ui-primitives"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { cn } from "@/lib/utils"

import { readFacultySession } from "@/lib/faculty-auth-flow"

import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { logoutFaculty } from "@/lib/faculty-auth-flow"

function SettingsLoading() {
  return (
    <div
      role="status"
      className="h-32 motion-safe:animate-pulse rounded-xl bg-[var(--muted)]"
      aria-label="Loading settings"
    />
  )
}
const EcoursesConnectPanel = dynamic(
  () => import("@/components/canvas/EcoursesConnectPanel").then((m) => m.EcoursesConnectPanel),
  {
    loading: SettingsLoading,
  },
)
const AppearanceSettingsPanel = dynamic(
  () => import("@/components/appearance/AppearanceSettingsPanel").then((m) => m.AppearanceSettingsPanel),
  {
    loading: SettingsLoading,
  },
)
const PrivacySecurityPanel = dynamic(
  () => import("@/components/compliance/PrivacySecurityPanel").then((m) => m.PrivacySecurityPanel),
  {
    loading: SettingsLoading,
  },
)
const MfaSecurityStatusCard = dynamic(
  () => import("@/components/auth/MfaSecurityStatusCard").then((m) => m.MfaSecurityStatusCard),
  {
    loading: SettingsLoading,
  },
)
const CoraUsageHistory = dynamic(
  () => import("@/components/cora/CoraUsageHistory").then((m) => m.CoraUsageHistory),
  {
    loading: SettingsLoading,
  },
)
export type FacultySettingsSection =
  "account" | "security" | "appearance" | "preferences" | "privacy" | "ecourses" | "help" | "cora-usage"

const SECTIONS: { id: FacultySettingsSection; label: string; icon: typeof User }[] = [
  { id: "account", label: "Account", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "preferences", label: "Preferences", icon: Bell },
  { id: "security", label: "Sign-in security", icon: Key },
  { id: "privacy", label: "Privacy & legal", icon: Shield },
  { id: "ecourses", label: "eCourses", icon: Link2 },
  { id: "cora-usage", label: "Cora history", icon: History },
  { id: "help", label: "Help", icon: HelpCircle },
]

const FIELD = cn("h-10 rounded-lg border shadow-none", CC_FIELD.base, CC_FIELD.focus)

interface InstructorProfile {
  id: number
  username: string
  email: string
  name: string
  created_at: string
  last_login: string | null
}

interface SettingsData {
  preferences: {
    theme: "light" | "dark" | "system"
    notifications: boolean
    email_notifications: boolean
    auto_save: boolean
  }
  security: {
    two_factor_enabled: boolean
    session_timeout: number
    password_change_required: boolean
  }
}

function PolicyBlock({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-4 border-t border-[var(--border)] pt-5 first:border-t-0 first:pt-0">
      <div>
        <h4 className={cn("text-sm font-semibold", PORTAL_TEXT)}>{title}</h4>
        {description ? <p className={cn("mt-1 text-sm", PORTAL_TEXT_MUTED)}>{description}</p> : null}
      </div>
      {children}
    </div>
  )
}

function ToggleRow({
  label,
  hint,
  checked,
  onCheckedChange,
  switchClass,
  disabled,
}: {
  label: string
  hint?: string
  checked: boolean
  onCheckedChange: (v: boolean) => void
  switchClass?: string
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-[var(--sidebar-accent)]/12 px-3.5 py-3">
      <div className="min-w-0">
        <p className={cn("text-sm font-medium", PORTAL_TEXT)}>{label}</p>
        {hint ? <p className={cn("mt-0.5 text-xs leading-relaxed", PORTAL_TEXT_MUTED)}>{hint}</p> : null}
      </div>
      <Switch
        aria-label={label}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className={cn("shrink-0", switchClass)}
      />
    </div>
  )
}

function parseSection(value: string | null): FacultySettingsSection {
  if (
    value === "security" ||
    value === "appearance" ||
    value === "preferences" ||
    value === "privacy" ||
    value === "ecourses" ||
    value === "help" ||
    value === "cora-usage"
  ) {
    return value
  }
  return "account"
}

export function FacultySettingsHub({ initialSection }: { initialSection?: FacultySettingsSection }) {
  return <SettingsBody key={buildInstructorApiHeaders()["x-instructor-id"]} initialSection={initialSection} />
}
function SettingsBody({ initialSection }: { initialSection?: FacultySettingsSection }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const chrome = facultyEmbedChrome("settings")
  const spinner = facultyModuleSpinnerClass("settings")
  const switchClass = chrome.switchChecked

  const section = initialSection ?? parseSection(searchParams.get("section"))

  const setSection = useCallback(
    (id: FacultySettingsSection) => {
      const base = `${FACULTY_DASHBOARD_BASE}/settings`
      const href = id === "account" ? base : base + "?section=" + id
      if (initialSection) router.replace(href, { scroll: false })
      else window.history.replaceState(null, "", href)
    },
    [router, initialSection],
  )

  const client = useQueryClient()
  const id = buildInstructorApiHeaders()["x-instructor-id"] || null
  const profileOptions = accountQuery<{ instructor: InstructorProfile }>("profile", id, section === "account")
  const prefsOptions = accountQuery<{ settings: SettingsData }>("settings", id, section === "preferences")
  const account = useQuery(profileOptions)
  const preferences = useQuery(prefsOptions)
  const profile = account.data?.instructor
  const profileLoading = account.isLoading
  const prefsLoading = preferences.isLoading
  const [profileSaving, setProfileSaving] = useState(false)
  const [prefsSaving, setPrefsSaving] = useState(false)
  const [draft, setProfileForm] = useState<Pick<InstructorProfile, "name" | "email" | "username"> | null>(null)
  const profileForm = draft ?? {
    name: profile?.name ?? "",
    email: profile?.email ?? "",
    username: profile?.username ?? "",
  }
  const [edits, setSettings] = useState<SettingsData | null>(null)
  const settings = edits ?? preferences.data?.settings
  const profileDirty =
    !!draft && !!profile && (["name", "email", "username"] as const).some((k) => draft[k].trim() !== profile[k])
  const preferencesDirty =
    !!edits &&
    (["notifications", "email_notifications", "auto_save"] as const).some(
      (k) => edits.preferences[k] !== preferences.data?.settings.preferences[k],
    )
  const updateSettings = (key: "preferences", updates: Partial<SettingsData["preferences"]>) => {
    if (settings) setSettings({ ...settings, [key]: { ...settings[key], ...updates } })
  }
  async function saveProfile() {
    if (!id || !profile || !draft || !profileDirty || profileSaving) return
    setProfileSaving(true)
    try {
      const data = await readJson<{ instructor: InstructorProfile }>(
        await instructorApiFetch("/api/instructor/profile?instructorId=" + id, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        }),
      )
      if (String(data.instructor?.id) !== id) throw Error("Profile update could not be confirmed.")
      client.setQueryData(profileOptions.queryKey, data)
      const session = readFacultySession()
      if (session && String(session.id) === id) {
        const { name, email, username } = data.instructor
        try {
          localStorage.setItem("instructorSession", JSON.stringify({ ...session, name, email, username }))
        } catch {
          /* the API remains authoritative */
        }
      }
      setProfileForm(null)
      toast({ title: "Profile updated", variant: "success" })
    } catch (error) {
      toast({
        title: "Profile could not be saved",
        description: error instanceof Error ? error.message : "Try again",
        variant: "destructive",
      })
    } finally {
      setProfileSaving(false)
    }
  }
  async function savePreferences() {
    if (!id || !edits || prefsSaving) return
    setPrefsSaving(true)
    try {
      const data = await readJson<{ settings: SettingsData }>(
        await instructorApiFetch("/api/instructor/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ instructorId: id, settings: { preferences: edits.preferences } }),
        }),
      )
      if (!data.settings?.preferences) throw Error("Preferences missing")
      client.setQueryData(prefsOptions.queryKey, { settings: edits })
      setSettings(null)
      toast({ title: "Preferences saved", variant: "success" })
    } catch {
      toast({ title: "Could not save preferences", variant: "destructive" })
    } finally {
      setPrefsSaving(false)
    }
  }
  const accountPanel = (
    <InstructorPolicySurfaceCard className="w-full" title="Account">
      {profileLoading ? (
        <div className={cn("flex items-center gap-2 py-8", PORTAL_TEXT_MUTED)}>
          <Loader2 className={cn("h-4 w-4 animate-spin", spinner)} />
          Loading profile…
        </div>
      ) : !profile ? (
        <div role="alert" className="space-y-3">
          <p>Profile unavailable.</p>
          <Button variant="outline" onClick={() => void account.refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            void saveProfile()
          }}
        >
          <div className="flex items-center gap-3 rounded-2xl bg-[var(--cc-accent-soft)] p-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--cc-accent)] font-semibold text-white">
              {(profile.name || profile.username)
                .split(/\s+/)
                .slice(0, 2)
                .map((word) => word[0])
                .join("")
                .toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{profile.name}</p>
              <p className="truncate text-sm text-[var(--cc-text-muted)]">{profile.email}</p>
            </div>
          </div>
          <PolicyBlock title="Profile">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fac-name" className={cn("text-xs font-medium", PORTAL_TEXT_MUTED)}>
                  Full name
                </Label>
                <Input
                  required
                  maxLength={255}
                  disabled={profileSaving}
                  id="fac-name"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className={FIELD}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fac-email" className={cn("text-xs font-medium", PORTAL_TEXT_MUTED)}>
                  Email
                </Label>
                <Input
                  required
                  maxLength={255}
                  disabled={profileSaving}
                  id="fac-email"
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className={FIELD}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fac-username" className={cn("text-xs font-medium", PORTAL_TEXT_MUTED)}>
                  Username
                </Label>
                <Input
                  required
                  maxLength={255}
                  disabled={profileSaving}
                  id="fac-username"
                  value={profileForm.username}
                  onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                  className={FIELD}
                />
              </div>
            </div>
          </PolicyBlock>

          <PolicyBlock title="Account details">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[var(--sidebar-accent)]/12 px-3.5 py-3">
                <p className={cn("flex items-center gap-2 text-xs font-medium", PORTAL_TEXT_MUTED)}>
                  <Calendar className="h-3.5 w-3.5" /> Member since
                </p>
                <p className={cn("mt-1 text-sm font-medium", PORTAL_TEXT)}>
                  {profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--sidebar-accent)]/12 px-3.5 py-3">
                <p className={cn("flex items-center gap-2 text-xs font-medium", PORTAL_TEXT_MUTED)}>
                  <UserCircle className="h-3.5 w-3.5" /> Last login
                </p>
                <p className={cn("mt-1 text-sm font-medium", PORTAL_TEXT)}>
                  {profile?.last_login ? new Date(profile.last_login).toLocaleDateString() : "Never"}
                </p>
              </div>
            </div>
          </PolicyBlock>
          <div className="flex justify-end border-t border-[var(--border)] pt-4">
            <Button
              type="submit"
              size="sm"
              disabled={profileSaving || !profileDirty}
              className={cn("h-9 gap-2 rounded-lg", chrome.cta)}
            >
              {profileSaving ? (
                <Loader2 className={cn("h-4 w-4 animate-spin", spinner)} />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save profile
            </Button>
          </div>
        </form>
      )}
    </InstructorPolicySurfaceCard>
  )

  const appearancePanel = (
    <InstructorPolicySurfaceCard
      className="w-full"
      title="Appearance & themes"
      description="Choose a theme and display mode."
    >
      <AppearanceSettingsPanel />
    </InstructorPolicySurfaceCard>
  )

  const preferencesPanel = (
    <InstructorPolicySurfaceCard
      className="w-full"
      title="Preferences"
      description="Choose your notification and draft preferences."
    >
      {prefsLoading ? (
        <div className={cn("flex items-center gap-2 py-8", PORTAL_TEXT_MUTED)}>
          <Loader2 className={cn("h-4 w-4 animate-spin", spinner)} />
          Loading preferences…
        </div>
      ) : !settings ? (
        <div className="space-y-3">
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Unable to load preferences.</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg"
            onClick={() => void preferences.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : (
        <>
          <PolicyBlock title="Notifications and drafts">
            <ToggleRow
              label="In-app notifications"
              hint="Course activity alerts"
              checked={settings.preferences.notifications}
              onCheckedChange={(v) => updateSettings("preferences", { notifications: v })}
              disabled={prefsSaving}
              switchClass={switchClass}
            />
            <ToggleRow
              label="Email notifications"
              hint="Receive updates via email"
              checked={settings.preferences.email_notifications}
              onCheckedChange={(v) => updateSettings("preferences", { email_notifications: v })}
              disabled={prefsSaving}
              switchClass={switchClass}
            />
            <ToggleRow
              label="Auto-save"
              hint="Automatically save draft changes"
              checked={settings.preferences.auto_save}
              onCheckedChange={(v) => updateSettings("preferences", { auto_save: v })}
              disabled={prefsSaving}
              switchClass={switchClass}
            />
          </PolicyBlock>

          <div className="flex justify-end border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              size="sm"
              disabled={prefsSaving || !preferencesDirty}
              className={cn("h-9 gap-2 rounded-lg", chrome.cta)}
              onClick={() => void savePreferences()}
            >
              {prefsSaving ? (
                <RefreshCw className={cn("h-4 w-4 animate-spin", spinner)} />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save preferences
            </Button>
          </div>
        </>
      )}
    </InstructorPolicySurfaceCard>
  )

  const helpPanel = (
    <InstructorPolicySurfaceCard
      className="w-full"
      title="Help & support"
      description="Documentation and support for the faculty dashboard."
    >
      <PolicyBlock title="Help center">
        <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
          Browse guides, FAQs, and contact options in the learning center help hub.
        </p>
        <Button asChild size="sm" className={cn("mt-2 h-9 gap-2 rounded-lg", chrome.cta)}>
          <Link href={`${FACULTY_DASHBOARD_BASE}/learning-center/help`}>
            <HelpCircle className="h-4 w-4" />
            Open help center
          </Link>
        </Button>
      </PolicyBlock>
      <PolicyBlock title="Contact">
        <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
          Need assistance with a course or student account? Use office hours or email your program admin.
        </p>
        <Button asChild variant="outline" size="sm" className={cn("mt-2 h-9 rounded-lg", chrome.outline)}>
          <Link href={`${FACULTY_DASHBOARD_BASE}/learning-center/office-hours`}>
            <Mail className="h-4 w-4 mr-2" />
            Office hours
          </Link>
        </Button>
      </PolicyBlock>
    </InstructorPolicySurfaceCard>
  )

  const privacyPanel = (
    <InstructorPolicySurfaceCard
      className="w-full"
      title="Privacy & legal"
      description="Policy, Cora data practices, and account deletion."
    >
      <PrivacySecurityPanel
        accountKind="instructor"
        authHeaders={buildInstructorApiHeaders()}
        onDeleted={() => logoutFaculty()}
      />
    </InstructorPolicySurfaceCard>
  )

  const ecoursesPanel = (
    <InstructorPolicySurfaceCard
      className="w-full"
      title="eCourses"
      description="Connect your Canvas account so CourseCollab can post to the courses you teach."
    >
      <EcoursesConnectPanel role="instructor" fetchImpl={instructorApiFetch} />
    </InstructorPolicySurfaceCard>
  )

  const coraUsagePanel = <CoraUsageHistory userId={id} role="instructor" />
  const securitySession = section === "security" ? readFacultySession() : null
  const securityPanel = (
    <InstructorPolicySurfaceCard
      title="Sign-in security"
      description="Manage your password and two-factor authentication."
    >
      {securitySession?.id != null ? (
        <MfaSecurityStatusCard
          userType="instructor"
          userId={Number(securitySession.id)}
          accountName={String(securitySession.email || securitySession.username || "") || undefined}
          issuer="CourseCollab Faculty"
        />
      ) : null}
      <Button asChild variant="outline" className="rounded-xl">
        <Link href="/faculty/change-password">
          <Key className="mr-2 size-4" />
          Change password
        </Link>
      </Button>
    </InstructorPolicySurfaceCard>
  )
  const content =
    section === "security"
      ? securityPanel
      : section === "appearance"
        ? appearancePanel
        : section === "preferences"
          ? preferencesPanel
          : section === "privacy"
            ? privacyPanel
            : section === "ecourses"
              ? ecoursesPanel
              : section === "help"
                ? helpPanel
                : section === "cora-usage"
                  ? coraUsagePanel
                  : accountPanel

  return (
    <PageEnter data-scroll-mode="panel" className={dashboardV2ModuleShellClass("panel")}>
      <EmbedModuleCard className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4">
        <FacultyModuleSplitLayout
          menuWidthClass="lg:w-48 xl:w-52"
          className="min-h-0 flex-1 lg:gap-4"
          menu={
            <FacultyModuleSideMenu
              moduleId="settings"
              title="Settings"
              activeId={section}
              onSelect={(id) => setSection(id as FacultySettingsSection)}
              {...facultyInnerMenuProps}
              mobileHorizontal
              items={SECTIONS.map((item, index) => ({
                ...item,
                section: index < 3 ? "Personal" : index < 5 ? "Access" : "Resources",
              }))}
            />
          }
        >
          <div
            key={section}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 motion-safe:animate-in motion-safe:fade-in"
          >
            {content}
          </div>
        </FacultyModuleSplitLayout>
      </EmbedModuleCard>
    </PageEnter>
  )
}
