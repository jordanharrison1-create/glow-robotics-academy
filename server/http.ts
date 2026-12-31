import type { IncomingMessage, ServerResponse } from 'node:http'
import { promisify } from 'node:util'
import { gunzip, gzip } from 'node:zlib'

const unzip = promisify(gunzip)

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export function json(res: ServerResponse, status: number, body: unknown, headers: Record<string, string | string[]> = {}) {
  const text = JSON.stringify(body), h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  // A class's work packs down to about a tenth, which matters when thirty screens share one connection.
  if (text.length > 1400 && String(res.req?.headers['accept-encoding'] ?? '').includes('gzip')) {
    return void gzip(text, { level: 5 }, (e, z) => {
      if (res.destroyed) return
      res.writeHead(status, e ? h : { ...h, 'content-encoding': 'gzip', vary: 'accept-encoding' })
      res.end(e ? text : z)
    })
  }
  res.writeHead(status, h)
  res.end(text)
}
export function redirect(res: ServerResponse, to: string, headers: Record<string, string | string[]> = {}) {
  res.writeHead(302, { location: to, 'cache-control': 'no-store', ...headers })
  res.end()
}
/** Reads a JSON body. Changes must be sent as JSON, which also stops forms on other sites posting here. */
export async function readJson(req: IncomingMessage, limit = 20_000): Promise<Record<string, unknown>> {
  if (!(req.headers['content-type'] ?? '').includes('application/json')) throw new HttpError(415, 'Send JSON')
  let size = 0
  const chunks: Buffer[] = []
  for await (const c of req) {
    size += (c as Buffer).length
    if (size > limit) throw new HttpError(413, 'That is too large to save')
    chunks.push(c as Buffer)
  }
  let v: unknown, raw = Buffer.concat(chunks)
  if (req.headers['content-encoding'] === 'gzip') raw = await unzip(raw, { maxOutputLength: limit }).catch((e: { code?: string }) => { throw new HttpError(e.code === 'ERR_BUFFER_TOO_LARGE' ? 413 : 400, e.code === 'ERR_BUFFER_TOO_LARGE' ? 'That is too large to save' : 'Bad data') })
  try { v = JSON.parse(raw.toString('utf8') || '{}') } catch { throw new HttpError(400, 'Bad JSON') }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'Bad JSON')
  return v as Record<string, unknown>
}
export function cookies(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0) try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()) } catch { /* not one of ours */ }
  }
  return out
}
/** Without a maxAge the cookie goes when the browser is closed, which is what a shared tablet needs. */
export const setCookie = (name: string, value: string, o: { maxAge?: number; secure: boolean }) =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax${o.maxAge === undefined ? '' : `; Max-Age=${o.maxAge}`}${o.secure ? '; Secure' : ''}`

/** A small rate limiter. Enough for one server. */
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; t: number }>()
  return (key: string) => {
    const now = Date.now()
    const h = hits.get(key)
    if (!h || now - h.t > windowMs) {
      if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.t > windowMs) hits.delete(k)
      hits.set(key, { n: 1, t: now })
      return true
    }
    return ++h.n <= max
  }
}
/** The caller's address. Only believes the forwarded header as far as our own proxy wrote it. */
export function clientIp(req: IncomingMessage, proxies: number, header = '') {
  const told = header && req.headers[header]
  if (typeof told === 'string' && told) return told
  const chain = String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  return (proxies > 0 && chain[chain.length - proxies]) || req.socket.remoteAddress || '?'
}
export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
