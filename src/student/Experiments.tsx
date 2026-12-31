import { useEffect, useMemo, useRef, useState } from 'react'
import { experiment, EXPERIMENTS, finished, mean, MOST, pack, steady, trialOf, unpack, type Experiment, type Point } from '../../content/experiments.ts'
import { XP } from '../../content/game.ts'
import { completeStage, saveNote, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { chime, tick } from '../ui/sound.ts'
import { asset, cx, PrintButton, Seg } from '../ui/ui.tsx'
import { Ghost } from './Explore.tsx'
import { Note } from './Note.tsx'

/** Change one thing, collect results, say what they show. Each result on the graph is a run the student made. */
export function Experiments({ at }: { at: string }) {
  const e = experiment(at)
  return e ? <Bench key={e.id} e={e} /> : <Home />
}
function Home() {
  const p = useProgress((x) => x)
  return (
    <div className="wrap">
      <header className="page-head"><p className="kick mono"><b>{EXPERIMENTS.filter((e) => finished(p, e.id)).length} of {EXPERIMENTS.length}</b><i>/</i>Find out for yourself</p><h1>Experiments</h1><p className="lead">Four questions about robots that you can't answer by guessing. Change one thing, collect results, and say what they show. It is what test engineers do all day.</p></header>
      <ol className="exp-list">{EXPERIMENTS.map((e) => { const pts = unpack(p.folder[`expd:${e.id}`]?.text), done = finished(p, e.id); return (
        <li key={e.id}><a href={`#experiments-${e.id}`}><p className="kick mono"><b>{done ? 'Done' : pts.length ? `${pts.length} results` : e.opens}</b></p>{pts.length ? <Chart e={e} pts={pts} small /> : <img src={asset(`art/${e.art}.webp`)} alt="" loading="lazy" />}<h2>{e.title}</h2><p>{e.ask}</p></a></li>) })}</ol>
      <section className="sec two even"><div className="card"><h2>Why change one thing?</h2><p>If two things change and the result is different, you can't tell which one did it.</p></div><div className="card"><h2>Why run it again?</h2><p>A real robot never does exactly the same thing twice. One result could be luck. The average of several is harder to fool.</p></div></section>
    </div>
  )
}
function Bench({ e }: { e: Experiment }) {
  const p = useProgress((x) => x), data = p.folder[`expd:${e.id}`], pts = useMemo(() => unpack(data?.text), [data?.text])
  const guess = data?.a, note = p.folder[`exp:${e.id}`], claim = note?.a !== undefined && note.a !== '' ? +note.a : undefined
  const [x, setX] = useState(e.x.values[Math.floor(e.x.values.length / 2)]), [s, setS] = useState<'0' | '1'>('0')
  const [last, setLast] = useState<{ sim: ReturnType<typeof trialOf>['sim']; y: number; n: number } | null>(null), [pick, setPick] = useState(claim)
  const [say, setSay] = useState('')
  const c = +s, here = pts.filter((q) => q.x === x && q.s === c), once = steady(e, c), kinds = new Set(pts.filter((q) => q.s === c).map((q) => q.x)).size
  const most = new Set(pts.filter((q) => q.s === 0).map((q) => q.x)).size, ready = most >= e.need
  const each = e.each ?? 3
  const save = (l: Point[], g = guess) => saveNote(`expd:${e.id}`, pack(l), g)
  const map = useRef<HTMLDivElement>(null)
  const runAt = (at: number, n: number, from: Point[]) => { const r = trialOf(e, at, c, n); setLast({ ...r, n }); return [...from, { x: at, y: r.y, s: c }].slice(-MOST) }
  const go = () => {
    if (once && here.length) return setSay('Same setting, same result, every time. Pick another value.')
    setSay('')
    save(runAt(x, here.length, pts))
    tick()
  }
  // The ones not tried yet, so nobody taps the same button seventeen times
  const rest = () => { let l = pts; for (const v of e.x.values) { const n = l.filter((q) => q.x === v && q.s === c).length; if (once ? !n : n < each) for (let i = n; i < (once ? 1 : each); i++) l = runAt(v, i, l) } save(l); chime() }
  const choose = (i: number) => { setPick(i); saveNote(`exp:${e.id}`, note?.text ?? '', String(i)); if (i === e.best) tick() }
  const words = (note?.text ?? '').trim().split(/\s+/).filter(Boolean).length, done = finished(p, e.id) && claim === e.best
  useEffect(() => { if (done && !p.done[`exp:${e.id}`]) completeStage(`exp:${e.id}`, XP.exp) }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const full = pts.length >= MOST
  return (
    <article className="wrap exp">
      <div className="row spread no-print"><a className="btn ghost sm" href="#experiments"><Icon id="back" size={16} />Experiments</a>{pts.length > 0 && <PrintButton small />}</div>
      <header className="page-head"><p className="kick mono">{e.subject}</p><h1>{e.title}</h1><p className="lead">{e.ask}</p></header>
      <section><h2>1. Guess first</h2><p>{e.guess.q}</p>
        <div className="opts">{e.guess.options.map((o, i) => <button key={o} className={cx('opt', guess === String(i) && 'on')} aria-pressed={guess === String(i)} disabled={guess !== undefined && pts.length > 0} onClick={() => save(pts, String(i))}>{o}{guess === String(i) && <Icon id="check" size={18} />}</button>)}</div>
      </section>
      {guess !== undefined && <section>
        <h2>2. Collect results</h2>
        <ul className="same"><li><b>Kept the same:</b></li>{e.same.map((t) => <li key={t}><Icon id="lock" size={15} />{t}</li>)}</ul>
        <div className="exp-two">
          <div>
            {e.also && <div className="knob"><span>{e.also.name}</span><Seg label={e.also.name} value={s} onChange={(v) => { setS(v); setLast(null); setSay('') }} options={[['0', e.also.options[0]], ['1', e.also.options[1]]]} /></div>}
            <div role="group" aria-label={e.x.name}><p style={{ fontWeight: 650 }}>{e.x.name}{e.x.unit && `, ${e.x.unit}`}</p><div className="xs">{e.x.values.map((v) => <button key={v} aria-pressed={x === v} onClick={() => { setX(v); setSay('') }}>{v}{pts.some((q) => q.x === v && q.s === c) && <i><span className="sr">, tested</span></i>}</button>)}</div></div>
            <div className="row"><button className="btn main" disabled={full} onClick={go}><Icon id="play" size={18} />{here.length && !once ? 'Run it again' : 'Run the test'}</button>{kinds >= 3 && !full && e.x.values.some((v) => pts.filter((q) => q.x === v && q.s === c).length < (once ? 1 : each)) && <button className="btn" onClick={rest}>{once ? 'Run the rest' : `${each === 3 ? 'Three' : 'Ten'} runs of each`}</button>}</div>
            <p className="note" role="status">{say || (full ? 'That is as many results as this page holds.' : !pts.length ? 'Pick a value and run it. Then try a very different one.' : here.length > 1 && !once ? `${here.length} runs at ${x}${e.x.unit}. Average ${mean(here.map((q) => q.y)).toFixed(1)} ${e.y.unit}.` : '')}</p>
            <div className="exp-map" ref={map}><div className="tapmap">{last ? <Ghost sim={last.sim} label={`${e.y.name}: ${last.y} ${e.y.unit}`} /> : <p>The run shows here</p>}</div>{last && <p className="exp-read">{e.y.name}<b>{last.y} {e.y.unit}</b></p>}</div>
          </div>
          <div><Chart e={e} pts={pts} /></div>
        </div>
        {!ready && pts.length > 0 && <p className="mute">{e.need - most} more {e.x.name.toLowerCase()} value{e.need - most === 1 ? '' : 's'}{e.also && s === '1' ? ` on ${e.also.options[0].toLowerCase()}` : ''} and you have enough to say something.</p>}
      </section>}
      {ready && <section>
        <h2>3. What do your results show?</h2>
        <div className="claims">{e.claims.map((t, i) => <button key={t} className={cx('opt', pick === i && 'on')} aria-pressed={pick === i} onClick={() => choose(i)}>{t}</button>)}</div>
        {pick !== undefined && <p className="why" role="status"><b>{pick === e.best ? '' : 'Look again. '}</b>{e.reply[pick]}</p>}
        {pick === e.best && <>
          <Note k={`exp:${e.id}`} a={String(pick)} label="Say it in your own words, with two numbers from your results" rows={3} need={8} starters={['My results show', `When the ${e.x.name.toLowerCase()} was`]} />
          {guess !== undefined && <p className="mute">You guessed: {e.guess.options[+guess].toLowerCase()}. {+guess === e.guess.right ? 'Your results back that up.' : 'Your results say something else, which is the best reason to test.'}</p>}
        </>}
      </section>}
      {done && <section><div className="won"><b><Icon id="check" size={20} />Finding saved</b><p>{e.why}</p><p><b>In the real world.</b> {e.real}</p></div><div className="row no-print"><a className="btn main" href="#folder">It is in your TY folder<Icon id="next" size={18} /></a><a className="btn" href="#experiments">Another one</a></div></section>}
      {!done && pick === e.best && words < 8 && <p className="note">Write a sentence and the explanation opens.</p>}
    </article>
  )
}

/** Every result as a dot, with a line through the averages. Two conditions differ in shape as well as colour. */
export function Chart({ e, pts, small }: { e: Experiment; pts: Point[]; small?: boolean }) {
  const [on, setOn] = useState<{ x: number; s: number } | null>(null)
  const W = small ? 420 : 350, H = small ? 170 : 270, L = small ? 8 : 40, B = small ? 10 : 46, T = 12, R = 14
  const lo = e.x.values[0], hi = e.x.values[e.x.values.length - 1], step = e.y.max <= 16 ? 4 : e.y.max <= 28 ? 7 : 25
  const X = (v: number) => L + ((v - lo) / (hi - lo)) * (W - L - R), Y = (v: number) => H - B - (Math.min(v, e.y.max) / e.y.max) * (H - B - T)
  const both = new Set(pts.map((q) => q.s)).size > 1, ticks = e.x.values.length > 10 ? e.x.values.filter((v) => v % 30 === 0) : e.x.values
  const avg = [0, 1].map((s) => e.x.values.flatMap((v) => { const l = pts.filter((q) => q.x === v && q.s === s); return l.length ? [{ v, n: l.length, m: mean(l.map((q) => q.y)) }] : [] }))
  const tip = on && avg[on.s].find((a) => a.v === on.x)
  const shape = (q: Point, k: string, cls: string) => q.s ? <path key={k} className={cls} d={`M${X(q.x)} ${Y(q.y) - 6}l6 6l-6 6l-6 -6z`} /> : <circle key={k} className={cls} cx={X(q.x)} cy={Y(q.y)} r={5} />
  const svg = (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={pts.length ? `${e.y.name} against ${e.x.name.toLowerCase()}, ${pts.length} results. The table has every number.` : `An empty graph of ${e.y.name.toLowerCase()} against ${e.x.name.toLowerCase()}.`}>
      {Array.from({ length: Math.floor(e.y.max / step) + 1 }, (_, i) => i * step).map((v) => <g key={v}><line className={v ? 'grid' : 'base'} x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} />{!small && <text x={L - 7} y={Y(v) + 4} textAnchor="end">{v}</text>}</g>)}
      {!small && <>{ticks.map((v) => <text key={v} x={X(v)} y={H - B + 17} textAnchor="middle">{v}</text>)}<text className="ax" x={(L + W - R) / 2} y={H - 6} textAnchor="middle">{e.x.name}{e.x.unit && ` (${e.x.unit})`}</text><text className="ax" transform={`translate(12 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle">{e.y.name} ({e.y.unit})</text></>}
      {avg.map((l, s) => l.length > 1 && <polyline key={s} className={`mean s${s}`} points={l.map((a) => `${X(a.v)},${Y(a.m)}`).join(' ')} />)}
      {pts.map((q, i) => shape(q, `${i}`, cx('dot', `f${q.s}`, i === pts.length - 1 && 'new', pts.filter((o) => o.x === q.x && o.s === q.s).length > 1 && 'faint')))}
      {tip && on && <line className="base" x1={X(on.x)} x2={X(on.x)} y1={T} y2={H - B} strokeDasharray="3 3" />}
      {!small && pts.length > 0 && <rect x={L - 10} y={0} width={W - L} height={H - B} fill="transparent" onPointerMove={(ev) => { const b = (ev.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect(), px = ((ev.clientX - b.left) / b.width) * W, py = ((ev.clientY - b.top) / b.height) * H; const near = avg.flatMap((l, s) => l.map((a) => ({ x: a.v, s, d: Math.abs(X(a.v) - px) * 3 + Math.abs(Y(a.m) - py) }))).sort((a, z) => a.d - z.d)[0]; if (near) setOn(near) }} onPointerLeave={() => setOn(null)} />}
    </svg>
  )
  if (small) return svg
  return (
    <div className="chart-box">
      {e.also && <div className="chart-key"><span><i />{e.also.name}: {e.also.options[0].toLowerCase()}</span>{both && <span><i className="two" />{e.also.options[1].toLowerCase()}</span>}</div>}
      {svg}
      <p className="tip">{tip ? `${e.x.name} ${tip.v}${e.x.unit}: ${tip.m.toFixed(1)} ${e.y.unit}${tip.n > 1 ? `, average of ${tip.n} runs` : ''}` : pts.length > 1 ? 'The line joins the averages. Touch the graph to read one.' : 'Your results appear here.'}</p>
      {pts.length > 0 && <details><summary>Show the table</summary><div className="scroll"><table><thead><tr><th>{e.x.name}</th>{e.also && <th>{e.also.name}</th>}<th>Runs</th><th>Average ({e.y.unit})</th></tr></thead><tbody>{avg.flatMap((l, s) => l.map((a) => <tr key={`${s}${a.v}`}><td>{a.v}{e.x.unit}</td>{e.also && <td>{e.also.options[s]}</td>}<td>{a.n}</td><td>{a.m.toFixed(1)}</td></tr>))}</tbody></table></div></details>}
    </div>
  )
}
