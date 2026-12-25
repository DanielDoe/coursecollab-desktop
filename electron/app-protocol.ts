import { createRendererCache } from './renderer-cache'
import { app, net, protocol, session, type Session } from 'electron'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'

export const APP_PROTOCOL_SCHEME = 'app'
export const APP_PROTOCOL_HOST = 'localhost'

const MIME_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

export function usePackagedRenderer(): boolean {
  return app.isPackaged || process.env.CC_PACKAGED_PREVIEW === '1'
}

export function getAppOrigin(): string {
  return `${APP_PROTOCOL_SCHEME}://${APP_PROTOCOL_HOST}`
}

export function resolvePackagedApiOrigin(): string {
  const raw =
    process.env.VITE_API_URL?.trim() ||
    process.env.COURSECOLLAB_URL?.trim() ||
    'https://course-collab.com'
  return raw.replace(/\/+$/, '')
}

/** Must run before `app.ready` so Chromium treats `app://` like a real origin. */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_PROTOCOL_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
      },
    },
  ])
}

function distRoot(): string {
  return normalize(join(__dirname, '../dist'))
}

const assets = createRendererCache(path => readFile(path))

let rendererOverrideRoot: string | null = null

/** Prefer a screen pack downloaded on restart over the screens shipped inside the app. */
export function setRendererOverrideRoot(root: string | null): void {
  assets.clear()
  rendererOverrideRoot = root && existsSync(join(root, 'index.html')) ? normalize(root) : null
}

function activeDistRoot(): string {
  return rendererOverrideRoot ?? distRoot()
}

function rewriteProxyCookies(headers: Headers): Headers {
  const next = new Headers(headers)
  const cookies = typeof next.getSetCookie === 'function' ? next.getSetCookie() : []
  if (cookies.length === 0) return next

  next.delete('set-cookie')
  for (const cookie of cookies) {
    next.append(
      'set-cookie',
      cookie.replace(/;\s*Secure/gi, '').replace(/;\s*Domain=[^;]*/gi, ''),
    )
  }
  return next
}

async function serveDistFile(pathname: string): Promise<Response> {
  const root = activeDistRoot()
  const relative = decodeURIComponent(pathname).replace(/^\/+/, '')
  const requested = normalize(join(root, relative))
  if (!requested.startsWith(root + sep) && requested !== root) {
    return new Response('Not found', { status: 404 })
  }
  const asset = requested.startsWith(join(root, 'assets') + sep)
  const immutable = asset && /-[a-zA-Z0-9_-]{8}\.(?:m?js|css|woff2?|wasm|png|webp|svg)$/.test(requested)
  const filePath = asset || (extname(relative) && existsSync(requested)) ? requested : join(root, 'index.html')
  let data: Buffer
  try {
    data = await (immutable ? assets.get(filePath) : readFile(filePath))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
    }
    throw error
  }
  return new Response(data, {
    headers: {
      'content-type': MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': immutable ? 'private, max-age=31536000, immutable' : 'no-cache',
    },
  })
}

async function proxyApiRequest(request: Request, url: URL): Promise<Response> {
  const dest = `${resolvePackagedApiOrigin()}${url.pathname}${url.search}`
  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.delete('origin')
  headers.delete('referer')

  const init: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    signal: request.signal,
    headers,
    redirect: 'manual',
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body
    init.duplex = 'half'
  }

  const response = await net.fetch(dest, {
    ...init,
    bypassCustomProtocolHandlers: true,
  })
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: rewriteProxyCookies(response.headers),
  })
}

export function registerAppProtocol(targetSession: Session = session.defaultSession): void {
  if (targetSession.protocol.isProtocolHandled(APP_PROTOCOL_SCHEME)) return

  targetSession.protocol.handle(APP_PROTOCOL_SCHEME, async (request) => {
    try {
      const url = new URL(request.url)
      if (url.pathname.startsWith('/api/')) {
        return await proxyApiRequest(request, url)
      }
      return await serveDistFile(url.pathname)
    } catch (error) {
      console.error('[desktop] app protocol failed', request.url, error)
      return new Response('Desktop shell failed to load', {
        status: 500,
        headers: { 'content-type': 'text/plain' },
      })
    }
  })
}
