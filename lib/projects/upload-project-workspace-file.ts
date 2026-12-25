"use client"

import { upload } from "@vercel/blob/client"
import { withStudentApiInit } from "@/lib/auth"
import { compressUploadImageFile } from "@/lib/media/compress-image-client"

const DIRECT_MAX_BYTES = 4 * 1024 * 1024
const ABSOLUTE_MAX_BYTES = 30 * 1024 * 1024

function looksLikeImage(file: File) {
  const type = (file.type || "").toLowerCase()
  if (type.startsWith("image/")) return true
  return /\.(png|jpe?g|webp|gif|heic|heif|bmp|avif|tiff?)$/i.test(file.name)
}

function safeFileName(name: string) {
  const cleaned = (name || "upload").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80)
  return cleaned || "upload"
}

async function readUploadError(response: Response, image: boolean) {
  if (response.status === 413) {
    return image
      ? "That image is too large. Use a smaller JPEG or PNG."
      : "That file is too large to send directly. Try a smaller PDF or PowerPoint."
  }
  try {
    const body = (await response.json()) as { error?: string }
    if (body?.error) return String(body.error)
  } catch {
    /* platform HTML error page */
  }
  return image ? "Could not upload that image." : "Could not upload that file."
}

async function uploadDirect(opts: {
  projectId: number | string
  file: File
  workspaceSectionId?: number | null
  evidenceKind?: string
  image: boolean
  originalBytes: number
}) {
  const body = new FormData()
  body.append("file", opts.file)
  body.append("originalBytes", String(opts.originalBytes))
  if (opts.workspaceSectionId) body.append("workspaceSectionId", String(opts.workspaceSectionId))
  if (opts.evidenceKind) body.append("evidenceKind", opts.evidenceKind)
  const response = await fetch(
    `/api/projects/workspace/${opts.projectId}/files`,
    withStudentApiInit({ method: "POST", body }),
  )
  if (!response.ok) throw new Error(await readUploadError(response, opts.image))
  const uploaded = (await response.json()) as { file?: { storage_url?: string }; storage_url?: string }
  const url = uploaded.file?.storage_url || uploaded.storage_url
  if (!url) throw new Error("Upload finished, but no file address came back.")
  return String(url)
}

function authHeaderRecord(): Record<string, string> {
  const headers = new Headers(withStudentApiInit().headers)
  const record: Record<string, string> = {}
  headers.forEach((value, key) => {
    record[key] = value
  })
  return record
}

async function uploadLarge(opts: {
  projectId: number | string
  file: File
  workspaceSectionId?: number | null
  evidenceKind?: string
  originalBytes: number
}) {
  const pathname = `projects/workspaces/project-${opts.projectId}/${Date.now()}-${safeFileName(opts.file.name)}`
  try {
    const blob = await upload(pathname, opts.file, {
      access: "public",
      handleUploadUrl: `/api/projects/workspace/${opts.projectId}/blob`,
      headers: authHeaderRecord(),
      contentType: opts.file.type || "application/octet-stream",
      multipart: opts.file.size > 5 * 1024 * 1024,
      clientPayload: JSON.stringify({
        workspaceSectionId: opts.workspaceSectionId ?? null,
        evidenceKind: opts.evidenceKind || "evidence",
        fileName: opts.file.name,
        byteSize: opts.file.size,
        originalBytes: opts.originalBytes,
      }),
    })
    if (!blob.url) throw new Error("Upload finished, but no file address came back.")
    return blob.url
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    if (/client token|upload/i.test(message)) {
      throw new Error("Could not upload that file. Use a .pptx or .pdf under 15 MB, or a photo under 30 MB, and try again.")
    }
    throw error
  }
}

async function convertStoredHeic(opts: {
  projectId: number | string
  url: string
  fileName: string
  workspaceSectionId?: number | null
  evidenceKind?: string
}) {
  const response = await fetch(
    `/api/projects/workspace/${opts.projectId}/images`,
    withStudentApiInit({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: opts.url,
        fileName: opts.fileName,
        workspaceSectionId: opts.workspaceSectionId ?? null,
        evidenceKind: opts.evidenceKind || "evidence",
      }),
    }),
  )
  if (!response.ok) throw new Error(await readUploadError(response, true))
  const uploaded = (await response.json()) as { url?: string }
  if (!uploaded.url) throw new Error("The photo uploaded, but it could not be converted to JPEG.")
  return uploaded.url
}

/** Upload a project report file and return its public URL. Throws a student-facing Error. */
export async function uploadProjectWorkspaceFile(opts: {
  projectId: number | string
  file: File
  workspaceSectionId?: number | null
  evidenceKind?: string
}): Promise<string> {
  const image = looksLikeImage(opts.file)
  const originalBytes = opts.file.size
  if (originalBytes <= 0) throw new Error("That file is empty.")
  if (originalBytes > ABSOLUTE_MAX_BYTES) {
    throw new Error(image ? "That photo is over 30 MB." : "That file is over 30 MB.")
  }
  const prepared = image ? await compressUploadImageFile(opts.file) : opts.file
  if (prepared.size <= 0) throw new Error("That file is empty.")

  if (opts.evidenceKind !== "slides" && prepared.size <= DIRECT_MAX_BYTES) {
    return uploadDirect({ ...opts, file: prepared, image, originalBytes })
  }
  const stored = await uploadLarge({ ...opts, file: prepared, originalBytes })
  const jpeg = prepared.type === "image/jpeg" || /\.jpe?g$/i.test(prepared.name)
  if (!image || jpeg) return stored
  return convertStoredHeic({ ...opts, url: stored, fileName: prepared.name })
}
