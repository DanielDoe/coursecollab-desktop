#!/usr/bin/env node
/**
 * Upload the desktop screens only. Installed apps apply this on restart.
 * Does not build the Electron shell. Data changes stay on the website.
 *
 * Usage:
 *   npm run publish:desktop-renderer
 *   node scripts/publish-desktop-renderer.mjs --dry-run
 */

import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { put } from "@vercel/blob"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, "..")
const DIST = path.join(ROOT, "dist")
const PACK = path.join(ROOT, "release", "renderer-pack.zip")
const PREFIX = "public/downloads/desktop/updates"

function loadEnvFiles() {
  for (const name of [".env.local", ".env"]) {
    const filePath = path.join(ROOT, name)
    if (!fs.existsSync(filePath)) continue
    const text = fs.readFileSync(filePath, "utf8")
    for (const line of text.split("\n")) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith("#")) continue
      const eq = trimmed.indexOf("=")
      if (eq <= 0) continue
      const key = trimmed.slice(0, eq).trim()
      let value = trimmed.slice(eq + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      if (process.env[key] == null || process.env[key] === "") process.env[key] = value
    }
  }
}

function readVersion() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"))
  return String(pkg.version ?? "").trim()
}

function zipDist() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) {
    throw new Error("dist/index.html is missing. Run npm run build:renderer first.")
  }
  fs.mkdirSync(path.dirname(PACK), { recursive: true })
  if (fs.existsSync(PACK)) fs.rmSync(PACK)
  const result = spawnSync("zip", ["-r", "-q", "-X", PACK, ".", "-x", "*.DS_Store"], {
    cwd: DIST,
    stdio: "inherit",
  })
  if (result.status !== 0) throw new Error("zip failed")
}

async function main() {
  loadEnvFiles()
  const dryRun = process.argv.includes("--dry-run")
  const version = readVersion()
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim()
  if (!dryRun && !token) {
    console.error("BLOB_READ_WRITE_TOKEN is required in .env.local.")
    process.exit(1)
  }

  zipDist()
  const bytes = fs.readFileSync(PACK)
  const sha256 = createHash("sha256").update(bytes).digest("hex")
  const zipName = `CourseCollab-renderer-${version}.zip`
  console.log(`Screen pack v${version} (${(bytes.length / (1024 * 1024)).toFixed(1)} MiB)`)

  if (dryRun) {
    console.log("Dry run — no upload.")
    return
  }

  process.stdout.write(`Uploading ${zipName}… `)
  const zipBlob = await put(`${PREFIX}/${zipName}`, bytes, {
    access: "public",
    token,
    contentType: "application/zip",
    addRandomSuffix: false,
    allowOverwrite: true,
  })
  console.log("ok")

  const manifest = JSON.stringify({ version, url: zipBlob.url, sha256 })
  process.stdout.write("Uploading renderer.json… ")
  await put(`${PREFIX}/renderer.json`, manifest, {
    access: "public",
    token,
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  })
  console.log("ok")
  console.log(`Screen pack published. Installed apps apply v${version} on restart.`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
