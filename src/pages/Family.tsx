import { useCallback, useEffect, useMemo, useState } from 'react'
import { sayDate } from '../../content/calendar.ts'
import { AI_RULE } from '../../content/extra.ts'
import { dateOf, spareFor } from '../../content/course.ts'
import { courseOf } from '../../content/drive.ts'
import { openSnap, TALK, talkFor, type Snap } from '../../content/family.ts'
import { HOW } from '../../content/folder.ts'
import { BADGES, dayKey, lookOf } from '../../content/game.ts'
import { MODULES } from '../../content/modules.ts'
import { api, family, useBackend, type Kid } from '../api/client.ts'
import { signOut } from '../api/sync.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, Medal, PrintButton } from '../ui/ui.tsx'

// For parents and guardians. Three ways to arrive: signed in with a family code, with a page a student made
// and sent, or with neither, when it explains the course.

const SAMPLE: Kid = { id: 'sample', name: 'Aoife', class: 'TY Tuesday', done: ['m0', 'm1', 'm2', 'm3', 'm4'], rank: 'Engineer', badges: MODULES.slice(0, 5).map((m) => m.badge.id).concat('comeback'), grades: { 'first-run': 3, engineer: 2, 'on-the-mark': 2 }, drives: [{ kind: 'rover', time: 41.2 }, { kind: 'drone', time: 58.6 }], start: '', days: [] }

export function Family({ code }: { code: string }) {
  const signedIn = useBackend(family)
  if (code === 'sample') return <Home kids={[SAMPLE]} sample />
  if (!code && signedIn) return <Live />
  return <Page s={code ? openSnap(code) : null} bad={!!code} />
}

function Live() {
  const [kids, setKids] = useState<Kid[] | null>(null), [err, setErr] = useState('')
  const load = useCallback(() => { api<{ kids: Kid[] }>('/api/family').then((r) => { setKids(r.kids); setErr('') }, (e: Error) => setErr(e.message)) }, [])
  useEffect(() => { load(); const t = setInterval(() => document.visibilityState === 'visible' && load(), 60_000); return () => clearInterval(t) }, [load])
  if (!kids) return <div className="wrap mute" style={{ minHeight: '60dvh' }} role="status">{err || 'Loading'}</div>
  if (!kids.length) return <div className="wrap narrow intro" style={{ minHeight: '64dvh' }}><h1>This code is not open any more</h1><p>The teacher may have switched family sign-in off or given out a new code. Ask the school.</p><div className="row"><button className="btn main" onClick={() => void signOut('parent')}>Try another code</button><a className="btn" href="#privacy">Privacy notice</a></div></div>
  return <Home kids={kids} />
}
function Home({ kids, sample }: { kids: Kid[]; sample?: boolean }) {
  const [at, setAt] = useState(kids[0].id), k = kids.find((x) => x.id === at) ?? kids[0]
  const s = useMemo<Snap>(() => ({ name: k.name, done: k.done, rank: k.rank, when: dayKey(), moments: [], goals: [], drives: k.drives }), [k])
  return (
    <>
      {sample ? <p className="demo no-print">A sample page. Aoife is made up.</p> : <div className="wrap fam-kids no-print">{kids.length > 1 && <div className="seg" role="group" aria-label="Student">{kids.map((x) => <button key={x.id} aria-pressed={x.id === k.id} onClick={() => setAt(x.id)}>{x.name}</button>)}</div>}<span className="grow" /><a className="btn sm" href="#parent">Add a child</a><button className="btn sm" onClick={() => void signOut('')}>Sign out</button></div>}
      <Page key={k.id} s={s} kid={k} />
    </>
  )
}

function Page({ s, bad, kid }: { s: Snap | null; bad?: boolean; kid?: Kid }) {
  const talk = talkFor(s?.done ?? []), drive = s?.drives[0], when = s && new Date(`${s.when}T12:00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
  const spare = new Set(kid ? spareFor(kid.course).map((m) => m.id) : []), next = kid && MODULES.find((m) => !kid.done.includes(m.id) && !spare.has(m.id)), date = kid && next && dateOf(kid, next.id), due = date && date >= dayKey() ? date : null
  return (
    <div className="wrap family">
      {bad && !s && <p className="note warn">That link looks incomplete. Ask for it again, or read about the course below.</p>}
      <section className="fam-top"><i className="corners" aria-hidden="true" /><img src={asset('art/unit/humanoid.webp')} alt="" />
        <div className="in"><p className="kick mono">{kid ? kid.class : 'For parents and guardians'}</p>
          {s ? <><h1>{kid ? `How ${s.name} is getting on` : s.name ? `What ${s.name} has been building` : 'What they have been building'}</h1><p className="lead">{kid ? (s.done.length ? `${s.name} has finished ${s.done.length} of ${MODULES.length} modules.` : `${s.name} is just getting started.`) : `${s.name || 'They'} made this page and chose what is on it. It shows work up to ${when}.`}</p><div className="facts">{!kid && <div><b>{s.done.length} of {MODULES.length}</b><span>modules finished</span></div>}{s.rank && <div><b>{s.rank}</b><span>rank</span></div>}{kid && <div><b>{kid.badges.length}</b><span>badge{kid.badges.length === 1 ? '' : 's'}</span></div>}{s.drives.length > 0 && <div><b>{s.drives.length}</b><span>robots driven by hand</span></div>}</div></>
            : <><h1>Robots, code and a year with room in it</h1><p className="lead">What your teenager is doing in this course, what they will have to show for it, and how to get more than "fine" when you ask.</p><div className="row"><a className="btn main" href="#parent">I have a family code</a><a className="btn" href="#family-sample">See a sample page</a></div></>}
        </div></section>

      {kid && <section className="sec"><h2>The course so far</h2><ol className="fam-road">{MODULES.map((m) => { const d = kid.done.includes(m.id), here = m === next; return <li key={m.id} className={cx(d && 'done', here && 'here')}><i>{d ? <Icon id="check" size={16} /> : m.n + 1}</i><b>{m.title}</b>{here && <small>{due ? `Next, ${sayDate(due)}` : 'Next'}</small>}{spare.has(m.id) && !d && <small>Optional</small>}<span className="sr">{d ? 'Finished' : ''}</span></li> })}</ol>
        {kid.badges.length > 0 && <ul className="fam-medals">{BADGES.filter((b) => kid.badges.includes(b.id)).map((b) => <li key={b.id}><Medal id={b.id} look={lookOf(b, kid.grades?.[b.id] ?? 1)} size={120} /><b>{b.name}</b><small>{b.tiers[Math.max(1, kid.grades?.[b.id] ?? 1) - 1].line}</small></li>)}</ul>}</section>}

      <section className="sec"><h2>Ask them this</h2><p className="lead">{s ? 'These go with what they did most recently.' : 'You do not need to know any code. You need to be curious.'}</p>
        <ol className="talk-cards">{talk.map((t) => <li key={t.id} className="card" data-rise><small className="mono">{t.title}</small><h3>{t.ask}</h3><p><b>Listen for:</b> {t.listen}</p></li>)}</ol>
        <details className="card more-talk"><summary>A question for every module</summary><dl>{MODULES.map((m) => <div key={m.id}><dt><small className="mono">{m.n + 1}. {m.title}</small>{TALK[m.id].ask}</dt><dd>{TALK[m.id].listen}</dd></div>)}</dl></details>
      </section>

      {s && s.moments.length > 0 && <section className="sec"><h2>Worth a look</h2><ul className="fam-moments">{s.moments.map((m) => <li key={m.title} className="card"><h3>{m.title}</h3><p className="mute">{m.line}</p>{m.why && <blockquote>{m.why}</blockquote>}</li>)}</ul></section>}
      {s && s.goals.length > 0 && <section className="sec"><h2>Goals {s.name ? `${s.name} set` : 'they set'}</h2><ul className="fam-goals">{s.goals.map((g) => <li key={g.text}><Icon id={g.how === 'met' ? 'check' : 'target'} /><span><b>{g.text}</b><span className="mute">{g.how ? HOW.find((h) => h[0] === g.how)![1] : 'Still working on it'}</span></span></li>)}</ul></section>}

      <section className="sec fam-try"><div><h2>{drive ? `Beat ${s!.name ? `${s!.name}'s` : 'their'} time` : 'Have a go yourself'}</h2><p>{drive ? `${drive.time.toFixed(1)} seconds on ${courseOf(drive.kind)!.name}. No account needed. Losing badly is a good way to start the conversation.` : 'Drive a rover round twelve gates. It takes a minute, needs no account and works on a phone.'}</p><div className="row"><a className="btn go" href={`#drive-${drive?.kind ?? 'rover'}`}><Icon id="wheel" size={18} />Take the controls</a><a className="btn line" href="#stop">Where Will It Stop?</a></div></div><img src={asset('art/drive.webp')} alt="" loading="lazy" /></section>

      <section className="sec fam-cards">
        {kid && <div className="card"><h2>What you won't see here</h2><p>Reflections, programs, how many tries something took, and anything about other students. That is on purpose: people learn more when they can get things wrong in peace.</p><p>{kid.name} can choose to send you a page with goals and favourite moments. Ask about the TY folder.</p></div>}
        <div className="card"><h2>What it is for</h2><p>Transition Year asks students to grow in four areas: as a person, as a learner, in their community and in thinking about work. Students keep a portfolio, and many schools finish the year with a short interview about it.</p><p>This course fills one part of that portfolio with real evidence: programs, faults they traced, a design for somebody they talked to, goals they set and their own reflections.</p></div>
        <div className="card"><h2>What it is not</h2><p>It is not an exam, and there are no State marks for it. The school decides how it counts towards its own TY certificate. The course prepares students for Leaving Certificate Computer Science. It does not replace it.</p></div>
        <div className="card"><h2>How to help</h2><ul><li>Ask to see something work, then ask what went wrong first.</li><li>Leave the fixing to them, even if you can code.</li><li>Fifteen minutes is enough. It works on a phone, tablet or laptop.</li><li>Before the interview, let them practise one answer on you.</li></ul></div>
        <div className="card"><h2>Chatbots and homework</h2><p>The Academy has no chatbot in it. Your teenager may well use one somewhere else, so this is what we ask of students:</p><ul>{AI_RULE.lines.slice(0, 3).map((l) => <li key={l}>{l}</li>)}</ul><p>A good question at home: “Show me one line and tell me why it is there.”</p></div>
        <div className="card"><h2>Come and see it</h2><p>The course ends with each team presenting what they made. Many schools invite families. Ask the teacher when it is on.</p></div>
        <div className="card"><h2>Their data</h2><p>{kid ? 'We hold nothing about you. The code opens this page and that is all it does. If it gets lost, the teacher can change it, and the old one stops at once.' : s ? 'Everything on this page is inside the link itself. It is not saved on our server, and anyone with the link can read it, so treat it like a photo.' : 'We hold a first name or nickname, the class, progress and what they write. No surname, email or photo, no adverts and no open chat.'} Class data is deleted on 30 September after the school year.</p><a href="#privacy">Privacy notice</a></div>
      </section>
      <div className="row no-print"><PrintButton />{s && !kid && <a className="btn" href="#family">About the course</a>}</div>
    </div>
  )
}
