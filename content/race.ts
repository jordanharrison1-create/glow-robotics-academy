import type { Gate } from '../engine/drive.ts'
import type { Rival } from '../engine/pilot.ts'
import { runCheck, stopEarly } from '../engine/judge.ts'
import { parsePython } from '../engine/python.ts'
import { FEEL, runAll, topSpeed } from '../engine/sim.ts'
import { robotOf, type Site, type Zone } from '../engine/types.ts'
import type { Course } from './drive.ts'
import type { Level } from './levels.ts'

// Hands against code. Any mission with one site and a program that solves it becomes a race: the same job, driven
// by hand, with the program running beside you. It works for missions that students build too.

export type Race = Course & { against: { name: string; run: Rival }; back: string }

const middle = (z: Zone, air: boolean): Gate => ({ x: z.x + z.w / 2, y: z.y + z.h / 2, r: Math.max(air ? 18 : 13, Math.min(24, Math.max(z.w, z.h) / 2 + 3)) })
/** Null when the mission is about something hands can't show, such as stopping exactly 12 cm away or counting beeps. */
export function raceOf(l: Level, py: string, o: { key: string; name: string; back: string }): Race | null {
  if (l.sites.length !== 1 || !py.trim()) return null
  const from = l.sites[0], kind = robotOf(from), air = kind === 'drone', find = (n: string) => from.zones.find((z) => z.name === n)
  const work = l.checks.filter((c) => c.k === 'placed' || c.k === 'cover')
  const names = l.checks.flatMap((c) => (c.k === 'visit' ? c.zones : [])), end = l.checks.find((c) => c.k === 'end')
  if (end && names[names.length - 1] !== end.zone) names.push(end.zone)
  const zones = names.map(find)
  if (zones.some((z) => !z) || (kind === 'arm' && !work.length)) return null
  const gates = work.length ? [] : zones.map((z) => middle(z!, air))
  if (!work.length && l.checks.some((c) => c.k === 'home')) gates.push({ x: from.start.x, y: from.start.y, r: 14 })
  if (!work.length && !gates.length) return null
  // Both sides get the same motors: where the program still does the job at hand speed, that is the one to beat
  let s
  try { const f = runAll({ ...from, quick: true }, parsePython(`robot.speed(${Math.round((topSpeed({ ...from, quick: true }) * 0.6) / 5) * 5})\n${py}`), { maxTime: l.maxTime }, stopEarly(l)); if (l.checks.every((c) => runCheck(c, f, l).ok)) s = f } catch { /* the ordinary speed, then */ }
  if (!s) try { s = runAll(from, parsePython(py), { maxTime: l.maxTime }, stopEarly(l)) } catch { return null }
  if (s.status === 'error' || s.status === 'water' || s.status === 'edge' || s.t < 1.5 || (gates.length === 1 && Math.hypot(from.start.x - gates[0].x, from.start.y - gates[0].y) < 25) || s.trace.length < 4) return null
  // When the program reached each stop, and how far it went, which says how long a person should need
  const splits: number[] = []
  let far = 0, turned = 0
  s.trace.forEach((p, i, a) => {
    const g = gates[splits.length], q = a[i - 1]
    if (g && Math.hypot(p.x - g.x, p.y - g.y) < g.r) splits.push(p.t)
    if (q) { far += Math.hypot(p.x - q.x, p.y - q.y); turned += Math.abs(((p.h - q.h + 540) % 360) - 180) }
  })
  if (gates.length && splits.length < gates.length) return null
  const time = Math.round((gates.length ? splits[splits.length - 1] : s.t) * 10) / 10
  const grabs = work.some((c) => c.k === 'placed') ? s.events.filter((e) => e.type === 'grab').length : 0, easy = kind === 'dog' ? 0.5 : kind === 'courier' ? 0.55 : 0.68
  const need = kind === 'arm' ? 1 + grabs * 6 : far / (FEEL[kind].top * easy) + turned / 260 + grabs * 2.4 + 0.8
  const half = (v: number) => Math.round(v * 2) / 2, gold = Math.max(2, half(need)), site: Site = { ...from, id: `${from.id}-race` }
  return {
    kind, name: l.title, line: '', how: work.length ? l.brief : `Reach ${gates.length === 1 ? 'the stop' : `all ${gates.length} stops in order`} before the program does. It has the same motors as you do here, never gets tired and never takes a short cut.`,
    site, gates, ...(work.length ? { job: { checks: work } } : {}), max: 240, times: [gold, half(gold * 1.35), half(gold * 2.2)], key: o.key, back: o.back,
    against: { name: o.name, run: { time, splits, trace: s.trace.map((p) => [p.t, p.x, p.y, p.h, p.z ?? 0]) } },
  }
}
