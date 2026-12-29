import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { answered, dim, DIMS, evidence, fullWeeks, GOAL_IDEAS, goals, HOW, moments, NEED_ANSWERS, NEED_MOMENTS, parts, partsDone, practice, QUESTIONS, suggested, wrote, type DimId, type Evidence, type Goal } from '../../content/folder.ts'
import { packSnap, snapOf, type Show } from '../../content/family.ts'
import { findLevel } from '../../content/find.ts'
import { dayKey } from '../../content/game.ts'
import { parsePython } from '../../engine/python.ts'
import { student, useBackend } from '../api/client.ts'
import { ls, progress, saveNote, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, CopyButton, cx, PrintButton, Switch } from '../ui/ui.tsx'
import { FolderPaper } from './FolderPaper.tsx'
import { Clip } from './Recap.tsx'

// The TY folder: goals, evidence, reflection and interview practice, built up through the year.
// The portal finds the evidence. The student does the thinking and the writing.

export const day = (t: number) => new Date(t).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })
const useName = () => useBackend(student)?.user?.name ?? ''

/** A box that saves itself. */
function Note({ k, a, label, hint, rows = 4, max = 1200, need, starters }: { k: string; a?: string; label: string; hint?: string; rows?: number; max?: number; need?: number; starters?: string[] }) {
  const saved = useProgress((p) => p.folder[k]?.text ?? ''), [t, setT] = useState(saved), [state, setState] = useState('')
  const now = useRef({ t: saved, a }), box = useRef<HTMLTextAreaElement>(null)
  now.current = { t, a }
  const save = () => { if (now.current.t.trim() !== (progress.get().folder[k]?.text ?? '')) saveNote(k, now.current.t.trim(), now.current.a) }
  useEffect(() => { if (state !== 'typing') return; const h = setTimeout(() => { save(); setState('saved') }, 900); return () => clearTimeout(h) }, [t]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => save(), []) // eslint-disable-line react-hooks/exhaustive-deps
  const n = t.trim().split(/\s+/).filter(Boolean).length
  return (
    <div className="note-box">
      <label className="field">{label}{hint && <span className="hint">{hint}</span>}<textarea ref={box} rows={rows} maxLength={max} value={t} onChange={(e) => { setT(e.target.value); setState('typing') }} onBlur={() => { save(); if (state) setState('saved') }} /></label>
      {starters && !t && <div className="row starters">{starters.map((s) => <button key={s} className="btn sm" onClick={() => { setT(`${s} `); setState('typing'); box.current?.focus() }}>{s}…</button>)}</div>}
      <p className="note-foot"><span className="mono">{need ? (n >= need ? `${n} words` : `${n} of about ${need} words`) : ''}</span><span role="status">{state === 'saved' ? 'Saved' : ''}</span></p>
    </div>
  )
}
function Page({ title, kick, lead, children, wide }: { title: string; kick: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <div className={cx('wrap folder', !wide && 'folder-in')}><a className="btn ghost sm" href="#folder"><Icon id="back" size={16} />TY folder</a><header className="page-head"><p className="kick mono">{kick}</p><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</header>{children}</div>
}
function Proof({ e, picked, onPick }: { e: Evidence; picked?: boolean; onPick?: () => void }) {
  return <li className="proof"><i className={`dot k-${e.kind}`} aria-hidden="true" /><span><b>{e.title}</b><span>{e.line}</span></span><small className="mono">{day(e.t)}</small>{onPick && <button className={cx('btn sm', picked && 'on')} aria-pressed={picked} onClick={onPick}>{picked ? 'Chosen' : 'Choose'}<span className="sr">: {e.title}</span></button>}</li>
}

export function Folder({ at }: { at: string }) {
  if (at === 'goals') return <Goals />
  if (at === 'moments') return <Moments />
  if (at === 'back') return <Back />
  if (at === 'interview') return <Interview />
  if (at === 'log') return <Log />
  if (at === 'share') return <ShareHome />
  if (at === 'print') return <PrintIt />
  if (dim(at)) return <Dimension key={at} id={at as DimId} />
  return <Home />
}

function Home() {
  const p = useProgress((x) => x), name = useName(), list = parts(p), n = partsDone(p), all = useMemo(() => evidence(p), [p])
  const next = list.find((x) => !x.done)
  return (
    <div className="wrap folder">
      <section className="folder-top">
        <i className="corners" aria-hidden="true" />
        <div className="cover" style={{ '--n': n / list.length } as React.CSSProperties} aria-hidden="true"><img src={asset('art/unit/exo-line.webp')} alt="" /><img className="real" src={asset('art/unit/exo.webp')} alt="" /></div>
        <div className="in"><p className="kick mono"><b>{n} of {list.length}</b><i>/</i>parts ready</p><h1>{name ? `${name}'s TY folder` : 'TY folder'}</h1><p className="lead">Many schools finish Transition Year with a portfolio and an interview. Build yours as you go. The evidence collects itself. The words have to be yours.</p>
          <div className="row">{next ? <a className="btn main" href={`#folder-${next.id}`}>{n ? 'Next' : 'Start'}: {next.name.toLowerCase()}<Icon id="next" size={18} /></a> : <a className="btn main" href="#folder-show"><Icon id="play" size={16} />Present it</a>}<a className="btn" href="#folder-print">Print</a></div></div>
      </section>
      <ol className="folder-parts">{list.map((x, i) => <li key={x.name} data-rise><a href={`#folder-${x.id}`} className={cx(x.done && 'done', x === next && 'now')}><i className="mono">{x.done ? <Icon id="check" size={18} /> : String(i + 1).padStart(2, '0')}</i><span><b>{x.name}</b><span>{x.line}</span></span>{x.done && <span className="sr">Done</span>}</a></li>)}</ol>
      <section className="sec folder-go">
        <a href="#folder-show" className="card"><Icon id="play" /><h2>Present it</h2><p>Full screen, with your own robots running behind you. For your class, or the interview.</p></a>
        <a href="#folder-share" className="card"><Icon id="share" /><h2>Show them at home</h2><p>A page for a parent or guardian. You choose what goes on it.</p></a>
        <a href="#folder-log" className="card"><Icon id="clock" /><h2>Skill log</h2><p>Hours of practice, week by week. Useful if you are doing Gaisce.</p></a>
      </section>
      <section className="sec"><div className="sec-head"><h2>Your year so far</h2><span className="mono">{all.length} entries</span></div>
        {all.length ? <Timeline all={all} /> : <p className="mute">Finish a challenge and it appears here with the date. <a href="#home">Go to missions</a></p>}
      </section>
      <p className="note">Your school decides what your folder needs and how it is marked. Ask your TY coordinator. Your teacher can read this folder, so leave out anything private about you or anyone else.</p>
    </div>
  )
}
function Timeline({ all }: { all: Evidence[] }) {
  const months = useMemo(() => { const m = new Map<string, Evidence[]>(); for (const e of all) { const k = new Date(e.t).toLocaleDateString('en-IE', { month: 'long', year: 'numeric' }); m.set(k, [...(m.get(k) ?? []), e]) } return [...m].reverse() }, [all])
  const [open, setOpen] = useState(1), [full, setFull] = useState(false)
  return <div className="timeline">{months.slice(0, open).map(([m, list]) => <section key={m}><h3 className="mono">{m}</h3><ul>{[...list].reverse().slice(0, full ? 999 : 8).map((e) => <Proof key={e.key} e={e} />)}</ul></section>)}{(months.length > open || (!full && all.length > 8)) && <button className="btn" onClick={() => { setFull(true); setOpen(99) }}>Show the whole year</button>}</div>
}

// ---------- goals ----------
function Goals() {
  const list = goals(useProgress((p) => p)), [d, setD] = useState<DimId>('growth'), [t, setT] = useState('')
  const add = () => { if (t.trim().length < 5) return; saveNote(`goal:${Date.now()}`, t.trim(), d); setT('') }
  return (
    <Page title="Goals" kick="01 / 02" lead="A good goal is small enough to finish and hard enough to matter. Set one now, then come back in a few weeks and say honestly how it went.">
      <form className="card goal-new" onSubmit={(e) => { e.preventDefault(); add() }}>
        <div className="picks" role="group" aria-label="What is the goal about?">{DIMS.map((x) => <button type="button" key={x.id} aria-pressed={d === x.id} onClick={() => setD(x.id)}>{x.name}</button>)}</div>
        <label className="field">By the end of term, I want to<input value={t} maxLength={160} onChange={(e) => setT(e.target.value)} /></label>
        <div className="row starters">{GOAL_IDEAS.filter((g) => g[0] === d).map(([, g]) => <button type="button" key={g} className="btn sm" onClick={() => setT(g)}>{g}</button>)}</div>
        <button className="btn main" disabled={t.trim().length < 5}>Add this goal</button>
      </form>
      {list.length > 0 && <ol className="goals">{[...list].reverse().map((g) => <GoalCard key={g.id} g={g} />)}</ol>}
    </Page>
  )
}
function GoalCard({ g }: { g: Goal }) {
  const [sure, setSure] = useState(false)
  return (
    <li className={cx('card goal', g.how && 'seen')}>
      <div className="row spread"><small className="mono">{dim(g.dim)!.name}, set {day(g.t)}</small>{sure ? <span className="row"><button className="btn sm danger" onClick={() => { saveNote(`goal:${g.id}`, ''); saveNote(`review:${g.id}`, '') }}>Delete</button><button className="btn sm" onClick={() => setSure(false)}>Keep</button></span> : <button className="ib" aria-label={`Delete the goal: ${g.text}`} onClick={() => setSure(true)}><Icon id="trash" size={18} /></button>}</div>
      <h2>{g.text}</h2>
      <div className="picks" role="group" aria-label="How did it go?">{HOW.map(([k, n]) => <button key={k} aria-pressed={g.how === k} onClick={() => saveNote(`review:${g.id}`, g.review, g.how === k ? '' : k)}>{n}</button>)}</div>
      {g.how && <Note k={`review:${g.id}`} a={g.how} rows={2} max={500} label={g.how === 'met' ? 'What got you there?' : g.how === 'part' ? 'What is left, and what got in the way?' : 'What did you change it to, and why?'} />}
    </li>
  )
}

// ---------- the four areas ----------
function Dimension({ id }: { id: DimId }) {
  const d = dim(id)!, p = useProgress((x) => x), mine = evidence(p).filter((e) => e.dims.includes(id)).reverse(), i = DIMS.indexOf(d), [more, setMore] = useState(false)
  return (
    <Page title={d.name} kick={`${String(i + 3).padStart(2, '0')} / Four areas of Transition Year`} lead={d.ask} wide>
      <div className="two">
        <div className="card"><Note k={`dim:${id}`} label="In your own words" need={20} rows={8} starters={d.starters} /><h3>What teachers look for</h3><ul className="signs">{d.signs.map((s) => <li key={s}>{s}</li>)}</ul></div>
        <div className="card"><h2>You could mention</h2>{mine.length ? <ul className="proofs">{mine.slice(0, more ? 60 : 6).map((e) => <Proof key={e.key} e={e} />)}</ul> : <p className="mute">{id === 'civic' ? 'Nothing here yet. Module 11, Robots for People, is where most of this comes from.' : 'Nothing here yet. It fills up as you finish missions.'}</p>}{mine.length > 6 && !more && <button className="btn sm" onClick={() => setMore(true)}>Show all {mine.length}</button>}<p className="mute">Things from outside the Academy count too: a match, a job, a play, minding a cousin.</p></div>
      </div>
      <div className="row spread">{i > 0 ? <a className="btn" href={`#folder-${DIMS[i - 1].id}`}>{DIMS[i - 1].name}</a> : <span />}<a className="btn main" href={`#folder-${DIMS[i + 1]?.id ?? 'moments'}`}>{DIMS[i + 1]?.name ?? 'Key moments'}<Icon id="next" size={18} /></a></div>
    </Page>
  )
}

// ---------- key moments ----------
function Moments() {
  const p = useProgress((x) => x), all = evidence(p), got = moments(p, all), ideas = suggested(p, all), [every, setEvery] = useState(false)
  const pick = (e: Evidence, on: boolean) => saveNote(`pick:${e.key}`, p.folder[`pick:${e.key}`]?.text ?? '', on ? '1' : '0')
  return (
    <Page title="Three key moments" kick="07" lead="Pick the three things you would show somebody who had two minutes. The hard ones usually say more than the perfect ones.">
      {got.length > 0 && <ol className="moments">{got.map(({ e }) => <li key={e.key} className="card"><div className="row spread"><small className="mono">{day(e.t)}</small><button className="btn sm" onClick={() => pick(e, false)}>Take out<span className="sr">: {e.title}</span></button></div><h2>{e.title}</h2><p className="mute">{e.line}{e.run && ' Your robot will replay it when you present.'}</p><Note k={`pick:${e.key}`} a="1" label="Why does this one matter?" rows={2} max={400} need={5} /></li>)}</ol>}
      {got.length > 5 && <p className="note">You have {got.length}. Three to five is plenty for a short interview.</p>}
      {got.length < 6 && <section className="card"><h2>{got.length ? 'Others you could use' : `Choose ${NEED_MOMENTS}`}</h2>{(every ? all.filter((e) => p.folder[`pick:${e.key}`]?.a !== '1').reverse() : ideas.slice(0, 6)).length ? <ul className="proofs">{(every ? all.filter((e) => p.folder[`pick:${e.key}`]?.a !== '1').reverse() : ideas.slice(0, 6)).map((e) => <Proof key={e.key} e={e} onPick={() => pick(e, true)} />)}</ul> : <p className="mute">Finish a few challenges first. Then the best of them show up here. <a href="#home">Go to missions</a></p>}{!every && all.length > 6 && <button className="btn sm" onClick={() => setEvery(true)}>Show everything</button>}</section>}
    </Page>
  )
}
function Back() {
  return (
    <Page title="Looking back" kick="08" lead="Read your first goal before you write this. What would the person who set it think of you now?">
      <div className="card"><Note k="overall" label="Your year in coding and robotics" need={30} rows={9} starters={['At the start I', 'The biggest change is', 'Next year I want to']} /></div>
      <a className="btn main" href="#folder-interview">Interview practice<Icon id="next" size={18} /></a>
    </Page>
  )
}

// ---------- interview practice ----------
function Interview() {
  const p = useProgress((x) => x), [i, setI] = useState(() => Math.max(0, QUESTIONS.findIndex((q) => !wrote(progress.get(), `ans:${q.id}`, 5)))), q = QUESTIONS[i]
  const all = evidence(p), g = goals(p), ideas = q.from ? all.filter(q.from).sort((a, b) => (b.big ?? 0) - (a.big ?? 0)).slice(0, 4) : [], n = answered(p)
  return (
    <Page title="Interview practice" kick={`09 / ${n} of ${QUESTIONS.length} answers ready`} lead={`TY interviews are usually short and friendly. Get ${NEED_ANSWERS} answers ready and most of them will be covered.`} wide>
      <div className="ask">
        <i className="corners" aria-hidden="true" />
        <div className="ask-q" key={q.id}><p className="mono">Question {i + 1} of {QUESTIONS.length}</p><h2>{q.q}</h2><p>{q.tip}</p></div>
        <Practice key={`p${q.id}`} />
      </div>
      <nav className="dots" aria-label="Questions">{QUESTIONS.map((x, k) => <button key={x.id} className={cx(wrote(p, `ans:${x.id}`, 5) && 'got')} aria-current={k === i || undefined} aria-label={`Question ${k + 1}${wrote(p, `ans:${x.id}`, 5) ? ', ready' : ''}`} onClick={() => setI(k)} />)}</nav>
      <div className="two even">
        <div className="card"><Note key={q.id} k={`ans:${q.id}`} label="Notes for your answer" hint="Short points, not a script." rows={6} max={800} /></div>
        <div className="card"><h3>From your folder</h3>{q.id === 'goal' ? (g.length ? <ul className="proofs">{g.map((x) => <li key={x.id} className="proof"><i className="dot" aria-hidden="true" /><span><b>{x.text}</b><span>{x.how ? `${HOW.find((h) => h[0] === x.how)![1]}. ${x.review}` : 'Not looked back at yet.'}</span></span><small className="mono">{day(x.t)}</small></li>)}</ul> : <p className="mute">You have not set a goal yet. <a href="#folder-goals">Set one now</a></p>) : ideas.length ? <ul className="proofs">{ideas.map((e) => <Proof key={e.key} e={e} />)}</ul> : <p className="mute">Nothing in here fits this one yet. Use something from the rest of your year.</p>}</div>
      </div>
      <div className="row spread"><button className="btn" disabled={!i} onClick={() => setI(i - 1)}>Back</button>{i < QUESTIONS.length - 1 ? <button className="btn main" onClick={() => setI(i + 1)}>Next question<Icon id="next" size={18} /></button> : <a className="btn main" href="#folder">Finish</a>}</div>
    </Page>
  )
}
/** Say it out loud against a clock, and hear it back. The recording stays in this page's memory: it is never saved or sent. */
function Practice() {
  const [left, setLeft] = useState<number | null>(null), [clip, setClip] = useState(''), [no, setNo] = useState(false)
  const rec = useRef<MediaRecorder | null>(null), url = useRef('')
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop(); setLeft(null) }
  useEffect(() => { if (left === null) return; if (left <= 0) return stop(); const h = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(h) }, [left])
  useEffect(() => () => { if (rec.current?.state === 'recording') rec.current.stop(); if (url.current) URL.revokeObjectURL(url.current) }, [])
  const start = async (sound: boolean) => {
    if (url.current) { URL.revokeObjectURL(url.current); url.current = ''; setClip('') }
    if (sound) try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true }), r = new MediaRecorder(mic), bits: Blob[] = []
      r.ondataavailable = (e) => bits.push(e.data)
      r.onstop = () => { mic.getTracks().forEach((t) => t.stop()); url.current = URL.createObjectURL(new Blob(bits, { type: r.mimeType })); setClip(url.current) }
      r.start()
      rec.current = r
    } catch { setNo(true) }
    setLeft(60)
  }
  const can = !no && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  return (
    <div className="practice">
      {left !== null ? <><span className="clock mono" style={{ '--p': left / 60 } as React.CSSProperties} role="timer">{left}</span><button className="btn" onClick={stop}><Icon id="stop" size={16} />Stop</button></> : <><button className="btn go" onClick={() => void start(false)}><Icon id="clock" size={18} />Say it in a minute</button>{can && <button className="btn line" onClick={() => void start(true)}><Icon id="speak" size={18} />Record yourself</button>}</>}
      {clip && left === null && <audio controls src={clip} aria-label="Your recording" />}
      {(can || clip) && <small>A recording never leaves this device and is gone when you change question.</small>}
      {no && <small>The microphone is not available here. The clock still works.</small>}
    </div>
  )
}

// ---------- practice log ----------
function Log() {
  const rows = practice(useProgress((p) => p)), days = useProgress((p) => p.days), weeks = fullWeeks(rows), [d, setD] = useState(dayKey()), [m, setM] = useState(45), [what, setWhat] = useState('')
  const total = rows.reduce((a, r) => a + r.mins, 0), today = dayKey()
  const add = () => { if (what.trim().length < 3 || d > today) return; saveNote(`log:${d}.${Date.now() % 1e7}`, what.trim(), String(m)); setWhat('') }
  return (
    <Page title="Skill log" kick="Practice, week by week" lead="Write down practice when you do it. Memory is generous in May.">
      <div className="facts log-facts">{[[String(weeks), 'weeks with an hour or more'], [`${Math.floor(total / 60)} h ${total % 60} min`, 'in total'], [String(days.length), 'days you used the Academy']].map(([a, b]) => <div key={b}><b>{a}</b><span>{b}</span></div>)}</div>
      <div className="weeks13" role="img" aria-label={`${Math.min(13, weeks)} of 13 weeks`}>{Array.from({ length: 13 }, (_, i) => <i key={i} className={cx(i < weeks && 'on')} />)}</div>
      <form className="card" onSubmit={(e) => { e.preventDefault(); add() }}><div className="log-form"><label className="field">Date<input type="date" max={today} value={d} onChange={(e) => setD(e.target.value)} /></label><label className="field">Minutes<select value={m} onChange={(e) => setM(+e.target.value)}>{[15, 30, 45, 60, 75, 90, 120].map((x) => <option key={x}>{x}</option>)}</select></label><label className="field">What did you work on?<input value={what} maxLength={160} onChange={(e) => setWhat(e.target.value)} /></label></div><button className="btn main" disabled={what.trim().length < 3 || !d || d > today}>Add to the log</button></form>
      {rows.length > 0 && <div className="card"><div className="scroll"><table><thead><tr><th>Date</th><th>Time</th><th>What</th><th><span className="sr">Delete</span></th></tr></thead><tbody>{[...rows].reverse().map((r) => <tr key={r.key}><td>{day(Date.parse(`${r.day}T12:00:00Z`))}</td><td className="mono">{r.mins} min</td><td>{r.what}</td><td><button className="ib" aria-label={`Delete ${r.what}`} onClick={() => saveNote(r.key, '')}><Icon id="trash" size={16} /></button></td></tr>)}</tbody></table></div></div>}
      <div className="card"><h2>Doing Gaisce?</h2><p>The Personal Skill part of the Bronze award is at least an hour a week for 13 weeks, and computer coding is one of the skills on Gaisce's own list. Whether class time counts is up to your President's Award Leader, so ask them before you start. An adult who is not a relative signs your record.</p><p>This log is only a record to help you. It is not part of Gaisce and nobody there sees it.</p><a href="https://gaisce.ie/challenge-areas/" target="_blank" rel="noreferrer">Gaisce challenge areas</a></div>
    </Page>
  )
}

function PrintIt() {
  const p = useProgress((x) => x), me = useName(), [name, setName] = useState(me || (ls.get('glow-cert-name') ?? '')), [code, setCode] = useState(true)
  return (
    <div className="wrap" style={{ maxWidth: 860 }}>
      <a className="btn ghost sm no-print" href="#folder"><Icon id="back" size={16} />TY folder</a>
      <div className="row no-print" style={{ margin: '16px 0', alignItems: 'end' }}><label className="field grow">Name on the cover<input value={name} maxLength={60} onChange={(e) => { setName(e.target.value); ls.set('glow-cert-name', e.target.value) }} /></label><button className={cx('btn', code && 'on')} aria-pressed={code} onClick={() => setCode(!code)}>Include programs</button><PrintButton /></div>
      <p className="note no-print">To save a file for a digital portfolio, choose "Save as PDF" where you would pick a printer.</p>
      <FolderPaper p={p} name={name} code={code} />
    </div>
  )
}

// ---------- present ----------
type Slide = { kick: string; big: string; small?: string; run?: Evidence['run']; art: string }
export function Present() {
  const p = useProgress((x) => x), name = useName(), [i, setI] = useState(0)
  const slides = useMemo<Slide[]>(() => {
    const g = goals(p), m = moments(p), top = g.find((x) => x.how) ?? g[0]
    return [
      { kick: 'Transition Year', big: name || 'My year', small: 'Coding and robotics', art: 'exo' },
      ...(top ? [{ kick: 'What I set out to do', big: top.text, small: top.review || undefined, art: 'humanoid' }] : []),
      ...(m.length ? m : suggested(p).slice(0, 3).map((e) => ({ e, why: '' }))).slice(0, 5).map(({ e, why }) => ({ kick: new Date(e.t).toLocaleDateString('en-IE', { month: 'long' }), big: e.title, small: why || e.line, run: e.run, art: e.key.startsWith('drive.') ? e.key.slice(6) : 'worker' })),
      ...DIMS.filter((d) => wrote(p, `dim:${d.id}`)).map((d, k) => ({ kick: d.name, big: d.mine, small: p.folder[`dim:${d.id}`].text, art: ['dog', 'arm', 'courier', 'drone'][k] })),
      ...(wrote(p, 'overall') ? [{ kick: 'Looking back', big: 'What changed', small: p.folder.overall.text, art: 'worker' }] : []),
      { kick: 'Thank you', big: 'Any questions?', art: 'exo' },
    ]
  }, [p, name])
  const n = slides.length, s = slides[Math.min(i, n - 1)], go = (d: number) => setI((x) => Math.max(0, Math.min(n - 1, x + d)))
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && e.target === document.body)) { e.preventDefault(); go(1) } if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1); if (e.key === 'Escape') location.hash = 'folder' }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }) // eslint-disable-line react-hooks/exhaustive-deps
  const run = useMemo(() => { const b = s.run && p.best[s.run], l = s.run && findLevel(s.run); if (!b || !l) return null; try { return { l, prog: parsePython(b.py) } } catch { return null } }, [s, p.best])
  const long = (s.small?.length ?? 0) > 170
  return (
    <div className={cx('film talk c-amber', !run && 'still')}>
      {run ? <Clip key={i} run={run} paused={false} /> : <img key={i} className="talk-art" src={asset(`art/unit/${s.art}.webp`)} alt="" />}
      <div className="film-bars" aria-hidden="true">{slides.map((_, k) => <i key={k}><b className={k <= i ? 'full' : ''} /></i>)}</div>
      <div className={cx('film-text', long && 'long')} key={`t${i}`} aria-live="polite"><p className="kick mono">{s.kick}</p><h1 className={cx(s.big.length > 26 && 'less')}>{s.big}</h1>{s.small && <p className="said">{s.small}</p>}{i === 0 && n < 5 && <p className="mute">This gets better as you fill in <a href="#folder">your folder</a>.</p>}</div>
      <div className="film-tools"><button className="ib" disabled={!i} onClick={() => go(-1)} aria-label="Back one"><Icon id="back" /></button><span className="mono">{i + 1} / {n}</span><button className="ib" disabled={i === n - 1} onClick={() => go(1)} aria-label="Next"><Icon id="next" /></button><a className="ib" href="#folder" aria-label="Close"><Icon id="x" /></a></div>
    </div>
  )
}

// ---------- for home ----------
function ShareHome() {
  const p = useProgress((x) => x), me = useName(), [name, setName] = useState(me), [show, setShow] = useState<Show>({ moments: true, goals: true, drives: true })
  const code = packSnap(snapOf(p, name.trim(), show, dayKey())), url = `${location.href.split('#')[0]}#family-${code}`
  return (
    <Page title="Show them at home" kick="For a parent or guardian" lead="This makes a link with a page about your work on it, plus questions for them to ask you. You decide what goes in.">
      <div className="card">
        <label className="field">First name on the page<input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} /></label>
        <Switch on={show.moments} onChange={(moments) => setShow({ ...show, moments })} label="Key moments" line="And why you chose them" />
        <Switch on={show.goals} onChange={(goals) => setShow({ ...show, goals })} label="Goals" line="And whether you met them" />
        <Switch on={show.drives} onChange={(drives) => setShow({ ...show, drives })} label="Test Drive times" line="So they can try to beat you" />
        <div className="row"><a className="btn main" href={`#family-${code}`}><Icon id="eye" size={18} />See the page</a><CopyButton text={url}>Copy the link</CopyButton></div>
      </div>
      <p className="note">The page is inside the link, so nothing is sent to us or saved. Anyone who has the link can open it. Make a new one when you have more to show.</p>
    </Page>
  )
}
