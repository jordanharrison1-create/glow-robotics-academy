import { useEffect, useMemo, useRef, useState } from 'react'
import { dayKey, XP } from '../../content/game.ts'
import { attempt, GROUND_SITES, groundLevel, groundStars, ROUGH, siteFor, trial, TRIALS, type Trial } from '../../content/ground.ts'
import { ROBOTS } from '../../content/robots.ts'
import { judgeRun, type Goal } from '../../engine/judge.ts'
import { parsePython } from '../../engine/python.ts'
import type { Program, Site } from '../../engine/types.ts'
import { api, student, useBackend } from '../api/client.ts'
import { Lab } from '../lab/Lab.tsx'
import { Rewind } from '../lab/Rewind.tsx'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { ls, progress, recordProof, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { chime, win } from '../ui/sound.ts'
import { asset, cx, Stars } from '../ui/ui.tsx'

// The Proving Ground. Write a program on three sites, then find out how it does on a hundred new ones.

const unit = (k: string) => ROBOTS.find((r) => r.kind === k)!

export function Ground() {
  const p = useProgress((x) => x), me = useBackend(student), [cls, setCls] = useState<number | null>(null)
  useEffect(() => { if (me) api<{ ground?: number }>('/api/class/mission').then((r) => setCls(r.ground ?? null), () => null) }, [me?.user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="wrap ground">
      <header className="page-head"><p className="kick mono"><b>{TRIALS.filter((t) => p.proof[t.id] !== undefined).length} of {TRIALS.length}</b><i>/</i>New sites every day</p><h1>Proving Ground</h1><p className="lead">Anyone can write a program that works once. Here the site is different every time. Write yours, then send it out to {GROUND_SITES} places it has never seen and count how many it gets through.</p></header>
      {cls !== null && <p className="ground-class"><b className="mono">{cls} of {TRIALS.length * 100}</b> is your class score: the best anybody has done on each trial, added up. {cls === TRIALS.length * 100 ? 'Perfect.' : 'Which trial would move it most?'}</p>}
      <ol className="trials">
        {TRIALS.map((t) => {
          const n = p.proof[t.id], far = p.proof[`${t.id}+`]
          return (
            <li key={t.id} data-rise><a href={`#ground-${t.id}`}>
              <img src={asset(`art/unit/${t.robot}.webp`)} alt="" loading="lazy" />
              <span className="txt"><small className="mono">{unit(t.robot).name}</small><b>{t.title}</b><span>{t.line}</span>{far ? <small className="mono">Level {far + 1} of {ROUGH.length}</small> : null}</span>
              <span className="gauge" style={{ '--n': n ?? 0 } as React.CSSProperties} role="img" aria-label={n === undefined ? 'Not tested yet' : `${n} of ${GROUND_SITES} sites`}><b className="mono">{n ?? '–'}</b></span>
            </a></li>
          )
        })}
      </ol>
      <section className="sec two even">
        <div className="card"><h2>Why a hundred?</h2><p>One good run could be luck. Engineers who build delivery robots and self-driving cars run their software through huge numbers of simulated trips before it meets a real street, then study the ones that went wrong.</p></div>
        <div className="card"><h2>Why not always 100?</h2><p>The test has real-world wobble switched on. Wheels slip and sensors are a little out. A program that only just works will be caught, so leave some room for error.</p></div>
      </section>
    </div>
  )
}

export function GroundLab({ id }: { id: string }) {
  const level = useMemo(() => groundLevel(id, dayKey()), [id]), best = useProgress((p) => p.proof[id])
  if (!level) return <Ground />
  return <Lab level={level} base={XP.job} onNext={() => { location.hash = `ground-test-${id}` }} nextLabel={`Test on ${GROUND_SITES} sites`}
    extra={<p className="note">Three sites today, different ones tomorrow.{best !== undefined && <> Best so far: <b className="mono">{best} of {GROUND_SITES}</b>.</>}</p>} />
}

type Shot = { ok: boolean; seed: number; why: string; x: number; y: number }
const mine = (id: string): Program | null => {
  for (const src of [ls.get(`glow-draft:g-${id}`), progress.get().best[`g-${id}`]?.py]) if (src?.trim()) try { return parsePython(src) } catch { /* try the next one */ }
  return null
}
export function GroundTest({ id }: { id: string }) {
  const t = trial(id)
  if (!t) return <Ground />
  return <Test t={t} />
}
function Test({ t }: { t: Trial }) {
  const [shots, setShots] = useState<Shot[]>([])
  const [round, setRound] = useState(0)
  /** Which step of the long game this is. The first is the ordinary test, and only that one gives stars. */
  const [step, setStep] = useState(0)
  const far = useProgress((p) => p.proof[`${t.id}+`] ?? 0)
  const [see, setSee] = useState<number | null>(null)
  const [old, setOld] = useState<number | null>(null)
  const prog = useMemo(() => mine(t.id), [t.id])
  const goal = useMemo(() => ({ checks: t.checks, maxTime: t.maxTime, early: t.early }) as Goal, [t])
  useEffect(() => {
    if (!prog) return
    let raf = 0, dead = false
    const out: Shot[] = [], first = Math.floor(Math.random() * 1e6)
    setShots([])
    setSee(null)
    setOld(null)
    // A few at a time between frames, so the page never freezes and the squares fill as they are worked out
    const go = () => {
      if (dead) return
      const until = performance.now() + 11
      do {
        const seed = first + out.length, r = attempt(t, siteFor(t, seed, ROUGH[step]), prog, seed, ROUGH[step])
        out.push({ ok: r.ok, seed, why: r.ok ? '' : judgeRun(r.sim, goal).headline, x: r.sim.x / r.sim.site.w, y: r.sim.y / r.sim.site.h })
      } while (out.length < GROUND_SITES && performance.now() < until)
      setShots([...out])
      if (out.length < GROUND_SITES) raf = requestAnimationFrame(go)
      else {
        const n = out.filter((x) => x.ok).length, s = groundStars(n)
        if (!step) setOld(recordProof(t.id, n, s)); else if (n >= 85) recordProof(`${t.id}+`, step, 0)
        if (s > 1) win(); else chime()
      }
    }
    raf = requestAnimationFrame(go)
    return () => { dead = true; cancelAnimationFrame(raf) }
  }, [t, prog, goal, round, step])
  const n = shots.filter((s) => s.ok).length, over = shots.length === GROUND_SITES, stars = groundStars(n)
  const why = useMemo(() => { const m = new Map<string, number>(); for (const s of shots) if (!s.ok) m.set(s.why, (m.get(s.why) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 3) }, [shots])
  if (!prog) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>{t.title}</h1><p>Write a program for the three sites first. Then it can be tested on {GROUND_SITES} more.</p><a className="btn main" href={`#ground-${t.id}`}>Write it</a></div>
  const need = stars === 3 ? null : stars === 2 ? 98 : stars === 1 ? 85 : 60
  return (
    <div className="wrap ground-test">
      <header className="page-head"><p className="kick mono"><b>{unit(t.robot).unit}</b><i>/</i>Proving Ground</p><h1>{t.title}</h1></header>
      <div className="gt">
        <section className="gt-main">
          <div className="score" aria-live="polite">
            <b className="mono">{n}</b><span>of {over ? GROUND_SITES : shots.length} sites<small>{over ? (step ? (far >= step ? 'Level passed' : 'Not yet') : old !== null && old > 0 ? (n > old ? `Up from ${old}` : `Your best is ${Math.max(old, n)}`) : 'First test') : 'Testing'}</small></span>{over && !step && <Stars n={stars} size={28} />}{step > 0 && <span className="pill mono">Level {step + 1} of {ROUGH.length}</span>}
          </div>
          <div className="sites" role="group" aria-label="Every site tested">
            {Array.from({ length: GROUND_SITES }, (_, i) => { const s = shots[i]; return s && !s.ok ? <button key={i} className={cx('no', see === i && 'on')} onClick={() => setSee(i)} aria-label={`Site ${i + 1}: ${s.why}. Watch it.`} /> : <i key={i} className={s ? 'ok' : ''} /> })}
          </div>
          {over && step > 0 && <p className="verdict">{n >= 85 ? (step + 1 < ROUGH.length ? 'Still reliable. The next hundred are rougher.' : 'Nothing left to throw at it. That is a program you could sell.') : `85 of 100 opens the next level. The floor is ${ROUGH[step]} times as slippery as usual and the sensors are that much further out, so where does your program need more room?`}</p>}
          {over && !step && <p className="verdict">{stars === 3 ? 'You could send this one to work.' : stars === 2 ? 'Reliable, with a weak spot. Open a yellow square to find it.' : stars === 1 ? 'It copes more often than not. Open a yellow square and see what beats it.' : 'It worked on some sites and not on others. Open a yellow square and see what was different.'}{need && ` Next star at ${need}.`}</p>}
          <div className="row"><a className={cx('btn', n < 85 && 'main')} href={`#ground-${t.id}`}><Icon id="edit" size={18} />Change the program</a>{over && n >= 85 && step + 1 < ROUGH.length && <button className="btn main" onClick={() => setStep(step + 1)}>Next 100, rougher<Icon id="arrow" size={18} /></button>}<button className="btn quiet" disabled={!over} onClick={() => setRound(round + 1)}><Icon id="undo" size={18} />{GROUND_SITES} new sites</button><a className="btn ghost" href="#ground">All trials</a></div>
        </section>
        <section className="gt-side">
          {over && t.robot !== 'arm' && <Ends shots={shots} see={see} onSee={setSee} t={t} />}
          {see !== null && shots[see] ? <Watch key={`${round}-${see}`} t={t} prog={prog} shot={shots[see]} at={see} rough={ROUGH[step]} /> : (
            <div className="card">
              <h2>What went wrong</h2>
              {!over ? <p className="mute">Results come in as the runs finish.</p> : !why.length ? <p>Nothing. All {GROUND_SITES} runs passed.</p> : <ul className="whys">{why.map(([w, k]) => <li key={w}><b className="mono">{k}</b>{w}</li>)}</ul>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
/** Every finishing place on one plan. Failures that pile up in one spot are one fault, not many. */
function Ends({ shots, see, onSee, t }: { shots: Shot[]; see: number | null; onSee: (i: number) => void; t: Trial }) {
  const s = siteFor(t, shots[0].seed), w = 200, h = Math.round(Math.min(1.1, s.h / s.w) * w), bad = shots.map((x, i) => ({ ...x, i })).filter((x) => !x.ok)
  // The fullest corner of the plan, if there is one
  const near = bad.map((a) => bad.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.14).length), top = Math.max(0, ...near), hot = top >= 4 && top >= bad.length * 0.3 ? bad[near.indexOf(top)] : null
  return (
    <div className="card ends">
      <h2>Where the robot ended up</h2>
      <svg viewBox={`-4 -4 ${w + 8} ${h + 8}`} role="group" aria-label={`Finishing places of ${shots.length} runs. ${bad.length} failed.`}>
        <rect width={w} height={h} className="plan" />
        {Array.from({ length: 9 }, (_, i) => <path key={i} className="grid" d={`M${((i + 1) * w) / 10} 0V${h}M0 ${((i + 1) * h) / 10}H${w}`} />)}
        {hot && <circle className="hot" cx={hot.x * w} cy={hot.y * h} r={0.14 * w} />}
        {shots.map((x, i) => x.ok && <circle key={i} className="fine" cx={x.x * w} cy={x.y * h} r={2.1} />)}
        {bad.map((x) => <rect key={x.i} className={cx('miss', see === x.i && 'on')} x={x.x * w - 2.6} y={x.y * h - 2.6} width={5.2} height={5.2} transform={`rotate(45 ${x.x * w} ${x.y * h})`} onClick={() => onSee(x.i)} />)}
      </svg>
      <p className="key"><span><i className="fine" />Passed</span><span><i className="miss" />Failed, tap to watch</span></p>
      {bad.length > 0 && <p className="note">{hot ? `${top} of the ${bad.length} failures ended in the same place. That is probably one fault, so fix it first.` : bad.length > 3 ? 'The failures are spread out, so look for something that changes from site to site.' : 'Only a few failures. Watch each one.'}</p>}
    </div>
  )
}
/** One of the runs that failed, exactly as it happened. */
function Watch({ t, prog, shot, at, rough }: { rough: number; t: Trial; prog: Program; shot: Shot; at: number }) {
  const sites = useMemo<Site[]>(() => [siteFor(t, shot.seed, rough)], [t, shot.seed, rough])
  const goal = useMemo(() => ({ checks: t.checks, maxTime: t.maxTime, early: t.early }) as Goal, [t])
  const run = useRun(sites, { goal }), start = useRef(run.start)
  useEffect(() => { start.current(prog, { real: rough, seed: shot.seed }) }, [prog, shot.seed, rough])
  return (
    <div className="watch">
      <div className="view"><Stage run={run} title={`Site ${at + 1}`} compact /></div>
      <p><b>{shot.why}</b></p>
      {run.state === 'done' ? <Rewind run={run} /> : <p className="mute">Playing the run back.</p>}
      <p className="note">Turn on Real world in the options to try your next version with the same wobble.</p>
    </div>
  )
}
