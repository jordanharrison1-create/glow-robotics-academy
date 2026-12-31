import { cleanProgress, type Progress } from '../../engine/progress.ts'
import { now } from '../../engine/clock.ts'
import { ls } from '../store.ts'

// Work that has nowhere to go just now. Two kinds, kept apart from the record on screen:
//   held:  one student's unsaved work, left when their sign-in ended. Only that student gets it back.
//   guest: work done on this device before anyone signed in. Whoever signs in next is asked whether it is theirs.

export type Held = { id: string; name: string; cls: string; code: string; t: number; p: Progress }
const HELD = 'glow-held', GUEST = 'glow-guest', DAYS = 60
const read = <T,>(k: string): T | null => { try { return JSON.parse(ls.get(k) ?? 'null') as T | null } catch { return null } }

export function heldAll(): Held[] {
  const all = read<Held[]>(HELD)
  return Array.isArray(all) ? all.filter((x) => x && typeof x.id === 'string' && now() - x.t < DAYS * 864e5).map((x) => ({ ...x, p: cleanProgress(x.p) })) : []
}
const write = (l: Held[]) => (l.length ? ls.set(HELD, JSON.stringify(l.slice(-8))) : ls.del(HELD))
export function hold(x: Omit<Held, 't'>) { write([...heldAll().filter((y) => y.id !== x.id), { ...x, t: now() }]) }
/** Takes back a student's own work. If the teacher deleted and re-added them they have a new record, so the same name in the same class counts, once they agree. */
export function takeHeld(id: string) { const all = heldAll(), mine = all.find((x) => x.id === id); if (mine) write(all.filter((x) => x !== mine)); return mine?.p ?? null }
export const likeMine = (name: string, cls: string) => heldAll().find((x) => x.name === name && x.cls === cls) ?? null

export const setGuest = (p: Progress | null) => (p ? ls.set(GUEST, JSON.stringify(p)) : ls.del(GUEST))
export function getGuest(): Progress | null { const g = read<unknown>(GUEST); return g ? cleanProgress(g) : null }
