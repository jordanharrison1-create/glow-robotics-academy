import { rng } from '../engine/maths.ts'
import type { Progress } from '../engine/progress.ts'
import { moduleDone } from './game.ts'
import { coreOf, MODULES } from './modules.ts'

// Crews: three or four students who share a score for four weeks. Everybody can earn the same three points a week,
// whatever they are working on, so nobody is the weak link for being slower.

export const BLOCK = 4, MOST = 3
export const CREW_NAMES = ['Axle', 'Beacon', 'Circuit', 'Gyro', 'Orbit', 'Piston', 'Relay', 'Torque', 'Vector', 'Flux', 'Pivot', 'Sonar', 'Lumen', 'Gantry', 'Rotor']
export const POINTS = [
  { id: 'module', name: 'Finish a module', line: 'Or a stretch task, if you are up to date.' },
  { id: 'league', name: 'Finish the League mission', line: 'It counts whether or not it goes on the board.' },
  { id: 'better', name: 'Beat your own earlier result', line: 'A quicker or shorter program, or a better League run.' },
] as const
export type PointId = (typeof POINTS)[number]['id']
export type Got = Record<PointId, boolean>

const DAY = 864e5
export const addWeeks = (week: string, n: number) => new Date(Date.parse(`${week}T12:00:00Z`) + n * 7 * DAY).toISOString().slice(0, 10)
/** 0 for the first week of a block. Past 3, or before it began, it is over. */
export const weekIn = (start: string, week: string) => Math.round((Date.parse(week) - Date.parse(start)) / (7 * DAY))
/** How many crews a class makes: fours, with threes where it does not divide. */
export const crewCount = (n: number) => Math.max(1, Math.min(CREW_NAMES.length, Math.ceil(n / 4)))

/** Mixes the class. Of many shuffles it keeps the one that puts the fewest people back with somebody they were just with. */
export function mix(ids: string[], before: string[][], seed: number): string[][] {
  const r = rng(seed), n = crewCount(ids.length), met = new Set(before.flatMap((c) => c.flatMap((a) => c.map((b) => `${a} ${b}`))))
  let best: string[][] = [], least = Infinity
  for (let t = 0; t < 60 && least > 0; t++) {
    const l = [...ids]
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] }
    const crews = Array.from({ length: n }, (_, k) => l.filter((_, i) => i % n === k))
    const again = crews.reduce((s, c) => s + c.reduce((q, a, i) => q + c.slice(i + 1).filter((b) => met.has(`${a} ${b}`)).length, 0), 0)
    if (again < least) { least = again; best = crews }
  }
  return best
}
/** A module, or a stretch task, finished in this week. `in` says whether a moment falls in it, in Irish time. */
export const finished = (p: Progress, within: (t: number) => boolean) => MODULES.some((m) =>
  (moduleDone(p, m.id) && within(Math.max(...coreOf(m).map((s) => p.done[s.key!].t)))) || (!!m.stretch && !!p.done[`l:${m.stretch}`] && within(p.done[`l:${m.stretch}`].t)))
export const count = (g: Got) => POINTS.reduce((n, p) => n + (g[p.id] ? 1 : 0), 0)
/** One week of a crew: the average of whoever was there. */
export const average = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)

export type CrewRow = { id: string; name: string; /** Out of 3 for each week so far. */ weeks: number[]; total: number; mine: boolean }
export type CrewsView = { on: boolean; start: string; week: number; rows: CrewRow[]; /** The people in your crew. */ mates: string[]; /** Your own three this week. Nobody else is shown them. */ got: Got | null; away: boolean }
export type CrewsDesk = { on: boolean; start: string; week: number; rows: CrewRow[]; people: { id: string; name: string; crew: string | null; away: boolean; paused: boolean; n: number }[]; matches: { a: string; b: string; what: string; state: string; t: number }[] }
