import type { Progress } from '../engine/progress.ts'
import { EXITS } from './exit.ts'
import { findLevel } from './find.ts'
import { MODULES, stageKey, type Module } from './modules.ts'

// Who should do what next, from what each student showed in the last lesson. The names the class sees are
// robots, never levels, and the groups change every week. The teacher can move anyone.

export type Who = { id: string; name: string; p: Progress }
export type Need = 'again' | 'practise' | 'on'
export type Placed = { s: Who; need: Need; why: string; score: number }
/** Practice at the right size for the idea of each lesson: one to settle it, one to push it. */
export const PRACTICE: Record<string, [string, string]> = {
  m0: ['m2-corner', 'j-ward-bed'], m1: ['j-port-scan', 'j-port-barrier'], m2: ['j-wh-patrol', 'f-dog-stairs'], m3: ['j-trk-stairs', 'j-trk-hex'], m4: ['j-res-map', 'f-arm-guard'], m5: ['j-farm-gate', 'm5-dock'],
  m6: ['m6-both', 'f-dog-lane'], m7: ['p-count', 'f-dog-patrol'], m8: ['p-var', 'f-worker-stack'], m9: ['f-clean-rows', 'f-clean-room'], m10: ['f-home-fetch', 'f-street-busy'], m11: ['j-ward-colour', 'j-res-deep'],
}
export const GROUPS: Record<Need, { board: string; robot: string; teacher: string; line: string }> = {
  again: { board: 'Team Rover', robot: 'rover', teacher: 'Go over it again', line: 'Sit with this group first. Three minutes is usually enough.' },
  practise: { board: 'Team Quad', robot: 'drone', teacher: 'Nearly there', line: 'They have the idea and need to use it once more.' },
  on: { board: 'Team Canine', robot: 'dog', teacher: 'Ready for more', line: 'Give them something that needs a decision, not more of the same.' },
}
const levelsOf = (m: Module) => m.stages.flatMap((s) => (s.k === 'level' ? [s.id] : []))
/** One student, one lesson. Reasons are shown to the teacher, so nothing is decided out of sight. */
export function place(s: Who, m: Module): Placed {
  const p = s.p, a = p.quiz[`exit:${m.id}`], b = p.quiz[`exit2:${m.id}`], ids = levelsOf(m)
  const stuck = ids.find((x) => !p.done[`l:${x}`] && (p.tries[x] ?? 0) >= 4), missed = ids.filter((x) => !p.done[`l:${x}`]).length
  const stars = ids.reduce((n, x) => n + (p.done[`l:${x}`]?.stars ?? 0), 0), full = ids.length ? stars / (ids.length * 3) : 1, hints = Math.max(0, ...ids.map((x) => p.hints[x] ?? 0))
  const score = (a ? (a.ok ? 2 : b?.ok ? 1 : 0) : 0.8) + (a?.ok ? (a.c ?? 1) * 0.3 : 0) + full * 1.5 - missed * 0.4 - (hints >= 3 ? 0.3 : 0)
  const as = (need: Need, why: string): Placed => ({ s, need, why, score })
  if (!m.stages.some((_, i) => p.done[stageKey(m, i)])) return as('again', 'Has not started this lesson')
  if (a && !a.ok && !b?.ok) return as('again', a.c === 2 ? 'Certain of a wrong answer' : 'Missed the quick check twice')
  if (stuck) return as('again', `Stuck on ${findLevel(stuck)?.title ?? 'a challenge'}`)
  if (a && !a.ok) return as('practise', 'Got it on the second go')
  if (missed) return as('practise', `${missed} challenge${missed === 1 ? '' : 's'} left to finish`)
  if (a?.c === 0) return as('practise', 'Right, but was guessing')
  if (hints >= 3) return as('practise', 'Needed all three hints')
  return a ? as('on', full >= 0.8 ? 'Sure of it, with a clean run' : 'Sure of it') : as('practise', 'No quick check yet')
}
export const place3 = (list: Who[], m: Module) => { const all = list.map((s) => place(s, m)); return { again: all.filter((x) => x.need === 'again'), practise: all.filter((x) => x.need === 'practise'), on: all.filter((x) => x.need === 'on') } }
/** Pairs a little apart, so one can explain and neither is lost: the top half with the bottom half, in order. */
export function pairs(list: Who[], m: Module): Placed[][] {
  const by = list.map((s) => place(s, m)).sort((a, b) => b.score - a.score), half = Math.floor(by.length / 2)
  const out = Array.from({ length: half }, (_, i) => [by[i], by[i + half]])
  if (by.length % 2 && out.length) out[out.length - 1].push(by[by.length - 1]); else if (by.length === 1) return [by]
  return out
}
export function taskFor(need: Need, m: Module) {
  const [settle, push] = PRACTICE[m.id]
  return need === 'again' ? { text: EXITS[m.id].fix.say, href: `#handbook-${m.id}`, link: 'Read it together' } : need === 'practise' ? { text: findLevel(settle)!.title, href: `#level-${settle}`, link: 'Open' } : { text: findLevel(m.stretch ?? push)!.title, href: `#level-${m.stretch ?? push}`, link: 'Open', more: findLevel(push)!.title }
}
/** The lesson most of the class did last: the one groups are made from. */
export const lastLesson = (list: Who[]) => [...MODULES].reverse().find((m) => list.filter((s) => s.p.quiz[`exit:${m.id}`]).length >= Math.max(1, list.length * 0.3)) ?? null
