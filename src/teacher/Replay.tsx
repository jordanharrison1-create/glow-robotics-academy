import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { findLevel } from '../../content/find.ts'
import type { Level } from '../../content/levels.ts'
import { MODULES } from '../../content/modules.ts'
import { stopEarly } from '../../engine/judge.ts'
import { countBlocks, fitsBlocks } from '../../engine/program.ts'
import { parsePython, toPython } from '../../engine/python.ts'
import { DT, Sim } from '../../engine/sim.ts'
import type { Program } from '../../engine/types.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyView } from '../editor/Python.tsx'
import { Bot, SiteMap } from '../lab/SiteMap.tsx'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { cx, Seg, Sheet, Switch } from '../ui/ui.tsx'
import { stuckOn, useClass, type Pupil } from './data.ts'

// Class replay: everyone's program on one site at the same moment. Made for the board, so names are
// off until the teacher turns them on, and the talk is about different answers, not about who won.

const HUES = ['#54c3c5', '#f59688', '#f3b541', '#8ea6ff', '#8fd08a', '#e58ad6', '#ffffff', '#7fd4ff', '#ffb36b', '#c5a3ff']
type Entry = { who: Pupil[]; py: string; prog: Program; blocks: number; ok: boolean; hue: string }

/** Programs that do the same thing are one answer, shared by everyone who wrote it. */
function answers(pupils: Pupil[], id: string, failed: boolean): Entry[] {
  const m = new Map<string, Entry>()
  for (const s of pupils) {
    const ok = !!s.p.best[id]?.py, py = ok ? s.p.best[id].py : failed ? (s.p.last[id]?.py ?? '') : ''
    if (!py) continue
    try {
      const prog = parsePython(py), k = toPython(prog).text
      const e = m.get(k)
      if (e) e.who.push(s)
      else m.set(k, { who: [s], py: k, prog, blocks: countBlocks(prog), ok, hue: '' })
    } catch { /* a draft that never ran */ }
  }
  return [...m.values()].sort((a, b) => +b.ok - +a.ok || b.who.length - a.who.length).slice(0, 24).map((e, i) => ({ ...e, hue: HUES[i % HUES.length] }))
}

export function Replay({ id }: { id: string }) {
  const { cls, pupils } = useClass()
  const list = useMemo(() => pupils ?? [], [pupils])
  const options = useMemo(() => {
    const n = new Map<string, number>()
    for (const s of list) for (const k of Object.keys(s.p.best)) if (findLevel(k)) n.set(k, (n.get(k) ?? 0) + 1)
    return [...n].map(([k, c]) => ({ l: findLevel(k)!, c })).filter((x) => x.c > 1).sort((a, b) => b.l.module - a.l.module || b.c - a.c)
  }, [list])
  const l = findLevel(id) ?? (options.find((x) => x.l.id === 'm2-fly') ?? options[0])?.l
  if (!pupils) return <div className="wrap mute">Loading</div>
  if (!cls || !l || !options.length) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Class replay</h1><p>Once two students have passed the same challenge, you can run everyone's answers together here.</p><a className="btn main" href="#teacher">Back to today</a></div>
  return <Theatre key={l.id} l={l} list={list} options={options} />
}

function Theatre({ l, list, options }: { l: Level; list: Pupil[]; options: { l: Level; c: number }[] }) {
  const [failed, setFailed] = useState(false), [names, setNames] = useState(false), [pick, setPick] = useState<number | null>(null), [site, setSite] = useState(0)
  const [state, setState] = useState<'idle' | 'on' | 'done'>('idle')
  const all = useMemo(() => answers(list, l.id, failed), [list, l.id, failed])
  const sims = useRef<Sim[]>([]), ended = useRef<boolean[]>([])
  const bots = useRef<(SVGGElement | null)[]>([]), lines = useRef<(SVGPolylineElement | null)[]>([])
  const s = l.sites[Math.min(site, l.sites.length - 1)]
  const stop = useMemo(() => stopEarly(l), [l])
  const draw = useCallback(() => {
    sims.current.forEach((x, i) => {
      bots.current[i]?.setAttribute('transform', `translate(${x.x.toFixed(2)} ${x.y.toFixed(2)}) rotate(${x.h.toFixed(1)})`)
      lines.current[i]?.setAttribute('points', x.trace.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' '))
    })
  }, [])
  const reset = useCallback(() => { sims.current = all.map((e) => new Sim(s, e.prog, { maxTime: l.maxTime ?? 60 })); ended.current = all.map(() => false); draw() }, [all, s, l, draw])
  useEffect(() => { reset(); setState('idle') }, [reset])
  useEffect(() => {
    if (state !== 'on') return
    reset()
    let raf = 0, last = performance.now(), acc = 0
    const step = () => { sims.current.forEach((x, i) => { if (ended.current[i]) return; x.step(); if (x.status !== 'running' || (Math.round(x.t / DT) % 25 === 0 && stop?.(x))) ended.current[i] = true }) }
    if (!settings.get().motion) { for (let i = 0; i < 9000 && ended.current.some((x) => !x); i++) step(); draw(); setState('done'); return }
    const loop = (t: number) => {
      acc = Math.min(acc + (t - last) / 1000, 0.1)
      last = t
      while (acc >= DT) { acc -= DT; step() }
      draw()
      if (ended.current.every(Boolean)) setState('done')
      else raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [state, reset, draw, stop])
  const people = all.reduce((n, e) => n + e.who.length, 0), good = all.filter((e) => e.ok)
  const least = good.length ? Math.min(...good.map((e) => e.blocks)) : 0
  const label = (e: Entry, i: number) => (names ? e.who.map((x) => x.name).join(', ') : `Answer ${i + 1}`)
  return (
    <div className="split replay">
      <div className="view tapmap">
        <SiteMap site={s} robot={false} label={`${all.length} answers to ${l.title}, all on one site`}>
          {all.map((e, i) => <polyline key={`l${i}`} ref={(x) => { lines.current[i] = x }} fill="none" stroke={e.hue} strokeWidth={pick === i ? 2.6 : 1.5} strokeOpacity={pick === null || pick === i ? 0.9 : 0.18} strokeLinejoin="round" strokeDasharray={e.ok ? undefined : '3 2'} />)}
          {all.map((e, i) => <g key={`b${i}`} ref={(x) => { bots.current[i] = x }} opacity={pick === null || pick === i ? 1 : 0.25}>{s.robot && s.robot !== 'rover' ? <><circle r={10} fill={e.hue} /><Bot kind={s.robot} finish={e.hue} /></> : <><rect x={-6.5} y={-3.4} width={13} height={6.8} rx={1.4} fill="#0b0e14" /><rect x={-4.6} y={-7} width={9.2} height={13.4} rx={2.2} fill={e.hue} /><path d="M0-4.6 2.6.8H-2.6Z" fill="#10204a" /></>}</g>)}
        </SiteMap>
      </div>
      <div className="side">
        <label className="field">Challenge<select value={l.id} onChange={(e) => { location.hash = `teacher-replay-${e.target.value}` }}>{options.map((o) => <option key={o.l.id} value={o.l.id}>{o.l.title} ({o.c} students)</option>)}</select></label>
        <h1>{good.length === 1 ? 'Everyone found the same answer' : `${good.length} ways to do it`}</h1>
        <p className="mute">{people} students, {least} blocks in the shortest answer.{good.length > 1 ? ' Ask which one they would trust on a new site, and why.' : ''}</p>
        <div className="row"><button className="btn main" onClick={() => setState('on')} disabled={state === 'on'}><Icon id="play" size={18} />{state === 'done' ? 'Run them again' : 'Run them all'}</button>{l.sites.length > 1 && <Seg label="Site" value={String(site)} options={l.sites.map((_, i) => [String(i), `Site ${i + 1}`])} onChange={(v) => setSite(+v)} />}</div>
        <ul className="answers">{all.map((e, i) => <li key={e.py}><button className={cx(pick === i && 'on')} aria-pressed={pick === i} onClick={() => setPick(pick === i ? null : i)}><i style={{ background: e.hue }} /><span><b>{label(e, i)}</b><small>{e.ok ? `${e.blocks} blocks` : 'Did not pass yet'}{e.who.length > 1 && !names ? `, ${e.who.length} students` : ''}</small></span></button></li>)}</ul>
        {pick !== null && all[pick] && <div className="code-card">{l.module >= 8 || !fitsBlocks(all[pick].prog) ? <PyView code={all[pick].py} /> : <Blocks program={all[pick].prog} blocks={[]} site={s} />}</div>}
        <Switch on={failed} onChange={(v) => { setFailed(v); setPick(null) }} label="Add runs that did not pass" line="Useful for asking what went wrong. Keep names off." />
        <Switch on={names} onChange={setNames} label="Show names" line="Off is kinder when this is on the board" />
      </div>
    </div>
  )
}

/** One student's program for one challenge, with a robot to run it. */
export function CodeSheet({ s, id, onClose }: { s: Pupil; id: string; onClose: () => void }) {
  const l = findLevel(id)!
  const pass = !!s.p.best[id]?.py
  const [which, setWhich] = useState<'best' | 'last'>(pass ? 'best' : 'last')
  const src = which === 'best' ? s.p.best[id]?.py : s.p.last[id]?.py
  const prog = useMemo(() => { try { return src ? parsePython(src) : null } catch { return null } }, [src])
  const py = useMemo(() => (prog ? toPython(prog) : null), [prog])
  const run = useRun(l.sites, { goal: l, onEnd: (_, i) => (i + 1 < l.sites.length ? 'next' : 'stop') })
  const slip = Object.entries(s.p.slips[id] ?? {}).sort((a, b) => b[1] - a[1])
  return (
    <Sheet title={`${s.name}: ${l.title}`} onClose={onClose} wide>
      {pass && s.p.last[id] && <Seg label="Program" value={which} options={[['best', 'Best answer'], ['last', 'Last run that failed']]} onChange={(v) => { run.reset(); setWhich(v) }} />}
      {prog && py ? <div className="code-sheet"><div className="cs-view"><Stage run={run} title={run.site.name} /></div><div className="stack"><button className="btn main" disabled={run.state === 'running'} onClick={() => run.start(prog)}><Icon id="play" size={18} />Run it</button><div className="code-card">{l.module >= 8 || !fitsBlocks(prog) ? <PyView code={py.text} active={py.lines[run.active]} /> : <Blocks program={prog} blocks={[]} site={run.site} active={run.active} />}</div></div></div> : <p className="mute">No program saved for this one yet.</p>}
      {slip.length > 0 && <p className="note">What went wrong most: {slip.slice(0, 2).map(([w, n]) => `${w} (${n})`).join(', ')}.</p>}
      <div className="row"><a className="btn sm" href={`#teacher-answer-${id}`}>See our answer</a></div>
    </Sheet>
  )
}
export const needsHelp = (list: Pupil[]) => list.filter((s) => stuckOn(s.p).length).length
export const moduleName = (n: number) => MODULES[n]?.title ?? ''
