import { useState } from 'react'
import { robotInfo } from '../../content/robots.ts'
import { LEGS, legOf, legTime, nightLevel, openLeg, packLeg, ROOMS, type Leg } from '../../content/team.ts'
import { XP } from '../../content/game.ts'
import { robotOf } from '../../engine/types.ts'
import { Lab } from '../lab/Lab.tsx'
import { go } from '../nav.ts'
import { makeStore, ls, useProgress } from '../store.ts'
import { asset, CopyButton, cx } from '../ui/ui.tsx'

// Rescue night and the relay, on a student's screen. The teacher's big board uses the same building.

const FLOORS = ['Ground floor', 'First floor', 'Top floor']
/** The hospital, floor by floor. A room with a light on has been solved. */
export function Building({ lit, link, note }: { lit: Set<string>; link?: boolean; note?: (id: string) => string }) {
  return (
    <div className="nb" role="list" aria-label="Rooms">
      {[2, 1, 0].map((f) => <div key={f} className="nb-floor"><span className="mono">{FLOORS[f]}</span>{ROOMS.filter((r) => r.floor === f).map((r) => {
        const on = lit.has(r.id), kind = robotOf(nightLevel(r).sites[0]), inside = <><img src={asset(`art/s/${r.pic}.webp`)} alt="" loading="lazy" />{kind === 'cleaner' && <img className="nb-bot" src={asset('art/unit/cleaner-s.webp')} alt="" loading="lazy" />}<span><b>{r.name}</b><small>{note?.(r.id) || (on ? 'Lights on' : link ? r.title : 'Dark')}</small></span></>
        return <div role="listitem" key={r.id} className={cx('nb-room', on && 'on', r.id === 'mast' && 'far')}>{link ? <a href={`#level-night-${r.id}`}>{inside}</a> : inside}</div>
      })}</div>)}
    </div>
  )
}

export function Night() {
  const done = useProgress((p) => p.done), lit = new Set(ROOMS.filter((r) => done[`l:night-${r.id}`]).map((r) => r.id))
  return (
    <div className="wrap night">
      <header className="page-head"><p className="kick mono"><b>{lit.size} of 12</b><i>/</i>Whole class, or solo</p><h1>Rescue night</h1><p className="lead">The storm took the power out at ten. Twelve rooms, nine robots, and nobody can see a thing. Solve a room and its lights come back on.</p></header>
      <Building lit={lit} link />
      <div className="duo even night-how">
        <section className="card"><h2>With your class</h2><p>Your teacher puts the building on the board and starts the clock. Agree who takes which room before you open one. A room only has to be solved once, so two people on the same room is one room still dark.</p></section>
        <section className="card"><h2>On your own</h2><p>Take them in any order. The top floor has the gentlest start. The stores and the front door will make you think.</p></section>
      </div>
      {lit.size === 12 && <p className="why" role="status"><b>Every light is on.</b> You worked all twelve rooms yourself.</p>}
    </div>
  )
}
export function NightLab({ id }: { id: string }) {
  const r = ROOMS.find((x) => x.id === id), [l] = useState(() => r && nightLevel(r))
  if (!l) return <Night />
  return <Lab level={l} base={XP.job} onNext={() => go('night')} nextLabel="Back to the building" />
}

// ---------- the relay ----------
type Mate = Partial<Record<Leg['id'], { code: string; name: string }>>
const mates = makeStore<Mate>((() => { try { return JSON.parse(ls.get('glow-relay') ?? '{}') as Mate } catch { return {} } })(), (m) => ls.set('glow-relay', JSON.stringify(m)))
const secs = (t: number) => t.toFixed(1)

export function Relay() {
  const best = useProgress((p) => p.best), team = mates.use((m) => m), [code, setCode] = useState(''), [name, setName] = useState(''), [say, setSay] = useState('')
  const runs = LEGS.map((leg) => {
    const mine = best[leg.level.id], own = mine ? legTime(leg, mine.py) : null, m = team[leg.id], o = m ? openLeg(m.code) : null
    const use = o && (own === null || m!.name || o.time < own) ? { time: o.time, who: m!.name || 'A teammate' } : own !== null ? { time: own, who: 'You' } : null
    return { leg, own, py: mine?.py, use, theirs: !!o }
  })
  const all = runs.every((r) => r.use), total = runs.reduce((a, r) => a + (r.use?.time ?? 0), 0)
  const add = () => { const o = openLeg(code); if (!o) return setSay('That program does not deliver the parcel here. Check that the whole code came across.'); mates.set({ ...team, [o.leg.id]: { code: code.trim(), name: name.trim().slice(0, 20) } }); setCode(''); setName(''); setSay(`${o.leg.who} added: ${secs(o.time)} seconds.`) }
  return (
    <div className="wrap relay">
      <header className="page-head"><p className="kick mono"><b>Teams of three</b><i>/</i>One parcel</p><h1>The relay</h1><p className="lead">Medicine for somebody on the other side of the water. A drone takes it first, then a delivery robot, then a humanoid. One of you programs each. The clock only cares about the total.</p></header>
      <div className="relay-total" role="status"><small className="mono">{all ? 'Delivered in' : 'Not there yet'}</small><b className="mono">{all ? secs(total) : `${runs.filter((r) => r.use).length} of 3 legs`}</b>{all && <span>seconds</span>}<div aria-hidden="true">{runs.map((r) => <i key={r.leg.id} className={cx(r.use && 'on')} style={{ flexGrow: r.use?.time ?? 8 }} />)}</div></div>
      <ol className="relay-legs">{runs.map(({ leg, own, py, use, theirs }, i) => (
        <li key={leg.id} className={cx('card', use && 'done')}>
          <img src={asset(`art/unit/${leg.robot}.webp`)} alt="" loading="lazy" />
          <div><p className="kick mono"><b>Leg {i + 1}</b><i>/</i>{leg.who}</p><h2>{robotInfo(leg.robot as 'drone').name}</h2><p>{leg.from}</p><p className="mono">{use ? `${use.who}: ${secs(use.time)} s` : 'Nobody yet'}</p>
            <div className="row"><a className={cx('btn sm', !use && 'main')} href={`#level-${leg.level.id}`}>{own !== null ? 'Make it faster' : 'Program this leg'}</a>{own !== null && py && <CopyButton text={packLeg(leg.id, py)}>Copy my code</CopyButton>}{theirs && <button className="btn sm" onClick={() => { const { [leg.id]: _, ...rest } = team; mates.set(rest) }}>Remove theirs</button>}</div></div>
        </li>
      ))}</ol>
      <form className="card relay-add" onSubmit={(e) => { e.preventDefault(); add() }}><h2>Add a teammate's leg</h2><p className="mute">They press Copy my code on their device and send it to you. It is run here before it counts.</p>
        <div className="row"><input className="grow" aria-label="Leg code" value={code} onChange={(e) => { setCode(e.target.value); setSay('') }} placeholder="air.cm9ib3Q…" /><input aria-label="Their first name, if you like" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="First name" /><button className="btn main" disabled={!code.trim()}>Add it</button></div>{say && <p className="note" role="status">{say}</p>}</form>
      <section className="card"><h2>Before you start</h2><ul><li>Which leg is the risky one? Put the time you save there last, not first.</li><li>Run your leg five times. A fast leg that sometimes drops the parcel is not a fast leg.</li><li>Afterwards, say which second was the hardest to find.</li></ul></section>
    </div>
  )
}
export function RelayLab({ id }: { id: string }) {
  const leg = legOf(id)
  return leg ? <Lab level={leg.level} base={XP.job + 10} onNext={() => go('relay')} nextLabel="Back to the relay" /> : <Relay />
}
