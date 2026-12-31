import { createHash } from 'node:crypto'
import { findLevel } from '../content/find.ts'
import { XP } from '../content/game.ts'
import type { Level } from '../content/levels.ts'
import { judgeRun, runCheck, stopEarly } from '../engine/judge.ts'
import { validProgram } from '../engine/program.ts'
import type { Progress } from '../engine/progress.ts'
import { parsePython } from '../engine/python.ts'
import { runAll, type Sim } from '../engine/sim.ts'
import type { Program } from '../engine/types.ts'

// A browser can send any result it likes, so the server runs each saved program again and keeps its own
// note of what that program really earned. Teachers and families see results through that note.

/** By mission: the stars our own run earned (0 is "did not work"), and which program that was. */
export type Checked = Record<string, { s: number; h: string }>
export const printOf = (py: string) => createHash('sha256').update(py).digest('base64url').slice(0, 12)

/** The stars a program earns, or 0. The options in the editor include wobbly wheels, so a pass there counts too. */
export function starsFor(level: Level, py: string): number {
  let program: Program
  try { program = parsePython(py) } catch { return 0 }
  if (!validProgram(program)) return 0
  let best = 0
  for (const real of [false, true]) {
    const runs: Sim[] = []
    for (const site of level.sites) { const s = runAll(site, program, { maxTime: level.maxTime, seed: 5, real }, stopEarly(level)); if (!judgeRun(s, level).pass) break; runs.push(s) }
    if (runs.length === level.sites.length) best = Math.max(best, 1 + level.stars.filter((c) => runs.every((s) => runCheck(c, s, level).ok)).length)
    if (best === 3 || (best && !real)) break
  }
  return best
}
/** Missions we can run again. Studio missions live in a link, and League ones are run when they are sent in. */
const known = (id: string) => (/^(s|g|league)-/.test(id) ? undefined : findLevel(id))
export const toCheck = (p: Progress, c: Checked) => Object.entries(p.best).filter(([id, b]) => known(id) && c[id]?.h !== printOf(b.py)).map(([id]) => id)

/** The record as far as we can stand over it. A mission with no working program behind it does not count. */
export function honest(p: Progress, c: Checked): Progress {
  const done = { ...p.done }, xp = { ...p.xp }
  for (const [k, d] of Object.entries(p.done)) {
    const id = k.slice(2)
    if (!k.startsWith('l:') || !known(id)) continue
    const b = p.best[id], seen = c[id]
    if (!b || (seen && !seen.s)) { delete done[k]; delete xp[k]; continue }
    // Not run yet: believed until it is, which takes a second or two.
    const stars = seen ? Math.min(d.stars ?? 1, Math.max(seen.s, 1)) : d.stars
    if (stars !== d.stars) { done[k] = { ...d, stars }; if (xp[k]) xp[k] = Math.max(0, xp[k] - ((d.stars ?? 1) - (stars ?? 1)) * XP.star) }
  }
  return { ...p, done, xp }
}

type Job = { student: string; id: string }
/** Runs waiting programs one at a time, letting other requests in between. */
export function checker(load: (student: string) => { p: Progress; c: Checked } | null, save: (student: string, c: Checked) => void) {
  const jobs: Job[] = [], waiting = new Set<string>()
  let busy = false, idle: (() => void)[] = []
  function next() {
    const j = jobs.shift()
    if (!j) { busy = false; idle.forEach((f) => f()); idle = []; return }
    busy = true
    waiting.delete(`${j.student} ${j.id}`)
    try {
      const x = load(j.student), b = x?.p.best[j.id], level = b && known(j.id)
      if (x && b && level && x.c[j.id]?.h !== printOf(b.py)) save(j.student, { ...x.c, [j.id]: { s: starsFor(level, b.py), h: printOf(b.py) } })
    } catch (e) { console.error('check', j.id, (e as Error).message) }
    setImmediate(next)
  }
  return {
    add(student: string, p: Progress, c: Checked) {
      for (const id of toCheck(p, c)) { const k = `${student} ${id}`; if (!waiting.has(k) && jobs.length < 5000) { waiting.add(k); jobs.push({ student, id }) } }
      if (!busy && jobs.length) { busy = true; setImmediate(next) }
    },
    /** For tests. */
    done: () => (busy ? new Promise<void>((r) => idle.push(r)) : Promise.resolve()),
  }
}
