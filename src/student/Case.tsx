import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { CASES, type Case } from '../../content/cases.ts'
import { XP } from '../../content/game.ts'
import { programOf, type Level } from '../../content/levels.ts'
import { judgeRun, stopEarly } from '../../engine/judge.ts'
import { allStmts, countBlocks } from '../../engine/program.ts'
import { toPython } from '../../engine/python.ts'
import { runAll, type Sample } from '../../engine/sim.ts'
import { Blocks, varsOf } from '../editor/Blocks.tsx'
import { SiteMap } from '../lab/SiteMap.tsx'
import { Lab } from '../lab/Lab.tsx'
import { completeStage, useProgress } from '../store.ts'
import { toneOf } from '../ui/Marks.tsx'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, Hex } from '../ui/ui.tsx'

// Debugging the way an engineer does it: watch the replay, read the data, point at the line,
// name the cause, change one thing, prove the fix.

/** The robot's own data, drawn against time, with a slider that moves the replay. */
export function Graph({ trace, kind, mark, at, onAt }: { trace: Sample[]; kind: Case['graph']; mark?: number; at: number; onAt: (i: number) => void }) {
  const W = 360, H = 150, L = 36, B = 20
  const val = (s: Sample) => (kind === 'distance' ? Math.min(s.d, 120) : kind === 'speed' ? s.v : s.h - trace[0].h)
  const vs = trace.map(val)
  const hi = Math.max(kind === 'heading' ? 90 : 20, ...vs, mark ?? 0), lo = Math.min(0, ...vs)
  const end = trace[trace.length - 1].t || 1
  const x = (t: number) => L + (t / end) * (W - L - 8), y = (v: number) => 8 + (1 - (v - lo) / (hi - lo || 1)) * (H - B - 12)
  const step = [5, 10, 20, 30, 45, 90, 180, 360, 720, 1440].find((s) => (hi - lo) / s <= 4) ?? 2880
  const ticks: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v)
  const s = trace[at]
  const unit = kind === 'distance' ? 'cm' : kind === 'speed' ? 'cm/s' : '°'
  return (
    <figure>
      <figcaption className="row spread note"><span>{kind === 'distance' ? 'Distance ahead, cm' : kind === 'speed' ? 'Speed, cm a second' : 'Heading, degrees'}</span><b className="mono">{s.t.toFixed(1)} s: {Math.round(val(s))}{unit === '°' ? '°' : ` ${unit}`}</b></figcaption>
      <svg className="graph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${kind} over ${end.toFixed(1)} seconds, from ${Math.round(vs[0])} to ${Math.round(vs[vs.length - 1])} ${unit}`}>
        {ticks.map((v) => <g key={v}><path d={`M${L} ${y(v)}H${W - 8}`} stroke="var(--line)" /><text x={L - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        <text x={L} y={H - 4}>0 s</text><text x={W - 8} y={H - 4} textAnchor="end">{end.toFixed(1)} s</text>
        {mark !== undefined && <path d={`M${L} ${y(mark)}H${W - 8}`} stroke="var(--bad)" strokeDasharray="5 4" strokeWidth="1.6" />}
        <path d={trace.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(val(p)).toFixed(1)}`).join('')} fill="none" stroke="var(--teal-ink)" strokeWidth="2.6" strokeLinejoin="round" />
        <path d={`M${x(s.t)} 4V${H - B}`} stroke="var(--ink)" strokeWidth="1.2" /><circle cx={x(s.t)} cy={y(val(s))} r="5" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2.4" />
      </svg>
      <input type="range" min={0} max={trace.length - 1} value={at} onChange={(e) => onAt(+e.target.value)} style={{ '--p': `${(at / Math.max(1, trace.length - 1)) * 100}%` } as CSSProperties} aria-label="Move through the replay" aria-valuetext={`${s.t.toFixed(1)} seconds, ${Math.round(val(s))} ${unit}`} />
    </figure>
  )
}

export function CaseView({ c, onDone, doneLabel }: { c: Case; onDone: () => void; doneLabel: string }) {
  const prog = useMemo(() => programOf(c.code), [c])
  const sim = useMemo(() => runAll(c.site, prog, { maxTime: c.maxTime }, stopEarly(c)), [c, prog])
  const fault = useMemo(() => allStmts(prog).find((s) => s.line === c.line)!.id, [prog, c])
  const [step, setStep] = useState<'look' | 'fix' | 'done'>('look')
  const [at, setAt] = useState(sim.trace.length - 1)
  const [playing, setPlaying] = useState(false)
  const [pick, setPick] = useState<string>()
  const [miss, setMiss] = useState(0)
  const [cause, setCause] = useState<number>()
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)
  const s = sim.trace[at]
  const found = pick === fault
  const play = () => {
    clearInterval(timer.current)
    if (playing) return setPlaying(false)
    setPlaying(true)
    let i = at >= sim.trace.length - 1 ? 0 : at
    const jump = Math.max(1, Math.round(sim.trace.length / 90))
    timer.current = setInterval(() => {
      i = Math.min(sim.trace.length - 1, i + jump)
      setAt(i)
      if (i === sim.trace.length - 1) { clearInterval(timer.current); setPlaying(false) }
    }, 90)
  }
  const level = useMemo<Level>(() => ({
    id: `case-${c.id}`, module: 7, title: 'Change one thing, then test it', brief: c.causes[c.cause].reply, sites: [c.site], checks: c.checks, early: c.early, maxTime: c.maxTime ?? 60, start: c.code,
    blocks: varsOf(prog).length ? ['drive', 'back', 'right', 'left', 'set', 'change'] : ['drive', 'back', 'right', 'left', 'go', 'stop', 'waitUntil'], stars: [{ k: 'maxBlocks', n: countBlocks(prog) }, { k: 'nobump' }], hints: ['Which block did you point at?', 'Only one value in that block needs to change.', c.explain], model: c.fix, wrong: ['', '', ''],
  }), [c, prog])
  if (step === 'fix') return <Lab level={level} quiet startWith={c.code} oneChange={toPython(prog).text} onNext={() => { completeStage(`case:${c.id}`, XP.case, 'fix'); setStep('done') }} nextLabel="Close the case" />
  if (step === 'done')
    return (
      <div className="wrap narrow intro" style={{ minHeight: '66dvh' }}>
        <div className="row"><Hex size={64}><Icon id="check" /></Hex><div><p className="note">Case {c.no}</p><h1>Closed</h1></div></div>
        <div className="card"><h3>What caused it</h3><p>{c.explain}</p></div>
        <button className="btn main" autoFocus onClick={onDone}>{doneLabel}<Icon id="next" size={18} /></button>
      </div>
    )
  return (
    <div className="split">
      <div className="view"><div className="tapmap" style={{ cursor: 'default' }}><SiteMap site={c.site} trail={sim.trace.slice(0, at + 1)} end={s} /></div><button className="btn sm" style={{ position: 'absolute', left: 12, bottom: 12 }} onClick={play}><Icon id={playing ? 'pause' : 'play'} size={16} />{playing ? 'Pause' : 'Replay'}</button></div>
      <div className="side">
        <div><p className="note">Case {c.no}</p><h1 style={{ fontSize: '1.6rem' }}>{c.title}</h1></div>
        <p>{c.report}</p>
        <Graph trace={sim.trace} kind={c.graph} mark={c.mark} at={at} onAt={setAt} />
        <p className="note">What happened: {judgeRun(sim, c).detail}</p>
        <h2>{found ? 'What is wrong with it?' : 'Tap the block that caused it'}</h2>
        <div className="code-card"><Blocks program={prog} blocks={[]} site={c.site} active={s.id} picked={pick} onPick={(id) => { if (found) return; setPick(id); if (id !== fault) setMiss(miss + 1) }} /></div>
        {pick && !found && <p className="why" role="status">{miss > 2 ? 'Drag the slider to the moment it goes wrong. The highlighted block is the one that was running, or the one just before it.' : 'That block does its job. Move the slider to the moment it goes wrong and see what is highlighted.'}</p>}
        {found && <div className="opts">{c.causes.map((o, i) => <button key={o.label} className={cx('opt', cause === i && (i === c.cause ? 'right' : 'wrong'))} onClick={() => setCause(i)} aria-pressed={cause === i}>{o.label}{cause === i && <Icon id={i === c.cause ? 'check' : 'x'} />}</button>)}</div>}
        {found && cause !== undefined && <p className="why" role="status">{c.causes[cause].reply}</p>}
        {cause === c.cause && <button className="btn main" onClick={() => setStep('fix')}>Fix it<Icon id="next" size={18} /></button>}
      </div>
    </div>
  )
}

export function DebugHome() {
  const done = useProgress((p) => p.done)
  return (
    <div className="wrap">
      <h1>Debugging Detective</h1>
      <p className="mute" style={{ margin: '8px 0 20px', maxWidth: '60ch' }}>Each case is a real robot run that went wrong. Watch it, read the data, find the block, change one thing and prove it works.</p>
      <div className="cards">
        {CASES.map((c, i) => <a key={c.id} className={`shot c-${toneOf(i)}`} href={`#case-${c.id}`} style={{ minHeight: 240 }}><img src={asset(`art/${['m5', 'm3', 'rescue', 'warehouse', 'garden', 'm9', 'm8', 'port'][i]}.webp`)} alt="" loading="lazy" /><div className="in"><span className={cx('tag', done[`case:${c.id}`] ? 'teal' : 'quiet')}>{done[`case:${c.id}`] ? <><Icon id="check" size={16} />Closed</> : `Case ${c.no}`}</span><h2>{c.title}</h2></div></a>)}
      </div>
    </div>
  )
}
export const caseById = (id: string) => CASES.find((c) => c.id === id)
export function CasePage({ id }: { id: string }) {
  const c = caseById(id)
  if (!c) return <DebugHome />
  const next = CASES[CASES.indexOf(c) + 1]
  return <div className="with-path"><nav className="path" aria-label="Cases">{CASES.map((x) => <a key={x.id} href={`#case-${x.id}`} aria-current={x === c ? 'page' : undefined}>Case {x.no}</a>)}</nav><CaseView c={c} onDone={() => { location.hash = next ? `case-${next.id}` : 'debug' }} doneLabel={next ? 'Next case' : 'All cases'} /></div>
}
