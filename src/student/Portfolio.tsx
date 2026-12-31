import { now } from '../../engine/clock.ts'
import { findLevel } from '../../content/find.ts'
import { useMemo, useState } from 'react'
import { BADGES, FINISHES, gradeName, gradeOf, lookOf, moduleDone, nearly, modulesDone, rankOf, RANKS, ROBOT_PARTS, totalXp } from '../../content/game.ts'
import { CASES } from '../../content/cases.ts'
import { MODULES } from '../../content/modules.ts'
import { parsePython } from '../../engine/python.ts'
import { student, useBackend } from '../api/client.ts'
import { PyView } from '../editor/Python.tsx'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { ls, patchProgress, useProgress } from '../store.ts'
import { CountUp } from '../ui/CountUp.tsx'
import { Icon } from '../ui/icons.tsx'
import { FilmSlot } from '../ui/unit.tsx'
import { asset, Bar, By, Logo, Medal, MedalSheet, RankCards, Shield, PrintButton, Sheet, Stars, cx } from '../ui/ui.tsx'
import { toneOf } from '../ui/tone.ts'
import { BenchView } from './BenchView.tsx'
import { FolderBand } from './FolderBand.tsx'
import { PlanCard } from './Project.tsx'
import { Near } from './Near.tsx'
import { familyOf, type Family } from '../three/families.ts'

const SETS: [Family, string, string][] = [['course', 'The course', 'One for each module'], ['craft', 'Craft', 'How you work'], ['drive', 'Behind the wheel', 'Test Drive and the Arena'], ['lab', 'The lab', 'Testing and evidence']]
export function Portfolio() {
  const p = useProgress((x) => x)
  const me = useBackend(student)
  const xp = totalXp(p), r = rankOf(xp)
  const [golden, setGolden] = useState<string | null>(null)
  const [medal, setMedal] = useState<(typeof BADGES)[number] | null>(null)
  const near = nearly(p, 4).filter((x) => x.part > 0)
  const bests = Object.entries(p.best).filter(([id]) => findLevel(id)).sort((a, b) => b[1].stars - a[1].stars || b[1].t - a[1].t)
  const notes = MODULES.filter((m) => p.reflect[m.id])
  return (
    <div className="wrap">
      <div className="row spread no-print" style={{ marginBottom: 16 }}><h1>{me ? `${me.user!.name}'s portfolio` : 'Portfolio'}</h1><div className="row"><a className="btn sm main" href="#story"><Icon id="play" size={16} />Play your story</a><a className="btn sm" href="#certificate">Certificate</a><PrintButton small /></div></div>
      <FolderBand />
      <div className="two" style={{ marginTop: 16 }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}><div style={{ height: 'clamp(260px, 44vh, 400px)', position: 'relative' }}><BenchView /></div></div>
        <div className="card">
          <div className="row"><Shield n={r.level} size={78} /><div className="grow"><h2>{r.name}</h2><small className="mono"><CountUp start={0} to={xp} /> XP{r.to ? `, ${r.to - xp} to the next rank` : ''}</small></div></div><Bar part={r.part} label="Progress to the next rank" />
          <h3>Finish</h3><div className="picks">{FINISHES.map((f) => <button key={f.id} className="swatch" disabled={r.level < f.rank} aria-pressed={p.look.finish === f.id} style={r.level < f.rank ? { opacity: 0.55 } : undefined} onClick={() => patchProgress({ look: { ...p.look, finish: f.id, t: now() } })}><i style={{ background: f.hex }} />{r.level < f.rank ? `Rank ${f.rank}` : f.name}</button>)}</div>
          <h3>Add-on</h3><div className="picks">{ROBOT_PARTS.map((f) => <button key={f.id} disabled={r.level < f.rank} aria-pressed={p.look.part === f.id} style={r.level < f.rank ? { opacity: 0.55 } : undefined} onClick={() => patchProgress({ look: { ...p.look, part: f.id, t: now() } })}>{r.level < f.rank ? `Rank ${f.rank}` : f.name}</button>)}</div>
        </div>
      </div>
      <section className="sec trophies">
        <div className="row spread"><h2>Ranks</h2><span className="mono">{r.to ? `${r.to - xp} XP to ${RANKS[r.level]}` : 'Top rank'}</span></div>
        <RankCards level={r.level} xp={xp} />
        {near.length > 0 && <><h2>Nearly there</h2><Near list={near} onPick={setMedal} /></>}
        <div className="row spread"><h2>Badges</h2><span className="mono">{BADGES.filter((b) => b.have(p)).length} of {BADGES.length} won</span></div>
        {SETS.map(([fam, name, line]) => <div key={fam} className="badge-set"><h3>{name}<small>{line}</small></h3>
          <div className="badges">{BADGES.filter((b) => familyOf(b.id) === fam).map((b) => { const g = gradeOf(b, p), next = b.tiers[g]; return <button key={b.id} data-rise={g ? 'mint' : ''} onClick={() => setMedal(b)}><Medal id={b.id} look={lookOf(b, g)} off={!g} size={132} /><b>{b.name}</b><small>{g ? `${gradeName(b, g)}${next ? `. Next: ${gradeName(b, g + 1).toLowerCase()}` : ''}` : b.line}</small>{!g && <span className="sr">Not won yet</span>}</button> })}</div></div>)}
        {medal && <MedalSheet b={medal} p={p} onClose={() => setMedal(null)} />}
      </section>
      {modulesDone(p) >= 12 && <section className="sec"><FilmSlot id="finish" wide /></section>}
      <section className="sec"><h2>Golden Runs</h2>
        {bests.length ? <div className="cards">{bests.map(([id, b], i) => <button key={id} className={`card tone c-${toneOf(i)}`} style={{ textAlign: 'left' }} onClick={() => setGolden(id)}><div className="row spread"><h3>{findLevel(id)!.title}</h3><Stars n={b.stars} /></div><span className="mono mute">{b.time.toFixed(1)} s, {b.blocks} blocks</span><span className="row" style={{ fontWeight: 700 }}><Icon id="play" size={16} />Replay</span></button>)}</div> : <p className="mute">Your best run of each challenge is saved here, ready to replay. <a href="#home">Go and make one.</a></p>}
      </section>
      <section className="sec"><h2>Reflections</h2>
        {notes.length ? <div className="stack">{notes.map((m) => <div key={m.id} className="card"><div className="row spread"><h3>{m.title}</h3><a className="btn sm no-print" href={`#${m.id}-${m.stages.length}`}>Edit</a></div><p style={{ whiteSpace: 'pre-wrap' }}>{p.reflect[m.id].text}</p></div>)}</div> : <p className="mute">Each module ends with a short reflection. They collect here, and only you and your teacher can read them.</p>}
      </section>
      <div className={cx(p.plan && 'two even', 'sec')}>
        {p.plan && <section><h2 style={{ marginBottom: 12 }}>Project</h2><PlanCard plan={p.plan} /></section>}
        <section><h2 style={{ marginBottom: 12 }}>Cases closed</h2><ul className="closed">{CASES.map((c, i) => { const ok = !!p.done[`case:${c.id}`]; return <li key={c.id} className={cx(ok && `on c-${toneOf(i)}`)}><b>{c.no}</b><span>{ok ? c.title : 'Still open'}</span></li> })}</ul></section>
      </div>
      {golden && <Golden id={golden} onClose={() => setGolden(null)} />}
    </div>
  )
}

function Golden({ id, onClose }: { id: string; onClose: () => void }) {
  const b = useProgress((p) => p.best[id])
  const l = findLevel(id)!
  const prog = useMemo(() => { try { return parsePython(b.py) } catch { return null } }, [b.py])
  const run = useRun(l.sites, { goal: l, onEnd: (_, i) => (i + 1 < l.sites.length ? 'next' : 'stop') })
  return (
    <Sheet title={l.title} onClose={onClose} wide>
      <div style={{ height: 'min(46dvh, 420px)', borderRadius: 14, overflow: 'hidden' }}><Stage run={run} title={run.site.name} /></div>
      <div className="row"><button className="btn main" disabled={!prog || run.state === 'running'} onClick={() => prog && run.start(prog)}><Icon id="play" size={18} />Play</button><button className="btn quiet mono" onClick={() => run.setSpeed(run.speed === 1 ? 2 : run.speed === 2 ? 4 : 1)} aria-label={`Speed ${run.speed} times`}>{run.speed}×</button><Stars n={b.stars} size={24} /><span className="mono mute">{b.time.toFixed(1)} s, {b.blocks} blocks</span></div>
      <div className="code-card"><PyView code={b.py} active={undefined} /></div>
    </Sheet>
  )
}

export function Certificate() {
  const p = useProgress((x) => x)
  const me = useBackend(student)
  const [name, setName] = useState(me?.user?.name ?? ls.get('glow-cert-name') ?? '')
  const n = modulesDone(p)
  const done = MODULES.filter((m) => moduleDone(p, m.id))
  if (n < 1) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Finish one module first</h1><p>Your certificate lists the modules you have really completed, so there is nothing to print yet.</p><a className="btn main" href="#home">Back to missions</a></div>
  return (
    <div className="wrap" style={{ maxWidth: 860 }}>
      <div className="row no-print" style={{ marginBottom: 16, alignItems: 'end' }}><label className="field grow">Name on the certificate<input value={name} maxLength={40} onChange={(e) => { setName(e.target.value); ls.set('glow-cert-name', e.target.value) }} /></label><PrintButton /></div>
      <div className="paper cert">
        <div className="cert-top"><img className="cert-bot" src={asset('art/bust.webp')} alt="" />
        <p>Robotics & Coding Academy</p>
        <h1>{n === 12 ? 'Certificate of Completion' : 'Record of Progress'}</h1>
        <p className="cert-name">{name || ' '}</p></div>
        <p>{n === 12 ? 'has completed all twelve modules in coding and robotics, programming a robot in blocks and Python.' : `has completed ${n} of 12 modules in coding and robotics.`}</p>
        <hr />
        <ul className="cert-list">{done.map((m) => <li key={m.id}><b>{m.title}</b>: {m.idea[0].toLowerCase() + m.idea.slice(1)}</li>)}</ul>
        <p className="mute">{Object.values(p.done).reduce((a, d) => a + (d.stars ?? 0), 0)} stars. {Object.keys(p.done).filter((k) => k.startsWith('case:')).length} debugging cases closed. {new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <div className="row spread" style={{ marginTop: 22 }}><span className="sign">Teacher</span><span className="sign">School</span></div>
        <div className="row spread"><div className="p-logo"><Logo full /></div><By>Where Creativity Meets Coding</By></div>
      </div>
    </div>
  )
}
