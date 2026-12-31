import { useState, type CSSProperties } from 'react'
import { CONTACT } from '../../content/contact.ts'
import { COURSES } from '../../content/course.ts'
import { LC_NOTE } from '../../content/curriculum.ts'
import { MODULES } from '../../content/modules.ts'
import { quote } from '../../content/pricing.ts'
import { api, useBackend } from '../api/client.ts'
import { CountUp } from '../ui/CountUp.tsx'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, Switch } from '../ui/ui.tsx'
import { FilmSlot, Head } from '../ui/unit.tsx'

const STEPS: [string, string, string][] = [['5 min', 'Settle', 'Everyone signed in, and a look back at last week'], ['3 min', 'Hook', 'A robot run or a question to open'], ['6 min', 'Predict', 'Guess before anything moves'], ['14 min', 'Main task', 'Change a program, then write one'], ['4 min', 'Share', 'Compare answers and talk about the real world'], ['3 min', 'Quick check', 'One question before they go'], ['5 min', 'In hand', 'Because something always runs over']]
const TY = [['Personal growth', 'Students fail safely, fix it and see their own progress.'], ['Being a learner', 'They set goals, look back at them and build a folder for the end of the year.'], ['Civic and community engagement', 'The final project starts with somebody else\'s problem.'], ['Career exploration', 'Every module shows who does this work and how they got there.']]

type Reader = { id: string; name: string; lead: string; points: [string, string][]; links: [string, string][]; pic: [string, string] }
const READERS: Reader[] = [
  { id: 'principal', name: 'Principal', lead: 'One TY module, planned and ready, with nothing to buy but the places.', points: [
    ['No kits', 'Nothing to store, charge, lose or replace. Nine robots, from a drone to a humanoid, are on the screen.'],
    ['Any teacher', 'Each class comes with its script, timer and answers, so a substitute can take it too. Allow about 15 minutes to read a plan first.'],
    ['A known cost', 'The price depends on student numbers and stops at €1,250 for the school year.'],
    ['See how answers changed', 'The class answers ten questions near the start and ten new ones at the end. You see both sets side by side. It is a guide for teaching, not an exam.'],
    ['Something to show', 'Folders, reports and certificates, and a page that helps parents ask better questions.'],
  ], links: [['Print the one-page guide', '#teacher-print-principal'], ['Read the letter to parents', '#teacher-print-letter'], ['See the page for parents', '#family']], pic: ['principal', 'The printed one-page guide for principals'] },
  { id: 'coordinator', name: 'TY coordinator', lead: 'Six classes, twelve, or a full year, and the paperwork is written.', points: [
    ['Module descriptor', 'Rationale, outcomes, assessment and features of quality, under the headings a TY plan asks for.'],
    ['All four dimensions', 'Personal growth, being a learner, civic and community engagement, and career exploration.'],
    ['Careers every week', 'Each module names a real job and how people get into it.'],
    ['A folder that builds itself', 'Evidence collects under the four dimensions as students work. They add goals, key moments and reflections.'],
    ['Ready for interviews', 'Practice questions for students. For you, a sheet per student with something real to ask about.'],
    ['Your credits, your rules', 'A helper turns finished work into a first draft of marks on whatever scale your school uses.'],
  ], links: [['Open the module descriptor', '#teacher-print-module'], ['See the end of the year', '#teacher-year'], ['See the curriculum map', '#teacher-print-map']], pic: ['module', 'The first page of the Transition Year module descriptor'] },
  { id: 'teacher', name: 'Class teacher', lead: 'It is written for teachers who don\'t code.', points: [
    ['The lesson player', 'What to say, what screens should show, and what usually goes wrong.'],
    ['How much Python?', 'Students read Python from class nine and write short programs by the end. You see every answer, and blocks stay available for anyone who wants them.'],
    ['Live lessons', 'Student screens follow yours. Eyes up pauses all of them, and the class can vote.'],
    ['Class replay', 'Every student\'s answer runs at the same time on the board, ready to talk about.'],
    ['Who needs you', 'The class page shows who is stuck, on what, and what they tried.'],
    ['What to fix, and how', 'One question ends each lesson. You see the mix-up behind each wrong answer, a three-minute fix, and groups for next week.'],
    ['Help and stretch', 'Every lesson has a nudge for students who are stuck, more for those who are flying, and a task for another subject.'],
  ], links: [['Teach a lesson now', '#teacher-play-m5'], ['Try the ten-minute training', '#teacher-training']], pic: ['class', 'The class page, with each student\'s progress through the twelve lessons. The names are made up.'] },
  { id: 'it', name: 'IT and data protection', lead: 'A website, a first name and a class code. That is the whole footprint.', points: [
    ['Nothing to install', 'It runs in a current browser on phones, tablets, Chromebooks and laptops.'],
    ['Made for weak Wi-Fi', 'Once it has loaded, lessons keep working offline and save later.'],
    ['Very little data', 'No student emails, photos or dates of birth. No adverts, trackers or outside AI tools.'],
    ['Deleted on time', 'Class data goes on 30 September and is gone from our safety copies a week later. The school is the data controller, under a written agreement.'],
  ], links: [['Read the privacy notice', '#privacy'], ['Run the speed test', '#speed']], pic: ['phone', 'A drone mission running in a phone browser'] },
]
const eur = (n: number) => `€${n.toLocaleString('en-IE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`

export function Schools() {
  const online = useBackend((b) => b.status === 'online')
  const [who, setWho] = useState(READERS[0])
  const [n, setN] = useState(60), [w, setW] = useState(false)
  const [f, setF] = useState({ school: '', contact: '', email: '', note: '' }), [msg, setMsg] = useState(''), [sent, setSent] = useState(false)
  const q = quote(n, w)
  return (
    <div className="home schools">
      <section className="band s-hero"><div className="wrap">
        
        <div className="head"><p className="kick mono"><b>For schools</b><i>/</i>Transition Year</p><h1>Ready for Monday's class</h1><p className="lead">Twelve planned classes in coding and robotics for Transition Year. No kits, no installs and no specialist teacher.</p><div className="row"><a className="btn main slant" href="#teacher-play-m0">Open lesson one as the teacher<Icon id="arrow" size={18} /></a><a className="btn frame" href="#m0-1">Try it as a student</a></div></div>
        <a className="wide-shot" href="#teacher-play-m5" data-rise="pop"><img src={asset('art/ui-live.webp')} alt="The lesson player during a live class. A question is on the board and the class's votes appear as bars." /></a>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="01" kicker="The plan" title="Planned for one class a week">Each plan is about 30 minutes of teaching, which leaves room for a 40-minute class to settle in and pack up. There is a script, a timer and a printed activity for the day the Wi-Fi fails.</Head>
        <ul className="lengths">{COURSES.map((c) => <li key={c.id}><b className="display">{c.name}</b><small>{c.line}</small></li>)}</ul>
        <ol className="year">{MODULES.map((m) => <li key={m.id} data-rise><a className={`c-${toneOf(m.n + Math.floor(m.n / 4))}`} href={`#teacher-lesson-${m.id}`}><b className="mono">{m.n + 1}</b><span><b>{m.title}</b><small>{m.idea}</small></span><img src={asset(`art/s/${m.id}.webp`)} alt="" loading="lazy" /></a></li>)}</ol>
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="02" kicker="Your role" title="What do you need to know?" />
        <div className="readers" role="group" aria-label="Your role">{READERS.map((r) => <button key={r.id} aria-pressed={who.id === r.id} onClick={() => setWho(r)}>{r.name}</button>)}</div>
        <div key={who.id} className="reader" aria-live="polite">
          <p className="say">{who.lead}</p>
          <img className={`role-pic r-${who.pic[0]}`} src={asset(`art/role-${who.pic[0]}.webp`)} alt={who.pic[1]} />
          <dl className="ty">{who.points.map(([a, b], i) => <div key={a} className={`c-${toneOf(i)}`}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
          <div className="row">{who.links.map(([t, h]) => <a key={h} className="btn" href={h}>{t}</a>)}</div>
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="03" kicker="In the room" title="Never coded? You can teach this.">Press start. The lesson player says what to say, what screens should show and what usually goes wrong.</Head>
        <div className="shots">
          {([['live', 'Student screens follow the lesson, and the class can vote', '#teacher-play-m5'], ['player', 'Every class planned to the minute', '#teacher-lessons'], ['replay', 'Watch the whole class run at once', '#teacher-class'], ['student', 'See any student\'s code and where they got stuck', '#teacher-class']] as const).map(([f, t, h]) => <a key={f} data-rise href={h}><img src={asset(`art/ui-${f}.webp`)} alt="" loading="lazy" /><span>{t}</span></a>)}
        </div>
        <div className="two even" style={{ marginTop: 56 }}>
          <div><h3 className="display big">A 40-minute class</h3><ol className="plan-line">{STEPS.map(([t, n, l]) => <li key={n} data-rise><b className="mono">{t}</b><span><b>{n}</b><br /><span className="soft">{l}</span></span></li>)}</ol></div>
          <div><h3 className="display big">Made for the TY Programme</h3><dl className="ty">{TY.map(([n, l]) => <div key={n} data-rise><dt>{n}</dt><dd>{l}</dd></div>)}</dl><a className="btn frame" href="#teacher-print-module">See the module descriptor</a></div>
        </div>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="04" kicker="The end of the year" title="They finish with something to show">Transition Year often ends with a portfolio and an interview. The folder collects the evidence as students work. They set the goals, choose the moments and do the writing.</Head>
        <a className="folder-top" data-rise href="#folder"><i className="corners" aria-hidden="true" /><div className="cover" style={{ '--n': 0.62 } as React.CSSProperties} aria-hidden="true"><img src={asset('art/unit/exo-line.webp')} alt="" loading="lazy" /><img className="real" src={asset('art/unit/exo.webp')} alt="" loading="lazy" /></div>
          <div className="in"><h3 className="display big">The TY folder</h3><ul className="ticks">{['Goals, and an honest look back at them', 'Evidence under the four TY dimensions', 'Interview practice against the clock', 'Full-screen presenting, with their own robots running'].map((x) => <li key={x}><Icon id="check" size={18} />{x}</li>)}</ul><span className="btn main">Open the folder<Icon id="next" size={18} /></span></div></a>
        <div className="row" style={{ marginTop: 16 }}><a className="btn" href="#family">For parents</a><a className="btn" href="#teacher-year">For teachers</a></div>
      </div></section>

      <section className="band" id="price"><div className="wrap two even">
        <div className="price plate"><p className="kick mono"><b>05</b><i>/</i>Price</p><h2>€<CountUp to={Math.floor(q.total)} ms={400} />{q.total % 1 ? <small>.{q.total.toFixed(2).split('.')[1]}</small> : null}</h2>
          <p><b>{q.n} student{q.n === 1 ? '' : 's'}, one school year.</b> {q.why === 'minimum' ? 'This is the minimum price.' : q.why === 'cap' ? 'This is the most a school pays.' : `${q.n} at €12 each.`}{w ? ` Includes ${eur(q.off)} off with the workshop.` : ''}</p>
          <label className="field slide">Students <input type="range" min={10} max={200} step={1} value={Math.min(200, Math.max(10, n))} onChange={(e) => setN(+e.target.value)} style={{ '--p': `${((Math.min(200, Math.max(10, n)) - 10) / 190) * 100}%` } as CSSProperties} /></label>
          <label className="field">Or type a number<input type="number" inputMode="numeric" min={1} max={2000} value={n || ''} onChange={(e) => setN(+e.target.value)} /></label>
        </div>
        <div className="card">
          <Switch on={w} onChange={setW} label="We are booking the workshop too" line="25% off the portal" />
          <h2>Ask for an invoice</h2>
          {sent ? <p role="status">Thanks. We have your request and will reply by email.</p> : !online ? <p className="mute">The request form works on the live site. This is a demo, so nothing can be sent from here.</p> : (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); api('/api/quote', { body: { ...f, students: q.n, workshop: w } }).then(() => setSent(true), (x: Error) => setMsg(x.message)) }}>
              <label className="field">School<input required maxLength={80} value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} /></label>
              <label className="field">Your name<input required maxLength={60} autoComplete="name" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></label>
              <label className="field">School email<input required type="email" maxLength={120} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label className="field">Anything we should know (optional)<textarea maxLength={600} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
              {msg && <p className="note warn" role="alert">{msg}</p>}
              <button className="btn main">Send request</button>
              <small>You pay nothing now. There are no online payments.</small>
            </form>
          )}
          <p className="talk-to"><b>Rather talk to somebody?</b> {CONTACT.email ? <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> : <a href={CONTACT.web}>Contact Glow Group on our main website</a>}{CONTACT.phone && <> or <a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}>{CONTACT.phone}</a></>}.</p>
        </div>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="06" kicker="On camera" title="A word from us" />
        <FilmSlot id="schools" wide />
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="07" kicker="Questions" title="Common questions" />
        <div className="faq">{([
          ['Do we need robots?', 'No. Every lesson works with virtual robots on the screen. If you own kits, each lesson has an optional card.'],
          ['How does it fit with the Glow Group workshop?', 'The workshop puts real robots in students\' hands. The Academy carries that on in class, week by week. Each works without the other.'],
          ['What devices do we need?', 'A phone, tablet, Chromebook or laptop with a current browser. One between two students is enough.'],
          ['What if the Wi-Fi fails?', 'Lessons that are already open keep working. Every lesson also has a printed activity that needs no screens.'],
          ['Can students work on their own?', 'Yes. You choose whether the class moves together or each student goes at their own pace.'],
          ['Is it a Leaving Cert course?', LC_NOTE],
          ['Does it teach AI?', 'Yes, one class compares a robot that follows rules with one that learns from examples, and asks who should decide. Students do not use a chatbot or make an AI account.'],
          ['Can families buy it?', 'Not at present. Students use it through their school.'],
        ] as const).map(([a, b]) => <details key={a}><summary>{a}</summary><p>{b}</p></details>)}</div>
      </div></section>
    </div>
  )
}
