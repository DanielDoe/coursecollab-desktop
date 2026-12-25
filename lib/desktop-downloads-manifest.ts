import catalog from "@/lib/desktop-download-catalog.json"
import type { DesktopDownload, DesktopDownloadId } from "@/lib/desktop-downloads"

export type DesktopDownloadManifestEntry = DesktopDownload & {
  /** When false, UI shows unavailable instead of a broken link. */
  available?: boolean
}

export type DesktopDownloadsManifest = {
  version: string
  updatedAt: string
  downloads: DesktopDownloadManifestEntry[]
}

type CatalogEntry = (typeof catalog.entries)[number]

export const DESKTOP_DOWNLOADS_MANIFEST_URL = `${catalog.blobBase}/${catalog.manifestPath}`

export function desktopArtifactFilename(version: string, artifactName: string): string {
  return `CourseCollab-${version}-${artifactName}`
}

export function desktopBlobUrl(version: string, filename: string): string {
  return `${catalog.blobBase}/public/downloads/desktop/v${version}/${filename}`
}

export function buildDesktopDownloadsForVersion(
  version: string,
  options?: {
    urlById?: Partial<Record<DesktopDownloadId, string>>
    availableById?: Partial<Record<DesktopDownloadId, boolean>>
    sizeLabelById?: Partial<Record<DesktopDownloadId, string>>
  },
): DesktopDownloadManifestEntry[] {
  return catalog.entries.map((entry: CatalogEntry) => {
    const id = entry.id as DesktopDownloadId
    const filename = desktopArtifactFilename(version, entry.artifactName)
    const url = options?.urlById?.[id] ?? desktopBlobUrl(version, filename)
    const available = options?.availableById?.[id]
    return {
      id,
      os: entry.os as DesktopDownload["os"],
      arch: entry.arch as DesktopDownload["arch"],
      label: entry.label,
      subtitle: entry.subtitle,
      filename,
      format: entry.format,
      url,
      sizeLabel: options?.sizeLabelById?.[id] ?? entry.sizeLabel,
      ...(available === undefined ? {} : { available }),
    }
  })
}

export function isDesktopDownloadAvailable(download: DesktopDownloadManifestEntry): boolean {
  return download.available !== false
}

export function parseDesktopDownloadsManifest(raw: unknown): DesktopDownloadsManifest | null {
  if (!raw || typeof raw !== "object") return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.version !== "string" || !Array.isArray(obj.downloads)) return null

  const downloads: DesktopDownloadManifestEntry[] = []
  for (const item of obj.downloads) {
    if (!item || typeof item !== "object") return null
    const d = item as Record<string, unknown>
    if (
      typeof d.id !== "string" ||
      typeof d.url !== "string" ||
      typeof d.filename !== "string" ||
      typeof d.label !== "string" ||
      typeof d.subtitle !== "string" ||
      typeof d.format !== "string"
    ) {
      return null
    }
    downloads.push({
      id: d.id as DesktopDownloadId,
      os: d.os as DesktopDownload["os"],
      arch: d.arch as DesktopDownload["arch"],
      label: d.label,
      subtitle: d.subtitle,
      filename: d.filename,
      format: d.format,
      url: d.url,
      sizeLabel: typeof d.sizeLabel === "string" ? d.sizeLabel : undefined,
      available: d.available === false ? false : undefined,
    })
  }

  return {
    version: obj.version,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : new Date(0).toISOString(),
    downloads,
  }
}

export type DesktopDownloadsState = {
  version: string
  downloads: DesktopDownloadManifestEntry[]
  source: "manifest" | "fallback"
}

const FALLBACK_AVAILABLE: Partial<Record<DesktopDownloadId, boolean>> = {
  "linux-arm64": false,
  "linux-x64": false,
}

export function getFallbackDesktopDownloadsState(): DesktopDownloadsState {
  const version = catalog.fallbackVersion
  return {
    version,
    downloads: buildDesktopDownloadsForVersion(version, { availableById: FALLBACK_AVAILABLE }),
    source: "fallback",
  }
}

export async function fetchDesktopDownloadsManifest(): Promise<DesktopDownloadsState> {
  try {
    const res = await fetch(DESKTOP_DOWNLOADS_MANIFEST_URL, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
    if (!res.ok) return getFallbackDesktopDownloadsState()
    const parsed = parseDesktopDownloadsManifest(await res.json())
    if (!parsed?.downloads.length) return getFallbackDesktopDownloadsState()
    return {
      version: parsed.version,
      downloads: parsed.downloads,
      source: "manifest",
    }
  } catch {
    return getFallbackDesktopDownloadsState()
  }
}

export function findDesktopDownload(
  downloads: DesktopDownloadManifestEntry[],
  id: DesktopDownloadId,
): DesktopDownloadManifestEntry | undefined {
  return downloads.find((d) => d.id === id)
}
