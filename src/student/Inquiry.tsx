import { useEffect, useMemo, useRef, useState } from 'react'
import { XP } from '../../content/game.ts'
import { CASE, CAUSE, CAUSES, CHANGES, codeFor, corridor, DRY, HEARING, LISTEN, LOG, NIGHT, OLD, passes, ROLES, RULES, runOf, TESTS, TIMING, tryAll, WET, type Role, type Setup } from '../../content/inquiry.ts'
import { programOf } from '../../content/levels.ts'
import { rng } from '../../engine/maths.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { Rewind } from '../lab/Rewind.tsx'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { completeStage, saveNote, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { chime, tick, win } from '../ui/sound.ts'
import { cx, PrintButton, Seg, Switch } from '../ui/ui.tsx'
import { Ghost } from './Explore.tsx'
import { Note } from './Note.tsx'

const seedOf = (n: number) => 1 + Math.floor(rng(n * 97)() * 1e6)
type Which = 'night' | 'usual' | 'wet' | 'fast'
const RUNS: Record<Which, { s: Setup; f: number; name: string }> = { night: { s: NIGHT, f: WET, name: 'That night' }, usual: { s: OLD, f: DRY, name: 'Usual' }, wet: { s: OLD, f: WET, name: 'Washed' }, fast: { s: NIGHT, f: DRY, name: 'Fast' } }

/** A robot hit somebody. The class finds out why, from people and from evidence, and then fixes it. */
export function Inquiry() {
  const p = useProgress((x) => x), saved = p.folder[`inq:${CASE.id}`], cause = saved?.a ? +saved.a.split('|')[0] : undefined
  const [pick, setPick] = useState(cause), [role, setRole] = useState<Role | null>(null)
  const words = (saved?.text ?? '').trim().split(/\s+/).filter(Boolean).length
  const fixed = !!p.done[`inq:${CASE.id}:fix`], change = p.folder[`inqc:${CASE.id}`]?.a ?? ''
  const choose = (i: number) => { setPick(i); saveNote(`inq:${CASE.id}`, saved?.text ?? '', String(i)); if (i === CAUSE) tick() }
  const done = pick === CAUSE && words >= 15 && fixed && !!change
  useEffect(() => { if (done && !p.done[`inq:${CASE.id}`]) { completeStage(`inq:${CASE.id}`, XP.inquiry); win() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <article className="wrap inq">
      <header className="inq-top"><div><p className="kick mono">The Inquiry</p><h1>{CASE.title}</h1>{CASE.what.map((w) => <p key={w}>{w}</p>)}<p><b>{CASE.job}</b></p></div><Replay /></header>
      <section>
        <div className="sec-head"><h2>1. The people</h2></div>
        <p style={{ maxWidth: '62ch' }}>In a team, take one card each and keep it to yourself. On your own, read all five.</p>
        <div className="roles" role="group" aria-label="Role cards">{ROLES.map((r) => <button key={r.id} aria-pressed={role === r} onClick={() => setRole(role === r ? null : r)}>{r.name}</button>)}</div>
        {role && <Card r={role} />}
        <details className="more-talk"><summary>How the hearing runs</summary><dl>{HEARING.map(([w, t]) => <div key={t}><dt>{w}</dt><dd>{t}</dd></div>)}</dl></details>
      </section>
      <section><div className="sec-head"><h2>2. The evidence</h2></div><Evidence /></section>
      <section>
        <div className="sec-head"><h2>3. Your finding</h2></div><h3>What best explains all of the evidence?</h3>
        <div className="claims">{CAUSES.map((c, i) => <button key={c.text} className={cx('opt', pick === i && 'on')} aria-pressed={pick === i} onClick={() => choose(i)}>{c.text}</button>)}</div>
        {pick !== undefined && <p className="why" role="status">{CAUSES[pick].reply}</p>}
        {pick === CAUSE && <Note k={`inq:${CASE.id}`} a={String(pick)} label="Write the finding. What happened, and which evidence shows it?" rows={5} need={15} starters={['The robot could not stop because', 'The test sheet shows']} />}
      </section>
      <section><div className="sec-head"><h2>4. The fix</h2></div><p style={{ maxWidth: '64ch' }}>Set the robot so that it passes all four tests. It has to stop {RULES.min} to {RULES.max} cm from the person, and get to the far door in {RULES.time} seconds, because the ward is waiting.</p><Rig fixed={fixed} /></section>
      <section>
        <div className="sec-head"><h2>5. What has to change?</h2></div><p style={{ maxWidth: '64ch' }}>New settings fix this robot. Pick the one change that would do most to stop the next incident. Each of them costs something.</p>
        <div className="changes">{CHANGES.map((c) => <button key={c.id} aria-pressed={change === c.id} onClick={() => { saveNote(`inqc:${CASE.id}`, c.text, c.id); tick() }}><b>{c.text}</b>{change === c.id && <><small>{c.good}</small><small><b>But:</b> {c.cost}</small></>}</button>)}</div>
      </section>
      {done ? <section><div className="won"><b><Icon id="check" size={20} />Inquiry closed</b><p>Investigations into real accidents work like this. They ask what let it happen, because a system that depends on nobody ever making a mistake will fail again. Your finding is in your TY folder.</p></div><div className="row"><a className="btn main" href="#folder">Open my folder<Icon id="next" size={18} /></a><PrintButton small>Print the finding</PrintButton></div></section>
        : <p className="note">To close the inquiry: {[pick !== CAUSE && 'find the cause', words < 15 && 'write your finding', !fixed && 'pass the four tests', !change && 'choose a change'].filter(Boolean).join(', ')}.</p>}
    </article>
  )
}
export function Card({ r }: { r: Role }) {
  return <div className="role-card"><h3>{r.name}</h3><p>{r.who}</p><div><b>What you know</b><ul>{r.know.map((k) => <li key={k}>{k}</li>)}</ul></div><dl><div><dt>What you want</dt><dd>{r.want}</dd></div><div><dt>Ask this</dt><dd>“{r.ask}”</dd></div></dl><p className="only"><b>Say this only if you are asked.</b> {r.only}</p></div>
}
/** The night itself, in 3D, and the three times it worked. */
function Replay() {
  const [w, setW] = useState<Which>('night'), sites = useMemo(() => [corridor()], [])
  const run = useRun(sites), start = useRef(run.start)
  start.current = run.start
  useEffect(() => { const t = setTimeout(() => start.current(programOf(codeFor(RUNS[w].s)), { real: true, seed: seedOf(3), hold: RUNS[w].f }), 500); return () => clearTimeout(t) }, [w])
  return <div><div className="inq-view"><Stage run={run} title={RUNS[w].name} compact /></div><div style={{ padding: 14, display: 'grid', gap: 10 }}><Seg label="Which run" value={w} onChange={setW} options={(Object.keys(RUNS) as Which[]).map((k) => [k, RUNS[k].name])} />{run.state === 'done' && <Rewind run={run} />}</div></div>
}
function Evidence() {
  const rows = useMemo(() => TESTS.map((t) => ({ t, r: t.ran ? runOf({ ...OLD, speed: t.speed }, t.f) : null })), [])
  return (
    <div className="ev-grid">
      <div className="card"><p className="eyebrow">A. The robot's log</p><ol className="ev-log">{LOG.map(([t, x]) => <li key={t + x}><b>{t}</b>{x}</li>)}</ol></div>
      <div className="card"><p className="eyebrow">B. The program</p><div className="code-card"><Blocks program={programOf(codeFor(NIGHT))} blocks={[]} site={corridor()} /></div><p className="mute">The speed was 30 until 20:55. Nothing else in the program changed.</p></div>
      <div className="card"><p className="eyebrow">C. The test sheet</p><div className="scroll"><table className="ev-table"><thead><tr><th>Floor</th><th>Speed</th><th>Gap left</th><th>Result</th></tr></thead><tbody>{rows.map(({ t, r }) => <tr key={`${t.floor}${t.speed}`} className={r ? '' : 'gap'}><td>{t.floor}</td><td className="mono">{t.speed}</td><td className="mono">{r ? `${r.gap} cm` : ''}</td><td>{r ? 'Pass' : 'Not run'}</td></tr>)}</tbody></table></div></div>
      <div className="card"><p className="eyebrow">D. The cleaning rota</p><p>Ward corridor: washed every night at 21:30. Sign out until dry, about 25 minutes.</p><p>Notes: <i>none</i></p><p className="mute">The robot team is not on the list of people who get a copy.</p></div>
    </div>
  )
}
function Rig({ fixed }: { fixed: boolean }) {
  const [s, setS] = useState<Setup>(NIGHT), [res, setRes] = useState<ReturnType<typeof tryAll> | null>(null), [n, setN] = useState(0)
  const set = (x: Partial<Setup>) => { setS({ ...s, ...x }); setRes(null) }
  const go = () => { const r = tryAll(s); setRes(r); setN(n + 1); if (passes(r)) { chime(); if (!fixed) completeStage(`inq:${CASE.id}:fix`, 10) } }
  const slide = (k: 'speed' | 'cut', label: string, unit: string, min: number, max: number, step: number) => <label className="knob"><span>{label}</span><output className="mono">{s[k]}{unit}</output><input type="range" min={min} max={max} step={step} value={s[k]} style={{ '--p': `${((s[k] - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={(e) => set({ [k]: +e.target.value })} /></label>
  const bad = res?.filter((x) => x.near || x.far || x.late) ?? []
  return (
    <div className="rig">
      <div><div className="knobs">{slide('speed', 'Speed', ' cm/s', 20, 50, 5)}{slide('cut', 'Brake when closer than', ' cm', 10, 50, 2)}</div><Switch on={s.slow} onChange={(v) => set({ slow: v })} label="Slow down near people" line="Drop to 15 cm/s inside 60 cm" /><button className="btn main" style={{ justifySelf: 'start' }} onClick={go}><Icon id="play" size={18} />Run all four tests</button>
        <p role="status" className={res && !bad.length ? 'why' : 'note'}>{!res ? (fixed ? 'You have passed this. Is there a safer way that is still on time?' : 'These are the settings from that night. Change them.') : !bad.length ? `All four passed. Smallest gap ${Math.min(...res.map((x) => x.r.gap))} cm, longest trip ${Math.max(...res.map((x) => x.r.time))} seconds. What did you give up to get there?` : bad.some((x) => x.r.hit) ? 'It still hits somebody on a washed floor. It needs to start braking sooner, or be going slower when it does.' : bad.some((x) => x.near) ? 'Too close. A frail person needs more room than that.' : bad.some((x) => x.late) ? 'Safe, but late. The ward is waiting for medicine.' : 'It stops so far away that nobody can reach the tray.'}</p>
      </div>
      <div><div className="lanes">{(res ?? tryNone).map((x, i) => <div key={i} className={cx('lane', x && (x.near || x.far || x.late ? 'no' : 'ok'))}><div className="pic">{x && <Ghost key={n} sim={x.r.sim} label={`${x.c.name}, ${x.c.note}: ${x.r.hit ? 'contact' : `stopped ${x.r.gap} cm away`}`} />}</div><b>{x ? (x.r.hit ? 'Contact' : `${x.r.gap} cm`) : 'Not run'}</b><span>{LANES[i]}</span>{x?.late && <span>{x.r.time} s, too slow</span>}</div>)}</div>
        <div className="code-card"><Blocks program={programOf(codeFor(s))} blocks={[]} site={corridor()} /></div></div>
    </div>
  )
}
const tryNone = [null, null, null, null], LANES = ['Dry, far', 'Dry, near', 'Washed, far', 'Washed, near']

/** The teacher's side: how to run it in one class, and the cards to hand out. */
export function InquiryGuide() {
  const [cards, setCards] = useState(false)
  if (cards) return <div className="wrap"><div className="row spread no-print" style={{ marginBottom: 16 }}><button className="btn ghost sm" onClick={() => setCards(false)}><Icon id="back" size={16} />The plan</button><PrintButton /></div><div className="role-print">{ROLES.map((r) => <Card key={r.id} r={r} />)}</div></div>
  return (
    <div className="wrap">
      <a className="btn ghost sm" href="#teacher"><Icon id="back" size={16} />Today</a>
      <header className="page-head"><p className="kick mono">One class, 40 minutes, or a double. Any time after lesson 6</p><h1>The Inquiry</h1><p className="lead">{CASE.line} In teams of five, each student knows one part of the story. They question each other, check it against the evidence, fix the robot and report.</p></header>
      <div className="row" style={{ margin: '16px 0 26px' }}><a className="btn main" href="#inquiry"><Icon id="play" size={18} />Open it on the board</a><button className="btn" onClick={() => setCards(true)}><Icon id="print" size={18} />Role cards</button></div>
      <div className="two"><div className="card"><h2>The 40 minutes</h2><p className="note">With a double class, give the questioning and the report ten minutes more each, and let every team change its rule and run it again after hearing the others.</p><ol className="timing">{TIMING.map(([m, t, d]) => <li key={t}><b className="mono">{m}</b><span><b>{t}</b><br />{d}</span></li>)}</ol></div>
        <div className="stack"><div className="card"><h3>What you want to hear</h3><ul>{LISTEN.map((x) => <li key={x}>{x}</li>)}</ul></div><div className="card"><h3>The answer</h3><p>Nobody was careless. At speed 45 the robot can stop on a dry floor. At 30 it can stop on a washed one. That night was the first time it was fast and the floor was wet, and the test sheet shows that nobody had tried both.</p><p className="mute">The hospital and the people are made up. The distances are real results from the simulator.</p></div><div className="card"><h3>Where it fits</h3><p>Being a Learner and Civic and Community Engagement in the TY folder. It suits students who find the coding hard, because listening and questioning count here as much as code.</p></div></div></div>
    </div>
  )
}
