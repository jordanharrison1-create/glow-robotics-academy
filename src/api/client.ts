import { setOffset } from '../../engine/clock.ts'
import { ls, makeStore } from '../store.ts'
import type { BoardId } from '../../content/daily.ts'

// One place that talks to the Academy server (server/). With no server behind the page, as in the
// preview, everything runs on the device and is clearly labelled as a demo.

export type ClassSettings = { league: boolean; /** Class matches: any time, only while a lesson is running, or not at all. */ matches: 'on' | 'lesson' | 'off'; /** Every kind of match is open, whatever has been finished. */ matchAll: boolean; crews: boolean; pace: 'together' | 'own'; open: number; /** Parents may sign in with a code. */ families: boolean; /** The timetable: first lesson, and weekdays from 1 for Monday. */ start: string; days: number[]; /** Who can get in: anyone with the code, only with a login card or school account, or nobody new. */ join: 'open' | 'cards' | 'closed'; /** Students pass tablets round. */ shared: boolean; /** Glow Group ran the workshop with this class. */ workshop: boolean; /** Which lessons the plan uses. */ course: Course; /** Two classes back to back. */ double: boolean; /** The class Studio mission at the top this week. */ mission: string }
export type Course = 'six' | 'twelve' | 'year'
export type ClassInfo = { id: string; name: string; code: string; settings: ClassSettings; retainUntil: string; students?: number; /** False for a class another teacher shared with me. */ own?: boolean }
export type Me =
  | { user: null; closed?: string }
  | { user: { kind: 'teacher'; id: string; name: string; email: string | null; status: 'pending' | 'approved' | 'denied'; admin: boolean; school: string | null } }
  | { user: { kind: 'student'; id: string; name: string; classId: string; shared: boolean }; class: { name: string; settings: ClassSettings }; comeback: string; family: string | null; nudge: { text: string; t: number } | null }
  | { user: { kind: 'family' } }
export type Kid = { id: string; name: string; class: string; done: string[]; rank: string; badges: string[]; grades?: Record<string, number>; drives: { kind: string; time: number }[]; start: string; days: number[]; course?: ClassSettings['course'] }
export type RosterEntry = { id: string; name: string; comeback: string; family: string | null; account: boolean; lastSeen: number | null; state: unknown; /** Stars our own run of each saved program earned. */ checked: Record<string, number>; marks: unknown }
/** Something to settle before the student carries on. */
export type AskUser = { kind: 'who'; name: string } | { kind: 'guest'; steps: number; writing: number } | { kind: 'held'; id: string; name: string; cls: string; steps: number; writing: number }
export type LeagueRow = { id: string; rank: number; name: string; time: number; blocks: number; bumps: number; /** How much of their first time has gone, as a percentage. */ cut?: number; me: boolean; reacts: Record<string, number>; mine: string | null }
export type LeagueView = { total: { done: number; of: number }; best: number | null; half: boolean; small: boolean; boards: Record<BoardId, LeagueRow[]>; you: { posted: boolean; first: number | null; time: number; blocks: number } | null }
export type LeagueDesk = { rows: { id: string; name: string; time: number; blocks: number; first: number; posted: boolean }[]; of: number }
export type Backend = { status: 'checking' | 'demo' | 'online' | 'offline'; config: { google: boolean; microsoft: boolean; devLogin: boolean } | null; me: Me | null; classes: ClassInfo[]; activeClass: string | null; saved: boolean; ask: AskUser | null }

export const backend = makeStore<Backend>({ status: 'checking', config: null, me: null, classes: [], activeClass: null, saved: true, ask: null })
export const setBackend = (p: Partial<Backend>) => backend.set({ ...backend.get(), ...p })
export const useBackend = <U,>(f: (b: Backend) => U) => backend.use(f)

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
const CLOCK = 'glow-clock'
setOffset(Number(ls.get(CLOCK)) || 0)
/** School tablets are often on the wrong date. Every answer says what time it really is. */
function setClock(r: Response) {
  const t = Date.parse(r.headers.get('date') ?? '')
  if (!t || r.headers.get('age')) return
  const out = t - Date.now()
  setOffset(out)
  if (Math.abs(out) > 60_000) ls.set(CLOCK, String(out)); else ls.del(CLOCK)
}
/** Later in the course a save is about 50 KB. Packed, it is under 10. */
async function pack(text: string): Promise<Blob | null> {
  if (text.length < 3000 || typeof CompressionStream === 'undefined') return null
  try { return await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob() } catch { return null }
}
export async function api<T>(path: string, init: { method?: string; body?: unknown; timeout?: number; keepalive?: boolean } = {}): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), init.timeout ?? 20_000)
  const text = init.body !== undefined ? JSON.stringify(init.body) : undefined
  const small = text && !init.keepalive ? await pack(text) : null
  try {
    const r = await fetch(path, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'), credentials: 'same-origin', keepalive: init.keepalive, signal: ctrl.signal,
      headers: text !== undefined ? { 'content-type': 'application/json', ...(small ? { 'content-encoding': 'gzip' } : {}) } : undefined, body: small ?? text,
    })
    setClock(r)
    const data = (r.headers.get('content-type') ?? '').includes('application/json') ? await r.json() : null
    if (!r.ok || data === null) throw new ApiError(r.status, (data as { error?: string } | null)?.error ?? 'The Academy server could not be reached.')
    return data as T
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(0, 'You seem to be offline. Your work is safe on this device.')
  } finally {
    clearTimeout(timer)
  }
}
export const isPreview = import.meta.env.MODE === 'preview'
export const student = (b: Backend) => (b.me?.user?.kind === 'student' ? (b.me as Extract<Me, { comeback: string }>) : null)
export const teacher = (b: Backend) => (b.me?.user?.kind === 'teacher' ? b.me.user : null)
export const family = (b: Backend) => b.me?.user?.kind === 'family'
