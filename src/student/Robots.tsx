import { now } from '../../engine/clock.ts'
import { useRevive } from '../ui/lost.ts'
import { useEffect, useRef, useState } from 'react'
import { FINISHES, rankOf, totalXp } from '../../content/game.ts'
import { courseOf } from '../../content/drive.ts'
import { JOBS } from '../../content/jobs.ts'
import { LEVELS } from '../../content/levels.ts'
import { moduleById } from '../../content/modules.ts'
import { ROBOTS } from '../../content/robots.ts'
import { robotOf } from '../../engine/types.ts'
import type { RobotKind } from '../../engine/types.ts'
import { levelNow, patchProgress, settings, useProgress } from '../store.ts'
import type { Hangar } from '../three/hangar.ts'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, cx, Stars } from '../ui/ui.tsx'
import { FilmSlot } from '../ui/unit.tsx'
import { Near } from '../ui/Near.tsx'
import { Workshop } from './Workshop.tsx'

// Every robot in the academy, moving, with the code only it understands and the missions it is for.

/** The ones with a full labelled sheet. The others show their line drawing. */
const DRAWN: RobotKind[] = ['dog', 'mower', 'courier', 'drone', 'worker', 'humanoid']
function Turntable({ kind, finish }: { kind: RobotKind; finish: string }) {
  const box = useRef<HTMLDivElement>(null), h = useRef<Hangar | null>(null), want = useRef(kind), hue = useRef(finish)
  want.current = kind
  hue.current = finish
  const [fail, setFail] = useState(false)
  const { n, watch } = useRevive(() => setFail(true))
  useEffect(() => {
    if (fail) return
    let dead = false
    const c = document.createElement('canvas')
    c.setAttribute('aria-hidden', 'true')
    Promise.all([import('../three/hangar.ts'), import('../three/world.ts')]).then(([m, w]) => {
      if (dead || !box.current) return
      if (!w.webglWorks()) return setFail(true)
      box.current!.append(c)
      watch(c)
      try { h.current = new m.Hangar(c, levelNow(w.guessLevel) === 'low', !settings.get().motion, hue.current); h.current.show(want.current) } catch { setFail(true) }
    }, () => setFail(true))
    return () => { dead = true; h.current?.dispose(); h.current = null; c.remove() }
  }, [n, watch, fail])
  useEffect(() => h.current?.paint(finish), [finish])
  useEffect(() => h.current?.show(kind), [kind])
  return <div className="turntable" ref={box}>{fail && <img src={asset(`art/unit/${kind}.webp`)} alt="" />}</div>
}

/** The same colour on every robot. A colour that is not open yet can be tried on here, but not kept. */
function Paint({ shown, show }: { shown: string; show: (id: string) => void }) {
  const look = useProgress((p) => p.look), rank = useProgress((p) => rankOf(totalXp(p)).level)
  const f = FINISHES.find((x) => x.id === shown)!, shut = rank < f.rank
  return (
    <div className="paint">
      <p role="status"><b>{f.name}</b>{shut ? ` opens at rank ${f.rank}` : ''}</p>
      <div role="group" aria-label="Colour for all your robots">{FINISHES.map((x) => <button key={x.id} aria-pressed={x.id === shown} className={cx(rank < x.rank && 'shut')} style={{ background: x.hex }} aria-label={rank < x.rank ? `Try on ${x.name}. Opens at rank ${x.rank}.` : x.name} title={x.name} onClick={() => { show(x.id); if (rank >= x.rank) patchProgress({ look: { ...look, finish: x.id, t: now() } }) }}>{rank < x.rank && <Icon id="lock" size={15} />}</button>)}</div>
    </div>
  )
}

export function Robots({ at }: { at: string }) {
  const first = Math.max(0, ROBOTS.findIndex((r) => r.kind === at))
  const [n, setN] = useState(first)
  useEffect(() => setN(first), [first])
  const r = ROBOTS[n], tone = toneOf(n), done = useProgress((p) => p.done), hand = useProgress((p) => p.drives[r.kind])
  const missions = [...LEVELS, ...JOBS].filter((l) => robotOf(l.sites[0]) === r.kind)
  const show = r.kind === 'rover' ? missions.filter((l) => l.job).slice(0, 4) : missions
  const go = (i: number) => { const k = (i + ROBOTS.length) % ROBOTS.length; setN(k); history.replaceState(null, '', `#robots-${ROBOTS[k].kind}`) }
  const mod = moduleById(r.module)!
  const kept = useProgress((p) => FINISHES.find((f) => f.id === p.look.finish)?.id ?? 'coral'), [shown, setShown] = useState(kept)
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => { const b = row.current?.children[n] as HTMLElement | undefined; if (b) row.current!.scrollTo({ left: b.offsetLeft - row.current!.clientWidth / 2 + b.clientWidth / 2, behavior: settings.get().motion ? 'smooth' : 'auto' }) }, [n])
  return (
    <div className={`robots c-${tone}`}>
      <section className="hangar"><i className="corners" aria-hidden="true" />
        <Turntable kind={r.kind} finish={FINISHES.find((f) => f.id === shown)!.hex} />
        <div className="wrap">
          <div className="who" key={r.kind}>
            <p className="kick mono"><b>{r.unit}</b><i>/</i>{n + 1} of {ROBOTS.length}</p>
            <h1>{r.name}</h1>
            <p>{r.line}</p>
          </div>
          <Paint shown={shown} show={setShown} />
          <dl className="size">{r.size.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="turn"><button className="ib" onClick={() => go(n - 1)} aria-label="Previous robot"><Icon id="back" /></button><button className="ib" onClick={() => go(n + 1)} aria-label="Next robot"><Icon id="next" /></button></div>
        </div>
      </section>
      <div className="wrap">
        <div className="lineup" ref={row} role="group" aria-label="Choose a robot">
          {ROBOTS.map((x, i) => <button key={x.kind} className={`c-${toneOf(i)}`} aria-pressed={i === n} onClick={() => go(i)}><img src={asset(`art/unit/${x.kind}-s.webp`)} alt="" loading="lazy" /><span>{x.name}</span></button>)}
        </div>
        <section className="sec" id="workshop"><div className="sec-head"><h2>Take it apart</h2></div><Near height={620}><Workshop kind={r.kind} /></Near></section>
        <a className="drive-cta" href={`#drive-${r.kind}`}><Icon id="wheel" size={30} /><span><b>Drive it yourself</b><small>{courseOf(r.kind)!.name}. {courseOf(r.kind)!.line}{hand ? ` Your best is ${hand.toFixed(1)} s.` : ''}</small></span><Icon id="arrow" /></a>
        <div className="two">
          <section className="card"><h2>How it moves</h2><p>{r.moves}</p><p className="think"><b>Think about it.</b> {r.think}</p></section>
          <section className="card dark-card"><h2>{r.kind === 'rover' ? 'The basics' : 'What it adds'}</h2>
            <dl className="adds">{r.code.map(([c, w]) => <div key={c}><dt className="mono">{c}</dt><dd>{w}</dd></div>)}</dl>
            {r.kind !== 'rover' && <p>Loops, sensors, decisions and variables work exactly as before.</p>}
          </section>
        </div>
        <section className="two even sec draw-row">
          <figure className="sheet-draw"><i className="corners" aria-hidden="true" /><img key={r.kind} src={asset(DRAWN.includes(r.kind) ? `art/draw/${r.kind}.webp` : `art/unit/${r.kind}-line.webp`)} alt={`Working drawing of the ${r.name.toLowerCase()}`} loading="lazy" /><figcaption className="mono">{r.unit} / Working drawing</figcaption></figure>
          <FilmSlot id="robots" />
        </section>
        <section className="atwork"><b>At work</b><p>{r.fact}</p><a href={r.source[1]} {...(r.source[1].startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{r.source[0]}</a></section>
        <section className="sec">
          <div className="sec-head"><h2>Program it</h2><a href={`#${mod.id}-1`}>In the course: {mod.title}</a></div>
          <div className="jobs3">
            {show.map((l) => { const d = done[`l:${l.id}`]; return <a key={l.id} data-rise className="ticket flat" href={`#level-${l.id}`}><div><p className="eyebrow">{l.job ? l.job.skill : `Week ${l.module + 1}`}</p><h3>{l.title}</h3><p>{l.brief.split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.')}</p>{d && <div className="row"><Stars n={d.stars ?? 1} /></div>}</div><Icon id="next" /></a> })}
          </div>
          {r.kind === 'rover' && <a className="btn" style={{ marginTop: 14 }} href="#jobs">All jobs for the rover</a>}
        </section>
      </div>
    </div>
  )
}
