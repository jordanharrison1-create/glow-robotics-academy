import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { courseOf, COURSES, DRIVE_LEVELS, MEDALS, starsFor, type Course as CourseT } from '../../content/drive.ts'
import { XP } from '../../content/game.ts'
import { JOBS } from '../../content/jobs.ts'
import { ROBOTS } from '../../content/robots.ts'
import { toCode, type Draft, type Drive as DriveRun } from '../../engine/drive.ts'
import { robotOf } from '../../engine/types.ts'
import { Lab } from '../lab/Lab.tsx'
import { Stage, type Course } from '../lab/Stage.tsx'
import { ls, recordDrive, useProgress } from '../store.ts'
import type { CameraMode, World } from '../three/world.ts'
import { Icon } from '../ui/icons.tsx'
import { miss, wakeSound, win } from '../ui/sound.ts'
import { asset, cx } from '../ui/ui.tsx'
import { helpFor } from './drive/controls.ts'
import { Pad } from './drive/Pad.tsx'
import { useDrive } from './drive/useDrive.ts'

// Test Drive: take a robot round its course by hand, then see the same drive as a program.

const sec = (t: number) => `${t.toFixed(1)} s`
const name = (kind: string) => ROBOTS.find((r) => r.kind === kind)!
const Medalet = ({ n, size = 26 }: { n: number; size?: number }) => <span className={cx('medalet', n ? `m${n}` : 'none')} style={{ width: size, height: size }} role="img" aria-label={n ? `${MEDALS[3 - n]} medal` : 'No medal yet'}><Icon id="star" size={size * 0.56} fill={n > 0} /></span>

export function DriveHome() {
  const p = useProgress((x) => x)
  const got = COURSES.filter((c) => p.drives[c.kind]).length, gold = COURSES.filter((c) => p.done[`drive:${c.kind}`]?.stars === 3).length
  return (
    <div className="wrap drive-home">
      <header className="page-head"><p className="kick mono"><b>{got} of {COURSES.length}</b><i>/</i>{gold} gold</p><h1>Test Drive</h1><p className="lead">Drive all nine robots yourself. Then turn what your hands did into a program, and make the program better than you.</p></header>
      <ol className="courses">
        {COURSES.map((c) => {
          const s = p.done[`drive:${c.kind}`]?.stars ?? 0, r = name(c.kind)
          return (
            <li key={c.kind} data-rise><a href={`#drive-${c.kind}`}>
              <span className="pic"><img src={asset(`art/unit/${c.kind}.webp`)} alt="" loading="lazy" /></span>
              <span className="txt"><small className="mono">{r.unit} {r.name}</small><b>{c.name}</b><span>{c.line}</span></span>
              <span className="res"><Medalet n={s} /><b className="mono">{p.drives[c.kind] ? sec(p.drives[c.kind]) : `Gold ${c.times[0]} s`}</b></span>
            </a></li>
          )
        })}
      </ol>
      <section className="sec two even">
        <div className="card"><h2>Why drive first?</h2><p>To program a robot you have to picture how it moves. A few minutes with the controls shows you how far it slides, how wide it is and where it gets stuck. Then you can write that down.</p></div>
        <div className="card"><h2>Hands or code?</h2><p>Your hands can react to anything, but never do the same thing twice. A program does exactly the same thing every time, for better or worse. Real robot teams use both.</p></div>
      </section>
    </div>
  )
}

export function Drive({ kind }: { kind: string }) {
  const c = courseOf(kind)
  if (!c) return <DriveHome />
  return <Course1 key={c.kind} c={c} />
}

type End = { over: DriveRun['over']; time: number; raw: number; bumps: number; stars: number; old?: number; code: Draft | null }
const CAMS: [CameraMode, string][] = [['chase', 'Behind the robot'], ['eye', 'What the robot sees'], ['site', 'Whole site']]

function Course1({ c }: { c: CourseT }) {
  const [end, setEnd] = useState<End | null>(null)
  const [cam, setCam] = useState(c.kind === 'arm' ? 2 : 0)
  const keepRef = useRef<(d: DriveRun) => void>(() => {})
  const onOver = useCallback((d: DriveRun) => {
    const time = Math.round(d.time * 10) / 10, ok = d.over === 'done', stars = ok ? starsFor(c, time) : 0
    const code = ok ? toCode(c, d.sim.trace, d.sim.events) : null
    let old: number | undefined
    if (ok) { keepRef.current(d); old = recordDrive(c.kind, time, stars); win() } else miss()
    // A moment to see the finish before the panel comes up
    setTimeout(() => setEnd({ over: d.over, time, raw: d.sim.t, bumps: d.bumps, stars, old, code }), ok ? 900 : 300)
  }, [c])
  const { run, phase, n, start, pause, resume, controls, drive, keep, best } = useDrive(c, onOver)
  keepRef.current = keep
  const hud = useRef<HTMLDivElement>(null), arrow = useRef<HTMLDivElement>(null)
  const [used, setUsed] = useState(controls.used)
  useEffect(() => { const t = setInterval(() => setUsed(controls.used), 400); return () => clearInterval(t) }, [controls])
  const r = name(c.kind), kept = useProgress((p) => p.drives[c.kind])

  const course = useMemo<Course>(() => {
    const put = (k: string, v: string) => { const e = hud.current?.querySelector(`[data-k="${k}"]`); if (e && e.textContent !== v) e.textContent = v }
    let w0: World | null = null
    return {
      gates: c.gates, next: () => drive.current.next,
      frame: (w) => {
        const d = drive.current, s = d.sim
        put('time', d.time.toFixed(1))
        put('part', c.gates.length ? `${d.next}/${c.gates.length}` : c.job!.checks[0].k === 'cover' ? `${Math.floor(s.coverage)}%` : `${Math.round(d.part * c.job!.checks.reduce((a, x) => a + ('n' in x ? x.n ?? 1 : 1), 0))}/${c.job!.checks.reduce((a, x) => a + ('n' in x ? x.n ?? 1 : 1), 0)}`)
        put('speed', `${Math.round(c.kind === 'arm' ? s.z : Math.abs(s.v))}`)
        put('height', `${Math.round(s.z)}`)
        put('bumps', d.bumps ? `+${d.bumps * 2} s` : '')
        const pace = hud.current?.querySelector<HTMLElement>('.pace i')
        if (pace) pace.style.transform = `scaleX(${Math.min(1, d.time / (c.times[2] * 1.1))})`
        const a = arrow.current
        if (!a || !w) return
        if (w !== w0) w0 = w
        const q = c.gates.length && !d.over && s.t > 0 ? w.whereNext() : null
        a.hidden = !q || q.seen
        if (q && !q.seen) {
          const k = 0.8 / Math.max(Math.abs(q.x), Math.abs(q.y), 0.01), x = Math.max(-0.86, Math.min(0.86, q.x * k)), y = Math.max(controls.used === 'touch' ? 0.05 : -0.5, Math.min(0.55, q.y * k))
          a.style.left = `${50 + x * 50}%`
          a.style.top = `${50 - y * 50}%`
          a.style.rotate = `${Math.atan2(q.x, q.y)}rad`
        }
      },
    }
  }, [c, drive, controls])
  const begin = () => { wakeSound(); setEnd(null); (document.activeElement as HTMLElement | null)?.blur?.(); start() }
  const at = COURSES.indexOf(c), next = COURSES[(at + 1) % COURSES.length]
  const lab = DRIVE_LEVELS.find((l) => l.id === c.level) ?? JOBS.find((j) => robotOf(j.sites[0]) === c.kind)

  return (
    <div className={cx('drive', `ph-${phase}`, used === 'touch' && 'touch')}>
      <Stage run={run} title={c.name} bare camera={CAMS[cam][0]} course={course} won={phase === 'over' && end?.over === 'done' && c.kind !== 'arm' ? end.stars : 0} />
      <div className="drive-hud" ref={hud} aria-hidden={phase !== 'drive'}>
        <div className="h-time"><b className="mono" data-k="time">0.0</b><em className="mono" data-k="bumps" /><span className="pace"><i />{c.times.slice(0, 3).map((t, i) => <u key={t} className={`m${3 - i}`} style={{ left: `${(t / (c.times[2] * 1.1)) * 100}%` }} />)}</span></div>
        <div className="h-part"><small>{c.gates.length ? 'Gate' : c.job!.checks[0].k === 'cover' ? (c.kind === 'mower' ? 'Cut' : 'Clean') : 'Placed'}</small><b className="mono" data-k="part">0</b></div>
        <div className="h-speed"><b className="mono" data-k={c.kind === 'drone' ? 'height' : 'speed'}>0</b><small>{c.kind === 'arm' || c.kind === 'drone' ? 'cm high' : 'cm/s'}</small></div>
      </div>
      <div className="next-arrow" ref={arrow} hidden aria-hidden="true"><Icon id="up" size={30} /></div>
      <div className="stage-tools">
        <button onClick={() => setCam((cam + 1) % CAMS.length)} aria-label={`Camera: ${CAMS[cam][1].toLowerCase()}. Tap to change.`} title="Change camera"><Icon id={CAMS[cam][0] === 'eye' ? 'eye' : 'camera'} /></button>
        {phase === 'drive' && <><button onClick={pause} aria-label="Pause"><Icon id="pause" /></button><button onClick={begin} aria-label="Start again"><Icon id="undo" /></button></>}
      </div>
      {phase === 'drive' && <Pad c={controls} kind={c.kind} />}
      {(phase === 'count' || (phase === 'drive' && n === 0)) && <div className="count" aria-live="assertive"><b key={n}>{n || 'Go'}</b></div>}
      {phase === 'ready' && (
        <div className="drive-card">
          <p className="kick mono"><b>{r.unit}</b><i>/</i>{r.name}</p>
          <h1>{c.name}</h1>
          <p>{c.how}</p>
          <dl className="keys">{helpFor(c.kind, used).map(([k, d]) => <div key={k}><dt>{k}</dt><dd>{d}</dd></div>)}</dl>
          <ul className="targets">{c.times.map((t, i) => <li key={t}><Medalet n={3 - i} size={22} /><span className="mono">{i === 2 ? 'Finish' : `${t} s`}</span></li>)}{kept && <li className="you"><small>Your best</small><span className="mono">{sec(kept)}</span></li>}</ul>
          <button className="btn main wide" onClick={begin} autoFocus><Icon id="play" size={18} />Start{best() ? ' and race your best' : ''}</button>
        </div>
      )}
      {phase === 'paused' && <div className="drive-card small"><h2>Paused</h2><button className="btn main wide" onClick={resume}><Icon id="play" size={18} />Carry on</button><button className="btn quiet wide" onClick={begin}>Start again</button><a className="btn ghost wide" href="#drive">All courses</a></div>}
      {phase === 'over' && end && <Finish c={c} end={end} again={begin} next={next} lab={lab?.id} />}
    </div>
  )
}

function Finish({ c, end, again, next, lab }: { c: CourseT; end: End; again: () => void; next: CourseT; lab?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  const k = end.code, key = `glow-draft:${c.level}`, had = c.level ? ls.get(key) : null
  const [sure, setSure] = useState(false)
  const open = () => {
    if (!k || !c.level) return
    if (had?.trim() && had !== k.py && !sure) return setSure(true)
    ls.set(key, k.py)
    location.hash = `level-${c.level}`
  }
  if (end.over !== 'done') return (
    <div className="drive-card" ref={ref} tabIndex={-1} role="group" aria-label="Result">
      <h2>{end.over === 'wet' ? 'In the water' : 'Out of time'}</h2>
      <p>{end.over === 'wet' ? 'The mower needs a wide berth near the pool. Slow down before you turn.' : 'The course is still there. Look for the yellow gate and take it one at a time.'}</p>
      <button className="btn main wide" onClick={again} autoFocus>Try again</button>
      <a className="btn ghost wide" href="#drive">All courses</a>
    </div>
  )
  const up = end.stars < 3 ? c.times[end.stars === 2 ? 0 : 1] : 0
  return (
    <div className="drive-card over" ref={ref} tabIndex={-1} role="group" aria-label="Result">
      <div className="result-top"><Medalet n={end.stars} size={64} /><div><h2 className="mono">{sec(end.time)}</h2><p>{end.old === undefined ? `${MEDALS[3 - end.stars]}. First time round.` : end.time < end.old ? `${MEDALS[3 - end.stars]}. ${(end.old - end.time).toFixed(1)} s faster than before.` : `${MEDALS[3 - end.stars]}. Your best is ${sec(end.old)}.`}</p></div></div>
      <p className="note">{end.bumps ? `${end.bumps} bump${end.bumps === 1 ? '' : 's'} cost you ${end.bumps * 2} s. ` : 'No bumps. '}{up ? `${MEDALS[end.stars === 2 ? 0 : 1]} is ${up} s.` : 'Nothing left to win here by hand.'}</p>
      {k && c.level ? (
        <section className="as-code">
          <h3>Your drive as a program</h3>
          <pre aria-hidden="true">{k.py.split('\n').slice(0, 6).join('\n')}{k.lines > 6 ? '\n…' : ''}</pre>
          <p>{k.lines} lines, {sec(k.time)}. {k.clean ? (k.time > end.raw ? `It gets round, but your hands were ${(k.time - end.raw).toFixed(1)} s quicker. Can you shorten it?` : 'Already quicker than your hands. How short can you make it?') : 'It does not quite get round. A copy of your moves cannot react the way you did, so find where it goes wrong and fix it.'}</p>
          {sure && <p className="note" role="status">You already have a program saved for this course. Opening this one replaces it.</p>}
          <button className="btn main wide" onClick={open}><Icon id="code" size={18} />{sure ? 'Replace it and open' : 'Turn it into code'}</button>
        </section>
      ) : lab && <section className="as-code"><h3>Now write it down</h3><p>{c.kind === 'arm' ? 'You did four parts by hand. A real arm does thousands a day from one short program.' : 'Following a pattern by hand is tiring. A program with a sensor and a loop never gets bored.'}</p><a className="btn main wide" href={`#level-${lab}`}><Icon id="code" size={18} />Program the {name(c.kind).name.toLowerCase()}</a></section>}
      <div className="row"><button className="btn quiet grow" onClick={again}><Icon id="undo" size={18} />Go again</button><a className="btn quiet grow" href={`#drive-${next.kind}`}>{name(next.kind).name}<Icon id="arrow" size={18} /></a></div>
    </div>
  )
}

/** The same course, programmed. */
export function DriveCode({ id }: { id: string }) {
  const l = DRIVE_LEVELS.find((x) => x.id === id), kind = id.slice(2), hand = useProgress((p) => p.drives[kind])
  if (!l) return <DriveHome />
  return <Lab level={l} base={XP.job + 10} onNext={() => { location.hash = 'drive' }} nextLabel="All courses" extra={hand ? <p className="note by-hand"><Icon id="flag" size={16} />By hand: <b className="mono">{sec(hand)}</b></p> : <p className="note"><a href={`#drive-${kind}`}>Drive it yourself first</a> to see how the robot moves.</p>} />
}
