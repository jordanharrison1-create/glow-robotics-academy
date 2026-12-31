import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { starterMission, blankMission, CELL, cleanMission, decodeMission, encodeMission, MAX_ITEMS, MAX_STOPS, missionId, missionLevel, missionSite, PIECES, pieceName, PLACES, problem, fits, robotAt, rectOf, SAMPLES, SIZES, solved, stopsOf, type Item, type ItemKind, type Mission, type Rule } from '../../content/studio.ts'
import { robotInfo } from '../../content/robots.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import { api, student, teacher, useBackend } from '../api/client.ts'
import { updateClass } from '../api/sync.ts'
import { Lab } from '../lab/Lab.tsx'
import { SiteMap } from '../lab/SiteMap.tsx'
import { go } from '../nav.ts'
import { ls, makeStore, toast, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, CopyButton, cx, Seg, Stars } from '../ui/ui.tsx'

// Mission Studio: draw a site, set the rules, solve it yourself, share it.

type Draft = { key: string; m: Mission }
const KEY = 'glow-studio'
const load = (): Draft[] => { try { return (JSON.parse(ls.get(KEY) ?? '[]') as { key: string; m: unknown }[]).flatMap((d) => { const m = cleanMission(d.m); return m ? [{ key: String(d.key), m }] : [] }) } catch { return [] } }
const drafts = makeStore<Draft[]>(load(), (d) => ls.set(KEY, JSON.stringify(d.slice(-40))))
const put = (key: string, m: Mission) => drafts.set(drafts.get().map((d) => (d.key === key ? { key, m } : d)))
const create = (m: Mission) => { const key = Math.random().toString(36).slice(2, 8); drafts.set([...drafts.get(), { key, m }]); go(`studio-edit-${key}`) }
type Posted = { id: string; by: string; mine: boolean; staff: boolean; mission: Mission }

export function Studio({ at }: { at: string }) {
  const list = drafts.use((d) => d)
  const d = at.startsWith('edit-') ? list.find((x) => x.key === at.slice(5)) : undefined
  return d ? <Editor key={d.key} d={d} /> : <Home />
}

function Home() {
  const list = drafts.use((d) => d)
  const done = useProgress((p) => p.done)
  const me = useBackend(student), t = useBackend(teacher), cls = useBackend((b) => b.activeClass)
  const path = me ? '/api/studio' : t && cls ? `/api/classes/${cls}/studio` : null
  const [posted, setPosted] = useState<Posted[] | null>(null), [week, setWeek] = useState(''), [code, setCode] = useState(''), [bad, setBad] = useState(false)
  const fetchList = () => { if (path) api<{ missions: Posted[]; week?: string }>(path).then((r) => { setPosted(r.missions); setWeek(r.week ?? '') }, () => setPosted([])) }
  useEffect(fetchList, [path]) // eslint-disable-line react-hooks/exhaustive-deps
  const card = (m: Mission, i: number, by: string, extra?: React.ReactNode) => {
    const d = done[`l:${missionId(m)}`]
    return <div key={missionId(m) + i} className={`ticket c-${toneOf(PLACES.indexOf(m.place))}`}><SiteMap site={missionSite(m)} className="thumb" label="" /><div><p className="eyebrow">{by}</p><h2><a href={`#play-${encodeMission(m)}`}>{m.title}</a></h2><p>{m.brief}</p><div className="row">{d ? <Stars n={d.stars ?? 1} /> : <span className="mono mute">+15 XP</span>}<a className="btn sm" href={`#race-m-${encodeMission(m)}`}><Icon id="wheel" size={16} />Drive it</a>{extra}</div></div></div>
  }
  const top = posted?.find((x) => x.id === week), choose = (id: string) => void updateClass(cls!, { settings: { mission: id } }).then(() => setWeek(id), (e: Error) => toast('Not changed', e.message))
  return (
    <div className="wrap jobs">
      <div className="studio-top place"><i className="corners" aria-hidden="true" /><img src={asset('art/studio.webp')} alt="" /><div><h1>Mission Studio</h1><p>Draw a site. Set the rules. Prove it can be done. Pick a drone, a robot dog, a humanoid, a delivery robot or the rover, then hand your mission to somebody and watch them try.</p></div></div>
      <div className="places" role="group" aria-label="Start a new mission in">{[...PLACES.slice(7), ...PLACES.slice(0, 7)].map((k, i) => <button key={k} className={`c-${toneOf(i)}`} onClick={() => create(starterMission(k))}><img src={asset(`art/${k}.webp`)} alt="" loading="lazy" /><span><Icon id="plus" size={16} />{SITE_KINDS[k].name}</span></button>)}</div>
      {top && <section className="sec week-mission"><h2>Your class mission this week</h2><div className="tickets">{card(top.mission, 0, top.staff ? 'Set by your teacher' : `Made by ${top.mine ? 'you' : top.by}`, t && <button className="btn sm" onClick={() => choose('')}>Take it off the top</button>)}</div></section>}
      {list.length > 0 && <section className="sec"><h2>Yours</h2><div className="tickets">{[...list].reverse().map((d) => <div key={d.key} className="ticket"><SiteMap site={missionSite(d.m)} className="thumb" label="" /><div><p className="eyebrow">{solved(d.m) ? 'Ready to share' : problem(d.m) ? 'Being built' : 'Needs solving'}</p><h2>{d.m.title || 'Untitled'}</h2><p>{SITE_KINDS[d.m.place].name}, {stopsOf(d.m).length} stop{stopsOf(d.m).length === 1 ? '' : 's'}</p><div className="row"><a className="btn sm" href={`#studio-edit-${d.key}`}>Open</a><button className="ib" aria-label={`Delete ${d.m.title || 'untitled mission'}`} onClick={() => drafts.set(drafts.get().filter((x) => x.key !== d.key))}><Icon id="trash" /></button></div></div></div>)}</div></section>}
      {path && <section className="sec"><h2>From your class</h2>{!posted ? <p className="mute">Loading</p> : posted.length ? <div className="tickets">{posted.map((p, i) => card(p.mission, i, p.staff ? 'Set by your teacher' : p.mine ? 'You' : p.by, (p.mine || t) && <>{t && p.id !== week && <button className="btn sm" onClick={() => choose(p.id)}>Make it this week's</button>}<button className="btn sm" onClick={() => void api(`${path}/${p.id}`, { method: 'DELETE' }).then(fetchList, (e: Error) => toast('Not removed', e.message))}>Take down</button></>))}</div> : <p className="mute">Nobody has posted a mission yet. Yours could be the first.</p>}</section>}
      <section className="sec"><h2>Made by us, to get you started</h2><div className="tickets">{SAMPLES.map((m, i) => card(m, i, 'Glow Group', <button className="btn sm" onClick={() => create({ ...m, title: `${m.title} 2`.slice(0, 40), proof: m.proof })}>Change it</button>))}</div></section>
      <form className="card sec paste" onSubmit={(e) => { e.preventDefault(); const m = decodeMission(code); if (m) go(`play-${encodeMission(m)}`); else setBad(true) }}><h2>Got a code from a friend?</h2><div className="row"><input className="grow" aria-label="Mission link or code" value={code} onChange={(e) => { setCode(e.target.value); setBad(false) }} placeholder="Paste the link or code" /><button className="btn main" disabled={!code.trim()}>Play it</button></div>{bad && <p className="note warn" role="alert">That code is not complete. Copy all of it and try again.</p>}</form>
    </div>
  )
}

const TOOLS: ItemKind[] = ['stop', 'block', 'wide', 'tallwall', 'red', 'green', 'blue', 'yellow', 'pool', 'gate', 'switch', 'door', 'walker', 'box']
const RULE: [Rule, string][] = [['none', 'Anything goes'], ['repeat', 'Must use a loop'], ['sensor:distance', 'Must use the distance sensor'], ['sensor:colour', 'Must use the colour sensor'], ['if', 'Must use an if']]
type Step = 'build' | 'prove' | 'share'

function Editor({ d }: { d: Draft }) {
  const [step, setStep] = useState<Step>('build')
  const m = d.m
  const set = (p: Partial<Mission>) => put(d.key, { ...m, ...p })
  const bad = problem(m), ok = useMemo(() => solved(m), [m])
  // Built once per visit to this step, so saving the answer doesn't rebuild the site under a celebrating robot
  const lv = useMemo(() => missionLevel({ ...m, title: m.title || 'Prove it', proof: '' }, `studio-${d.key}`), [step, d.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const steps: [Step, string, boolean][] = [['build', '1. Build', true], ['prove', '2. Prove it', !bad], ['share', '3. Share', ok]]
  return (
    <div className="with-path">
      <nav className="path" aria-label="Steps">{steps.map(([k, n, can]) => <button key={k} aria-current={step === k ? 'step' : undefined} disabled={!can} onClick={() => setStep(k)}>{n}</button>)}<a href="#studio">All missions</a></nav>
      {step === 'build' && <Build m={m} set={set} bad={bad} ok={ok} next={() => setStep(ok ? 'share' : 'prove')} />}
      {step === 'prove' && <Lab level={lv} quiet startWith={ok ? m.proof : undefined} extra={<p className="why">Solve your own mission first. That proves it is possible, and your block count becomes the one to beat.</p>} onPass={(_, py) => set({ proof: py })} onNext={() => setStep('share')} nextLabel="Share it" />}
      {step === 'share' && <Share m={m} set={set} />}
    </div>
  )
}

function Build({ m, set, bad, ok, next }: { m: Mission; set: (p: Partial<Mission>) => void; bad: string; ok: boolean; next: () => void }) {
  const [tool, setTool] = useState<ItemKind | null>(m.items.length > 1 ? null : 'block')
  const [sel, setSel] = useState<number | 'robot' | null>(null)
  const site = useMemo(() => missionSite(m), [m])
  const [w, h] = SIZES[m.size]
  const drag = useRef<{ i: number | 'robot'; dx: number; dy: number } | null>(null)
  const at = (e: PointerEvent<SVGElement>) => { const svg = e.currentTarget.ownerSVGElement!, p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()); return { x: p.x, y: p.y } }
  const clampItem = (i: Item): Item => { const r = rectOf({ ...i, x: 0, y: 0 }); return { ...i, x: Math.max(0, Math.min((w - r.w) / CELL, i.x)), y: Math.max(0, Math.min((h - r.h) / CELL, i.y)) } }
  const move = (i: number | 'robot', x: number, y: number) => {
    if (i === 'robot') return set({ start: { ...m.start, x: Math.max(10, Math.min(w - 10, Math.round(x / CELL) * CELL)), y: Math.max(10, Math.min(h - 10, Math.round(y / CELL) * CELL)) } })
    set({ items: m.items.map((it, k) => (k === i ? clampItem({ ...it, x: Math.round(x / CELL), y: Math.round(y / CELL) }) : it)) })
  }
  const down = (i: number | 'robot') => (e: PointerEvent<SVGElement>) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = at(e), o = i === 'robot' ? m.start : { x: m.items[i].x * CELL, y: m.items[i].y * CELL }
    drag.current = { i, dx: p.x - o.x, dy: p.y - o.y }
    setSel(i)
    setTool(null)
  }
  const drop = (e: PointerEvent<SVGElement>) => { const g = drag.current; if (!g) return; const p = at(e); move(g.i, p.x - g.dx, p.y - g.dy) }
  const place = (e: PointerEvent<SVGElement>) => {
    if (!tool) return setSel(null)
    if (m.items.length >= MAX_ITEMS) return toast('The site is full', `${MAX_ITEMS} pieces is the most.`)
    if (tool === 'stop' && stopsOf(m).length >= MAX_STOPS) return toast('That is enough stops', `${MAX_STOPS} is the most.`)
    const p = at(e), s = PIECES[tool]
    set({ items: [...m.items, clampItem({ k: tool, x: Math.round((p.x - s.w / 2) / CELL), y: Math.round((p.y - s.h / 2) / CELL) })] })
    setSel(m.items.length)
  }
  const spin = () => { if (sel === 'robot') set({ start: { ...m.start, h: ((m.start.h + 90) % 360) as 0 } }); else if (sel !== null) set({ items: m.items.map((it, k) => (k === sel ? clampItem({ k: it.k, x: it.x, y: it.y, ...(it.r ? {} : { r: 1 }) }) : it)) }) }
  const del = () => { if (typeof sel === 'number') { set({ items: m.items.filter((_, k) => k !== sel) }); setSel(null) } }
  const nudge = (dx: number, dy: number) => { if (sel === 'robot') move('robot', m.start.x + dx * CELL, m.start.y + dy * CELL); else if (sel !== null) move(sel, (m.items[sel].x + dx) * CELL, (m.items[sel].y + dy) * CELL) }
  const key = (e: React.KeyboardEvent) => {
    const k = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key]
    if (k && sel !== null) { e.preventDefault(); nudge(...k) } else if ((e.key === 'Delete' || e.key === 'Backspace') && typeof sel === 'number') { e.preventDefault(); del() } else if (e.key === 'r') spin()
  }
  const box = sel === 'robot' ? { x: m.start.x - 10, y: m.start.y - 10, w: 20, h: 20 } : sel !== null && m.items[sel] ? rectOf(m.items[sel]) : null
  const nameOf = (i: number) => (m.items[i].k === 'stop' ? `stop ${m.items.slice(0, i + 1).filter((x) => x.k === 'stop').length}` : pieceName(m.items[i].k, m.place))
  return (
    <div className="split studio" onKeyDown={key}>
      <div className="view tapmap">
        <SiteMap site={site} label="Your site">
          <rect x={0} y={0} width={w} height={h} fill="transparent" onPointerDown={place} style={{ cursor: tool ? 'copy' : 'default' }} />
          {m.items.map((it, i) => { const r = rectOf(it); return <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill="transparent" role="button" tabIndex={0} aria-label={`${nameOf(i)}. Use the arrow keys to move it.`} style={{ cursor: 'grab', touchAction: 'none' }} onFocus={() => setSel(i)} onPointerDown={down(i)} onPointerMove={(e) => drag.current && drop(e)} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} /> })}
          <circle cx={m.start.x} cy={m.start.y} r={10} fill="transparent" role="button" tabIndex={0} aria-label="Robot. Use the arrow keys to move it." style={{ cursor: 'grab', touchAction: 'none' }} onFocus={() => setSel('robot')} onPointerDown={down('robot')} onPointerMove={(e) => drag.current && drop(e)} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} />
          {box && <rect x={box.x - 1} y={box.y - 1} width={box.w + 2} height={box.h + 2} rx={2} fill="none" stroke="#fcbf1a" strokeWidth={1.4} strokeDasharray="3 2" pointerEvents="none" />}
        </SiteMap>
      </div>
      <div className="side">
        {box ? <div className="sel-bar"><b>{sel === 'robot' ? robotInfo(robotAt(m.place)).name : cap(nameOf(sel as number))}</b><button className="btn sm" onClick={spin}><Icon id="undo" size={16} />Turn</button>{sel !== 'robot' && <button className="btn sm" onClick={del}><Icon id="trash" size={16} />Remove</button>}</div> : <h2 className="pick-h">Pick a piece, then tap the map</h2>}
        <div className="pieces">{TOOLS.filter((k) => fits(k, m.place)).map((k) => <button key={k} aria-pressed={tool === k} onClick={() => { setTool(tool === k ? null : k); setSel(null) }}><Piece k={k} place={m.place} />{cap(pieceName(k, m.place))}</button>)}</div>
        <p className="note">Drag anything to move it. {m.items.some((i) => i.k === 'box') ? 'Boxes have to end up on the last stop.' : 'The robot visits the stops in number order.'}{m.items.some((i) => i.k === 'walker') ? ' People walk 40 cm to the right and back, or down if you turn them.' : ''}{m.items.some((i) => i.k === 'door' || i.k === 'switch') ? ' The door opens when the robot has been over the switch, and stays open.' : ''}{m.items.some((i) => i.k === 'gate') ? ' A gate slides open and shut all the time.' : ''}</p>
        <div className="field">Size<Seg label="Size" value={m.size} options={[['s', 'Small'], ['m', 'Wide'], ['l', 'Large']]} onChange={(size) => { const [W, H] = SIZES[size]; set({ size, start: { ...m.start, x: Math.min(m.start.x, W - 10), y: Math.min(m.start.y, H - 10) }, items: m.items.map((i) => { const r = rectOf({ ...i, x: 0, y: 0 }); return { ...i, x: Math.min(i.x, (W - r.w) / CELL), y: Math.min(i.y, (H - r.h) / CELL) } }) }) }} /></div>
        <label className="field">Rule<select value={m.must} onChange={(e) => set({ must: e.target.value as Rule })}>{RULE.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label className="tick"><input type="checkbox" checked={m.beep} onChange={(e) => set({ beep: e.target.checked })} />The robot has to beep at the last stop</label>
        <p className={cx('note', !!bad && 'warn')} role="status">{bad || (ok ? 'Solved with this layout.' : 'Looks good. Now prove it can be done.')}</p>
        <button className="btn main" disabled={!!bad} onClick={next}>{ok ? 'Share it' : 'Prove it can be done'}<Icon id="next" size={18} /></button>
      </div>
    </div>
  )
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
function Piece({ k, place }: { k: ItemKind; place: Mission['place'] }) {
  const s = PIECES[k]
  const site = missionSite({ ...blankMission(place), items: [{ k, x: 0, y: 0 }] })
  return <span className="piece" aria-hidden="true"><SiteMap robot={false} site={{ ...site, w: s.w, h: s.h, walled: false }} label="" /></span>
}

function Share({ m, set }: { m: Mission; set: (p: Partial<Mission>) => void }) {
  const me = useBackend(student), t = useBackend(teacher), cls = useBackend((b) => b.activeClass)
  const [sent, setSent] = useState(false), [err, setErr] = useState('')
  const code = encodeMission(m), named = m.title.trim().length > 2
  const preview = import.meta.env.MODE === 'preview'
  const post = () => api(me ? '/api/studio' : `/api/classes/${cls}/studio`, { body: { mission: m } }).then(() => { setSent(true); setErr('') }, (e: Error) => setErr(e.message))
  return (
    <div className="wrap two even" style={{ paddingTop: 34 }}>
      <div className="stack">
        <h1>Name it and send it</h1>
        <label className="field">Name<input value={m.title} maxLength={40} onChange={(e) => { set({ title: e.target.value }); setSent(false) }} placeholder="Night shift" /></label>
        <label className="field">What is the job?<textarea value={m.brief} maxLength={200} onChange={(e) => { set({ brief: e.target.value }); setSent(false) }} placeholder="Who needs this done, and what makes it tricky?" /></label>
        <p className="note">Leave out real names and anything private.</p>
        {(me || (t && cls)) && <button className="btn main" disabled={!named || sent} onClick={() => void post()}><Icon id="users" size={18} />{sent ? 'Your class can see it' : t ? 'Set it for your class' : 'Post it to your class'}</button>}
        {err && <p className="note warn" role="alert">{err}</p>}
        <div className="row">{named ? <><CopyButton text={preview ? code : `${location.origin}/#play-${code}`}>{preview ? 'Copy the mission code' : 'Copy the link'}</CopyButton><a className="btn sm" href={`#play-${code}`}>Play it</a><a className="btn sm" href={`#race-m-${code}`}><Icon id="wheel" size={16} />Race it</a></> : <p className="note">Give it a name first.</p>}</div>
        {!me && !t && <p className="note">{preview ? 'On the live site this is a link. Here, a friend can paste the code in Mission Studio.' : 'Anyone with the link can play. Nothing about you is in it.'}</p>}
      </div>
      <div className="share-map"><SiteMap site={missionSite(m)} /></div>
    </div>
  )
}

/** Opens a mission from a link. */
export function PlayMission({ code }: { code: string }) {
  const m = useMemo(() => decodeMission(code), [code])
  const l = useMemo(() => (m && !problem(m) && solved(m) ? missionLevel(m) : null), [m])
  if (!l) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>That mission will not open</h1><p>Part of the link may be missing. Ask for it again, or build one of your own.</p><a className="btn main" href="#studio">Open Mission Studio</a></div>
  return <Lab key={l.id} level={l} race={`#race-m-${code}`} base={15} onNext={() => go('studio')} nextLabel="More missions" />
}
