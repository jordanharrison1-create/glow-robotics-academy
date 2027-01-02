import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { courseFor, COURSES, courseOf, DRIVE_LEVELS, goalKey, goalsFor, inCode, MEDALS, MODES, modesFor, starsFor, todaysRun, type Course as CourseT } from '../../content/drive.ts'
import { LEVELS } from '../../content/levels.ts'
import { raceOf, type Race } from '../../content/race.ts'
import { dayKey, XP } from '../../content/game.ts'
import { JOBS } from '../../content/jobs.ts'
import { ROBOTS } from '../../content/robots.ts'
import { cleanRules, COPILOT, ACTS, SENSES, type Rule } from '../../engine/copilot.ts'
import { toCode, type Draft, type Drive as DriveRun } from '../../engine/drive.ts'
import { rival as makeRival, type Rival } from '../../engine/pilot.ts'
import { POWER, type Stick } from '../../engine/sim.ts'
import { robotOf } from '../../engine/types.ts'
import { Lab } from '../lab/Lab.tsx'
import { Stage, type Course } from '../lab/Stage.tsx'
import { ls, recordDrive, recordGoals, settings, useProgress } from '../store.ts'
import type { CameraMode, World } from '../three/world.ts'
import { Icon } from '../ui/icons.tsx'
import { beat, miss, wakeSound, win } from '../ui/sound.ts'
import { asset, cx } from '../ui/ui.tsx'
import { Debrief } from './drive/Debrief.tsx'
import { Pad } from './drive/Pad.tsx'
import { Conditions, ControlSheet, CoPilot, Goals, Medalet, MODE_ICON, RivalPick, RIVALS, sec, type RivalId } from './drive/Setup.tsx'
import { loadBest, useDrive, type Moment } from './drive/useDrive.ts'

// Test Drive: take a robot round its course by hand, then see the same drive as data and as a program.

const name = (kind: string) => ROBOTS.find((r) => r.kind === kind)!
const pip = (n: number) => <i className={n ? `m${n}` : ''} />

export function DriveHome() {
  const p = useProgress((x) => x)
  const got = COURSES.filter((c) => p.drives[c.kind]).length, gold = COURSES.filter((c) => p.done[`drive:${c.kind}`]?.stars === 3).length
  const all = COURSES.flatMap((c) => [c.kind, ...modesFor(c.kind).map((m) => `${c.kind}:${m}`)]), won = all.filter((k) => p.drives[k]).length
  const today = todaysRun(dayKey()), beaten = p.drives[today.key]
  return (
    <div className="wrap drive-home">
      <header className="page-head"><p className="kick mono"><b>{got} of {COURSES.length}</b><i>/</i>{gold} gold<i>/</i>{won} of {all.length} runs</p><h1>Test Drive</h1><p className="lead">Drive all nine robots yourself. Race a rival, find the cells, write rules that drive with you. Then turn what your hands did into a program that beats them.</p></header>
      <a className="today" href={`#drive-${today.key}`} data-rise>
        <img src={asset(`art/unit/${today.kind}.webp`)} alt="" />
        <span><small className="mono">Today's run</small><b>{today.name}, {MODES[today.mode!].name.toLowerCase()}</b><span>{MODES[today.mode!].line}</span></span>
        <em className="mono">{beaten ? <><Medalet n={p.done[`drive:${today.key}`]?.stars ?? 0} />{sec(beaten)}</> : <><Icon id={MODE_ICON[today.mode!]} size={26} />Gold {today.times[0]} s</>}</em>
      </a>
      <ol className="courses">
        {COURSES.map((c) => {
          const s = p.done[`drive:${c.kind}`]?.stars ?? 0, r = name(c.kind), goals = goalsFor(c.kind)
          return (
            <li key={c.kind} data-rise><a href={`#drive-${c.kind}`}>
              <span className="pic"><img src={asset(`art/unit/${c.kind}.webp`)} alt="" loading="lazy" /></span>
              <span className="txt"><small className="mono">{r.unit} {r.name}</small><b>{c.name}</b><span>{c.line}</span>
                <span className="pips" role="img" aria-label={`${modesFor(c.kind).filter((m) => p.drives[`${c.kind}:${m}`]).length} of ${modesFor(c.kind).length} other conditions done, ${goals.filter((g) => p.done[goalKey(c.kind, g.id)]).length} of ${goals.length} goals`}>{modesFor(c.kind).map((m) => <span key={m}><Icon id={MODE_ICON[m]} size={15} />{pip(p.done[`drive:${c.kind}:${m}`]?.stars ?? 0)}</span>)}<b>{goals.map((g) => <i key={g.id} className={p.done[goalKey(c.kind, g.id)] ? 'm3' : ''} />)}</b></span>
              </span>
              <span className="res"><Medalet n={s} /><b className="mono">{p.drives[c.kind] ? sec(p.drives[c.kind]) : `Gold ${c.times[0]} s`}</b></span>
            </a></li>
          )
        })}
      </ol>
      <OwnRaces />
      <section className="sec two even">
        <div className="card"><h2>Why drive first?</h2><p>To program a robot you have to picture how it moves. A few minutes with the controls shows you how far it slides, how wide it is and where it gets stuck. Then you can write that down.</p></div>
        <div className="card"><h2>Hands or code?</h2><p>Your hands can react to anything, but never do the same thing twice. A program does exactly the same thing every time, for better or worse. The co-pilot is the bit in between, and it is how most real robots are driven.</p></div>
      </section>
    </div>
  )
}

/** Missions this student has already solved, ready to be raced. */
function OwnRaces() {
  const best = useProgress((p) => p.best), done = useProgress((p) => p.done)
  const list = useMemo(() => Object.entries(best).sort((a, b) => b[1].t - a[1].t).flatMap(([id, b]) => { const l = [...LEVELS, ...JOBS].find((x) => x.id === id); return l ? [[l, b.py] as const] : [] }).slice(0, 14).flatMap(([l, py]) => { const r = raceOf(l, py, { key: `race:${l.id}`, name: '', back: '' }); return r ? [r] : [] }).slice(0, 6), [best])
  return (
    <section className="sec own-races">
      <h2>Race your own programs</h2>
      <p className="mute">{list.length ? 'You solved these in code. Can your hands do the same job quicker?' : 'Solve a mission in code and it turns up here, ready to be raced by hand.'}</p>
      {list.length > 0 && <ul>{list.map((r) => { const id = r.key.slice(5), mine = loadBest(r.key)?.time; return <li key={id}><a href={`#race-${id}`}><img src={asset(`art/unit/${r.kind}-s.webp`)} alt="" loading="lazy" /><span><b>{r.name}</b><small className="mono">Program {sec(r.against.run.time)}{mine !== undefined && `, you ${sec(mine)}`}</small></span><Icon id={done[`goal:${r.key}`] ? 'check' : 'arrow'} size={20} /></a></li> })}</ul>}
    </section>
  )
}

export function Drive({ kind }: { kind: string }) {
  const c = courseFor(decodeURIComponent(kind))
  if (!c) return <DriveHome />
  return <Course1 key={c.key} c={c} />
}

type End = { over: DriveRun['over']; time: number; raw: number; bumps: number; fine: number; stars: number; old?: number; code: Draft | null; fresh: string[]; d: DriveRun }
const CAMS: [CameraMode, string][] = [['chase', 'Behind the robot'], ['eye', 'What the robot sees'], ['site', 'Whole site']]
const RKEY = 'glow-rival', PKEY = (k: string) => `glow-copilot:${k}`

/** A mission somebody has solved in code, driven by hand against that program. */
export function HandRace({ race }: { race: Race }) { return <Course1 key={race.key} c={race} race={race} /> }

/** One game of a class match: the same course and the same people for both of them, and only so many goes. */
export type Duel = { /** Whose run is beside yours. Nobody's, when you are the one sending the challenge. */ rival: Rival | null; name: string; crowd: number; best?: number; left: number; onStart: () => boolean; onRun: (sticks: Stick[]) => void; back: string }
export function DuelRace({ c, duel }: { c: CourseT; duel: Duel }) { return <Course1 key={c.key} c={c} duel={duel} /> }

function Course1({ c, race, duel }: { c: CourseT; race?: Race; duel?: Duel }) {
  const [end, setEnd] = useState<End | null>(null)
  const [cam, setCam] = useState(c.kind === 'arm' ? 2 : 0)
  const [sheet, setSheet] = useState<'copilot' | 'controls' | null>(null)
  const own = useMemo(() => (race ? loadBest(c.key)?.time : undefined), [race, c, end]) // eslint-disable-line react-hooks/exhaustive-deps
  const kept0 = useProgress((p) => p.drives[c.key]), stars1 = useProgress((p) => p.done[`drive:${c.key}`]?.stars ?? 0), kept = race ? own : kept0, stars0 = race ? (own ? starsFor(c, own) : 0) : stars1
  const [rules, setRules] = useState<Rule[]>(() => { try { return cleanRules(JSON.parse(ls.get(PKEY(c.kind)) ?? '[]'), c.kind) } catch { return [] } })
  const saveRules = (r: Rule[]) => { setRules(r); ls.set(PKEY(c.kind), JSON.stringify(r)) }

  // Who to race. Left alone, it is whoever is one step ahead of you.
  const [against, setAgainst] = useState<RivalId>(() => (race ? 'code' : ls.get(RKEY) === 'none' ? 'none' : stars0 === 3 && loadBest(c.key) ? 'you' : stars0 >= 2 ? 'gold' : stars0 === 1 ? 'silver' : 'bronze'))
  const rival = useMemo(() => (duel ? duel.rival : against === 'none' ? null : against === 'you' ? loadBest(c.key) : race || against === 'code' ? race!.against.run : makeRival(c, against === 'gold' ? c.times[0] - 0.1 : against === 'silver' ? c.times[1] - 0.1 : trainee(c, kept))), [c, against, end, duel?.rival]) // eslint-disable-line react-hooks/exhaustive-deps
  const who = duel ? duel.name : against === 'you' ? 'You before' : against === 'none' ? '' : against === 'code' ? race!.against.name : RIVALS[against].name
  const raced = useRef({ rival, who })

  const duelRef = useRef(duel)
  duelRef.current = duel
  const ownRef = useRef(own)
  ownRef.current = own
  const keepRef = useRef<(d: DriveRun) => void>(() => {}), sent = useRef<Stick[]>([]), ruled = useRef<() => boolean>(() => false)
  const onOver = useCallback((d: DriveRun) => {
    const time = Math.round(d.time * 10) / 10, ok = d.over === 'done', stars = ok ? starsFor(c, time) : 0
    const code = ok && c.level ? toCode(inCode(c), d.sim.trace, d.sim.events) : null
    let old: number | undefined, fresh: string[] = []
    if (ok) {
      keepRef.current(d)
      duelRef.current?.onRun([...sent.current])
      if (c.practice) { /* nothing is kept from a first go */ }
      else if (race) { old = ownRef.current; if (time < race.against.run.time) recordGoals([`goal:${c.key}`]) }
      else {
      old = recordDrive(c.key, time, stars)
      const did = { clean: !d.bumps, cells: d.got.size === c.cells?.length, rule: ruled.current() }
      fresh = recordGoals(goalsFor(c.kind).filter((g) => did[g.id]).map((g) => goalKey(c.kind, g.id))).map((k) => k.split(':')[2])
      }
      win()
    } else miss()
    // A moment to see the finish before the panel comes up
    setTimeout(() => setEnd({ over: d.over, time, raw: d.sim.t, bumps: d.bumps, fine: d.fine, stars, old, code, fresh, d }), ok ? 1500 : 500)
  }, [c])

  // Short messages in the middle of the picture: the gap at each gate, a cell, a run of clean gates
  const say = useRef<HTMLDivElement>(null), gone = useRef<ReturnType<typeof setTimeout>>(undefined)
  const onMoment = useCallback((m: Moment) => {
    const e = say.current
    if (!e) return
    const [text, tone] = m.k === 'gate' ? (m.gap !== null ? [`${m.gap <= 0 ? '−' : '+'}${Math.abs(m.gap).toFixed(1)}`, m.gap <= 0 ? 'good' : 'bad'] : m.clean > 2 ? [`${m.clean} clean`, 'good'] : ['', '']) : m.k === 'cell' ? [`Cell ${m.n} of ${c.cells?.length}`, 'good'] : m.k === 'bump' ? [`+${m.cost} s`, 'bad'] : m.k === 'held' ? ['Your rule is holding you. Turn or reverse.', 'line'] : m.k === 'patches' ? ['Nearly there. Change camera to see what is left.', 'line'] : ['They are waiting', 'good']
    if (!text) return
    e.textContent = text
    e.className = `moment mono ${tone}`
    void e.offsetWidth
    e.classList.add('on')
    clearTimeout(gone.current)
    gone.current = setTimeout(() => e.classList.remove('on'), tone === 'line' ? 3000 : 1100)
  }, [c])
  useEffect(() => () => clearTimeout(gone.current), [])

  const { run, phase, n, start, pause, resume, controls, drive, keep, ruling, film, replay, reel } = useDrive(c, { rules, rival, crowd: duel?.crowd, onStart: duel?.onStart, onOver: (d) => { sent.current = reel.current.sticks; onOver(d) }, onMoment })
  keepRef.current = keep
  ruled.current = () => ruling.current.ever
  const hud = useRef<HTMLDivElement>(null), arrow = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null), world = useRef<World | null>(null)
  const [used, setUsed] = useState(controls.used)
  useEffect(() => { const t = setInterval(() => setUsed(controls.used), 400); return () => clearInterval(t) }, [controls])
  // The film starts once there has been time to read the result
  useEffect(() => { if (end?.over !== 'done' || !settings.get().motion || settings.get().view === '2d') return; const t = setTimeout(replay, 2600); return () => clearTimeout(t) }, [end, replay])
  useEffect(() => { if (phase !== 'drive') beat(0) ; return () => beat(0) }, [phase])
  const r = name(c.kind)

  const held = useRef(false)
  const look = useCallback((dx: number, dy: number, on: boolean) => {
    held.current = on
    if (dx || dy) world.current?.orbit(-dx * 0.008, dy * 0.005)
  }, [])

  const course = useMemo<Course>(() => {
    const put = (k: string, v: string) => { const e = hud.current?.querySelector(`[data-k="${k}"]`); if (e && e.textContent !== v) e.textContent = v }
    let on = '', last = 0
    return {
      gates: c.gates, cells: c.cells, next: () => drive.current.next, got: () => drive.current.got,
      frame: (w) => {
        const d = drive.current, s = d.sim, t = performance.now(), dt = Math.min(0.1, (t - last) / 1000)
        last = t
        world.current = w
        if (w) {
          // The camera swings back behind the robot when the finger lifts
          if (controls.look.x || controls.look.y) w.orbit(-controls.look.x * dt * 2.6, controls.look.y * dt * 1.4)
          else if (!held.current && w.turnedBy) { const k = Math.exp(-dt * 3.2); w.view.yaw = (((w.view.yaw + Math.PI) % (2 * Math.PI)) - Math.PI) * k; w.view.pitch *= k }
        }
        put('time', d.time.toFixed(1))
        put('part', c.gates.length ? `${d.next}/${c.gates.length}` : c.job!.checks[0].k === 'cover' ? `${Math.floor(s.coverage)}%` : `${Math.round(d.part * c.job!.checks.reduce((a, x) => a + ('n' in x ? x.n ?? 1 : 1), 0))}/${c.job!.checks.reduce((a, x) => a + ('n' in x ? x.n ?? 1 : 1), 0)}`)
        put('speed', `${Math.round(c.kind === 'arm' ? s.z : Math.abs(s.v))}`)
        put('height', `${Math.round(s.z)}`)
        put('bumps', d.bumps ? `+${d.fine} s` : '')
        const el = root.current
        if (el) {
          el.style.setProperty('--charge', s.charge.toFixed(3))
          el.style.setProperty('--pace', String(Math.min(1, d.time / (c.times[2] * 1.1))))
          el.style.setProperty('--bell', String(c.kind === 'courier' ? Math.max(0, Math.min(1, (s.bellAt - s.t) / 5)) : 0))
          el.classList.toggle('power', s.power)
          if (c.kind === 'dog') {
            const o = phaseRef.current === 'drive' && s.stance === 'walk' ? s.solids.find((x) => (x.kind === 'step' || x.kind === 'pipe') && Math.abs(x.x + x.w / 2 - s.x) < x.w / 2 && Math.abs(s.y - (x.y + x.h / 2)) < 34 && (x.y + x.h / 2 - s.y) * -Math.cos((s.h * Math.PI) / 180) > 0) : undefined
            el.dataset.need = !o ? '' : o.under === undefined ? 'climb' : 'crouch'
          }
          el.classList.toggle('ready-boost', s.charge > 0.12)
        }
        beat(phaseRef.current === 'drive' ? 1 + Math.min(4, Math.floor(d.clean / 2)) + (s.power ? 1 : 0) : 0)
        const now = ruling.current.on.map((x) => (x ? '1' : '0')).join('')
        if (now !== on) { on = now; hud.current?.querySelectorAll('.h-rules li').forEach((e, i) => e.classList.toggle('on', on[i] === '1')) }
        const a = arrow.current
        if (!a || !w) return
        const q = c.gates.length && !d.over && s.t > 0 && phaseRef.current === 'drive' ? w.whereNext() : null
        a.hidden = !q || q.seen
        if (q && !q.seen) {
          const k = 0.8 / Math.max(Math.abs(q.x), Math.abs(q.y), 0.01), x0 = Math.max(-0.86, Math.min(0.86, q.x * k)), x = q.y < 0 && Math.abs(x0) < 0.45 ? (x0 < 0 ? -0.45 : 0.45) : x0, y = Math.max(controls.used === 'touch' ? 0.05 : -0.5, Math.min(0.5, q.y * k))
          a.style.left = `${50 + x * 50}%`
          a.style.top = `${50 - y * 50}%`
          a.style.rotate = `${Math.atan2(q.x, q.y)}rad`
        }
      },
    }
  }, [c, drive, controls, ruling])
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const begin = () => { wakeSound(); raced.current = { rival, who }; setEnd(null); setSheet(null); (document.activeElement as HTMLElement | null)?.blur?.(); start() }
  const home = race ? race.back : duel ? duel.back : '#drive', homeName = race ? 'Back to the mission' : duel ? 'Back to the match' : 'All courses'
  const at = COURSES.indexOf(courseOf(c.kind)!), next = COURSES[(at + 1) % COURSES.length]
  const lab = DRIVE_LEVELS.find((l) => l.id === c.level) ?? JOBS.find((j) => robotOf(j.sites[0]) === c.kind)
  // The first screen is only Start. Conditions, rivals, goals and rules arrive once the course has been finished.
  const full = !duel && (!!race || !!c.mode || !!kept)
  const pick = (id: RivalId) => { setAgainst(id); if (!race) ls.set(RKEY, id === 'none' ? 'none' : '') }

  return (
    <div className={cx('drive', `ph-${phase}`, used === 'touch' && 'touch', film && 'film-on', c.mode && `c-${c.mode}`)} ref={root}>
      <Stage run={run} title={c.name} bare camera={film ? 'film' : CAMS[cam][0]} course={course} won={phase === 'over' && end?.over === 'done' && c.kind !== 'arm' ? end.stars : 0} />
      <div className="rush" aria-hidden="true" />
      <div className="drive-hud" ref={hud} aria-hidden={phase !== 'drive'}>
        <div className="h-time"><b className="mono" data-k="time">0.0</b><em className="mono" data-k="bumps" /><span className="pace"><i />{c.times.slice(0, 3).map((t, i) => <u key={t} className={`m${3 - i}`} style={{ left: `${(t / (c.times[2] * 1.1)) * 100}%` }} />)}</span></div>
        <div className="h-part"><small>{c.gates.length ? 'Gate' : c.job!.checks[0].k === 'cover' ? (c.kind === 'mower' ? 'Cut' : 'Clean') : 'Placed'}</small><b className="mono" data-k="part">0</b></div>
        <div className="h-speed"><span className="cells-bar"><i /></span><b className="mono" data-k={c.kind === 'drone' ? 'height' : 'speed'}>0</b><small>{c.kind === 'arm' || c.kind === 'drone' ? 'cm high' : 'cm/s'}</small></div>
        {rules.length > 0 && <ul className="h-rules">{rules.map((q, i) => <li key={i}><i />{ACTS[q.then].name}<small>{SENSES[q.when].name} {q.op} {q.n}</small></li>)}</ul>}
      </div>
      <div className="moment mono" ref={say} aria-hidden="true" />
      <div className="next-arrow" ref={arrow} hidden aria-hidden="true"><Icon id="up" size={30} /></div>
      <div className="stage-tools">
        {!film && <button onClick={() => setCam((cam + 1) % CAMS.length)} aria-label={`Camera: ${CAMS[cam][1].toLowerCase()}. Tap to change.`} title="Change camera"><Icon id={CAMS[cam][0] === 'eye' ? 'eye' : 'camera'} /></button>}
        {phase === 'drive' && <><button onClick={pause} aria-label="Pause"><Icon id="pause" /></button>{(!duel || duel.left > 0) && <button onClick={begin} aria-label="Start again"><Icon id="undo" /></button>}</>}
      </div>
      {(phase === 'drive' || phase === 'count') && <Pad c={controls} kind={c.kind} look={look} />}
      {(phase === 'count' || (phase === 'drive' && n === 0)) && <div className="count" aria-live="assertive"><b key={n}>{n || 'Go'}</b></div>}
      {phase === 'ready' && (
        <div className="drive-card setup">
          <div className="setup-top"><div><p className="kick mono"><b>{r.unit}</b><i>/</i>{r.name}</p><h1>{c.name}</h1></div>{kept && !duel && <span className="you"><Medalet n={stars0} size={30} /><b className="mono">{sec(kept)}</b></span>}</div>
          <p>{c.mode ? MODES[c.mode].line : c.how}</p>
          {duel && <p className="note">{duel.rival ? `${duel.name} did this in ${duel.rival.time.toFixed(2)} s and drives beside you.` : `${duel.name} will race the run you choose.`} {duel.left === 1 ? 'You have one go left.' : `You have ${duel.left} goes.`}{duel.best !== undefined && ` Your best so far is ${duel.best.toFixed(2)} s.`}</p>}
          {full && !race && <Conditions c={c} />}
          {full && <RivalPick c={c} value={against} onChange={pick} best={loadBest(c.key)?.time} code={race?.against} />}
          {full && !race && <Goals kind={c.kind} />}
          <button className="btn main wide" onClick={begin} autoFocus><Icon id="play" size={18} />Start</button>
          {!full && !duel && !c.practice && c.key === 'rover' && <a className="btn quiet wide" href="#drive-practice">Try five gates first</a>}
          <div className="row two-up">
            {(full || (duel && !!kept)) && COPILOT[c.kind] && <button className="btn quiet grow" onClick={() => setSheet('copilot')}><Icon id="branch" size={18} />Co-pilot{rules.length ? <b className="mono">{rules.length}</b> : null}</button>}
            <button className="btn quiet grow" onClick={() => setSheet('controls')}><Icon id="wheel" size={18} />Controls</button>
          </div>
        </div>
      )}
      {phase === 'paused' && <div className="drive-card small"><h2>Paused</h2><button className="btn main wide" onClick={resume}><Icon id="play" size={18} />Carry on</button>{(!duel || duel.left > 0) && <button className="btn quiet wide" onClick={begin}>Start again</button>}<div className="row two-up">{COPILOT[c.kind] && <button className="btn quiet grow" onClick={() => setSheet('copilot')}>Co-pilot</button>}<button className="btn quiet grow" onClick={() => setSheet('controls')}>Controls</button></div><a className="btn ghost wide" href={home}>{homeName}</a></div>}
      {phase === 'over' && end && duel && <DuelEnd duel={duel} end={end} again={begin} />}
      {phase === 'over' && end && !duel && <Finish race={race} home={home} homeName={homeName} c={c} end={end} raced={raced.current} again={begin} next={next} lab={lab?.id} copilot={COPILOT[c.kind] && !rules.length ? () => setSheet('copilot') : undefined} />}
      {sheet === 'copilot' && <CoPilot c={c} rules={rules} onChange={saveRules} onClose={() => setSheet(null)} />}
      {sheet === 'controls' && <ControlSheet c={c} used={used} onClose={() => setSheet(null)} />}
    </div>
  )
}

/** The Trainee is always just quicker than your last best, so there is somebody within reach until the first silver. */
const trainee = (c: CourseT, best?: number) => (best ? Math.max(c.times[1], Math.min(c.times[2] * 0.85, best * 0.96)) : c.times[2] * 0.85)

function DuelEnd({ duel, end, again }: { duel: Duel; end: End; again: () => void }) {
  const ref = useRef<HTMLDivElement>(null), ok = end.over === 'done', time = Math.round(end.d.time * 100) / 100, gap = ok && duel.rival ? time - duel.rival.time : null
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <div className="drive-card small" ref={ref} tabIndex={-1} role="group" aria-label="Result">
      <h2 className={ok ? 'mono' : undefined}>{ok ? `${time.toFixed(2)} s` : end.over === 'wet' ? 'In the water' : 'Out of time'}</h2>
      <p>{!ok ? 'That one does not count, because it did not finish.' : gap === null ? `${time <= (duel.best ?? time) ? 'This is the run to send.' : `Your ${duel.best!.toFixed(2)} s is still the one to send.`}` : Math.abs(gap) < 0.005 ? `Exactly level with ${duel.name}.` : `${Math.abs(gap).toFixed(2)} s ${gap < 0 ? 'quicker' : 'slower'} than ${duel.name}.`}{end.bumps ? ` ${end.bumps} bump${end.bumps === 1 ? '' : 's'} cost you ${end.fine} s.` : ''}</p>
      {(ok || duel.best !== undefined) && <a className="btn main wide" href={duel.back}>Back to the match<Icon id="arrow" size={18} /></a>}
      {duel.left > 0 && <button className={cx('btn wide', ok || duel.best !== undefined ? 'quiet' : 'main')} onClick={again}><Icon id="undo" size={18} />{duel.left === 1 ? 'Go again, the last one' : `Go again, ${duel.left} left`}</button>}
      {!ok && duel.best === undefined && <a className="btn ghost wide" href={duel.back}>Back to the match</a>}
    </div>
  )
}

/** One thing worth doing next, picked from what just happened. */
function tipFor(c: CourseT, e: End): string {
  if (e.d.people) return 'Ring the bell before you reach somebody. People near you stop and wait while you go by.'
  const last = e.d.sim.events.filter((x) => x.type === 'bump').pop()?.what
  if (c.kind === 'dog' && e.bumps && (last === 'step' || last === 'pipe')) return last === 'step' ? 'Press Climb before the front feet reach the step, and hold it until the back feet are down again.' : 'Press Crouch before the head reaches the pipe, and hold it until the whole dog is through.'
  if (e.bumps > 1) return 'Bumps cost more than anything else. Lift off a little earlier and let the robot roll into the corner.'
  if (e.stars < 3 && e.d.sim.charge > 0.75) return `You finished with a nearly full battery. Spend it: ${POWER[c.kind].name} is there to be used.`
  if (e.stars < 3 && c.kind === 'dog') return 'Walking is quicker than climbing or crouching. Stand up as soon as you are clear of each obstacle.'
  if (e.stars < 3) return c.kind === 'rover' || c.kind === 'mower' ? 'Hold Slide going into a tight corner. The back swings round and the slide charges the battery.' : 'Ease off before each turn and power out of it. Slowing down charges the battery.'
  const m = modesFor(c.kind).find((x) => x !== c.mode)
  return c.mode || !m ? 'Nothing left to win here by hand. Can a program beat you?' : `Gold by day. Now try it in ${m === 'mirror' ? 'the mirror' : MODES[m].name.toLowerCase()}.`
}

function Finish({ race, home, homeName, c, end, raced, again, next, lab, copilot }: { race?: Race; home: string; homeName: string; c: CourseT; end: End; raced: { rival: ReturnType<typeof makeRival>; who: string }; again: () => void; next: CourseT; lab?: string; copilot?: () => void }) {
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
      {copilot && <button className="btn quiet wide" onClick={copilot}><Icon id="branch" size={18} />Write a rule to help you</button>}
      <a className="btn ghost wide" href={home}>{homeName}</a>
    </div>
  )
  const gap = raced.rival ? end.time - raced.rival.time : null, them = raced.who === 'You before' ? 'your old best' : /^(your|its)/i.test(raced.who) ? raced.who.toLowerCase() : `the ${raced.who.toLowerCase()}`
  return (
    <div className="drive-card over" ref={ref} tabIndex={-1} role="group" aria-label="Result">
      <div className="result-top"><Medalet n={end.stars} size={64} /><div><h2 className="mono">{sec(end.time)}</h2><p>{MEDALS[3 - end.stars]}. {gap !== null ? (Math.abs(gap) < 0.05 ? `Level with ${them}.` : `${Math.abs(gap).toFixed(1)} s ${gap < 0 ? 'ahead of' : 'behind'} ${them}.`) : end.old === undefined ? 'First time round.' : end.time < end.old ? `${(end.old - end.time).toFixed(1)} s faster than before.` : `Your best is ${sec(end.old)}.`}</p></div></div>
      {!race && !c.practice && <Goals kind={c.kind} now={Object.fromEntries(end.fresh.map((f) => [f, true]))} />}
      <p className="note">{end.bumps ? `${end.bumps} bump${end.bumps === 1 ? '' : 's'} cost you ${end.fine} s. ` : ''}{race && gap !== null && raced.who === race.against.name ? (gap < 0 ? 'Hands win this one. Now make the program quicker than you.' : 'The program holds its line and never hesitates. You can take the corners faster than it can.') : tipFor(c, end)}</p>
      <div className="row two-up"><button className="btn main grow" onClick={again}><Icon id="undo" size={18} />Go again</button>{c.practice ? <a className="btn quiet grow" href="#drive-rover">All twelve gates<Icon id="arrow" size={18} /></a> : race ? <a className="btn quiet grow" href={home}><Icon id="code" size={18} />The program</a> : <a className="btn quiet grow" href={`#drive-${next.kind}`}>{name(next.kind).name}<Icon id="arrow" size={18} /></a>}</div>
      {copilot && end.stars < 3 && <button className="btn quiet wide" onClick={copilot}><Icon id="branch" size={18} />Write a rule to help you</button>}
      {c.kind !== 'arm' && <Debrief c={c} d={end.d} rival={raced.rival} who={raced.who} />}
      {k && c.level ? (
        <section className="as-code">
          <h3>Your drive as a program</h3>
          <pre aria-hidden="true">{k.py.split('\n').slice(0, 6).join('\n')}{k.lines > 6 ? '\n…' : ''}</pre>
          <p>{k.lines} lines, {sec(k.time)}. {k.clean ? (k.time > end.raw ? `It gets round, but your hands were ${(k.time - end.raw).toFixed(1)} s quicker. Can you shorten it?` : 'Already quicker than your hands. How short can you make it?') : 'It does not quite get round. A copy of your moves cannot react the way you did, so find where it goes wrong and fix it.'}</p>
          {sure && <p className="note" role="status">You already have a program saved for this course. Opening this one replaces it.</p>}
          <button className="btn main wide" onClick={open}><Icon id="code" size={18} />{sure ? 'Replace it and open' : 'Turn it into code'}</button>
        </section>
      ) : !race && !c.practice && lab && <section className="as-code"><h3>Now write it down</h3><p>{c.kind === 'arm' ? 'You did four parts by hand. A real arm does thousands a day from one short program.' : c.gates.length ? 'You know this course now. A program can drive it the same way every time.' : 'Following a pattern by hand is tiring. A program with a sensor and a loop never gets bored.'}</p><a className="btn main wide" href={`#level-${lab}`}><Icon id="code" size={18} />Program the {name(c.kind).name.toLowerCase()}</a></section>}
      <a className="btn ghost wide" href={race ? '#drive' : home}>All courses</a>
    </div>
  )
}

/** The same course, programmed. */
export function DriveCode({ id }: { id: string }) {
  const l = DRIVE_LEVELS.find((x) => x.id === id), kind = id.slice(2), hand = useProgress((p) => p.drives[kind])
  if (!l) return <DriveHome />
  return <Lab level={l} base={XP.job + 10} onNext={() => { location.hash = 'drive' }} nextLabel="All courses" extra={hand ? <p className="note by-hand"><Icon id="flag" size={16} />By hand: <b className="mono">{sec(hand)}</b></p> : <p className="note"><a href={`#drive-${kind}`}>Drive it yourself first</a> to see how the robot moves.</p>} />
}
