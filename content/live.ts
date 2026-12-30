import { openNext, TIMES, type Part } from './lessons.ts'
import { MODULES, STAGE_NAME, type Module } from './modules.ts'
import { WORLD } from './world.ts'

// A live lesson: the teacher's lesson player tells student screens where the class has got to.
// Only fixed content is ever sent, so there is nothing for anyone to type or moderate.

export type Live = { m: string; k: Part; eyes: boolean; vote: boolean }
/** What a student's screen gets. `mine` is their own vote. */
export type LiveSeen = { live: Live | null; mine: number | null }
/** What the teacher's screen gets. Votes are counted, never named. */
export type LiveCount = { live: Live | null; here: number; done: number; votes: number[] }

/** Eyes up lets go by itself, so a closed laptop never leaves a class locked. */
export const EYES_FOR = 3 * 60_000
/** A lesson the teacher forgot to end stops guiding screens after this long. */
export const LIVE_FOR = 60 * 60_000

export function cleanLive(x: unknown): Live | null {
  const r = (x ?? {}) as Record<string, unknown>
  const m = MODULES.find((y) => y.id === r.m), t = TIMES.find((y) => y[0] === r.k)
  return m && t ? { m: m.id, k: t[0], eyes: r.eyes === true, vote: r.vote === true } : null
}
/** The step of the module that goes with each part of the class. */
export function stageOf(m: Module, k: Part): number {
  const first = (...kinds: string[]) => m.stages.findIndex((s) => kinds.includes(s.k))
  const n = k === 'hook' ? first('recall', 'level')
    : k === 'predict' ? first('idea', 'trace', 'predict', 'watch', 'build', 'meet', 'plan', 'present', 'case')
    : k === 'main' ? m.stages.findIndex((s, i) => (s.k === 'level' || s.k === 'case' || s.k === 'openrun' || s.k === 'boss') && !(m.n === 0 && i === 0))
    : k === 'share' ? first('world') : first('exit')
  return Math.max(0, n)
}
export function guide(l: Live) {
  const m = MODULES.find((x) => x.id === l.m)!, i = stageOf(m, l.k), s = m.stages[i]
  return { module: m, stage: i, href: `#${m.id}-${i + 1}`, step: s.k === 'level' ? s.role : STAGE_NAME[s.k], text: openNext(l.m, l.k), part: TIMES.find((t) => t[0] === l.k)![1] }
}
export const voteOf = (id: string) => ({ ask: WORLD[id].ask, options: WORLD[id].options })
