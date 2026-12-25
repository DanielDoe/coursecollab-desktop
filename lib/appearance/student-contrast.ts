import type { ThemePalette } from "./app-themes"
import type { SemanticColorSet } from "./semantic-tokens"

function rgb(hex: string) {
  const value = parseInt(hex.slice(1), 16)
  return [value >> 16, (value >> 8) & 255, value & 255]
}
function hex(channels: number[]) {
  return "#" + channels.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")
}
function mix(from: string, to: string, fraction: number) {
  const target = rgb(to)
  return hex(rgb(from).map((c, i) => c + (target[i] - c) * fraction))
}
function opaque(color: string, backdrop: string) {
  const match = color.match(/^rgba\((.+)\)$/)
  if (!match) return color
  const [r, g, b, a] = match[1].split(",").map(Number)
  return mix(backdrop, hex([r, g, b]), a)
}
function luminance(color: string) {
  const [r, g, b] = rgb(color).map((c) => {
    const n = c / 255
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrastRatio(a: string, b: string) {
  const x = luminance(a) + 0.05,
    y = luminance(b) + 0.05
  return Math.max(x, y) / Math.min(x, y)
}

// Move only as far as necessary toward black or white, preserving the theme hue.
function readable(color: string, background: string, dark: boolean, ratio = 4.6) {
  if (contrastRatio(color, background) >= ratio) return color
  const end = dark ? "#ffffff" : "#000000"
  let lo = 0,
    hi = 1
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2
    if (contrastRatio(mix(color, end, mid), background) >= ratio) hi = mid
    else lo = mid
  }
  return mix(color, end, hi)
}

export function textBackdrop(p: ThemePalette) {
  return [p.background, p.card, p.surface, p.tint, p.selected, p.elevatedSurface || p.card].reduce((a, b) =>
    luminance(a) > luminance(b) === p.isDark ? a : b,
  )
}

export function studentPalette(raw: ThemePalette, lightVariant: boolean): ThemePalette {
  const p = { ...raw }
  if (lightVariant) {
    p.isDark = false
    p.background = mix("#ffffff", raw.accent, 0.055)
    p.card = p.surface = p.elevatedSurface = "#ffffff"
    p.surfaceGlass = "rgba(255,255,255,0.92)"
    p.tint = mix("#ffffff", raw.accent, 0.09)
    p.selected = mix("#ffffff", raw.accent, 0.16)
    p.text = mix("#111827", raw.accent, 0.1)
    p.textSecondary = "#374151"
    p.textMuted = "#64748b"
    p.backgroundGradient = undefined
  }
  // Keep glass on the chrome. Form fields, menus and modal bodies need a known backdrop.
  p.surface = opaque(p.surface, p.background)
  p.card = opaque(p.card, p.background)
  p.elevatedSurface = opaque(p.elevatedSurface || p.surface, p.surface)
  // Derive dividers from the actual surface, never from a saturated accent.
  p.border = mix(p.card, p.text, p.isDark ? 0.105 : 0.095)
  // OLED page backgrounds can be much darker than their elevated cards.
  if (p.isDark && contrastRatio(p.background, p.border) > 1.6) {
    p.border = mix(p.background, p.text, 0.16)
  }
  p.glassBorder = p.border
  p.tint = mix(p.card, opaque(p.tint, p.card), 0.66)
  p.selected = mix(p.card, opaque(p.selected, p.card), 0.68)
  const bg = textBackdrop(p)
  p.text = readable(p.text, bg, p.isDark, 7)
  p.textSecondary = readable(p.textSecondary, bg, p.isDark, 5.4)
  p.textMuted = readable(p.textMuted, bg, p.isDark)
  p.accent = readable(raw.accent, "#ffffff", false)
  p.accentHover = mix(p.accent, "#000000", 0.12)
  return p
}

export function studentInk(color: string, p: ThemePalette) {
  return readable(color, textBackdrop(p), p.isDark)
}

export function studentSemantic(set: SemanticColorSet, p: ThemePalette) {
  const base = readable(set.base, "#ffffff", false)
  const bg = textBackdrop(p)
  const soft = opaque(set.soft, bg)
  const backdrop = luminance(bg) > luminance(soft) === p.isDark ? bg : soft
  return {
    ...set,
    base,
    border: mix(p.card, base, 0.22),
    glow: "transparent",
    hover: mix(base, "#000000", 0.12),
    text: readable(set.text, backdrop, p.isDark),
  }
}

// Status labels also appear on tinted alerts. Use a separate ink from solid action fills.
export function studentStatus(color: string, p: ThemePalette) {
  const fill = readable(color, "#ffffff", false, 5.6)
  const bg = textBackdrop(p)
  const tint = mix(bg, fill, 0.1)
  const backdrop = (luminance(tint) > luminance(bg)) === p.isDark ? tint : bg
  return { fill, tint, text: readable(color, backdrop, p.isDark) }
}
