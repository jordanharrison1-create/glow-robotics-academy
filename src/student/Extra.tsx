import { useEffect, useState } from 'react'
import { AI_RULE, askKey, EXTRAS, extra, ROUTES, routeOf, type Ask, type Extra } from '../../content/extra.ts'
import { wrote } from '../../content/folder.ts'
import { XP } from '../../content/game.ts'
import { ROOMS, ruleLevel, SPEEDS, tryRule, type PathRule } from '../../content/hearing.ts'
import { ROBOTS } from '../../content/robots.ts'
import type { Progress } from '../../engine/progress.ts'
import { Lab } from '../lab/Lab.tsx'
import { go } from '../nav.ts'
import { completeStage, progress, saveNote, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { tick, win } from '../ui/sound.ts'
import { asset, cx } from '../ui/ui.tsx'
import { Card } from './Inquiry.tsx'
import { LearnLab } from './Learn.tsx'
import { Note } from './Note.tsx'

// The student's side of every class that is not a module: what it is, what to do, and what goes in the folder.

const asked = (p: Progress, x: Extra, a: Ask) => (a.opts ? !!p.folder[askKey(x, a)]?.a : wrote(p, askKey(x, a), a.need))
const answered = (p: Progress, x: Extra) => x.asks.filter((a) => asked(p, x, a)).length

/** Choose a route, and everything else there is to do. */
export function ExtrasHome() {
  const p = useProgress((x) => x), mine = routeOf(p), [see, setSee] = useState(mine ?? 'coder'), r = ROUTES.find((x) => x.id === see)!, n = r.steps.filter((s) => s.done(p)).length
  return (
    <div className="wrap extras">
      <header className="page-head"><p className="kick mono">After lesson 7</p><h1>Choose your route</h1><p className="lead">Three ways through the second half of the year. None of them is the easy one. You can change your mind, and you can take pieces from all three.</p></header>
      <div className="routes" role="group" aria-label="Routes">{ROUTES.map((x) => <button key={x.id} aria-pressed={see === x.id} onClick={() => setSee(x.id)}><img src={asset(`art/unit/${{ coder: 'arm', investigator: 'dog', designer: 'humanoid' }[x.id]}-s.webp`)} alt="" /><span><b>{x.name}</b><small>{x.line}</small>{mine === x.id && <em>Your route</em>}</span></button>)}</div>
      <section className="card route-card"><div className="row spread"><h2>{r.name}</h2><span className="mono mute">{n} of {r.steps.length}</span></div><p>{r.who}</p>
        <ol className="route-steps">{r.steps.map((s) => { const d = s.done(p); return <li key={s.t} className={cx(d && 'done')}><a href={s.href}><i>{d && <Icon id="check" size={16} />}</i><span><b>{s.t}</b><small>{s.line}</small></span><Icon id="next" size={18} /></a></li> })}</ol>
        {mine !== r.id ? <button className="btn main" style={{ justifySelf: 'start' }} onClick={() => { saveNote('route', r.name, r.id); tick() }}>Take this route</button> : <p className="note">Your teacher can see which route you are on.</p>}</section>
      <section className="sec"><div className="sec-head"><h2>Everything else you can do</h2></div><p style={{ maxWidth: '62ch' }}>Most of these are for a class or a team. Two or three you can do by yourself this week.</p>
        <div className="extra-cards">{EXTRAS.map((x) => { const k = answered(p, x); return <a key={x.id} href={`#extra-${x.id}`} data-rise><img src={asset(x.pic)} alt="" loading="lazy" /><span><small className="mono">{p.done[`x:${x.id}`] ? 'Done' : k ? `${k} of ${x.asks.length}` : x.time}</small><b>{x.title}</b><span>{x.line}</span></span></a> })}</div></section>
    </div>
  )
}

export function ExtraPage({ id }: { id: string }) {
  const x = extra(id), p = useProgress((q) => q), n = x ? answered(p, x) : 0, all = !!x && n === x.asks.length
  useEffect(() => { if (x && all && !progress.get().done[`x:${x.id}`]) { completeStage(`x:${x.id}`, XP.inquiry); win() } }, [all, x])
  if (!x) return <ExtrasHome />
  const writing = <section className="card"><h2>For your folder</h2>{x.asks.map((a) => a.opts ? <Pick key={a.k} x={x} a={a} /> : <Note key={a.k} k={askKey(x, a)} label={a.label} hint={a.hint} need={a.need} starters={a.starters} rows={3} />)}{all && <p className="why" role="status"><b>In your folder.</b> {x.record}</p>}</section>
  return (
    <div className="wrap extra">
      <a className="btn ghost sm" href="#extras"><Icon id="back" size={16} />All of these</a>
      <header className="extra-top"><img src={asset(x.pic)} alt="" /><div><p className="kick mono">{x.time}{x.after > 0 && `, after lesson ${x.after}`}</p><h1>{x.title}</h1><p className="lead">{x.line}</p></div></header>
      <div className="two">
        <div className="stack"><section className="card">{x.brief.map((b) => <p key={b}>{b}</p>)}<ol className="extra-steps">{x.steps.map((s) => <li key={s}>{s}</li>)}</ol>{x.links && <div className="row">{x.links.map(([t, h]) => <a key={h} className="btn sm" href={h}>{t}</a>)}</div>}</section></div>
        {x.id !== 'ai' && x.id !== 'hearing' && x.id !== 'debate' && writing}
        {x.id === 'ai' && <section className="card"><h2>{AI_RULE.title}</h2><ul>{AI_RULE.lines.map((l) => <li key={l}>{l}</li>)}</ul><p className="note">{AI_RULE.note}</p></section>}
        {x.id === 'hearing' && <Roles x={x} />}
        {x.id === 'debate' && <Questions />}
      </div>
      {x.id === 'ai' && <LearnLab />}
      {x.id === 'hearing' && <Evidence />}
      {(x.id === 'ai' || x.id === 'hearing' || x.id === 'debate') && writing}
    </div>
  )
}
function Pick({ x, a }: { x: Extra; a: Ask }) {
  const k = askKey(x, a), v = useProgress((p) => p.folder[k]?.a ?? '')
  return <div className="field" role="group" aria-label={a.label}>{a.label}<div className="row">{a.opts!.map((o, i) => <button key={o} className={cx('btn sm', v === String(i + 1) && 'main')} aria-pressed={v === String(i + 1)} onClick={() => saveNote(k, o, String(i + 1))}>{o}</button>)}</div></div>
}
function Roles({ x }: { x: Extra }) {
  const [r, setR] = useState<string>('')
  const role = x.roles!.find((y) => y.id === r)
  return <section className="card"><h2>Take a role</h2><p className="mute">In a group, take one each and keep it to yourself. On your own, read all six.</p><div className="roles" role="group" aria-label="Role cards">{x.roles!.map((y) => <button key={y.id} aria-pressed={r === y.id} onClick={() => setR(r === y.id ? '' : y.id)}>{y.name}</button>)}</div>{role && <Card r={role} />}</section>
}
function Questions() {
  const [i, setI] = useState(() => Math.floor(Date.now() / 6048e5) % ROBOTS.length), r = ROBOTS[i]
  return <section className="card debate"><img src={asset(`art/unit/${r.kind}.webp`)} alt="" /><p className="kick mono">{r.name}</p><h2>{r.think}</h2><div className="debate-line" aria-hidden="true"><span>Yes</span><i /><span>No</span></div><button className="btn sm" style={{ justifySelf: 'start' }} onClick={() => setI((i + 1) % ROBOTS.length)}>Another question</button></section>
}

// ---------- the hearing: what the robot can do, and the rule the group agrees ----------
const ruleNow = (p: Progress): PathRule | null => { const [s, r] = (p.folder['x:hearing:rule']?.a ?? '').split('|').map(Number); return SPEEDS.includes(s) && ROOMS.includes(r) ? { speed: s, room: r } : null }
function Evidence() {
  const p = useProgress((x) => x), kept = ruleNow(p), [r, setR] = useState<PathRule>(kept ?? { speed: 30, room: 20 }), dry = tryRule(r, false), wet = tryRule(r, true), late = dry.time > 5
  return (
    <section className="card"><h2>The evidence</h2><p style={{ maxWidth: '64ch' }}>A person is standing on the path. Choose a top speed and how close the robot gets before it brakes. Every number comes from running the robot.</p>
      <div className="rule-pick"><div className="field">Top speed, cm a second<div className="row">{SPEEDS.map((s) => <button key={s} className={cx('btn sm', r.speed === s && 'main')} aria-pressed={r.speed === s} onClick={() => setR({ ...r, speed: s })}>{s}</button>)}</div></div><div className="field">Brakes at, cm<div className="row">{ROOMS.map((s) => <button key={s} className={cx('btn sm', r.room === s && 'main')} aria-pressed={r.room === s} onClick={() => setR({ ...r, room: s })}>{s}</button>)}</div></div></div>
      <div className="rule-out" role="status">{([['Dry path', dry], ['Wet path', wet]] as const).map(([n, o]) => <div key={n} className={cx(o.hit || o.gap < 5 ? 'no' : 'ok')}><small>{n}</small><b className="mono">{o.hit ? 'Hits them' : `${o.gap} cm away`}</b><i style={{ '--g': `${Math.min(100, o.gap * 2.2)}%` } as React.CSSProperties} aria-hidden="true" /><small>{o.time} seconds to get there</small></div>)}</div>
      <p className="note">{wet.hit ? 'It stops in time on a dry path and hits somebody in the rain. Would you allow it on dry days only? Who checks?' : wet.gap < 8 ? 'Nobody is touched, but in the rain it gets very close. Would your resident accept that?' : late ? 'Safe, and slow. It blocks the path for longer, and the pharmacy is waiting.' : 'Safe wet or dry, and quick. Who still isn\'t happy, and why?'}</p>
      <div className="row"><button className="btn main" onClick={() => { saveNote('x:hearing:rule', `No faster than ${r.speed} cm a second, and at least ${r.room} cm of room`, `${r.speed}|${r.room}`); go('level-x-hearing') }}>We agree this rule. Program it<Icon id="next" size={18} /></button>{kept && <span className="mute">Your rule: {kept.speed} cm a second, {kept.room} cm of room{p.done['l:x-hearing'] && ', and your program keeps it'}</span>}</div>
    </section>
  )
}
export function RuleLab() {
  const [r] = useState(() => ruleNow(progress.get()) ?? { speed: 30, room: 20 }), [l] = useState(() => ruleLevel(r))
  return <Lab level={l} base={XP.stretch} onNext={() => go('extra-hearing')} nextLabel="Back to the hearing" />
}
