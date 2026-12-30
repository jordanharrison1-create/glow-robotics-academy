import { makeStore } from '../store.ts'

// One place that talks to the Academy server (server/). With no server behind the page, as in the
// preview, everything runs on the device and is clearly labelled as a demo.

export type ClassSettings = { league: boolean; pace: 'together' | 'own'; open: number; /** Parents may sign in with a code. */ families: boolean; /** The timetable: first lesson, and weekdays from 1 for Monday. */ start: string; days: number[] }
export type ClassInfo = { id: string; name: string; code: string; settings: ClassSettings; retainUntil: string; students?: number }
export type Me =
  | { user: null }
  | { user: { kind: 'teacher'; id: string; name: string; email: string | null; status: 'pending' | 'approved' | 'denied'; admin: boolean; school: string | null } }
  | { user: { kind: 'student'; id: string; name: string; classId: string }; class: { name: string; settings: ClassSettings }; comeback: string; family: string | null; nudge: { text: string; t: number } | null }
  | { user: { kind: 'family' } }
export type Kid = { id: string; name: string; class: string; done: string[]; rank: string; badges: string[]; grades?: Record<string, number>; drives: { kind: string; time: number }[]; start: string; days: number[] }
export type RosterEntry = { id: string; name: string; comeback: string; family: string | null; account: boolean; lastSeen: number | null; state: unknown }
export type LeagueRow = { id: string; who: number; name: string; time: number; blocks: number; bumps: number; me: boolean; reacts: Record<string, number>; mine: string | null }
export type Backend = { status: 'checking' | 'demo' | 'online' | 'offline'; config: { google: boolean; microsoft: boolean; devLogin: boolean } | null; me: Me | null; classes: ClassInfo[]; activeClass: string | null; saved: boolean }

export const backend = makeStore<Backend>({ status: 'checking', config: null, me: null, classes: [], activeClass: null, saved: true })
export const setBackend = (p: Partial<Backend>) => backend.set({ ...backend.get(), ...p })
export const useBackend = <U,>(f: (b: Backend) => U) => backend.use(f)

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export async function api<T>(path: string, init: { method?: string; body?: unknown; timeout?: number; keepalive?: boolean } = {}): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), init.timeout ?? 20_000)
  try {
    const r = await fetch(path, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'), credentials: 'same-origin', keepalive: init.keepalive, signal: ctrl.signal,
      headers: init.body !== undefined ? { 'content-type': 'application/json' } : undefined, body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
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
