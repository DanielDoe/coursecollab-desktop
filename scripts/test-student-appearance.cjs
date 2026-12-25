// Run from the repository root with node scripts/test-student-appearance.cjs
const ts = require("typescript")
const fs = require("node:fs")
const assert = require("node:assert/strict")
const cache = new Map()
function load(name) {
  name = name.split("/").pop()
  if (cache.has(name)) return cache.get(name)
  const exports = {}
  cache.set(name, exports)
  const source = fs.readFileSync("lib/appearance/" + name + ".ts", "utf8")
  const code = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 })
  Function("exports", "require", code)(exports, load)
  return exports
}
const { THEME_DEFINITIONS, resolveStudentTheme, resolveDashboardTheme, usesDashboardPalette } = load("app-themes")
for (const path of ["/student/dashboard-v2", "/faculty/dashboard", "/faculty/dashboard/settings",
  "/instructor/dashboard-v2/content/lectures", "/instructor/dashboard", "/faculty/dashboard-v2"]) {
  assert.equal(usesDashboardPalette(path), true, path)
}
for (const path of [null, "/", "/faculty/login", "/instructor/help", "/admin/dashboard-v2", "/faculty/dashboard-other"]) {
  assert.equal(usesDashboardPalette(path), false, String(path))
}
// Exercise the same root variables used by the faculty shell and portalled dialogs.
const { applyWebTheme } = load("apply-web-theme")
const vars = new Map()
const flags = new Map()
const root = {
  dataset: {},
  classList: { add() {}, remove() {} },
  toggleAttribute: (key, enabled) => flags.set(key, enabled),
  style: {
    setProperty: (key, value) => vars.set(key, value),
    removeProperty: key => vars.delete(key),
  },
}
global.document = { documentElement: root, querySelectorAll: () => [{ removeAttribute() {} }], querySelector: () => ({}) }
global.window = { location: { pathname: "/faculty/dashboard/settings" }, dispatchEvent() {} }
global.CustomEvent ??= class CustomEvent {}
const { SEMANTIC_PALETTE_DEFINITIONS } = load("semantic-palettes")
const { buildSemanticPalette } = load("semantic-tokens")
const { studentSemantic, studentStatus, contrastRatio } = load("student-contrast")
let count = 0
const failures = []
function check(name, ink, paper) {
  assert.match(ink, /^#[a-f0-9]{6}$/i)
  assert.match(paper, /^#[a-f0-9]{6}$/i)
  const ratio = contrastRatio(ink, paper)
  if (ratio < 4.5) failures.push([name, ink, paper, ratio.toFixed(2)])
  count++
}
// Check the preview chips using the same CSS variables that reach the DOM.
function checkModulePreview(label, surface) {
  for (const role of ["calendar", "quiz", "messages"]) {
    const soft = vars.get("--cc-sem-" + role + "-soft")
    const text = vars.get("--cc-sem-" + role + "-text")
    if (soft.startsWith("#")) {
      check(label + " preview " + role, text, soft)
      continue
    }
    assert.match(soft, /^rgba\(/)
    const [r, g, b, alpha] = soft.match(/[0-9.]+/g).map(Number)
    const paper = "#" + [r, g, b].map((channel, i) => {
      const base = parseInt(surface.slice(1 + i * 2, 3 + i * 2), 16)
      return Math.round(channel * alpha + base * (1 - alpha)).toString(16).padStart(2, "0")
    }).join("")
    check(label + " preview " + role, text, paper)
  }
}
for (const { id } of THEME_DEFINITIONS)
  for (const mode of ["light", "dark"]) {
    const p = resolveStudentTheme(id, mode, null)
    const faculty = resolveDashboardTheme(id, mode, null)
    applyWebTheme(faculty, { dashboard: usesDashboardPalette(window.location.pathname) })
    checkModulePreview(id + " " + mode + " disabled", p.surface)
    assert.equal(flags.get("data-dashboard-theme"), true)
    assert.equal(flags.get("data-student-theme"), false)
    assert.equal(root.style.colorScheme, mode)
    assert.equal(vars.get("--cc-background"), p.background)
    assert.equal(vars.get("--sidebar"), p.surface)
    assert.equal(vars.get("--cc-modal-surface"), p.card)
    assert.equal(vars.get("--cc-modal-muted"), p.tint)
    assert.equal(vars.get("--border"), p.border)
    check(id + " selected tab", vars.get("--cc-ui-tabs-active-text"), vars.get("--card"))
    assert.equal(p.isDark, mode === "dark")
    assert.deepEqual(resolveStudentTheme(id, "system", mode), p)
    assert.ok(contrastRatio(p.card, p.border) < 1.6, id + " divider too bright")
    assert.ok(contrastRatio(p.background, p.border) < 1.6, id + " page edge too bright")
    const surfaces = [p.background, p.surface, p.card, p.elevatedSurface, p.tint, p.selected]
    for (const ink of [p.text, p.textMuted, p.textSecondary, p.accentDark])
      for (const bg of surfaces) check(id + " " + mode, ink, bg)
    for (const fill of [p.accent, p.accentHover]) check(id + " button", "#ffffff", fill)
    for (const role of ["warning", "danger", "success"]) {
      const status = studentStatus(p[role], p)
      for (const bg of [...surfaces, status.tint]) check(id + " " + role, status.text, bg)
      check(id + " solid " + role, "#ffffff", status.fill)
    }
    for (const scheme of SEMANTIC_PALETTE_DEFINITIONS) {
      applyWebTheme(faculty, { dashboard: true, semanticColorsEnabled: true, semanticPaletteId: scheme.id })
      checkModulePreview(id + " " + mode + " " + scheme.id, p.surface)
      const palette = buildSemanticPalette(p, scheme.id)
      for (const [role, colors] of Object.entries(palette)) {
        const set = studentSemantic(colors, p)
        const label = [id, mode, scheme.id, role].join(" ")
        check(label, "#ffffff", set.base)
        check(label, "#ffffff", set.hover)
        for (const bg of surfaces) check(label, set.text, bg)
      }
    }
  }
console.log({
  themes: THEME_DEFINITIONS.length,
  schemes: SEMANTIC_PALETTE_DEFINITIONS.length,
  checks: count,
  failures: failures.length,
})
if (failures.length) {
  console.error(failures.slice(0, 5))
  process.exitCode = 1
}
