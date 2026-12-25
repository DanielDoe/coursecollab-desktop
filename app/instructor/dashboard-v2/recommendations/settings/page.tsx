"use client"

import { useQueryClient } from "@tanstack/react-query"
import { letterScope, letterSettingsQuery } from "@/components/instructor/recommendations/use-letter-inbox"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { SavedLetterPreview } from "@/components/instructor/recommendations/SavedLetterPreview"
import { motion } from "framer-motion"
import { Columns2, FileText, SlidersHorizontal, Save, Signature, Workflow, Sparkles } from "lucide-react"
import Image from "next/image"
import { getInstructorData } from "@/lib/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import * as Slider from "@radix-ui/react-slider"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  ScaledLetter,
  LETTERHEAD_PREVIEW_SAMPLE,
} from "@/components/recommendation-letter/LetterheadLetterPreview"
import { letterTemplate, type RecommendationLetterheadContent } from "@/lib/recommendation-letterhead-types"
import {
  resolveLetterheadSignatoryName,
  clampLetterheadImageScale,
  clampLetterheadBodyFontScale,
  parseLetterheadBodyTextAlign,
  parseLetterheadHeaderTextAlign,
  clampLetterheadHeaderFontScale,
  clampLetterheadLogoTextGapPx,
} from "@/lib/recommendation-letterhead-signatory"
import {
  parseLetterheadContentMargin,
  LETTERHEAD_CONTENT_MARGIN_OPTIONS,
} from "@/lib/recommendation-letterhead-margin"
import {
  PORTAL_CARD,
  PORTAL_OUTLINE_BTN,
  PORTAL_TEXT,
  PORTAL_TEXT_MUTED,
} from "@/lib/appearance/portal-nav-classes"
import { CC_FIELD } from "@/lib/appearance/ui-primitives"
import { facultyToolbarFilterButtonClass } from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { cn } from "@/lib/utils"

const lettersChrome = facultyEmbedChrome("recommendations")

const inputClass = cn("h-10 rounded-lg shadow-none", CC_FIELD.base, CC_FIELD.focus, CC_FIELD.disabled)
const textareaClass = cn("min-h-[88px] rounded-lg shadow-none", CC_FIELD.base, CC_FIELD.focus, CC_FIELD.disabled)
const switchClass = lettersChrome.switchChecked
const selectTriggerClass = cn(facultyToolbarFilterButtonClass(), "h-10 w-full shadow-none")

function SettingSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-b border-[var(--border)] pb-5 last:border-b-0 last:pb-0">
      <h2 className={cn("text-sm font-semibold", PORTAL_TEXT)}>{title}</h2>
      {children}
    </section>
  )
}

function ToggleRow({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (c: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-2.5 last:border-b-0">
      <Label className="text-sm font-normal text-[var(--cc-text)]">{label}</Label>
      <Switch aria-label={label} checked={checked} onCheckedChange={onCheckedChange} className={switchClass} />
    </div>
  )
}

const sliderColors = {
  logo: "text-violet-700 dark:text-violet-300",
  signature: "text-teal-700 dark:text-teal-300",
  banner: "text-blue-700 dark:text-blue-300",
  gap: "text-amber-700 dark:text-amber-300",
  body: "text-fuchsia-700 dark:text-fuchsia-300",
}

function SliderControl({
  tone,
  label,
  display,
  min,
  max,
  step,
  value,
  onValueChange,
}: {
  tone: keyof typeof sliderColors
  label: string
  display: string
  min: number
  max: number
  step: number
  value: number[]
  onValueChange: (v: number[]) => void
}) {
  return (
    <div className={cn("min-w-0 rounded-2xl bg-current/[0.055] px-3 pt-3 pb-2", sliderColors[tone])}>
      <div className="flex items-center justify-between gap-2 text-xs font-medium">
        <span className="text-[var(--cc-text)]">{label}</span>
        <span className="shrink-0 rounded-lg bg-current/10 px-2 py-1 font-semibold tabular-nums">{display}</span>
      </div>
      <Slider.Root
        min={min}
        max={max}
        step={step}
        value={value}
        onValueChange={onValueChange}
        className="group relative flex h-11 w-full touch-none cursor-pointer items-center select-none"
      >
        <Slider.Track className="relative h-2 w-full overflow-hidden rounded-full bg-current/15">
          <Slider.Range className="absolute h-full rounded-full bg-current" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={label}
          aria-valuetext={display}
          className="block size-5 rounded-full border-[5px] border-current bg-white shadow-md ring-current/25 outline-none hover:ring-4 focus-visible:ring-[5px] active:ring-4 motion-safe:transition-shadow"
        />
      </Slider.Root>
      <div aria-hidden className="-mt-1 flex justify-between text-[11px] tabular-nums text-[var(--cc-text-muted)]">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}

function optStrField(v: unknown): string | null {
  if (typeof v !== "string") return null
  const t = v.trim()
  return t || null
}

export default function InstructorRecommendationSettingsPage() {
  const client = useQueryClient()
  const [layout, setLayout] = useState<"split" | "preview" | "settings">("split")
  const [section, setSection] = useState<"identity" | "requests" | "ai">("identity")
  const [proof, setProof] = useState(true)
  function editSettings(next: Parameters<typeof setS>[0]) {
    setS(next)
    setProof(false)
  }

  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)
  const [s, setS] = useState<Record<string, unknown> | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [instName, setInstName] = useState("")
  const [uploading, setUploading] = useState<"logo" | "signature" | null>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const signatureInputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    const inst = getInstructorData()
    if (!inst?.id) throw new Error("Sign in as an instructor to manage your letterhead.")
    const opts = letterSettingsQuery()
    const j = await client.fetchQuery(opts)
    if (!j.settings) throw Error("Letter settings unavailable")
    if (JSON.stringify(opts.queryKey) !== JSON.stringify(letterSettingsQuery().queryKey)) return
    setS(j.settings)
    try {
      const mode = localStorage.getItem("cc.letters.layout." + inst.id)
      if (mode === "settings" || mode === "preview" || mode === "split") setLayout(mode)
    } catch {
      // Keep the default layout when browser storage is disabled.
    }
  }, [client])

  useEffect(() => {
    const i = getInstructorData()
    if (i?.name) setInstName(i.name)
  }, [])

  useEffect(() => {
    ;(async () => {
      try {
        await load()
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Failed")
      }
    })()
  }, [load])

  const template = letterTemplate(s?.letterhead_template)
  const previewContent = useMemo((): RecommendationLetterheadContent => {
    if (!s) return LETTERHEAD_PREVIEW_SAMPLE
    return {
      ...LETTERHEAD_PREVIEW_SAMPLE,
      template: letterTemplate(s.letterhead_template),
      date: new Date().toLocaleDateString("en-US", { timeZone: "America/Chicago" }),
      instructorName: resolveLetterheadSignatoryName(s, instName),
      instructorTitle: optStrField(s.letterhead_instructor_title),
      instructorEmail: optStrField(s.letterhead_instructor_email),
      instructorPhone: optStrField(s.letterhead_instructor_phone),
      instructorOffice: optStrField(s.letterhead_instructor_office),
      signatureBlock: optStrField(s.signature_block),
      logoUrl: optStrField(s.letterhead_logo_url),
      signatureUrl: optStrField(s.letterhead_signature_image_url),
      logoScale: clampLetterheadImageScale(s.letterhead_logo_scale, 1),
      signatureScale: clampLetterheadImageScale(s.letterhead_signature_scale, 1),
      bodyFontScale: clampLetterheadBodyFontScale(s.letterhead_body_font_scale, 1),
      bodyTextAlign: parseLetterheadBodyTextAlign(s.letterhead_body_text_align),
      headerFontScale: clampLetterheadHeaderFontScale(s.letterhead_header_font_scale),
      headerTextAlign: parseLetterheadHeaderTextAlign(s.letterhead_header_text_align),
      headerLogoTextGapPx: clampLetterheadLogoTextGapPx(s.letterhead_header_logo_text_gap_px),
      contentMargin: parseLetterheadContentMargin(s.letterhead_content_margin),
    }
  }, [s, instName])

  async function uploadLetterheadAsset(assetType: "logo" | "signature", file: File | null) {
    const inst = getInstructorData()
    if (!inst?.id || String(s?.instructor_id) !== String(inst.id))
      return setErr("Instructor changed. Reload before uploading.")
    setUploading(assetType)
    setErr(null)
    try {
      const fd = new FormData()
      if (file) fd.append("file", file)
      else fd.append("restore", "latest")
      fd.append("assetType", assetType)
      const res = await instructorApiFetch("/api/instructor/recommendations/settings/upload", {
        method: "POST",
        headers: { "x-instructor-id": String(inst.id) },
        body: fd,
      })
      const j = (await res.json()) as { error?: string; url?: string }
      if (!res.ok) throw new Error(j.error ?? "Upload failed")
      void client.invalidateQueries({ queryKey: letterScope(), predicate: (q) => Boolean(q.queryKey.at(-1)) })
      setRevision((n) => n + 1)
      editSettings((prev) =>
        prev && j.url
          ? {
              ...prev,
              ...(assetType === "logo"
                ? { letterhead_logo_url: j.url }
                : { letterhead_signature_image_url: j.url }),
            }
          : prev,
      )
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setUploading(null)
    }
  }

  async function clearLetterheadAsset(assetType: "logo" | "signature") {
    const inst = getInstructorData()
    if (!inst?.id || String(s?.instructor_id) !== String(inst.id))
      return setErr("Instructor changed. Reload before clearing.")
    setErr(null)
    if (saving || uploading) return
    setUploading(assetType)
    const patch = { clearAsset: assetType }
    try {
      const res = await instructorApiFetch("/api/instructor/recommendations/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-instructor-id": String(inst.id),
        },
        body: JSON.stringify(patch),
      })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error ?? "Failed to clear")
      void client.invalidateQueries({ queryKey: letterScope(), predicate: (q) => Boolean(q.queryKey.at(-1)) })
      setRevision((n) => n + 1)
      editSettings(
        (prev) =>
          prev && {
            ...prev,
            [assetType === "logo" ? "letterhead_logo_url" : "letterhead_signature_image_url"]: null,
          },
      )
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to clear")
    } finally {
      setUploading(null)
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const inst = getInstructorData()
    if (!inst?.id || !s || saving || uploading) return
    setSaving(true)
    setErr(null)
    try {
      const res = await instructorApiFetch("/api/instructor/recommendations/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-instructor-id": String(inst.id),
        },
        body: JSON.stringify({
          ...s,
          letterhead_template: template,
          letterhead_logo_url: undefined,
          letterhead_signature_image_url: undefined,
        }),
      })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error)
      setS(j.settings)
      void client.invalidateQueries({ queryKey: letterScope(), predicate: (q) => Boolean(q.queryKey.at(-1)) })
      setRevision((n) => n + 1)
      setProof(true)
      setSaveModalOpen(true)
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed")
    } finally {
      setSaving(false)
    }
  }

  if (!s) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="w-full min-w-0">
        <div className={cn(PORTAL_CARD, "space-y-4 p-6", PORTAL_TEXT_MUTED)} aria-busy={!err}>
          {err ? (
            <div role="alert" className="space-y-3">
              <p>{err}</p>
              <Button
                onClick={() => {
                  setErr(null)
                  void load().catch((e) => setErr(e.message))
                }}
              >
                Try again
              </Button>
            </div>
          ) : (
            <>
              <span className="sr-only">Loading settings</span>
              <div className="h-6 w-48 rounded-lg bg-[var(--muted)] motion-safe:animate-pulse" />
              <div className="grid gap-4 @[460px]/config:grid-cols-2">
                {[0, 1].map((i) => (
                  <div key={i} className="h-64 rounded-2xl bg-[var(--muted)] motion-safe:animate-pulse" />
                ))}
              </div>
            </>
          )}
        </div>
      </motion.div>
    )
  }

  const num = (k: string, v: unknown) => editSettings({ ...s, [k]: v === "" ? 0 : Number(v) })

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="w-full min-w-0 space-y-3"
    >
      <Dialog open={saveModalOpen} onOpenChange={setSaveModalOpen}>
        <DialogContent showCloseButton className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[var(--cc-accent-dark)]">Settings saved</DialogTitle>
            <DialogDescription className={PORTAL_TEXT_MUTED}>
              Your letter module settings were updated. Future PDF downloads use the saved letterhead, including
              downloads of earlier letters.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              className={cn("rounded-lg", lettersChrome.cta)}
              onClick={() => setSaveModalOpen(false)}
            >
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Letter settings</h1>
          <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>{instName} · All your courses</p>
        </div>
        <div
          role="group"
          aria-label="Workspace view"
          className="grid w-full grid-cols-3 sm:w-auto rounded-2xl border border-[var(--border)] bg-[var(--muted)] p-1"
        >
          {(
            [
              ["split", "Split", Columns2],
              ["preview", "Preview", FileText],
              ["settings", "Settings", SlidersHorizontal],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={layout === key}
              className="relative isolate inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-1 text-xs font-medium transition-colors aria-pressed:text-primary sm:px-4 sm:text-sm"
              onClick={() => {
                setLayout(key)
                try {
                  localStorage.setItem("cc.letters.layout." + s.instructor_id, key)
                } catch {
                  // Layout changes still work for this visit.
                }
              }}
            >
              {key === layout && (
                <motion.span
                  layoutId="letter-layout"
                  transition={{ type: "spring", stiffness: 410, damping: 35 }}
                  className="absolute inset-0 -z-10 rounded-xl bg-[var(--card)] border border-[var(--border)]"
                />
              )}
              <Icon className="hidden h-4 w-4 sm:block" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>

      {err ? (
        <p className="rounded-lg border border-[var(--cc-sem-danger-border)] bg-[var(--cc-sem-danger-soft)] px-3 py-2 text-sm text-[var(--cc-sem-danger-text)]">
          {err}
        </p>
      ) : null}

      <form onSubmit={save} className="@container/letter min-w-0">
        <div
          className={cn(
            "grid min-w-0 gap-3",
            layout === "split" && "@[740px]/letter:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]",
          )}
        >
          <div
            className={cn(
              "@container/config min-w-0 rounded-2xl border border-[var(--border)]",
              layout === "preview" && "hidden",
            )}
          >
            <div
              role="group"
              aria-label="Settings section"
              className="flex gap-1 border-b border-[var(--border)] p-2"
            >
              {(
                [
                  ["identity", "Letterhead", Signature],
                  ["requests", "Requests", Workflow],
                  ["ai", "AI & closing", Sparkles],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={section === id}
                  onClick={() => setSection(id)}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-1 text-xs font-medium aria-pressed:bg-[var(--muted)] aria-pressed:text-[var(--cc-accent)]"
                >
                  <Icon aria-hidden className="hidden h-4 w-4 @[395px]/config:block" />
                  {label}
                </button>
              ))}
            </div>
            <div
              key={section}
              className="space-y-5 p-4 lg:h-[max(16rem,calc(100dvh-25rem))] lg:overflow-y-auto lg:overscroll-contain"
            >
              {section === "requests" && (
                <>
                  <SettingSection title="Requests">
                    <ToggleRow
                      label="Accept recommendation requests"
                      checked={Boolean(s.enabled)}
                      onCheckedChange={(c) => editSettings({ ...s, enabled: c })}
                    />

                    <div className="grid gap-3 @[340px]/config:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="rec-settings-max-requests" className="text-xs text-[var(--cc-text-muted)]">
                          Max requests / student
                        </Label>
                        <Input
                          id="rec-settings-max-requests"
                          type="number"
                          className={inputClass}
                          value={String(s.max_requests_per_semester ?? 3)}
                          onChange={(e) => num("max_requests_per_semester", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="rec-settings-min-notice" className="text-xs text-[var(--cc-text-muted)]">
                          Min. notice (days)
                        </Label>
                        <Input
                          id="rec-settings-min-notice"
                          type="number"
                          className={inputClass}
                          value={String(s.minimum_notice_days ?? 7)}
                          onChange={(e) => num("minimum_notice_days", e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="rounded-lg border border-[var(--border)] px-3">
                      {[
                        ["require_resume", "Require resume upload"],
                        ["require_transcript", "Require transcript upload"],
                        ["require_purpose_deadline", "Require purpose & deadline"],
                        ["require_final_review", "Require approval before PDF"],
                        ["allow_ai_generation", "Allow AI-generated drafts"],
                        ["allow_ai_polish", "Allow AI polish (Trailblazer)"],
                      ].map(([key, label]) => (
                        <ToggleRow
                          key={key}
                          label={label}
                          checked={s[key] !== false}
                          onCheckedChange={(c) => editSettings({ ...s, [key]: c })}
                        />
                      ))}
                    </div>

                    <div className="grid gap-3 @[460px]/config:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-[var(--cc-text-muted)]">Max AI batches / request</Label>
                        <Input
                          type="number"
                          className={inputClass}
                          min={1}
                          value={String(s.max_ai_batches_per_request ?? 3)}
                          onChange={(e) => num("max_ai_batches_per_request", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs text-[var(--cc-text-muted)]">Default tone</Label>
                        <Input
                          className={inputClass}
                          value={String(s.default_tone ?? "")}
                          onChange={(e) => editSettings({ ...s, default_tone: e.target.value })}
                        />
                      </div>
                    </div>
                  </SettingSection>
                </>
              )}
              {section === "identity" && (
                <SettingSection title="Your letterhead">
                  <p className={cn("text-xs leading-relaxed", PORTAL_TEXT_MUTED)}>
                    Choose a starting layout. Your name, uploaded logo and signature stay with your account. Image
                    changes save immediately. Save settings to apply the layout.
                  </p>

                  <div role="group" aria-label="Letterhead layout" className="grid gap-2">
                    {(
                      [
                        ["plain", "Personal", "Your name and contact details"],
                        [
                          "pvamu",
                          "PVAMU · Electrical and Computer Engineering",
                          "University seal, system line and department footer",
                        ],
                        ["custom", "Custom institution", "Enter your own header and footer"],
                      ] as const
                    ).map(([kind, title, hint]) => (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={template.kind === kind}
                        className="rounded-xl border border-[var(--border)] px-4 py-3 text-left transition-colors aria-pressed:border-indigo-500 aria-pressed:bg-indigo-500/10"
                        onClick={() =>
                          editSettings({
                            ...s,
                            letterhead_template: { ...((s.letterhead_template ?? {}) as object), kind },
                          })
                        }
                      >
                        <span className="block text-sm font-semibold">{title}</span>
                        <span className="mt-1 block text-xs text-[var(--cc-text-muted)]">{hint}</span>
                      </button>
                    ))}
                  </div>
                  {template.kind === "custom" && (
                    <div className="grid gap-3">
                      {(
                        [
                          ["university", "Institution", 80],
                          ["subtitle", "Header subtitle", 95],
                          ["department", "Department", 65],
                          ["website", "Website", 36],
                        ] as const
                      ).map(([key, label, limit]) => (
                        <label key={key} className="space-y-1 text-sm">
                          {label}
                          <Input
                            maxLength={limit}
                            value={String((s.letterhead_template as Record<string, unknown>)[key] ?? "")}
                            onChange={(e) =>
                              editSettings({
                                ...s,
                                letterhead_template: {
                                  ...(s.letterhead_template as object),
                                  [key]: e.target.value,
                                },
                              })
                            }
                          />
                        </label>
                      ))}
                      <label className="space-y-1 text-sm">
                        Address and contact details · Up to three lines
                        <Textarea
                          rows={3}
                          value={String((s.letterhead_template as Record<string, unknown>).footer ?? "")}
                          onChange={(e) =>
                            editSettings({
                              ...s,
                              letterhead_template: {
                                ...(s.letterhead_template as object),
                                footer: e.target.value
                                  .split("\n")
                                  .slice(0, 3)
                                  .map((line) => line.slice(0, 65))
                                  .join("\n"),
                              },
                            })
                          }
                        />
                      </label>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs text-[var(--cc-text-muted)]">Name on letter</Label>
                    <Input
                      className={inputClass}
                      placeholder={instName || "Your name and credentials"}
                      value={String(s.letterhead_signatory_name ?? "")}
                      onChange={(e) => editSettings({ ...s, letterhead_signatory_name: e.target.value })}
                    />
                  </div>

                  <div className="grid gap-3 @[460px]/config:grid-cols-2">
                    {(["logo", "signature"] as const).map((asset) => {
                      const isLogo = asset === "logo"
                      const ref = isLogo ? logoInputRef : signatureInputRef
                      const urlKey = isLogo ? "letterhead_logo_url" : "letterhead_signature_image_url"
                      const hasFile = typeof s[urlKey] === "string" && s[urlKey]
                      return (
                        <div
                          key={asset}
                          className="min-w-0 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm"
                        >
                          <Label className="text-xs text-[var(--cc-text-muted)]">
                            {isLogo ? "University logo" : "Signature image"}
                          </Label>
                          <div className="flex h-24 items-center justify-center rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                            {hasFile ? (
                              <Image
                                unoptimized
                                width={180}
                                height={72}
                                src={String(hasFile)}
                                alt={isLogo ? "Saved logo" : "Saved signature"}
                                className="max-h-full max-w-full object-contain"
                              />
                            ) : isLogo ? (
                              template.kind === "pvamu" ? (
                                "PVAMU seal"
                              ) : (
                                "No logo attached"
                              )
                            ) : (
                              "No signature attached"
                            )}
                          </div>
                          <p className="text-xs text-[var(--cc-text-muted)]">
                            {String(hasFile).startsWith("data:")
                              ? "Saved with your letterhead"
                              : "PNG or JPEG · Up to 1 MB"}
                          </p>
                          <input
                            ref={ref}
                            type="file"
                            accept="image/png,image/jpeg"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) void uploadLetterheadAsset(asset, f)
                              e.target.value = ""
                            }}
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              className={cn("h-9 rounded-lg", PORTAL_OUTLINE_BTN)}
                              disabled={!!uploading || saving}
                              onClick={() => ref.current?.click()}
                            >
                              {uploading === asset ? "Uploading…" : isLogo ? "Upload logo" : "Upload signature"}
                            </Button>
                            {!String(hasFile).startsWith("data:") && (
                              <Button
                                type="button"
                                variant="outline"
                                disabled={!!uploading || saving}
                                onClick={() => void uploadLetterheadAsset(asset, null)}
                              >
                                Restore latest local copy
                              </Button>
                            )}
                            {hasFile ? (
                              <Button
                                type="button"
                                variant="ghost"
                                className="h-9 rounded-lg text-[var(--cc-sem-danger-text)] hover:bg-[var(--cc-sem-danger-soft)]"
                                disabled={!!uploading || saving}
                                onClick={() => void clearLetterheadAsset(asset)}
                              >
                                Clear
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="grid gap-4 @[460px]/config:grid-cols-2">
                    <SliderControl
                      tone="logo"
                      label="Logo size"
                      display={`${Math.round(clampLetterheadImageScale(s.letterhead_logo_scale, 1) * 100)}%`}
                      min={40}
                      max={200}
                      step={5}
                      value={[Math.round(clampLetterheadImageScale(s.letterhead_logo_scale, 1) * 100)]}
                      onValueChange={(v) => editSettings({ ...s, letterhead_logo_scale: (v[0] ?? 100) / 100 })}
                    />
                    <SliderControl
                      tone="signature"
                      label="Signature size"
                      display={`${Math.round(clampLetterheadImageScale(s.letterhead_signature_scale, 1) * 100)}%`}
                      min={40}
                      max={200}
                      step={5}
                      value={[Math.round(clampLetterheadImageScale(s.letterhead_signature_scale, 1) * 100)]}
                      onValueChange={(v) =>
                        editSettings({ ...s, letterhead_signature_scale: (v[0] ?? 100) / 100 })
                      }
                    />
                  </div>

                  <div className="space-y-4 border-t border-[var(--border)] pt-4">
                    <p className={cn("text-xs font-medium", PORTAL_TEXT)}>Banner & layout</p>
                    <SliderControl
                      tone="banner"
                      label="Banner text size"
                      display={`${Math.round(clampLetterheadHeaderFontScale(s.letterhead_header_font_scale) * 100)}%`}
                      min={85}
                      max={135}
                      step={5}
                      value={[Math.round(clampLetterheadHeaderFontScale(s.letterhead_header_font_scale) * 100)]}
                      onValueChange={(v) =>
                        editSettings({ ...s, letterhead_header_font_scale: (v[0] ?? 100) / 100 })
                      }
                    />
                    <SliderControl
                      tone="gap"
                      label="Seal-to-banner spacing"
                      display={`${clampLetterheadLogoTextGapPx(s.letterhead_header_logo_text_gap_px)} px`}
                      min={8}
                      max={48}
                      step={2}
                      value={[clampLetterheadLogoTextGapPx(s.letterhead_header_logo_text_gap_px)]}
                      onValueChange={(v) => editSettings({ ...s, letterhead_header_logo_text_gap_px: v[0] ?? 20 })}
                    />
                    <div className="grid gap-3 @[460px]/config:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-[var(--cc-text-muted)]">Banner alignment</Label>
                        <Select
                          value={parseLetterheadHeaderTextAlign(s.letterhead_header_text_align)}
                          onValueChange={(v) => editSettings({ ...s, letterhead_header_text_align: v })}
                        >
                          <SelectTrigger className={selectTriggerClass}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="left">Left</SelectItem>
                            <SelectItem value="center">Center</SelectItem>
                            <SelectItem value="right">Right</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs text-[var(--cc-text-muted)]">Body alignment</Label>
                        <Select
                          value={parseLetterheadBodyTextAlign(s.letterhead_body_text_align)}
                          onValueChange={(v) => editSettings({ ...s, letterhead_body_text_align: v })}
                        >
                          <SelectTrigger className={selectTriggerClass}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="left">Left</SelectItem>
                            <SelectItem value="center">Center</SelectItem>
                            <SelectItem value="right">Right</SelectItem>
                            <SelectItem value="justify">Justify</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <SliderControl
                      tone="body"
                      label="Body text size"
                      display={`${Math.round(clampLetterheadBodyFontScale(s.letterhead_body_font_scale, 1) * 100)}%`}
                      min={85}
                      max={135}
                      step={5}
                      value={[Math.round(clampLetterheadBodyFontScale(s.letterhead_body_font_scale, 1) * 100)]}
                      onValueChange={(v) =>
                        editSettings({ ...s, letterhead_body_font_scale: (v[0] ?? 100) / 100 })
                      }
                    />
                    <div className="space-y-1.5">
                      <Label className="text-xs text-[var(--cc-text-muted)]">Page margins</Label>
                      <Select
                        value={parseLetterheadContentMargin(s.letterhead_content_margin)}
                        onValueChange={(v) => editSettings({ ...s, letterhead_content_margin: v })}
                      >
                        <SelectTrigger className={selectTriggerClass}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {LETTERHEAD_CONTENT_MARGIN_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-3 @[460px]/config:grid-cols-2 border-t border-[var(--border)] pt-4">
                    {(
                      [
                        ["letterhead_instructor_title", "Title", "Assistant Professor"],
                        ["letterhead_instructor_email", "Email", "you@university.edu"],
                        ["letterhead_instructor_phone", "Phone", "Office phone"],
                        ["letterhead_instructor_office", "Office", "Building and room"],
                      ] as const
                    ).map(([key, label, placeholder]) => (
                      <div key={key} className="space-y-1.5">
                        <Label className="text-xs text-[var(--cc-text-muted)]">{label}</Label>
                        <Input
                          className={inputClass}
                          type={key.includes("email") ? "email" : "text"}
                          placeholder={placeholder}
                          value={String(s[key] ?? "")}
                          onChange={(e) => editSettings({ ...s, [key]: e.target.value })}
                        />
                      </div>
                    ))}
                  </div>
                </SettingSection>
              )}

              {section === "ai" && (
                <SettingSection title="AI & signature">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[var(--cc-text-muted)]">Signature block</Label>
                    <Textarea
                      className={textareaClass}
                      value={String(s.signature_block ?? "")}
                      onChange={(e) => editSettings({ ...s, signature_block: e.target.value })}
                      placeholder="Name, credentials, and closing lines for the letter PDF."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-[var(--cc-text-muted)]">Private AI instructions</Label>
                    <Textarea
                      className={textareaClass}
                      value={String(s.extra_instructions ?? "")}
                      onChange={(e) => editSettings({ ...s, extra_instructions: e.target.value })}
                      placeholder="Optional — not shown to students."
                    />
                  </div>
                </SettingSection>
              )}
            </div>
            <div className="border-t border-[var(--border)] p-3">
              <Button
                type="submit"
                disabled={saving || !!uploading}
                className={cn("h-11 w-full rounded-xl", lettersChrome.cta)}
              >
                <Save className="h-4 w-4" aria-hidden />
                {saving ? "Saving…" : "Save settings"}
              </Button>
            </div>
          </div>

          {layout !== "settings" && (
            <aside className="order-first @[740px]/letter:order-last min-w-0 overflow-hidden rounded-2xl border border-[var(--border)]">
              <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-2 py-2 sm:px-4">
                <h2 className="text-sm font-semibold">{proof ? "Saved PDF" : "Live layout"}</h2>
                <button
                  type="button"
                  className="min-h-9 rounded-lg bg-[var(--muted)] px-3 text-xs font-medium"
                  onClick={() => setProof(!proof)}
                >
                  {proof ? "Show live layout" : "Show saved PDF"}
                </button>
              </div>
              <div
                className={cn(
                  "overflow-auto bg-slate-100 p-2 sm:p-3 dark:bg-slate-950 lg:h-[max(20rem,calc(100dvh-20.5rem))]",
                  layout === "split" &&
                    "@max-[740px]/letter:h-auto! @max-[740px]/letter:[&>div]:max-w-[min(100%,31dvh)] @max-[740px]/letter:[&>div]:mx-auto",
                )}
              >
                {proof ? (
                  <SavedLetterPreview key={revision} instructorId={String(s.instructor_id)} />
                ) : (
                  <ScaledLetter content={previewContent} />
                )}
              </div>
            </aside>
          )}
        </div>
      </form>
    </motion.div>
  )
}
