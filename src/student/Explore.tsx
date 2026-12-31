import { useEffect, useMemo, useRef, useState } from 'react'
import { IDEAS, type Idea, type Knob, type Vals } from '../../content/ideas.ts'
import { programOf } from '../../content/levels.ts'
import type { Module } from '../../content/modules.ts'
import { recallFor, type Q } from '../../content/recall.ts'
import { WORLD } from '../../content/world.ts'
import { toPython } from '../../engine/python.ts'
import { hashText } from '../../engine/maths.ts'
import { runAll, type Sim } from '../../engine/sim.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyView } from '../editor/Python.tsx'
import { SiteMap, type MapHandle } from '../lab/SiteMap.tsx'
import { shuffled } from '../../content/exit.ts'
import { answerQuiz, progress, settings } from '../store.ts'
import { Note } from './Note.tsx'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { burst } from '../ui/motion.ts'
import { tick } from '../ui/sound.ts'
import { asset, cx } from '../ui/ui.tsx'

const isSlide = (k: Knob): k is Extract<Knob, { min: number }> => 'min' in k

/** Change a number, see the whole run at once. */
export function IdeaView({ m, onDone }: { m: Module; onDone: (won: boolean) => void }) {
  const d = IDEAS[m.id]
  return <IdeaBench key={m.id} d={d} python={m.n >= 8} onDone={onDone} />
}
export function IdeaBench({ d, python, onDone, doneLabel = 'Next' }: { d: Idea; python?: boolean; onDone?: (won: boolean) => void; doneLabel?: string }) {
  const [v, setV] = useState<Vals>(() => Object.fromEntries(d.knobs.map((k) => [k.id, k.start])))
  const [met, setMet] = useState<Set<string>>(new Set())
  const [won, setWon] = useState(false)
  const site = useMemo(() => d.site(v), [d, v])
  const prog = useMemo(() => programOf(d.code(v)), [d, v])
  const sim = useMemo(() => runAll(site, prog, { maxTime: d.maxTime ?? 60 }), [site, prog, d])
  const ok = d.ok(sim, v)
  const every = d.knobs.find((k) => k.id === d.every)
  const need = every && !isSlide(every) ? every.options.map(([n]) => n) : null
  const rest = JSON.stringify(Object.entries(v).filter(([k]) => k !== d.every))
  useEffect(() => {
    if (!ok) return
    if (!need) return setWon(true)
    setMet((o) => { const n = new Set(o).add(`${rest}|${v[d.every!]}`); if (need.every((x) => n.has(`${rest}|${x}`))) setWon(true); return n })
  }, [ok, v]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!won) return; tick(); const b = wonRef.current?.getBoundingClientRect(); if (b) burst(b.left + 60, b.top + 10, 22, 0.8) }, [won])
  const wonRef = useRef<HTMLDivElement>(null)
  const py = useMemo(() => toPython(prog), [prog])
  return (
    <div className="split idea">
      <div className="view tapmap"><Ghost sim={sim} label={`${site.name}. ${ok ? 'Goal reached.' : 'Goal not reached yet.'}`} /></div>
      <div className="side">
        <p className="eyebrow">Explore</p>
        <h1>{d.title}</h1>
        <p className="mute">{d.ask}</p>
        <div className="knobs">
          {d.knobs.map((k) => isSlide(k) ? (
            <label key={k.id} className="knob"><span>{k.label}</span><output className="mono">{v[k.id]}{k.unit}</output><input type="range" min={k.min} max={k.max} step={k.step} value={v[k.id]} style={{ '--p': `${((v[k.id] - k.min) / (k.max - k.min)) * 100}%` } as React.CSSProperties} onChange={(e) => setV({ ...v, [k.id]: +e.target.value })} /></label>
          ) : (
            <div key={k.id} className="knob" role="group" aria-label={k.label}><span>{k.label}</span><div className="picks">{k.options.map(([n, t]) => { const hit = need && k.id === d.every && met.has(`${rest}|${n}`); return <button key={n} aria-pressed={v[k.id] === n} onClick={() => setV({ ...v, [k.id]: n })}>{t}{hit && <Icon id="check" size={16} />}</button> })}</div></div>
          ))}
        </div>
        {d.read && <div className="reads">{d.read(sim, v).map(([n, x]) => <div key={n}><small>{n}</small><b className="mono">{x}</b></div>)}</div>}
        <div className="code-card">{python ? <PyView code={py.text} /> : <Blocks program={prog} blocks={[]} site={site} />}</div>
        <div role="status">{won ? <div className="won" ref={wonRef}><b><Icon id="check" size={20} />That works</b><p>{d.learn}</p></div> : <p className="note">{ok && need ? 'Works here. Now try the other one with the same number.' : sim.events.some((e) => e.type === 'bump') ? 'It bumps into something.' : sim.status === 'water' ? 'It is in the pool.' : sim.status === 'edge' ? 'It drives off the edge.' : 'Not there yet.'}</p>}</div>
        {onDone && <button className={cx('btn', won ? 'main' : 'quiet')} onClick={() => onDone(won)}>{won ? doneLabel : 'Skip for now'}<Icon id="next" size={18} /></button>}
      </div>
    </div>
  )
}
/** The finished path, with a robot that quickly drives along it whenever something changes. */
export function Ghost({ sim, label }: { sim: Sim; label: string }) {
  const map = useRef<MapHandle>(null)
  const calm = !settings.use((s) => s.motion)
  useEffect(() => {
    const full = sim.trace, n = full.length
    const show = (part: number) => {
      const i = Math.max(1, Math.ceil(n * part)), p = full[Math.min(n - 1, i - 1)]
      map.current?.update({ x: part >= 1 ? sim.x : p.x, y: part >= 1 ? sim.y : p.y, h: part >= 1 ? sim.h : ((p as { h?: number }).h ?? sim.h), distance: part >= 1 ? sim.distance : 0, light: '', trace: full } as unknown as Sim)
    }
    if (calm || n < 3) return show(1)
    let raf = 0
    const t0 = performance.now()
    const f = (t: number) => { const k = Math.min(1, (t - t0) / 900); show(k * k * (3 - 2 * k)); if (k < 1) raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [sim, calm])
  return <SiteMap ref={map} site={sim.site} label={label} />
}

/** Two quick questions from earlier weeks. */
export function Recall({ m, onDone }: { m: Module; onDone: () => void }) {
  const [qs] = useState<Q[]>(() => recallFor(m.n, progress.get()))
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number>()
  const [text, setText] = useState('')
  const q = qs[i]
  if (!q) return null
  const done = pick !== undefined, typed = q.options.every((o) => /^\d+/.test(o))
  const choose = (k: number) => { setPick(k); answerQuiz(q.id, k === q.answer) }
  return (
    <div className={`wrap intro recall c-${toneOf(m.n)}`}>
      <img src={asset(`art/${m.id}.webp`)} alt="" />
      <p className="eyebrow">Warm-up, {i + 1} of {qs.length}</p>
      <h1>{q.q}</h1>
      {q.code && <div className="code-card">{m.n >= 8 || q.m >= 8 ? <PyView code={q.code} /> : <Blocks program={programOf(q.code)} blocks={[]} site={IDEAS.m0.site({})} />}</div>}
      {typed ? <form className="typed" onSubmit={(e) => { e.preventDefault(); const n = parseInt(text, 10); if (!done && Number.isFinite(n)) { const k = q.options.findIndex((o) => parseInt(o, 10) === n); choose(k < 0 ? 99 : k) } }}><label className="field">Your answer<input className="mono" inputMode="numeric" autoComplete="off" maxLength={5} value={text} disabled={done} onChange={(e) => setText(e.target.value)} /></label>{!done && <button className="btn main" type="submit" disabled={!/\d/.test(text)}>Check</button>}</form>
        : <div className="opts">{shuffled(q.options, hashText(`${q.id}${m.n}`)).map((k) => [q.options[k], k] as const).map(([o, k]) => <button key={o} className={cx('opt', done && k === q.answer && 'right', done && k === pick && k !== q.answer && 'wrong')} disabled={done} onClick={() => choose(k)}>{o}{done && (k === q.answer || k === pick) && <Icon id={k === q.answer ? 'check' : 'x'} />}</button>)}</div>}
      <div role="status">{done && <p className="why"><b>{pick === q.answer ? 'Yes. ' : typed ? `It is ${q.options[q.answer]}. ` : 'Not quite. '}</b>{q.why}</p>}</div>
      {done && <button className="btn main" autoFocus onClick={() => { if (i + 1 < qs.length) { setI(i + 1); setPick(undefined); setText('') } else onDone() }}>{i + 1 < qs.length ? 'Next question' : 'Start the module'}<Icon id="next" size={18} /></button>}
    </div>
  )
}

/** The same idea at work outside school, and who does that job. */
export function RealWorldView({ m, onDone }: { m: Module; onDone: () => void }) {
  const w = WORLD[m.id]
  const [pick, setPick] = useState<string>()
  return (
    <div className={`real c-${toneOf(m.n)}`}>
      <div className="real-top"><img src={asset(`art/${w.art}.webp`)} alt="" /><div className="wrap"><p className="eyebrow">Real world</p><h1>{w.title}</h1></div></div>
      <div className="wrap two">
        <div className="stack">
          {w.facts.map(([n, t]) => <div key={n} data-rise className="fact"><h2>{n}</h2><p>{t}</p></div>)}
          <div className="card ask"><h2>{w.ask}</h2><div className="picks">{w.options.map((o) => <button key={o} aria-pressed={pick === o} onClick={() => setPick(o)}>{o}</button>)}</div><p className="note" role="status">{pick ? 'Compare with the person beside you. Can you change their mind in one minute?' : 'No right answer here. Pick one and be ready to defend it.'}</p></div>
        </div>
        <aside className="card career"><p className="eyebrow">Who does this</p><h2>{w.role}</h2><p>{w.does}</p><h3>How people get there</h3><p className="mute">{w.route}</p>{w.link && <a href={w.link[1]} target="_blank" rel="noreferrer">{w.link[0]}</a>}<Note k={`job:${m.id}`} label="Would you like this job? Say why, or why not" hint="One honest sentence. This is what goes in your TY folder, not that you opened the page." rows={2} max={400} need={6} /></aside>
      </div>
      <div className="wrap"><button className="btn main" onClick={onDone}>Next<Icon id="next" size={18} /></button></div>
    </div>
  )
}
