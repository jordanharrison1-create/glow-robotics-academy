import { findLevel } from '../../content/find.ts'
import { modulesDone, rankOf, totalXp } from '../../content/game.ts'
import type { Level } from '../../content/levels.ts'
import type { Progress } from '../../engine/progress.ts'
import { parsePython } from '../../engine/python.ts'
import { runAll } from '../../engine/sim.ts'
import { stopEarly } from '../../engine/judge.ts'
import type { Program } from '../../engine/types.ts'

export type Slide = { big: string; small: string; run?: { l: Level; prog: Program }; tone: 'teal' | 'coral' | 'amber' | 'blue' }
/** The student's course as a short film. Every number comes from their own saved work. */
export function recapOf(p: Progress, name: string): Slide[] {
  const runs = Object.entries(p.best).flatMap(([id, b]) => { const l = findLevel(id); if (!l || !b.py) return []; try { return [{ id, l, b, prog: parsePython(b.py) }] } catch { return [] } }).sort((a, b) => a.b.t - b.b.t)
  if (runs.length < 3) return []
  let cm = 0
  for (const r of runs) { const s = runAll(r.l.sites[0], r.prog, { maxTime: Math.min(120, r.l.maxTime ?? 60) }, stopEarly(r.l)); for (let i = 1; i < s.trace.length; i++) cm += Math.hypot(s.trace[i].x - s.trace[i - 1].x, s.trace[i].y - s.trace[i - 1].y) }
  const pick = (r: (typeof runs)[0]) => ({ l: r.l, prog: r.prog })
  const hard = [...runs].sort((a, b) => (p.tries[b.id] ?? 0) - (p.tries[a.id] ?? 0))[0], big = [...runs].sort((a, b) => b.b.blocks - a.b.blocks)[0], last = runs[runs.length - 1]
  const tries = Object.values(p.tries).reduce((a, b) => a + b, 0), xp = totalXp(p), n = p.tries[hard.id] ?? 0
  return [
    { big: name ? `${name}, this was you` : 'This was you', small: `It started with ${runs[0].l.title}.`, run: pick(runs[0]), tone: 'teal' },
    { big: `${(cm / 100).toFixed(cm < 1000 ? 1 : 0)} metres`, small: `How far your best runs drove, across ${runs.length} challenges.`, run: pick(runs[Math.floor(runs.length / 2)]), tone: 'amber' },
    ...(n > 2 ? [{ big: `${n} tries`, small: `That is what ${hard.l.title} took. You did not leave it.`, run: pick(hard), tone: 'coral' as const }] : [{ big: `${tries} runs`, small: 'Some of them went wrong. That was the useful part.', run: pick(hard), tone: 'coral' as const }]),
    { big: `${big.b.blocks} blocks`, small: `Your longest program, for ${big.l.title}.`, run: pick(big), tone: 'blue' },
    { big: rankOf(xp).name, small: `${xp} XP and ${modulesDone(p)} of 12 modules.`, run: pick(last), tone: 'teal' },
    { big: 'What next?', small: 'Build a mission nobody else can beat.', tone: 'amber' },
  ]
}
