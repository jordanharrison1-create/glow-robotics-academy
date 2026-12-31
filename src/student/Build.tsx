import { useRef, useState } from 'react'
import { BRIEFS, buildStars, KIT, sendOut, weigh, type Build, type Slot, type Trip } from '../../content/build.ts'
import { ls, recordParts, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { miss, whoosh, win } from '../ui/sound.ts'
import { asset, cx, Stars } from '../ui/ui.tsx'

// Build to a brief: four jobs, four choices, two limits. Weight and cost are known on the bench; everything else is found out by sending it.

const SLOTS: [Slot, string][] = [['battery', 'Battery'], ['wheels', 'Wheels'], ['motor', 'Motors'], ['sensor', 'What it sees with']]
export function BuildPage({ at }: { at: string }) {
  const done = useProgress((p) => p.done), [id, setId] = useState(BRIEFS.some((b) => b.id === at) ? at : BRIEFS[0].id)
  return (
    <div className="wrap build">
      <header className="page-head"><p className="kick mono"><b>{BRIEFS.filter((x) => done[`build:${x.id}`]).length} of {BRIEFS.length}</b><i>/</i>No code</p><h1>Build to a brief</h1><p className="lead">A client, a job and two limits: weight and money. Choose the parts, then send it out and see what happens to it.</p></header>
      <div className="build-jobs" role="group" aria-label="Briefs">{BRIEFS.map((x) => <button key={x.id} aria-pressed={x.id === id} onClick={() => setId(x.id)}><b>{x.title}</b><small>{x.client}</small>{done[`build:${x.id}`] && <Stars n={done[`build:${x.id}`]!.stars ?? 1} size={15} />}</button>)}</div>
      <Bench key={id} id={id} />
      <details className="card build-sums"><summary><b>The sums it uses</b></summary><ul>
        <li><b>Weight in newtons</b> is kilograms times 9.8.</li>
        <li><b>Push needed</b> is the weight times the rolling figure of the wheels, plus the weight times the slope. A slope of 17% is 0.17.</li>
        <li><b>Grip</b> is the weight times the grip of the wheels. The motors can push no harder than that before the wheels slip.</li>
        <li><b>Stopping distance</b> is speed squared, divided by twice the grip times 9.8, plus a fifth of a second to notice.</li>
        <li><b>Energy</b> for each kilometre is the push times 1,000 metres. Half the battery's energy is lost as heat on the way.</li>
      </ul><p className="note">Grip in the wet: smooth 0.18, tread 0.5, tracks 0.75. Dry: 0.7, 0.8, 0.9. Rolling: smooth 0.02, tread 0.035, tracks 0.08.</p></details>
      <p className="mute">Now work on real robots: <a href="#robots">What is broken?</a> has nine of them on the bench.</p>
    </div>
  )
}
function Bench({ id }: { id: string }) {
  const j = BRIEFS.find((x) => x.id === id)!, key = `glow-build:${id}`
  const [b, setB] = useState<Build>(() => { try { const s = JSON.parse(ls.get(key) ?? '') as Build; if (SLOTS.every(([k]) => KIT[k].some((x) => x.id === s[k]))) return s } catch { /* a first visit */ } return { battery: 'medium', wheels: 'smooth', motor: 'light', sensor: 'bump' } })
  const [trip, setTrip] = useState<Trip | null>(null), [n, setN] = useState(0), [hint, setHint] = useState(false), w = weigh(b), road = useRef<HTMLDivElement>(null)
  const pick = (k: Slot, v: string) => { const x = { ...b, [k]: v }; setB(x); setTrip(null); ls.set(key, JSON.stringify(x)) }
  const send = () => { const t = sendOut(b, j); if (innerWidth < 900) road.current?.scrollIntoView({ block: 'center' }); setTrip(t); setN(n + 1); whoosh(); if (t.ok) { recordParts(j.id, buildStars(b, j, n + 1), 'build'); setTimeout(win, 900) } else setTimeout(miss, 700) }
  const meter = (label: string, v: number, of: number, show: string) => <div className={cx('build-meter', v > of && 'over')}><span>{label}</span><b className="mono">{show}</b><i aria-hidden="true"><u style={{ width: `${Math.min(100, (v / of) * 100)}%` }} /></i>{v > of && <small>Over the limit</small>}</div>
  return (
    <div className="two build-bench">
      <div className="stack">
        <section className="card"><p className="kick mono">{j.client}</p><h2>{j.title}</h2><p>{j.line}</p>
          <dl className="build-need">{[['Carries', `${j.load} kg`], ['Goes', `${j.km} km`], ['Slope', j.slope ? `${j.slope}%` : 'Flat'], ['Ground', j.wet ? 'Wet' : 'Dry'], ['Speed', `${j.speed} m/s`], ['People about', j.people ? 'Yes' : 'No']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="mono">{v}</dd></div>)}</dl></section>
        <section className="card build-out" aria-live="polite"><div className="build-road" ref={road} style={{ '--tilt': `${-Math.atan(j.slope / 100)}rad` } as React.CSSProperties}><span className="mono" aria-hidden="true">{j.slope ? `${j.slope}% slope` : 'Flat'}{j.wet ? ', wet' : ', dry'}</span><div className={cx('build-ground', j.wet && 'wet')}><img key={n} className={cx('build-bot', trip && 'go', trip && !trip.ok && 'no')} src={asset('art/unit/courier.webp')} alt="" style={{ '--far': trip ? Math.max(trip.far, 0) : 0 } as React.CSSProperties} /></div></div>
          {trip ? <><h3>{trip.ok ? 'Job done' : { heavy: 'Too heavy', cost: 'Too dear', stuck: 'Stuck', slid: 'Could not stop', hit: 'Touched somebody', flat: 'Flat battery', done: '' }[trip.end]}</h3>{trip.ok && <Stars n={buildStars(b, j, n)} />}<p>{trip.say}</p>{trip.ok && buildStars(b, j, n) < 3 && <p className="mute">Something cheaper would also do it. Three stars for the cheapest.</p>}
            {trip.end !== 'heavy' && trip.end !== 'cost' && <dl className="build-need">{[['Push needed', `${trip.need} N`], ['Push it has', `${trip.push} N`], ['Stops in', `${trip.stop} m`], ['Range', `${trip.range} km`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="mono">{v}</dd></div>)}</dl>}</> : <p className="mute">Before you send it: what do you think will go wrong first?</p>}
          {n >= 2 && !trip?.ok && (hint ? <p className="why">{j.hint}</p> : <button className="btn sm" onClick={() => setHint(true)}>A nudge</button>)}</section>
      </div>
      <section className="card build-kit">
        <div className="build-meters">{meter('Weight', w.kg, j.kg, `${w.kg} of ${j.kg} kg`)}{meter('Cost', w.eur, j.eur, `€${w.eur} of €${j.eur}`)}</div>
        {SLOTS.map(([k, name]) => <fieldset key={k}><legend>{name}</legend>{KIT[k].map((x) => <button key={x.id} type="button" aria-pressed={b[k] === x.id} onClick={() => pick(k, x.id)}><b>{x.name}</b><small>{x.line}</small><span className="mono">{x.kg} kg, €{x.eur}</span></button>)}</fieldset>)}
        <button className="btn main" onClick={send}><Icon id="play" size={18} />Send it out</button>
      </section>
    </div>
  )
}
