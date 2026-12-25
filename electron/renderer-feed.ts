import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, normalize, sep } from 'node:path'
import { app } from 'electron'
import JSZip from 'jszip'
import { setRendererOverrideRoot } from './app-protocol'
import { compareDesktopVersions } from './renderer-version'

const FEED_BASE =
  'https://bzxrpdwd2b7njknk.public.blob.vercel-storage.com/public/downloads/desktop/updates'
const FETCH_TIMEOUT_MS = 20_000

type RendererManifest = {
  version: string
  url: string
  sha256: string
}

export type RendererFeedResult = {
  updated: boolean
}

function feedRoot(): string {
  return join(app.getPath('userData'), 'renderer-feed')
}

function isBlobUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && url.hostname.endsWith('.blob.vercel-storage.com')
  } catch {
    return false
  }
}

async function readAppliedVersion(dir: string): Promise<string | null> {
  try {
    const parsed = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')) as { version?: string }
    return typeof parsed.version === 'string' ? parsed.version : null
  } catch {
    return null
  }
}

async function fetchManifest(): Promise<RendererManifest | null> {
  const response = await fetch(`${FEED_BASE}/renderer.json?t=${Date.now()}`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: 'no-store',
  })
  if (!response.ok) return null
  const body = (await response.json()) as Partial<RendererManifest>
  if (!body.version || !body.url || !body.sha256) return null
  if (!isBlobUrl(body.url)) return null
  return { version: body.version, url: body.url, sha256: body.sha256 }
}

async function extractZip(bytes: Buffer, dest: string): Promise<void> {
  const zip = await JSZip.loadAsync(bytes)
  const root = normalize(dest)
  await mkdir(root, { recursive: true })
  const entries = Object.values(zip.files)
  for (const entry of entries) {
    const relative = entry.name.replace(/^\/+/, '')
    if (!relative || relative.includes('..')) continue
    const target = normalize(join(root, relative))
    if (target !== root && !target.startsWith(`${root}${sep}`)) continue
    if (entry.dir) {
      await mkdir(target, { recursive: true })
      continue
    }
    await mkdir(join(target, '..'), { recursive: true })
    const content = await entry.async('nodebuffer')
    await writeFile(target, content)
  }
  if (!existsSync(join(root, 'index.html'))) {
    throw new Error('Screen pack is missing index.html')
  }
}

async function downloadPack(manifest: RendererManifest, dest: string): Promise<void> {
  const response = await fetch(manifest.url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw new Error(`Screen pack download failed (${response.status})`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (sha256 !== manifest.sha256.toLowerCase()) {
    throw new Error('Screen pack checksum did not match')
  }
  const staging = join(feedRoot(), 'staging')
  await rm(staging, { recursive: true, force: true })
  await extractZip(bytes, staging)
  await writeFile(
    join(staging, 'manifest.json'),
    JSON.stringify({ version: manifest.version, sha256 }),
  )
  await rm(dest, { recursive: true, force: true })
  await rename(staging, dest)
}

/**
 * Download a newer screen pack when one is published.
 * Data changes on course-collab.com do not come through this path.
 */
export async function applyRendererFeed(): Promise<RendererFeedResult> {
  if (!app.isPackaged && process.env.CC_PACKAGED_PREVIEW !== '1') {
    return { updated: false }
  }

  const dest = join(feedRoot(), 'current')
  const embedded = app.getVersion()
  const applied = existsSync(join(dest, 'index.html')) ? await readAppliedVersion(dest) : null
  if (applied && compareDesktopVersions(applied, embedded) > 0) {
    setRendererOverrideRoot(dest)
  } else {
    setRendererOverrideRoot(null)
  }

  let manifest: RendererManifest | null = null
  try {
    manifest = await fetchManifest()
  } catch (error) {
    console.error('[desktop] screen pack check failed', error)
    return { updated: false }
  }
  if (!manifest) return { updated: false }

  const local = applied && compareDesktopVersions(applied, embedded) > 0 ? applied : embedded
  if (compareDesktopVersions(manifest.version, local) <= 0) return { updated: false }
  if (applied === manifest.version && existsSync(join(dest, 'index.html'))) {
    setRendererOverrideRoot(dest)
    return { updated: false }
  }

  try {
    await downloadPack(manifest, dest)
    setRendererOverrideRoot(dest)
    console.log(`[desktop] screen pack ${manifest.version} ready`)
    return { updated: true }
  } catch (error) {
    console.error('[desktop] screen pack install failed', error)
    return { updated: false }
  }
}
