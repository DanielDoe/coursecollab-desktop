"use client"

import { usePathname } from "next/navigation"
import { useMemo, useState } from "react"
import { CalendarDays, Check, ChevronDown, ClipboardList, Mail, Monitor, Moon, Palette, Sun } from "lucide-react"
import { cn } from "@/lib/utils"
import { Switch } from "@/components/ui/switch"
import {
  THEME_DEFINITIONS,
  resolveDashboardTheme,
  usesDashboardPalette,
  resolveThemePreviewTokens,
  themeIsDarkFirst,
  type AppearanceMode,
  type AppThemeTokens,
  type ThemeId,
} from "@/lib/appearance/app-themes"
import { getAppearancePickerThemeGroups } from "@/lib/appearance/module-chrome"
import {
  getSemanticPaletteDefinition,
  getSemanticPalettePreviewColors,
  SEMANTIC_PALETTE_DEFINITIONS,
  type SemanticPaletteId,
} from "@/lib/appearance/semantic-palettes"
import { useAppearance } from "@/components/appearance/AppearanceProvider"
import { runThemeReveal } from "@/components/ui/animated-theme-toggler"

const APPEARANCE_MODES: Array<{ id: AppearanceMode; label: string; icon: typeof Sun }> = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
]

export function ThemePreviewCard({
  themeId,
  selected,
  onSelect,
  appearanceMode,
  systemScheme,
}: {
  themeId: ThemeId
  selected: boolean
  onSelect: () => void
  appearanceMode: AppearanceMode
  systemScheme: "light" | "dark"
}) {
  const dashboard = usesDashboardPalette(usePathname())
  const def = THEME_DEFINITIONS.find((t) => t.id === themeId)!
  const preview = useMemo(
    () => (dashboard ? resolveDashboardTheme : resolveThemePreviewTokens)(themeId, appearanceMode, systemScheme),
    [dashboard, themeId, appearanceMode, systemScheme],
  )

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border text-left motion-safe:transition-shadow hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cc-accent)]",
        selected ? "border-[var(--cc-accent)] shadow-sm" : "border-transparent",
      )}
      style={{ backgroundColor: preview.surface }}
      aria-pressed={selected}
    >
      <div
        aria-hidden="true"
        className="relative w-full px-3 pt-3"
        style={{ backgroundColor: preview.background }}
      >
        <div
          className="flex h-20 overflow-hidden rounded-t-lg shadow-sm"
          style={{ backgroundColor: preview.card }}
        >
          <div className="flex w-1/4 flex-col gap-2 p-2" style={{ backgroundColor: preview.tint }}>
            <span className="size-3 rounded" style={{ backgroundColor: preview.accent }} />
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1 rounded-full"
                style={{
                  backgroundColor: i === 0 ? preview.accent : preview.textMuted,
                  opacity: i === 0 ? 1 : 0.3,
                }}
              />
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-2 p-2.5">
            <span className="h-1.5 w-1/2 rounded-full" style={{ backgroundColor: preview.text }} />
            <span
              className="h-1 w-3/4 rounded-full opacity-50"
              style={{ backgroundColor: preview.textSecondary }}
            />
            <div className="mt-auto flex h-7 items-end gap-1">
              {[36, 62, 46, 80, 68, 100].map((height, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-t-sm"
                  style={{ height: height + "%", backgroundColor: preview.accent, opacity: i === 5 ? 1 : 0.35 }}
                />
              ))}
            </div>
          </div>
        </div>
        {selected ? (
          <span
            className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: preview.accent }}
          >
            <Check className="size-3" />
          </span>
        ) : null}
      </div>
      <div className="w-full px-3 py-2.5">
        <p className="text-xs font-semibold" style={{ color: preview.text }}>
          {def.name}
        </p>
        <p className="mt-1 text-[11px] leading-snug" style={{ color: preview.textMuted }}>
          {def.tagline.replace(/ · always dark$/i, "")}
          {!dashboard && themeIsDarkFirst(themeId) ? " · Always dark" : ""}
        </p>
      </div>
    </button>
  )
}

function SemanticPalettePreviewCard({
  paletteId,
  name,
  tagline,
  selected,
  onSelect,
  tokens,
}: {
  paletteId: SemanticPaletteId
  name: string
  tagline: string
  selected: boolean
  onSelect: () => void
  tokens: AppThemeTokens
}) {
  const swatches = getSemanticPalettePreviewColors(paletteId, tokens.accent)
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl border p-3 text-left transition-colors",
        selected
          ? "border-[var(--cc-accent-border)] bg-[var(--cc-accent-soft)]"
          : "border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)]",
      )}
    >
      <span aria-hidden className="flex h-7 w-full overflow-hidden rounded-lg">
        {swatches.map((color, i) => (
          <span key={i} className="flex-1" style={{ backgroundColor: color }} />
        ))}
      </span>
      <span className="flex w-full items-center justify-between gap-1 text-sm font-semibold">
        <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
        {selected && (
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--cc-accent)] text-white">
            <Check className="size-3" aria-hidden />
          </span>
        )}
      </span>
      <span className="text-xs leading-relaxed text-[var(--cc-text-secondary)]">{tagline}</span>
    </button>
  )
}

const previewModules = [
  { name: "Calendar", icon: CalendarDays, role: "calendar" },
  { name: "Quizzes", icon: ClipboardList, role: "quiz" },
  { name: "Messages", icon: Mail, role: "messages" },
]

export function AppearanceSettingsPanel({ className }: { className?: string }) {
  const {
    ready,
    appearanceMode,
    themeId,
    semanticColorsEnabled,
    semanticPaletteId,
    systemScheme,
    setAppearanceMode,
    setThemeId,
    setSemanticColorsEnabled,
    setSemanticPaletteId,
    tokens,
  } = useAppearance()

  const [paletteOpen, setPaletteOpen] = useState(false)
  const palette = getSemanticPaletteDefinition(semanticPaletteId)
  const [filter, setFilter] = useState("")
  const groups = useMemo(() => {
    const term = filter.trim().toLowerCase()
    return getAppearancePickerThemeGroups()
      .map((group) => ({
        ...group,
        themes: group.themes.filter((def) =>
          [group.title, def.name, def.tagline].join(" ").toLowerCase().includes(term),
        ),
      }))
      .filter((group) => group.themes.length)
  }, [filter])

  const selectAppearanceMode = (id: AppearanceMode, origin?: DOMRect | null) => {
    const currentlyDark = tokens.isDark
    const nextDark = id === "dark" ? true : id === "light" ? false : systemScheme === "dark"
    const shouldAnimate = currentlyDark !== nextDark

    if (!shouldAnimate) {
      setAppearanceMode(id)
      return
    }

    runThemeReveal({
      origin: origin ?? null,
      fromCenter: !origin,
      nextTheme: nextDark ? "dark" : "light",
      applyTheme: () => {
        document.documentElement.classList.toggle("dark", nextDark)
        setAppearanceMode(id)
      },
    })
  }

  if (!ready) {
    return (
      <div className={cn("space-y-8", className)} aria-busy="true">
        <div className="h-24 animate-pulse rounded-xl bg-[var(--muted)]" />
        <div className="h-40 animate-pulse rounded-xl bg-[var(--muted)]" />
        <div className="h-64 animate-pulse rounded-xl bg-[var(--muted)]" />
      </div>
    )
  }

  return (
    <div className={cn("space-y-8", className)}>
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--cc-text)]">Appearance mode</h2>
          <p className="text-sm text-[var(--cc-text-muted)]">Choose light, dark, or match your device setting.</p>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--muted)] p-1 sm:max-w-md">
          {APPEARANCE_MODES.map(({ id, label, icon: Icon }) => {
            const active = appearanceMode === id
            return (
              <button
                key={id}
                aria-pressed={active}
                type="button"
                onClick={(e) => selectAppearanceMode(id, e.currentTarget.getBoundingClientRect())}
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-xs font-medium motion-safe:transition-colors sm:flex-row sm:text-sm",
                  active
                    ? "bg-[var(--card)] text-[var(--cc-accent-dark)] shadow-sm"
                    : "text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]",
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            )
          })}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--cc-surface)] p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Palette className="size-5 text-[var(--cc-accent-dark)]" aria-hidden />
            Module colors
          </h2>
          <Switch
            checked={semanticColorsEnabled}
            onCheckedChange={(checked) => {
              setSemanticColorsEnabled(checked)
              setPaletteOpen(checked)
            }}
            aria-label="Enable semantic module colors"
          />
        </div>
        <p className="text-sm leading-relaxed text-[var(--cc-text-secondary)]">
          {semanticColorsEnabled
            ? "Sidebar icons and page accents follow your palette."
            : "Turn on individual colors to make modules easier to spot."}
        </p>
        <div className="flex flex-wrap gap-2" aria-label="Module preview" role="group">
          {previewModules.map(({ name, icon: Icon, role }) => (
            <span key={role} className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium"
              style={{ color: `var(--cc-sem-${role}-text)`, backgroundColor: `var(--cc-sem-${role}-soft)` }}>
              <Icon className="size-4" aria-hidden />{name}
            </span>
          ))}
        </div>
        {semanticColorsEnabled && (
          <>
            <button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-[var(--muted)] px-3 text-left text-sm font-semibold"
              aria-expanded={paletteOpen} onClick={() => setPaletteOpen(!paletteOpen)}>
              <span className="flex min-w-0 flex-1 flex-col py-2">
                <span className="text-xs font-normal text-[var(--cc-text-secondary)]">Palette</span>
                {palette.name}
              </span>
              <span className="flex w-1/4 max-w-24 overflow-hidden rounded-full" aria-hidden>
                {getSemanticPalettePreviewColors(palette.id, tokens.accent).map((color, i) =>
                  <span key={i} className="h-4 flex-1" style={{ backgroundColor: color }} />)}
              </span>
              <ChevronDown aria-hidden className={cn("size-4 shrink-0 motion-safe:transition-transform", paletteOpen && "rotate-180")} />
            </button>
            {paletteOpen && (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3">
                {SEMANTIC_PALETTE_DEFINITIONS.map((option) => (
                  <SemanticPalettePreviewCard
                    key={option.id}
                    paletteId={option.id}
                    name={option.name}
                    tagline={option.tagline}
                    selected={semanticPaletteId === option.id}
                    onSelect={() => setSemanticPaletteId(option.id)}
                    tokens={tokens}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className="space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[var(--cc-text)]">Color theme</h2>
          <p className="text-sm text-[var(--cc-text-muted)]">
            Current theme · <strong className="text-[var(--cc-text)]">{tokens.name}</strong>
          </p>
          <input
            type="search"
            aria-label="Search themes"
            placeholder={`Search ${THEME_DEFINITIONS.length} themes…`}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="mt-3 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-base focus-visible:outline-[var(--cc-accent)] sm:text-sm"
          />
        </div>
        {!groups.length && (
          <p role="status" className="text-sm">
            No matching themes.{" "}
            <button type="button" className="underline" onClick={() => setFilter("")}>
              Clear search
            </button>
          </p>
        )}
        {groups.map((group) => (
          <div key={group.id} className="space-y-3 [content-visibility:auto] [contain-intrinsic-size:auto_320px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 basis-52">
                <h3 className="text-sm font-semibold text-[var(--cc-text)]">{group.title}</h3>
                <p className="text-xs text-[var(--cc-text-muted)]">{group.description}</p>
              </div>
              <div className="flex max-w-full flex-col items-start gap-1 sm:items-end">
                <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--cc-text-muted)]">
                  {group.lockedPaletteLabel}
                </span>
                <div className="flex flex-wrap items-center gap-1.5" aria-hidden>
                  {group.chromeSwatches.map((swatch, idx) => (
                    <div
                      key={`${group.id}-swatch-${idx}`}
                      className="flex overflow-hidden rounded-md border border-[var(--border)]"
                    >
                      {swatch.map((stop) => (
                        <span
                          key={`${stop}-${idx}`}
                          className="size-4"
                          style={{ backgroundColor: stop }}
                          title={stop}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3">
              {group.themes.map((def) => (
                <ThemePreviewCard
                  key={def.id}
                  themeId={def.id}
                  selected={themeId === def.id}
                  onSelect={() => setThemeId(def.id)}
                  appearanceMode={appearanceMode}
                  systemScheme={systemScheme}
                />
              ))}
            </div>
          </div>
        ))}
      </section>

      <section
        className="rounded-xl border p-4"
        style={{
          borderColor: tokens.border,
          backgroundColor: tokens.tint,
        }}
      >
        <p className="text-sm font-medium text-[var(--cc-text)]">Live preview</p>
        <p className="mt-1 text-xs text-[var(--cc-text-muted)]">
          Primary buttons and accents use your selected theme.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-lg px-4 py-2 text-sm font-medium text-white"
            style={{ backgroundColor: tokens.accent }}
          >
            Primary action
          </button>
          <button
            type="button"
            className="rounded-lg border px-4 py-2 text-sm font-medium"
            style={{
              borderColor: tokens.border,
              color: tokens.text,
              backgroundColor: tokens.surface,
            }}
          >
            Secondary
          </button>
          <span
            className="inline-flex items-center rounded-md px-2 py-1 text-xs font-medium"
            style={{ backgroundColor: tokens.accentSoft, color: tokens.accentDark }}
          >
            Badge
          </span>
        </div>
      </section>
    </div>
  )
}
