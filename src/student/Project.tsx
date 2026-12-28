import { useEffect, useMemo, useState } from 'react'
import { PROJECT_ZONES } from '../../content/people.ts'
import { moduleById } from '../../content/modules.ts'
import { mower3, trackMark, whTwoBays, junction } from '../../content/sites.ts'
import { type Level } from '../../content/levels.ts'
import type { Plan } from '../../engine/progress.ts'
import type { Site } from '../../engine/types.ts'
import { api, student, useBackend } from '../api/client.ts'
import { Lab } from '../lab/Lab.tsx'
import { SiteMap } from '../lab/SiteMap.tsx'
import { patchProgress, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset } from '../ui/ui.tsx'
import { runAll } from '../../engine/sim.ts'
import { parsePython } from '../../engine/python.ts'

const spot = (name: string, x: number, y: number) => ({ name, x: x - 9, y: y - 9, w: 18, h: 18, role: 'goal' as const, colour: 'white' as const, label: name[0].toUpperCase() + name.slice(1) })
export const PROJECT_SITES: Record<string, { site: Site; label: string; zones: string[] }> = {
  warehouse: { label: 'Warehouse', site: { ...whTwoBays, id: 'project-wh' }, zones: PROJECT_ZONES.warehouse },
  home: { label: 'Test track', site: { ...trackMark, id: 'project-tr', start: { x: 16, y: 84, h: 0 }, zones: [spot('kitchen', 18, 16), spot('person', 82, 18), spot('door', 82, 82)] }, zones: PROJECT_ZONES.home },
  garden: { label: 'Garden', site: { ...mower3, id: 'project-ga', zones: [...mower3.zones, spot('gate', 80, 84), spot('shed', 16, 84)] }, zones: PROJECT_ZONES.garden },
  rescue: { label: 'Damaged building', site: junction('left', 'project-re'), zones: PROJECT_ZONES.rescue },
}
const NEEDS: [string, string, string][] = [
  ['Access', 'Someone who finds it hard to carry things around their home', 'Bringing a drink from the kitchen without spilling it'],
  ['Farming', 'A farmer working alone', 'Checking a field for gaps in a fence at night'],
  ['Rescue', 'A fire crew outside a damaged building', 'Finding out whether a corridor is safe before a person goes in'],
  ['Environment', 'Volunteers who look after a beach', 'Collecting litter from the same strip every morning'],
]
export const blank: Plan = { team: '', user: '', need: '', job: '', steps: '', sensors: [], test: '', site: 'home', zone: 'person', t: 0 }

export function PlanForm({ onDone }: { onDone: () => void }) {
  const saved = useProgress((p) => p.plan)
  const [f, setF] = useState<Plan>(saved ?? blank)
  const set = (p: Partial<Plan>) => setF({ ...f, ...p })
  const ok = f.user.trim().length > 7 && f.need.trim().length > 7 && f.test.trim().length > 7
  useEffect(() => { const t = setTimeout(() => f !== saved && (f.user || f.need || f.team) && patchProgress({ plan: { ...f, t: Date.now() } }), 900); return () => clearTimeout(t) }, [f]) // eslint-disable-line react-hooks/exhaustive-deps
  const s = PROJECT_SITES[f.site] ?? PROJECT_SITES.home
  return (
    <div className="flood c-amber plan"><div className="wrap stack">
      <div className="plan-top"><div><h1>Plan your robot</h1><p>Start with a person, not a robot. Work in a team of two to four on one device.</p></div><img src={asset('art/m10.webp')} alt="" /></div>
      <div className="picks">{NEEDS.map(([n, user, need]) => <button key={n} onClick={() => set({ user, need })}>Idea: {n}</button>)}</div>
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
          <div className="field">Where will you test it?<div className="picks">{Object.entries(PROJECT_SITES).map(([k, x]) => <button key={k} type="button" aria-pressed={f.site === k} onClick={() => set({ site: k, zone: x.zones[0] })}>{x.label}</button>)}</div></div>
          <div className="field">Where should the robot finish?<div className="picks">{s.zones.map((z) => <button key={z} type="button" aria-pressed={f.zone === z} onClick={() => set({ zone: z })}>{z}</button>)}</div></div>
        </div>
      </div>
      <button className="btn main" disabled={!ok} onClick={() => { patchProgress({ plan: { ...f, t: Date.now() } }); onDone() }}>{ok ? 'Build and test it' : 'Fill in who, the need and the test first'}</button>
    </div></div>
  )
}
const siteOf = (p: Plan | null) => PROJECT_SITES[p?.site ?? 'home'] ?? PROJECT_SITES.home

export function OpenRun({ onDone }: { onDone: () => void }) {
  const plan = useProgress((p) => p.plan)
  const s = siteOf(plan)
  const zone = plan && s.zones.includes(plan.zone) ? plan.zone : s.zones[0]
  const level = useMemo<Level>(() => ({
    id: `project-${plan?.site ?? 'home'}`, module: 10, title: plan?.team ? `${plan.team}: build and test` : 'Build and test', brief: plan?.need || 'Program your robot to finish at the place you chose.', sites: [s.site],
    blocks: ['drive', 'back', 'right', 'left', 'go', 'stop', 'waitUntil', 'speed', 'wait', 'light', 'beep', 'show', 'repeat', 'forever', 'until', 'if', 'ifelse', 'set', 'change', 'def'], checks: [{ k: 'end', zone }], maxTime: 120,
    stars: [{ k: 'nobump' }, { k: 'uses', what: 'sensor:distance' }], hints: ['Read your own test. What has to be true at the end?', 'Get the robot there with drives and turns first. Then replace one distance with a sensor.', 'Start driving, wait until distance is less than 12, stop, then turn.'], model: '', wrong: ['', '', ''],
  }), [plan?.site, plan?.team, plan?.need, zone]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Lab level={level} quiet startWith={plan?.py ?? ''} onPass={(_, py) => plan && patchProgress({ plan: { ...plan, py, t: Date.now() } })} onNext={onDone} nextLabel="Save it" />
}

export function PlanCard({ plan, name }: { plan: Plan; name?: string }) {
  const s = siteOf(plan)
  const sim = useMemo(() => { try { return plan.py ? runAll(s.site, parsePython(plan.py), { maxTime: 120 }) : null } catch { return null } }, [plan.py, s])
  return (
    <div className="card">
      <SiteMap site={s.site} trail={sim?.trace} end={sim ? sim.trace[sim.trace.length - 1] : undefined} className="plan-map" />
      <h2>{plan.team || name || 'Our robot'}</h2>
      <p><b>For:</b> {plan.user}</p><p><b>The need:</b> {plan.need}</p>{plan.steps && <p><b>What it does:</b> {plan.steps}</p>}{plan.sensors.length > 0 && <p><b>Sensors:</b> {plan.sensors.join(', ')}</p>}<p><b>Our test:</b> {plan.test}</p>
    </div>
  )
}
export function Present({ onDone }: { onDone: () => void }) {
  const plan = useProgress((p) => p.plan)
  const me = useBackend(student)
  const [others, setOthers] = useState<{ id: string; plan: Plan }[] | null>(null)
  useEffect(() => { if (me) api<{ projects: { id: string; plan: Plan }[] }>('/api/class/projects').then((r) => setOthers(r.projects), () => null) }, [me])
  if (!plan) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Nothing to show yet</h1><p>Your project starts in Robots for People. Plan it there, then come back to present it.</p><a className="btn main" href={`#m10-${moduleById('m10')!.stages.findIndex((s) => s.k === 'plan') + 1}`}>Go to Robots for People</a></div>
  return (
    <div className="wrap stack">
      <div><h1>Showcase</h1><p className="mute">Two minutes a team. Say who it is for, what they need, what you tried first and what you changed.</p></div>
      <div className="two even">
        <PlanCard plan={plan} />
        <div className="card"><h3>Questions to answer</h3><ol><li>Who did you design it for?</li><li>Show the run. What is the robot deciding?</li><li>What went wrong, and how did you find it?</li><li>What would a real version need that ours does not have?</li></ol><h3>If you are listening</h3><p>Give one thing that works well and one question. Be specific.</p><button className="btn main" onClick={onDone}>We have presented<Icon id="next" size={18} /></button></div>
      </div>
      {others && others.length > 0 && <section className="sec"><h2>From your class</h2><div className="cards">{others.map((o) => <PlanCard key={o.id} plan={o.plan} />)}</div></section>}
    </div>
  )
}
