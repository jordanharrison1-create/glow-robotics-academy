import { useMemo } from 'react'
import type { Course } from '../../../content/drive.ts'
import type { Drive } from '../../../engine/drive.ts'
import type { Rival } from '../../../engine/pilot.ts'
import { FEEL } from '../../../engine/sim.ts'

// What the data says about a drive: speed all the way round, beside the rival's, and where the time went.

type Pt = [at: number, v: number]
/** Speed against how far round the course: each gate is one step along, however long it took. */
function round(trace: number[][], splits: number[]): Pt[] {
  const out: Pt[] = []
  let i = 0
  for (let g = 0; g < splits.length; g++) {
    const from = i
    while (i < trace.length - 1 && trace[i][0] < splits[g]) i++
    let all = 0
    const far = [0]
    for (let k = from + 1; k <= i; k++) far.push((all += Math.hypot(trace[k][1] - trace[k - 1][1], trace[k][2] - trace[k - 1][2])))
    for (let k = from + 1; k <= i; k++) out.push([g + far[k - from] / (all || 1), Math.hypot(trace[k][1] - trace[k - 1][1], trace[k][2] - trace[k - 1][2]) / (trace[k][0] - trace[k - 1][0] || 1)])
  }
  return out
}
const smooth = (p: Pt[]): Pt[] => p.map(([x], i) => { const w = p.slice(Math.max(0, i - 2), i + 3); return [x, w.reduce((a, b) => a + b[1], 0) / w.length] })

export function Debrief({ c, d, rival, who }: { c: Course; d: Drive; rival: Rival | null; who: string }) {
  const k = useMemo(() => {
    const mine = d.sim.trace.map((s) => [s.t, s.x, s.y]), gates = c.gates.length > 0
    const you = smooth(gates ? round(mine, d.splits) : mine.slice(1).map((p, i): Pt => [p[0], Math.hypot(p[1] - mine[i][1], p[2] - mine[i][2]) / 0.1]))
    const them = gates && rival?.splits.length === d.splits.length ? smooth(round(rival.trace, rival.splits)) : null
    const gaps = them ? d.splits.map((t, i) => t - (d.splits[i - 1] ?? 0) - (rival!.splits[i] - (rival!.splits[i - 1] ?? 0))) : []
    const worst = gaps.indexOf(Math.max(...gaps)), best = gaps.indexOf(Math.min(...gaps))
    const slowest = (p: Pt[], g: number) => Math.round(Math.min(...p.filter(([x]) => x >= g && x < g + 1).map(([, v]) => v)))
    const top = Math.max(...you.map(([, v]) => v), 1), still = d.sim.trace.filter((s) => Math.abs(s.v) < 4).length / 10
    return { you, them, gaps, worst, best, top, still, slow: worst >= 0 && them ? [slowest(you, worst), slowest(them, worst)] : [0, 0], bumps: d.sim.events.filter((e) => e.type === 'bump').map((e) => e.t) }
  }, [c, d, rival])
  const W = 340, H = 96, end = c.gates.length || k.you[k.you.length - 1]?.[0] || 1, high = Math.max(FEEL[c.kind].top, k.top) * 1.06
  const line = (p: Pt[]) => p.map(([x, v], i) => `${i ? 'L' : 'M'}${((x / end) * W).toFixed(1)} ${(H - (v / high) * H).toFixed(1)}`).join('')
  const name = (g: number) => (g ? `gate ${g} and gate ${g + 1}` : 'the start and gate 1')
  if (k.you.length < 4) return null
  return (
    <section className="debrief">
      <h3>Where the time went</h3>
      <svg viewBox={`-1 -4 ${W + 2} ${H + 8}`} role="img" aria-label={`Your speed all the way round. Fastest ${Math.round(k.top)} centimetres a second.`}>
        {k.worst >= 0 && k.gaps[k.worst] > 0.15 && <rect className="lost" x={(k.worst / end) * W} width={W / end} y={-4} height={H + 8} />}
        {c.gates.map((_, i) => i > 0 && <path key={i} className="tick" d={`M${(i / end) * W} 0V${H}`} />)}
        <path className="base" d={`M0 ${H}H${W}`} />
        <path className="area" d={`${line(k.you)}L${W} ${H}L0 ${H}z`} />
        {k.them && <path className="them" d={line(k.them)} />}
        <path className="you" d={line(k.you)} />
        {!c.gates.length && k.bumps.map((t) => <circle key={t} className="hit" cx={(t / end) * W} cy={H - 4} r="4" />)}
      </svg>
      <p className="key"><span className="you">You</span>{k.them && <span className="them">{who}</span>}<span className="note">Speed, start to finish</span></p>
      <p>{k.them
        ? k.gaps[k.worst] > 0.15 ? <>You lost most between {name(k.worst)}: <b>{k.gaps[k.worst].toFixed(1)} s</b>. {k.slow[0] < k.slow[1] - 4 ? `You dropped to ${k.slow[0]} cm/s there. ${who === 'You before' ? 'Last time you' : `The ${who.toLowerCase()}`} never went below ${k.slow[1]}.` : 'The speed was close, so the line you took was longer.'}</> : <>Nothing lost anywhere. Your best stretch was between {name(k.best)}.</>
        : k.still > 2 ? <>You stood still for <b>{k.still.toFixed(1)} s</b> in all. That is where the quickest runs save time.</> : <>You kept moving nearly all the way. Your fastest was <b>{Math.round(k.top)} cm/s</b>.</>}</p>
    </section>
  )
}
