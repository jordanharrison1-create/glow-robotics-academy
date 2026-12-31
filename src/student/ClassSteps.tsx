import { useMemo, useState } from 'react'
import { level, programOf } from '../../content/levels.ts'
import type { Module } from '../../content/modules.ts'
import { PLANTS, PRINTS, REAL_ASKS, STRIPS, VOTES, WHO } from '../../content/steps.ts'
import { judgeRun, stopEarly } from '../../engine/judge.ts'
import { runAll } from '../../engine/sim.ts'
import { PyView } from '../editor/Python.tsx'
import { Blocks } from '../editor/Blocks.tsx'
import { answerQuiz, saveNote, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { tick } from '../ui/sound.ts'
import { toneOf } from '../ui/tone.ts'
import { asset, cx } from '../ui/ui.tsx'
import { Ghost } from './Explore.tsx'
import { shuffled } from '../../content/exit.ts'

// The class steps that are not a coding task: take a robot apart, talk and vote, hide a fault, read Python aloud,
// and the two pages that put a real person into the project. What a student writes goes into their folder.

const count = (t: string) => t.trim().split(/\s+/).filter(Boolean).length
const more = (t: string, n: number) => { const k = n - count(t); return k > 0 ? `${k} more word${k === 1 ? '' : 's'}` : '' }
type P = { m: Module; onDone: () => void }
const Next = ({ label = 'Next', wait, onDone }: { label?: string; wait?: string; onDone: () => void }) => <button className="btn main" disabled={!!wait} onClick={onDone}>{wait || label}{!wait && <Icon id="next" size={18} />}</button>

/** One part has to go. Which, and what does that cost? */
export function StripView({ m, onDone }: P) {
  const [i, setI] = useState<number | null>(null), [part, setPart] = useState<number | null>(null), [pick, setPick] = useState<number | null>(null)
  const old = useProgress((p) => p.folder['say:m1']?.text ?? ''), [why, setWhy] = useState(old)
  const s = i === null ? null : STRIPS[i], right = pick !== null && pick === part
  const order = useMemo(() => { const n = STRIPS[i ?? 0].parts.length, a = part ?? 0; return shuffled(['', '', ''], a).map((k) => (a + [0, 1, 2][k]) % n) }, [i, part])
  return (
    <div className={`flood c-${toneOf(m.n)}`}><div className="wrap stack strip-step">
      <div><p className="eyebrow">In teams. Each team takes a different robot</p><h1>One part has to go</h1><p className="lead">The price is too high. Your team has to leave out one part. Which one, and what can the robot no longer do?</p></div>
      <div className="bots">{STRIPS.map((x, k) => <button key={x.kind} type="button" aria-pressed={i === k} onClick={() => { setI(k); setPart(null); setPick(null) }}><img src={asset(`art/unit/${x.kind}.webp`)} alt="" /><b>{x.name}</b><small>{x.job}</small></button>)}</div>
      {s && <section className="stack"><h2>Which part would you leave out?</h2><div className="picks">{s.parts.map((x, k) => <button key={x.name} aria-pressed={part === k} onClick={() => { setPart(k); setPick(null) }}>{x.name}</button>)}</div>
        <p className="note"><a href={`#robots-${s.kind}-parts`}>Pull this robot apart in the workshop</a> to see where each part sits.</p></section>}
      {s && part !== null && <section className="stack"><h2>What can it no longer do?</h2><div className="opts">{order.map((k) => <button key={k} className={cx('opt', pick === k && (right ? 'right' : 'wrong'))} disabled={right} onClick={() => setPick(k)}>{s.parts[k].lost}{pick === k && <Icon id={right ? 'check' : 'x'} />}</button>)}</div>
        {pick !== null && !right && <p className="why" role="status">That is what the {s.parts[pick].name.toLowerCase()} is for. You are leaving out the {s.parts[part].name.toLowerCase()}.</p>}</section>}
      {right && <section className="stack"><label className="field">Would you still leave it out? Give your reason<textarea value={why} maxLength={600} onChange={(e) => setWhy(e.target.value)} /></label><Next wait={more(why, 6)} onDone={() => { saveNote('say:m1', why.trim()); onDone() }} /></section>}
    </div></div>
  )
}

/** Who should decide? The talk comes before the code, so the class can program what it agreed. */
export function VoteView({ m, onDone }: P) {
  const [v, setV] = useState<Record<number, number>>({})
  const old = useProgress((p) => p.folder['say:m6']), [hard, setHard] = useState<number | null>(old?.a ? +old.a : null), [why, setWhy] = useState(old?.text ?? '')
  const all = Object.keys(v).length === VOTES.length
  return (
    <div className={`flood c-${toneOf(m.n)}`}><div className="wrap narrow stack">
      <div><p className="eyebrow">Talk first, then vote</p><h1>Who should decide?</h1><p>A robot is searching a damaged building. Agree on each one with the people beside you.</p></div>
      <ol className="votes">{VOTES.map((q, i) => <li key={q}><b>{q}</b><div className="picks">{WHO.map((w, k) => <button key={w} aria-pressed={v[i] === k} onClick={() => setV({ ...v, [i]: k })}>{w}</button>)}</div></li>)}</ol>
      {all && <section className="stack"><h2>Which one did you argue about most?</h2><div className="picks">{VOTES.map((q, i) => <button key={q} aria-pressed={hard === i} onClick={() => setHard(i)}>{q}</button>)}</div></section>}
      {all && hard !== null && <section className="stack"><label className="field">Finish the sentence: a person should be involved because<textarea value={why} maxLength={600} onChange={(e) => setWhy(e.target.value)} /></label>
        <p className="mute">Next, you program the first one: climb or crouch. The robot has to make that choice on its own, and it has to be right in both places.</p>
        <Next label="Program the first one" wait={more(why, 6)} onDone={() => { saveNote('say:m6', why.trim(), String(hard)); onDone() }} /></section>}
    </div></div>
  )
}

/** Three short programs. Say the answer, type it, then see. */
export function PrintView({ m, onDone }: P) {
  const [i, setI] = useState(0), [t, setT] = useState(''), [shown, setShown] = useState(false), [ok, setOk] = useState(0)
  const x = PRINTS[i], right = t.trim() === x.answer
  return (
    <div className={`flood c-${toneOf(m.n)}`}><div className="wrap narrow stack">
      <div><p className="eyebrow">In pairs, {i + 1} of {PRINTS.length}</p><h1>Read it aloud</h1><p>One of you reads the program, line by line. The other keeps track of the numbers. Agree before you type.</p></div>
      <div className="code-card"><PyView code={x.code} /></div>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!shown && t.trim()) { setShown(true); answerQuiz(`print:${i}`, right); if (right) { setOk(ok + 1); tick() } } }}>
        <label className="field">{x.ask}<input className="mono" inputMode="numeric" autoComplete="off" value={t} disabled={shown} maxLength={6} onChange={(e) => setT(e.target.value)} /></label>
        {!shown && <button className="btn main" type="submit" disabled={!t.trim()}>Check</button>}
      </form>
      {shown && <><p className="why" role="status"><b>{right ? 'Yes. ' : `It shows ${x.answer}. `}</b>{x.why}</p><button className="btn main" autoFocus onClick={() => { if (i + 1 < PRINTS.length) { setI(i + 1); setT(''); setShown(false) } else onDone() }}>{i + 1 < PRINTS.length ? 'Next program' : `${ok} of ${PRINTS.length}. Carry on`}<Icon id="next" size={18} /></button></>}
    </div></div>
  )
}

// ---------- hide a fault ----------
const NUM = /-?\d+/
type Op = (l: string[], i: number) => string[] | null
const bump = (by: number): Op => (l, i) => (NUM.test(l[i]) ? l.map((x, k) => (k === i ? x.replace(NUM, (n) => String(Math.max(-360, Math.min(360, +n + by)))) : x)) : null)
const flip: Op = (l, i) => (/turn\(-?\d/.test(l[i]) ? l.map((x, k) => (k === i ? x.replace(NUM, (n) => String(-n)) : x)) : null)
const swap: Op = (l, i) => { if (i + 1 >= l.length || /:$/.test(l[i].trim()) || /:$/.test(l[i + 1].trim()) || !l[i + 1].trim()) return null; const n = [...l], a = /^ */.exec(l[i])![0], b = /^ */.exec(l[i + 1])![0]; n[i] = a + l[i + 1].trim(); n[i + 1] = b + l[i].trim(); return n }
const drop: Op = (l, i) => (/:$/.test(l[i].trim()) || l.length < 3 ? null : l.filter((_, k) => k !== i))
/** How many lines differ, counting a swap as one change. */
const changes = (a: string, b: string) => {
  const x = a.split('\n'), y = b.split('\n')
  if (x.length !== y.length) return Math.abs(x.length - y.length)
  const d = x.flatMap((l, i) => (l !== y[i] ? [i] : []))
  return d.length === 2 && d[1] === d[0] + 1 && x[d[0]].trim() === y[d[1]].trim() && x[d[1]].trim() === y[d[0]].trim() ? 1 : d.length
}
function test(id: string, py: string) {
  const l = level(id)!
  try {
    const prog = programOf(py), runs = l.sites.map((site) => { const s = runAll(site, prog, { maxTime: l.maxTime ?? 60 }, stopEarly(l)); return { s, v: judgeRun(s, l) } })
    return { prog, run: runs.find((r) => !r.v.pass) ?? runs[0], pass: runs.every((r) => r.v.pass) }
  } catch { return null }
}
/** One line at a time, with four things that can be done to it. No typing, so every fault still runs. */
function Lines({ code, at, setAt, onChange }: { code: string; at: number; setAt: (n: number) => void; onChange: (c: string) => void }) {
  const l = code.split('\n'), i = Math.min(at, l.length - 1)
  const ops: [string, Op][] = [['−10', bump(-10)], ['−1', bump(-1)], ['+1', bump(1)], ['+10', bump(10)], ['Other way', flip], ['Swap with the next line', swap], ['Take it out', drop]]
  return <div className="stack"><div className="code-card"><PyView code={code} picked={i + 1} onPick={(n) => setAt(n - 1)} /></div><div className="picks">{ops.map(([n, f]) => { const r = f(l, i); return r && test0(r.join('\n')) ? <button key={n} type="button" onClick={() => onChange(r.join('\n'))}>{n}</button> : null })}</div></div>
}
const test0 = (py: string) => { try { programOf(py); return true } catch { return false } }

export function PlantView({ m, onDone }: P) {
  const [id, setId] = useState<string | null>(null), [code, setCode] = useState(''), [at, setAt] = useState(0)
  const [phase, setPhase] = useState<'plant' | 'pass' | 'look' | 'fix' | 'won'>('plant')
  const [bad, setBad] = useState(''), [saw, setSaw] = useState(''), [tries, setTries] = useState(0), [said, setSaid] = useState('')
  const good = id ? level(id)!.model : '', now = useMemo(() => (id ? test(id, code) : null), [id, code]), fault = useMemo(() => (id && bad ? test(id, bad) : null), [id, bad])
  const start = (x: string) => { setId(x); setCode(level(x)!.model); setAt(0); setPhase('plant'); setTries(0); setSaw(''); setSaid('') }
  const n = changes(good, code), map = (t: ReturnType<typeof test>) => t && <div className="view tapmap"><Ghost sim={t.run.s} label={t.run.v.headline} /></div>
  if (!id) return (
    <div className={`flood c-${toneOf(m.n)}`}><div className="wrap narrow stack">
      <div><p className="eyebrow">In pairs, on one screen</p><h1>Plant a fault</h1><p>Take a program that works and break it with one change. Then hand it over. Your partner has to say what they see before they touch anything, and has three runs to fix it.</p></div>
      <div className="opts">{PLANTS.map((x) => <button key={x.level} className="opt" onClick={() => start(x.level)}>{x.title}</button>)}</div>
    </div></div>
  )
  const l = level(id)!
  if (phase === 'pass') return (
    <div className="flood c-blue"><div className="wrap narrow stack pass-on"><Icon id="users" size={56} /><h1>Hand it over</h1><p>Your partner has not seen the program. Do not give them any clues.</p><button className="btn main" onClick={() => setPhase('look')}>I am the partner</button></div></div>
  )
  if (phase === 'won') return (
    <div className="flood c-teal"><div className="wrap narrow stack"><h1>Fault found</h1><p>In {tries} run{tries === 1 ? '' : 's'}. You saw: “{saw.trim()}”</p><p className="mute">Say to each other which clue pointed at the right line.</p><div className="row"><Next onDone={onDone} /><button className="btn quiet" onClick={() => setId(null)}>Swap over and plant another</button></div></div></div>
  )
  if (phase === 'look') return (
    <div className="split">{map(fault)}<div className="side"><p className="eyebrow">{PLANTS.find((x) => x.level === id)!.title}</p><h1>What do you see?</h1><p className="mute">{l.brief}</p><p className="why"><b>{fault?.run.v.headline}.</b> {fault?.run.v.detail}</p>
      <label className="field">Say where it first goes wrong. No guessing about the code yet<textarea value={saw} maxLength={300} onChange={(e) => setSaw(e.target.value)} /></label>
      <Next label="Show me the program" wait={more(saw, 5)} onDone={() => { setCode(bad); setAt(0); setPhase('fix') }} /></div></div>
  )
  const fixing = phase === 'fix'
  return (
    <div className="split">{map(fixing ? fault : now)}
      <div className="side">
        <p className="eyebrow">{fixing ? `Runs left: ${3 - tries}` : 'Only you should see this'}</p><h1>{fixing ? 'Change one thing' : 'Hide one fault'}</h1>
        <p className="mute">{fixing ? `You saw: “${saw.trim()}”` : 'Tap a line, then change it. It still has to run, and it has to fail.'}</p>
        {l.python || m.n >= 8 ? null : <details className="card"><summary>See it as blocks</summary><Blocks program={programOf(code)} blocks={[]} site={l.sites[0]} /></details>}
        <Lines code={code} at={at} setAt={setAt} onChange={setCode} />
        {!fixing && <><p className="why" role="status">{n === 0 ? 'This program works. Break it.' : now?.pass ? 'It still passes, so that is not a fault yet.' : n > 1 ? 'More than one change. Put something back.' : `It fails: ${now?.run.v.headline.toLowerCase() ?? 'it does not run'}.`}</p>
          <div className="row"><button className="btn main" disabled={n !== 1 || !now || now.pass} onClick={() => { setBad(code); setPhase('pass') }}>Hide it and hand over</button><button className="btn quiet" disabled={!n} onClick={() => setCode(good)}>Put it back</button></div></>}
        {fixing && <>{said && <p className="why" role="status">{said}</p>}
          <div className="row"><button className="btn main" disabled={code === bad} onClick={() => { const k = tries + 1; setTries(k); if (now?.pass) return setPhase('won'); setSaid(k >= 3 ? `Out of runs. The fault was here: ${good.split('\n').find((x, i) => x !== bad.split('\n')[i])?.trim() ?? 'a line is missing'}. Ask your partner to explain it.` : `Not fixed: ${now?.run.v.headline.toLowerCase() ?? 'it does not run'}. Put it back before you try something else.`); setCode(bad) }}><Icon id="play" size={18} />Run it</button><button className="btn quiet" disabled={code === bad} onClick={() => setCode(bad)}>Put it back</button></div>
          {tries >= 3 && <Next onDone={onDone} />}</>}
      </div>
    </div>
  )
}

// ---------- somebody real ----------
/** Talk to a real person before designing for one. Nobody's name is asked for or kept. */
export function RealView({ m, onDone }: P) {
  const f = useProgress((p) => p.folder), [who, setWho] = useState(f['real:who']?.text ?? ''), [said, setSaid] = useState(f['real:said']?.text ?? '')
  const save = () => { if (who.trim()) saveNote('real:who', who.trim()); if (said.trim()) saveNote('real:said', said.trim()) }
  const ready = count(who) >= 2 && count(said) >= 12
  return (
    <div className={`flood c-${toneOf(m.n)}`}><div className="wrap narrow stack">
      <div><p className="eyebrow">Before the next class</p><h1>Now somebody real</h1><p>You have practised on a made-up person. Pick somebody you can talk to this week: a grandparent, the caretaker, a coach, a shop near you. Ten minutes is enough.</p></div>
      <div className="card"><h2>Bring three of these</h2><ul>{REAL_ASKS.map((q) => <li key={q}>{q}</li>)}</ul><p className="note">Ask first if they are happy for you to use what they say. Do not write their name here, or anything about their health they would not want read out.</p></div>
      <label className="field">Who did you talk to? A description, not a name<input value={who} maxLength={120} placeholder="A neighbour who grows vegetables" onChange={(e) => setWho(e.target.value)} /></label>
      <label className="field">What did they say that you did not expect?<textarea value={said} maxLength={1000} onChange={(e) => setSaid(e.target.value)} /></label>
      <div className="row"><Next label="Design for them" wait={ready ? '' : count(who) < 2 ? 'Say who it was' : more(said, 12)} onDone={() => { save(); onDone() }} /><button className="btn quiet" onClick={() => { save(); onDone() }}>Not yet. Plan with the practice person</button></div>
      <p className="note">You can come back to this step after you have talked to them. Your folder only says you interviewed somebody once there is something here.</p>
    </div></div>
  )
}
/** The team's own test decides, not the app's. */
export function AfterView({ m, onDone }: P) {
  const plan = useProgress((p) => p.plan), old = useProgress((p) => p.folder['real:after']), real = useProgress((p) => p.folder['real:who']?.text)
  const [how, setHow] = useState(old?.a ?? ''), [t, setT] = useState(old?.text ?? '')
  return (
    <div className={`flood c-${toneOf(m.n)}`}><div className="wrap narrow stack">
      <div><p className="eyebrow">After you have shown it</p><h1>What did you change?</h1><p>Show {real ? 'the person you talked to' : 'somebody outside your team'} what the robot does. Watch them, and say as little as you can.</p></div>
      <div className="card"><h2>Your own test</h2><p>{plan?.test ? `“${plan.test}”` : 'You did not write one. Go back to the plan and add it.'}</p><div className="picks">{[['yes', 'It passed'], ['part', 'Partly'], ['no', 'It did not pass']].map(([k, n]) => <button key={k} aria-pressed={how === k} onClick={() => setHow(k)}>{n}</button>)}</div></div>
      <label className="field">What did you change after talking to them? If nothing, why not?<textarea value={t} maxLength={1000} onChange={(e) => setT(e.target.value)} /></label>
      <p className="note">A test that failed and a change that came from it is stronger in your folder than one that passed first time.</p>
      <Next wait={!how ? 'Say how the test went' : more(t, 10)} onDone={() => { saveNote('real:after', t.trim(), how); onDone() }} />
    </div></div>
  )
}
