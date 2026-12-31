import { now } from '../../engine/clock.ts'
import { useEffect, useMemo, useState } from 'react'
import { PROJECT_BLOCKS, PROJECT_SITES } from '../../content/projects.ts'
import { robotInfo } from '../../content/robots.ts'
import { moduleById } from '../../content/modules.ts'
import { type Level } from '../../content/levels.ts'
import type { Plan } from '../../engine/progress.ts'
import { api, student, useBackend } from '../api/client.ts'
import { Lab } from '../lab/Lab.tsx'
import { SiteMap } from '../lab/SiteMap.tsx'
import { patchProgress, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset } from '../ui/ui.tsx'
import { Note } from './Note.tsx'
import { runAll } from '../../engine/sim.ts'
import { parsePython } from '../../engine/python.ts'

const NEEDS: [string, string, string][] = [
  ['Access', 'Someone who finds it hard to carry things around their home', 'Bringing a drink from the kitchen without spilling it'],
  ['Farming', 'A farmer working alone', 'Checking a field for gaps in a fence at night'],
  ['Rescue', 'A fire crew outside a damaged building', 'Finding out whether a corridor is safe before a person goes in'],
  ['Environment', 'Volunteers who look after a beach', 'Collecting litter from the same strip every morning'],
]
export const blank: Plan = { team: '', user: '', need: '', job: '', steps: '', sensors: [], test: '', site: 'flat', zone: 'armchair', t: 0 }

export function PlanForm({ onDone }: { onDone: () => void }) {
  const saved = useProgress((p) => p.plan)
  const real = useProgress((p) => p.folder['real:who']?.text ?? ''), said = useProgress((p) => p.folder['real:said']?.text ?? '')
  const [f, setF] = useState<Plan>(saved ?? { ...blank, user: real, need: said.slice(0, 600) })
  const set = (p: Partial<Plan>) => setF({ ...f, ...p })
  const ok = f.user.trim().length > 7 && f.need.trim().length > 7 && f.test.trim().length > 7
  useEffect(() => { const t = setTimeout(() => f !== saved && (f.user || f.need || f.team) && patchProgress({ plan: { ...f, t: now() } }), 900); return () => clearTimeout(t) }, [f]) // eslint-disable-line react-hooks/exhaustive-deps
  const s = PROJECT_SITES[f.site] ?? PROJECT_SITES[blank.site]
  return (
    <div className="flood c-amber plan"><div className="wrap stack">
      <div className="plan-top"><div><h1>Plan your robot</h1><p>{real ? 'Start with the person you talked to. We have filled in what you wrote, so put it in your own team’s words.' : 'Start with a person, not a robot. Work in a team of two to four on one device.'}</p></div><img src={asset('art/unit/humanoid.webp')} alt="" /></div>
      {!real && <div className="picks">{NEEDS.map(([n, user, need]) => <button key={n} onClick={() => set({ user, need })}>Idea: {n}</button>)}</div>}
      <div className="two even">
        <div className="stack">
          <label className="field">Who is it for?<textarea value={f.user} onChange={(e) => set({ user: e.target.value })} maxLength={300} placeholder="Describe a type of person. Don't use a real name." /></label>
          <label className="field">What do they need?<textarea value={f.need} onChange={(e) => set({ need: e.target.value })} maxLength={600} /></label>
          <label className="field">What will the robot do, step by step?<textarea value={f.steps} onChange={(e) => set({ steps: e.target.value })} maxLength={1000} /></label>
        </div>
        <div className="stack">
          <label className="field">Team name<input value={f.team} onChange={(e) => set({ team: e.target.value })} maxLength={40} /></label>
          <div className="field">Sensors it will use<div className="picks">{['Distance', 'Colour', 'Bumper'].map((x) => <button key={x} type="button" aria-pressed={f.sensors.includes(x)} onClick={() => set({ sensors: f.sensors.includes(x) ? f.sensors.filter((y) => y !== x) : [...f.sensors, x] })}>{x}</button>)}</div></div>
          <label className="field">How will you test that it works?<textarea value={f.test} onChange={(e) => set({ test: e.target.value })} maxLength={600} placeholder="It works if..." /></label>
        </div>
      </div>
      <div className="field" role="group" aria-labelledby="which-robot"><span id="which-robot">Which robot suits the job?</span><div className="bots">{Object.entries(PROJECT_SITES).map(([k, x]) => <button key={k} type="button" aria-pressed={f.site === k} onClick={() => set({ site: k, zone: x.zones[0] })}><img src={asset(`art/unit/${x.robot}.webp`)} alt="" loading="lazy" /><b>{robotInfo(x.robot).name}</b><small>{x.label}</small></button>)}</div></div>
      {s.zones.length > 1 && <div className="field">Where should it finish?<div className="picks">{s.zones.map((z) => <button key={z} type="button" aria-pressed={f.zone === z} onClick={() => set({ zone: z })}>{z[0].toUpperCase() + z.slice(1)}</button>)}</div></div>}
      <button className="btn main" disabled={!ok} onClick={() => { patchProgress({ plan: { ...f, t: now() } }); onDone() }}>{ok ? 'Build and test it' : 'Fill in who, the need and the test first'}</button>
    </div></div>
  )
}
const siteOf = (p: Plan | null) => PROJECT_SITES[p?.site ?? blank.site] ?? PROJECT_SITES[blank.site]

export function OpenRun({ onDone }: { onDone: () => void }) {
  const plan = useProgress((p) => p.plan)
  const s = siteOf(plan)
  const zone = plan && s.zones.includes(plan.zone) ? plan.zone : s.zones[0]
  const level = useMemo<Level>(() => ({
    id: `project-${plan?.site ?? blank.site}`, module: 10, title: plan?.team ? `${plan.team}: build and test` : 'Build and test', brief: plan?.need || 'Program your robot to finish the job you planned.', sites: [s.site],
    blocks: PROJECT_BLOCKS(s), checks: [s.check(zone)], maxTime: 120,
    stars: [{ k: 'nobump' }, s.robot === 'arm' ? { k: 'maxBlocks', n: 12 } : { k: 'uses', what: 'sensor:distance' }], hints: ['Read your own test. What has to be true at the end?', s.robot === 'arm' ? 'Do it once with exact numbers first. Then see which numbers you could work out instead.' : 'Get the robot there with plain moves first. Then replace one distance with a sensor.', s.hint], model: '', wrong: ['', '', ''],
  }), [plan?.site, plan?.team, plan?.need, zone]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Lab level={level} quiet startWith={plan?.py ?? ''} onPass={(_, py) => plan && patchProgress({ plan: { ...plan, py, t: now() } })} onNext={onDone} nextLabel="Save it" />
}

export function PlanCard({ plan, name }: { plan: Plan; name?: string }) {
  const s = siteOf(plan)
  const sim = useMemo(() => { try { return plan.py ? runAll(s.site, parsePython(plan.py), { maxTime: 120 }) : null } catch { return null } }, [plan.py, s])
  return (
    <div className="card">
      <SiteMap site={s.site} trail={sim?.trace} end={sim ? sim.trace[sim.trace.length - 1] : undefined} className="plan-map" />
      <div className="row spread"><h2>{plan.team || name || 'Our robot'}</h2><img src={asset(`art/unit/${s.robot}.webp`)} alt={robotInfo(s.robot).name} style={{ height: 76, width: 90, objectFit: 'contain' }} /></div>
      <p><b>For:</b> {plan.user}</p><p><b>The need:</b> {plan.need}</p>{plan.steps && <p><b>What it does:</b> {plan.steps}</p>}{plan.sensors.length > 0 && <p><b>Sensors:</b> {plan.sensors.join(', ')}</p>}<p><b>Our test:</b> {plan.test}</p>
    </div>
  )
}
export function Present({ onDone }: { onDone: () => void }) {
  const plan = useProgress((p) => p.plan)
  const me = useBackend(student)
  const [others, setOthers] = useState<{ id: string; plan: Plan }[] | null>(null)
  useEffect(() => { if (me) api<{ projects: { id: string; plan: Plan }[] }>('/api/class/projects').then((r) => setOthers(r.projects), () => null) }, [me])
  const asked = useProgress((p) => (p.folder['pres:q']?.text ?? '').trim().split(/\s+/).length >= 4)
  if (!plan) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Nothing to show yet</h1><p>Your project starts in Robots for People. Plan it there, then come back to present it.</p><a className="btn main" href={`#m10-${moduleById('m10')!.stages.findIndex((s) => s.k === 'plan') + 1}`}>Go to Robots for People</a></div>
  return (
    <div className="wrap stack">
      <div><h1>Showcase</h1><p className="mute">Two minutes a team. Say who it is for, what they need, what you tried first and what you changed.</p></div>
      <div className="two even">
        <PlanCard plan={plan} />
        <div className="card"><h3>Questions to answer</h3><ol><li>Who did you design it for?</li><li>Show the run. What is the robot deciding?</li><li>What went wrong, and how did you find it?</li><li>What would a real version need that ours does not have?</li></ol><h3>If you are listening</h3><p>Give one thing that works well and one question. Be specific.</p><Note k="pres:q" label="After you have presented: what were you asked, and what did you say?" rows={3} max={600} need={8} /><p className="note">Your folder says you presented once this has a real question in it.</p><button className="btn main" disabled={!asked} onClick={onDone}>We have presented<Icon id="next" size={18} /></button></div>
      </div>
      {others && others.length > 0 && <section className="sec"><h2>From your class</h2><div className="cards">{others.map((o) => <PlanCard key={o.id} plan={o.plan} />)}</div></section>}
    </div>
  )
}
