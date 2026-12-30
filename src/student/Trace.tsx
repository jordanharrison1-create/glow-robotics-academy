import { useEffect, useMemo, useRef, useState } from 'react'
import { programOf } from '../../content/levels.ts'
import type { TraceSet } from '../../content/traces.ts'
import { toPython } from '../../engine/python.ts'
import type { Sim } from '../../engine/sim.ts'
import { traceOf, type Ask } from '../../engine/trace.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyView } from '../editor/Python.tsx'
import { SiteMap, type MapHandle } from '../lab/SiteMap.tsx'
import { settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { tick } from '../ui/sound.ts'
import { cx } from '../ui/ui.tsx'

/** A program, one command at a time. It stops at the moments people get wrong and asks what happens next. */
export function TraceView({ t, python = t.python, onDone, doneLabel = 'Next' }: { t: TraceSet; python?: boolean; onDone: (right: number, of: number) => void; doneLabel?: string }) {
  const rounds = useMemo(() => t.rounds.map((r, n) => { const prog = programOf(r.code); return { r, prog, x: traceOf(r.site, prog, 7, 40, !n), py: toPython(prog) } }), [t])
  const [at, setAt] = useState({ r: 0, i: 0 })
  const [pick, setPick] = useState<string | number>()
  const [first, setFirst] = useState<boolean[]>([])
  const { r, prog, x, py } = rounds[at.r], a = x.asks[at.i] as Ask | undefined
  const total = rounds.reduce((n, z) => n + z.x.asks.length, 0), before = rounds.slice(0, at.r).reduce((n, z) => n + z.x.asks.length, 0)
  const right = !!a && pick === a.answer, over = !a
  const visit = a ? x.visits[a.at] : x.visits[x.visits.length - 1]
  const moving = useWalk(x, visit.n, over, at.r)
  const say = useRef<HTMLDivElement>(null)
  useEffect(() => { if (pick !== undefined && matchMedia('(max-width: 859px)').matches) say.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [pick])
  const choose = (v: string | number) => {
    if (!a || right || moving.on) return
    // Tapping the loop itself, when the answer is the first command in it, is not a mistake
    const loop = a.k === 'next' && v !== a.answer && isTopOf(prog.main, String(v), a.answer)
    setPick(loop ? `loop:${v}` : v)
    if (v === a.answer) tick()
    if (!loop && first.length === before + at.i) setFirst([...first, v === a.answer])
  }
  const go = () => { setPick(undefined); setAt({ ...at, i: at.i + 1 }) }
  const lineId = (n: number) => Object.entries(py.lines).find(([, l]) => l === n)?.[0]
  const after = a?.k === 'value' && !right ? { ...visit.vars, [a.name]: '?' } : a?.k === 'value' ? { ...visit.vars, [a.name]: a.answer } : a && x.visits[a.at].id === x.asks[at.i - 1]?.from && x.asks[at.i - 1]?.at === a.at ? x.visits[a.at + 1]?.vars ?? visit.vars : visit.vars
  const names = Object.entries(after), senses = r.code.includes('distance')
  const chosen = typeof pick === 'string' && !pick.startsWith('loop:') ? pick : undefined
  return (
    <div className="split idea walk">
      <div className="view tapmap"><SiteMap ref={moving.map} site={r.site} label={`${r.site.name}. The robot after ${a ? a.at : x.visits.length} commands.`} />
        <dl className="memory" aria-label="What the robot knows now">{t.rounds.length > 1 && <div><dt>{r.name}</dt></div>}{names.map(([n, v]) => <div key={n} className={cx(a?.k === 'value' && a.name === n && 'hot')}><dt>{n}</dt><dd className="mono">{v}</dd></div>)}{senses && <div className={cx(a?.k === 'next' && a.ask.includes('the if') && 'hot')}><dt>distance</dt><dd className="mono">{Math.round(over ? x.end.distance : visit.distance)}</dd></div>}</dl>
      </div>
      <div className="side">
        <div className="row spread"><p className="eyebrow">Step through</p><span className="note mono">{Math.min(total, before + at.i + 1)} of {total}</span></div>
        <h1>{t.title}</h1>
        {!at.i && !at.r && <p className="mute">{t.ask}</p>}
        {over ? <h2>{at.r + 1 < rounds.length ? `That is ${r.name}.` : 'The program has finished.'}</h2> : <h2 aria-live="polite">{a.ask}</h2>}
        {a?.k === 'value' && <div className="picks nums">{a.options.map((n) => <button key={n} aria-pressed={pick === n} disabled={right} className={cx(right && n === a.answer && 'right')} onClick={() => choose(n)}>{n}</button>)}</div>}
        <div className="code-card">{python
          ? <PyView code={py.text} active={a ? py.lines[a.from] : undefined} picked={chosen ? py.lines[chosen] : undefined} onPick={a?.k === 'next' && !right ? (n) => { const id = lineId(n); if (id) choose(id) } : undefined} />
          : <Blocks program={prog} blocks={[]} site={r.site} active={a?.from ?? ''} picked={chosen} onPick={a?.k === 'next' && !right ? choose : undefined} />}</div>
        <div ref={say} role="status">
          {a && pick !== undefined && <p className="why"><b>{right ? 'Yes. ' : typeof pick === 'string' && pick.startsWith('loop:') ? 'Right, back to the loop. ' : 'Not this time. '}</b>{right ? a.why : typeof pick === 'string' && pick.startsWith('loop:') ? 'Now tap the first command it carries out there.' : a.k === 'value' ? a.wrong[pick as number] : `${a.why} Tap the one it means.`}</p>}
          {over && at.r + 1 === rounds.length && <div className="won"><b><Icon id="check" size={20} />{first.filter(Boolean).length} of {total} right first time</b><p>{t.learn}</p></div>}
        </div>
        {right && <button className="btn main" autoFocus onClick={go}>Go on<Icon id="next" size={18} /></button>}
        {over && (at.r + 1 < rounds.length ? <button className="btn main" autoFocus onClick={() => { setPick(undefined); setAt({ r: at.r + 1, i: 0 }) }}>{t.rounds[at.r + 1].name}<Icon id="next" size={18} /></button> : <button className="btn main" autoFocus onClick={() => onDone(first.filter(Boolean).length, total)}>{doneLabel}<Icon id="next" size={18} /></button>)}
      </div>
    </div>
  )
}
type L = ReturnType<typeof programOf>['main']
function isTopOf(list: L, id: string, first: string): boolean {
  return list.some((s) => ('body' in s && ((s.id === id && s.t !== 'if' && s.body[0]?.id === first) || isTopOf(s.body, id, first))) || (s.t === 'if' && !!s.else && isTopOf(s.else, id, first)))
}
/** Moves the robot along its own path to where the program has got to. */
function useWalk(x: ReturnType<typeof traceOf>, to: number, over: boolean, round: number) {
  const map = useRef<MapHandle>(null), from = useRef(1), was = useRef(round)
  const calm = !settings.use((s) => s.motion)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (was.current !== round) { was.current = round; from.current = 1 }
    const end = over ? x.trace.length : Math.max(1, to), start = from.current
    const show = (n: number) => { const p = x.trace[Math.max(0, Math.min(x.trace.length, n) - 1)]; map.current?.update({ x: p.x, y: p.y, h: p.h, distance: p.d, light: '', trace: x.trace.slice(0, n) } as unknown as Sim) }
    if (calm || end <= start) { from.current = end; return show(end) }
    let raf = 0
    const t0 = performance.now(), ms = Math.min(1500, 300 + (end - start) * 7)
    setOn(true)
    const f = (t: number) => { const k = Math.min(1, (t - t0) / ms), n = Math.round(start + (end - start) * k * k * (3 - 2 * k)); from.current = n; show(n); if (k < 1) raf = requestAnimationFrame(f); else setOn(false) }
    raf = requestAnimationFrame(f)
    return () => { cancelAnimationFrame(raf); setOn(false) }
  }, [x, to, over, round, calm])
  return { map, on }
}
