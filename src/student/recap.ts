import { findLevel } from '../../content/find.ts'
import { modulesDone, rankOf, totalXp } from '../../content/game.ts'
import type { Level } from '../../content/levels.ts'
import type { Progress } from '../../engine/progress.ts'
import { parsePython } from '../../engine/python.ts'
import { runAll } from '../../engine/sim.ts'
import { stopEarly } from '../../engine/judge.ts'
import { robotOf } from '../../engine/types.ts'
import type { Program, RobotKind } from '../../engine/types.ts'

const CREW: Record<RobotKind, string> = { rover: 'a rover', drone: 'a drone', dog: 'a robot dog', arm: 'a factory arm', mower: 'a mower', worker: 'a factory humanoid', humanoid: 'a humanoid', courier: 'a delivery robot', cleaner: 'a home cleaner' }
export type Slide = { big: string; small: string; run?: { l: Level; prog: Program }; tone: 'teal' | 'coral' | 'amber' | 'blue' }
/** The student's course as a short film. Every number comes from their own saved work. */
export function recapOf(p: Progress, name: string): Slide[] {
  const runs = Object.entries(p.best).flatMap(([id, b]) => { const l = findLevel(id); if (!l || !b.py) return []; try { return [{ id, l, b, prog: parsePython(b.py) }] } catch { return [] } }).sort((a, b) => a.b.t - b.b.t)
  if (runs.length < 3) return []
  let cm = 0
  for (const r of runs) { const s = runAll(r.l.sites[0], r.prog, { maxTime: Math.min(120, r.l.maxTime ?? 60) }, stopEarly(r.l)); for (let i = 1; i < s.trace.length; i++) cm += Math.hypot(s.trace[i].x - s.trace[i - 1].x, s.trace[i].y - s.trace[i - 1].y) }
  const pick = (r: (typeof runs)[0]) => ({ l: r.l, prog: r.prog })
  const hard = [...runs].sort((a, b) => (p.tries[b.id] ?? 0) - (p.tries[a.id] ?? 0))[0], big = [...runs].sort((a, b) => b.b.blocks - a.b.blocks)[0], last = runs[runs.length - 1]
  // Each robot the student has worked with gets a turn on screen
  const kind = (r: (typeof runs)[0]) => robotOf(r.l.sites[0])
  const kinds = [...new Set(runs.map(kind))], shown = new Set([kind(runs[0]), kind(hard), kind(big), kind(last)])
  const fresh = () => { const r = runs.find((x) => !shown.has(kind(x))) ?? runs[Math.floor(runs.length / 2)]; shown.add(kind(r)); return r }
  const far = fresh(), crew = fresh()
  const list = kinds.map((k) => CREW[k])
  const tries = Object.values(p.tries).reduce((a, b) => a + b, 0), xp = totalXp(p), n = p.tries[hard.id] ?? 0
  return [
    { big: name ? `${name}, this was you` : 'This was you', small: `It started with ${runs[0].l.title}.`, run: pick(runs[0]), tone: 'teal' },
    { big: `${(cm / 100).toFixed(cm < 1000 ? 1 : 0)} metres`, small: `How far your robots have travelled, across ${runs.length} challenges.`, run: pick(far), tone: 'amber' },
    ...(n > 2 ? [{ big: `${n} tries`, small: `That is what ${hard.l.title} took. You did not leave it.`, run: pick(hard), tone: 'coral' as const }] : [{ big: `${tries} runs`, small: 'Some of them went wrong. That was the useful part.', run: pick(hard), tone: 'coral' as const }]),
    ...(kinds.length > 2 ? [{ big: `${kinds.length} robots`, small: `You have programmed ${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}. Same ideas every time.`, run: pick(crew), tone: 'blue' as const }] : []),
    { big: `${big.b.blocks} blocks`, small: `Your longest program, for ${big.l.title}.`, run: pick(big), tone: kinds.length > 2 ? 'amber' : 'blue' },
    { big: rankOf(xp).name, small: `${xp} XP and ${modulesDone(p)} of 12 modules.`, run: pick(last), tone: 'teal' },
    { big: 'What next?', small: 'Build a mission nobody else can beat.', tone: 'amber' },
  ]
}
