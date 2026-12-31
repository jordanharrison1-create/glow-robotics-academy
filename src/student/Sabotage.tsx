import { useMemo, useState } from 'react'
import { findLevel } from '../../content/find.ts'
import { XP } from '../../content/game.ts'
import { applyBreak, breaksFor, openBug, packBug, type Break } from '../../content/sabotage.ts'
import { Lab } from '../lab/Lab.tsx'
import { go } from '../nav.ts'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { CopyButton, cx } from '../ui/ui.tsx'

/** Break one of your own working programs, on purpose, and send it to somebody. */
export function Sabotage() {
  const best = useProgress((p) => p.best), mine = useMemo(() => Object.entries(best).flatMap(([id, b]) => { const l = /^(g|s|league)-/.test(id) ? undefined : findLevel(id); return l && b.py.split('\n').length > 2 ? [{ id, l, b }] : [] }).sort((a, b) => b.b.t - a.b.t).slice(0, 30), [best])
  const [id, setId] = useState(''), [line, setLine] = useState<number | null>(null), [pick, setPick] = useState<Break | null>(null), [code, setCode] = useState(''), [bad, setBad] = useState(false)
  const on = mine.find((x) => x.id === id) ?? mine[0], list = useMemo(() => (on ? breaksFor(on.l, on.b.py) : []), [on?.id, on?.b.py]) // eslint-disable-line react-hooks/exhaustive-deps
  const preview = import.meta.env.MODE === 'preview', out = on && pick ? packBug(on.id, applyBreak(on.b.py, pick)) : ''
  return (
    <div className="wrap sabotage">
      <a className="btn ghost sm" href="#debug"><Icon id="back" size={16} />All cases</a>
      <header className="page-head"><h1>Break it and send it</h1><p className="lead">Take a program of yours that works. Change one thing so that it doesn't. Somebody else has to find it.</p></header>
      <form className="card paste" onSubmit={(e) => { e.preventDefault(); if (openBug(code)) go(`bug-${code.trim().replace(/^.*#bug-/, '')}`); else setBad(true) }}><h2>Got one from a classmate?</h2><div className="row"><input className="grow" aria-label="Case link or code" value={code} onChange={(e) => { setCode(e.target.value); setBad(false) }} placeholder="Paste the link or code" /><button className="btn main" disabled={!code.trim()}>Find the fault</button></div>{bad && <p className="note warn" role="alert">That one will not open. Copy all of it and try again.</p>}</form>
      {!on ? <section className="card sec"><h2>Pass a mission first</h2><p>Once you have a program that works, with three lines or more, you can break it here.</p><a className="btn main" href="#home">Back to missions</a></section> : (
        <section className="card sec"><label className="field">Which program?<select value={on.id} onChange={(e) => { setId(e.target.value); setLine(null); setPick(null) }}>{mine.map((x) => <option key={x.id} value={x.id}>{x.l.title}</option>)}</select></label>
          <p>{on.l.brief}</p><h3>Choose the line to break</h3>
          <ol className="sab-lines mono">{on.b.py.split('\n').map((t, i) => { const can = list.some((b) => b.line === i); return <li key={i}><button disabled={!can} aria-pressed={line === i} onClick={() => { setLine(i); setPick(null) }}><i>{i + 1}</i><span>{pick?.line === i ? <><s>{t}</s>{pick.now && <em>{pick.now}</em>}</> : t}</span></button></li> })}</ol>
          {line === null ? <p className="mute">Lines you can't tap are ones where a small change makes no difference.</p> : <div className="row" role="group" aria-label="How to break it">{list.filter((b) => b.line === line).map((b) => <button key={b.how + b.now} className={cx('btn sm', pick === b && 'main')} aria-pressed={pick === b} onClick={() => setPick(b)}>{b.how}</button>)}</div>}
          {pick && <div className="why" role="status"><p><b>Broken.</b> We ran it, and it fails the mission. A good case has a fault you can see in the way the robot moves.</p><div className="row"><CopyButton text={preview ? out : `${location.origin}/#bug-${out}`}>{preview ? 'Copy the case code' : 'Copy the link'}</CopyButton><a className="btn sm" href={`#bug-${out}`}>Try it yourself</a></div></div>}
        </section>)}
    </div>
  )
}
export function BugLab({ code }: { code: string }) {
  const b = useMemo(() => openBug(code), [code])
  if (!b) return <Sabotage />
  return <Lab level={{ ...b.level, id: `bug-${b.level.id}`, start: b.py, title: `Case: ${b.level.title}`, hints: ['Run it once and watch. Where does it first go wrong?', 'Rewind to just before that moment. Which line was running?', 'Only one thing was changed: a number, a direction, a test or a missing line.'] }} quiet startWith={b.py} base={XP.predict} extra={<p className="why">This worked until somebody changed one thing. Find it, and change only that.</p>} onNext={() => go('sabotage')} nextLabel="Send one back" />
}
