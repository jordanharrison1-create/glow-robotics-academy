import { useState, type CSSProperties } from 'react'
import { LC_NOTE } from '../../content/curriculum.ts'
import { MODULES } from '../../content/modules.ts'
import { quote } from '../../content/pricing.ts'
import { api, useBackend } from '../api/client.ts'
import { CountUp } from '../ui/CountUp.tsx'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, Switch } from '../ui/ui.tsx'
import { FilmSlot, Head } from '../ui/unit.tsx'

type Reader = { id: string; name: string; lead: string; points: [string, string][]; links: [string, string][]; pic: [string, string] }
const READERS: Reader[] = [
  { id: 'principal', name: 'Principal', lead: 'One TY module, planned and ready, with nothing to buy but the places.', points: [
    ['No kits', 'Nothing to store, charge, lose or replace. Nine robots, from a drone to a humanoid, are on the screen.'],
    ['Any teacher', 'Each class comes with its script, timer and answers, so a substitute can take it too.'],
    ['A known cost', 'The price depends on student numbers and stops at €1,250 for the school year.'],
    ['Proof it worked', 'The class answers ten questions in week one and ten new ones at the end. You see the growth in each skill.'],
    ['Something to show', 'Folders, reports and certificates, and a page that helps parents ask better questions.'],
  ], links: [['Print the one-page guide', '#teacher-print-principal'], ['Read the letter to parents', '#teacher-print-letter'], ['See the page for parents', '#family']], pic: ['principal', 'The printed one-page guide for principals'] },
  { id: 'coordinator', name: 'TY coordinator', lead: 'It fits a ten or twelve-week block, and the paperwork is written.', points: [
    ['Module descriptor', 'Rationale, outcomes, assessment and features of quality, under the headings a TY plan asks for.'],
    ['All four dimensions', 'Personal growth, being a learner, civic and community engagement, and career exploration.'],
    ['Careers every week', 'Each module names a real job and how people get into it.'],
    ['A folder that builds itself', 'Evidence collects under the four dimensions as students work. They add goals, key moments and reflections.'],
    ['Ready for interviews', 'Practice questions for students. For you, a sheet per student with something real to ask about.'],
    ['Your credits, your rules', 'A helper turns finished work into a first draft of marks on whatever scale your school uses.'],
  ], links: [['Open the module descriptor', '#teacher-print-module'], ['See the end of the year', '#teacher-year'], ['See the curriculum map', '#teacher-print-map']], pic: ['module', 'The first page of the Transition Year module descriptor'] },
  { id: 'teacher', name: 'Class teacher', lead: 'You do not need to know any code. You need to press start.', points: [
    ['The lesson player', 'What to say, what screens should show, and what usually goes wrong.'],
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
    ['Deleted on time', 'Class data goes on 30 September. The school is the data controller, under a written agreement.'],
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
        <Head n="01" kicker="The plan" title="Twelve weeks, already planned">Each class is 40 minutes with a script, a timer and a printed activity for the day the Wi-Fi fails. Open any plan.</Head>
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

      <section className="band alt" id="price"><div className="wrap two even">
        <div className="price plate"><p className="kick mono"><b>03</b><i>/</i>Price</p><h2>€<CountUp to={Math.floor(q.total)} ms={400} />{q.total % 1 ? <small>.{q.total.toFixed(2).split('.')[1]}</small> : null}</h2>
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
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="04" kicker="On camera" title="A word from us" />
        <FilmSlot id="schools" wide />
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="05" kicker="Questions" title="Common questions" />
        <div className="faq">{([
          ['Do we need robots?', 'No. Every lesson works with virtual robots on the screen. If you own kits, each lesson has an optional card.'],
          ['How does it fit with the Glow Group workshop?', 'The workshop puts real robots in students\' hands. The Academy carries that on for twelve weeks. Each works without the other.'],
          ['What devices do we need?', 'A phone, tablet, Chromebook or laptop with a current browser. One between two students is enough.'],
          ['What if the Wi-Fi fails?', 'Lessons that are already open keep working. Every lesson also has a printed activity that needs no screens.'],
          ['Can students work on their own?', 'Yes. You choose whether the class moves together or each student goes at their own pace.'],
          ['Is it a Leaving Cert course?', LC_NOTE],
          ['Can families buy it?', 'Not at present. Students use it through their school.'],
        ] as const).map(([a, b]) => <details key={a}><summary>{a}</summary><p>{b}</p></details>)}</div>
      </div></section>
    </div>
  )
}
