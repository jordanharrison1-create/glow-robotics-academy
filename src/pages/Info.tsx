import { useState } from 'react'
import { LEGO_LINE } from '../../content/lessons.ts'
import { LC_NOTE } from '../../content/curriculum.ts'
import { quote } from '../../content/pricing.ts'
import { api, useBackend } from '../api/client.ts'
import { Switch } from '../ui/ui.tsx'

export function Info({ page }: { page: string }) {
  if (page === 'schools') return <Schools />
  if (page === 'privacy') return <Privacy />
  if (page === 'privacy-students') return <StudentPrivacy />
  return <Credits />
}
const eur = (n: number) => `€${n.toLocaleString('en-IE', { minimumFractionDigits: n % 1 ? 2 : 0 })}`

function Schools() {
  const online = useBackend((b) => b.status === 'online')
  const [n, setN] = useState(60), [w, setW] = useState(false)
  const [f, setF] = useState({ school: '', contact: '', email: '', note: '' }), [msg, setMsg] = useState(''), [sent, setSent] = useState(false)
  const q = quote(n, w)
  return (
    <div className="wrap">
      <h1>For schools</h1>
      <p className="mute" style={{ fontSize: '1.1rem', maxWidth: '58ch', margin: '10px 0 24px' }}>Twelve planned classes for Transition Year. No kits, no installs and no specialist teacher.</p>
      <div className="two even">
        <div className="card">
          <h2>Work out a price</h2>
          <label className="field">Students<input type="number" inputMode="numeric" min={1} max={2000} value={n || ''} onChange={(e) => setN(+e.target.value)} /></label>
          <Switch on={w} onChange={setW} label="We are booking the workshop too" line="25% off the portal" />
          <p className="mono" style={{ fontSize: '2.6rem', fontWeight: 700 }}>{eur(q.total)}</p>
          <p className="mute">For {q.n} student{q.n === 1 ? '' : 's'}, for one school year. {q.why === 'minimum' ? 'This is the minimum price.' : q.why === 'cap' ? 'This is the most a school pays.' : `${q.n} at €12 each.`}{w ? ` Includes ${eur(q.off)} off with the workshop.` : ''}</p>
        </div>
        <div className="card">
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
      </div>
      <section className="sec prose" style={{ maxWidth: '68ch' }}>
        <h2>Common questions</h2>
        <h3>Do we need robots?</h3><p>No. Every lesson works with the virtual robot. If you own kits, each lesson has an optional card.</p>
        <h3>Can any teacher take the class?</h3><p>Yes. Each lesson has the words to say, a timer, the usual problems with fixes, and an answer you can run on the board.</p>
        <h3>What devices do we need?</h3><p>A phone, tablet, Chromebook or laptop with a current browser. One between two students is enough. Run the <a href="#speed">speed test</a> on yours.</p>
        <h3>Is it a Leaving Cert course?</h3><p>{LC_NOTE}</p>
        <h3>Can families buy it?</h3><p>Not at present. Students use it through their school.</p>
      </section>
    </div>
  )
}
function Privacy() {
  return (
    <div className="wrap narrow prose">
      <p className="why"><b>Draft.</b> This notice needs to be checked by a solicitor before any school uses the Academy.</p>
      <h1>Privacy notice</h1><p>For parents, guardians and school staff.</p>
      <h2>Who is responsible</h2><p>The school decides to use the Academy and is the data controller for its students. Glow Group runs the service for the school as a data processor, under a written agreement. Glow Group is the controller for teacher accounts and invoice requests.</p>
      <h2>What we hold about students</h2><ul><li>A first name or nickname</li><li>Their class</li><li>Progress: programs, results, stars and dates used</li><li>Short written reflections and a project plan</li><li>Missions they build in Mission Studio and choose to post, and their first answers to warm-up questions</li></ul>
      <p>We do not ask for a surname, email address, date of birth, photo or location. There is no open chat, no advertising, no tracking and no outside analytics.</p>
      <h2>What we hold about staff</h2><p>Name, email address and an account number from Google or Microsoft sign-in, plus the school and role you give us. If you ask for an invoice, we hold what you type in the form.</p>
      <h2>Why, and on what basis</h2><p>To run the course the school has chosen. The school sets out its legal basis for students, which is usually its public task in education. For staff accounts we rely on our agreement with the school.</p>
      <h2>Who can see it</h2><p>Teachers see their own classes. Classmates see a student's chosen name and league runs, if the teacher has the league switched on, shared project plans, and any missions the student posts. A teacher can run the class's answers together on the board. Names are off unless the teacher turns them on. Only the student and their teacher can read reflections.</p>
      <h2>Where it is kept, and for how long</h2><p>On a server in the European Union. All class data is deleted on 30 September after the school year. Teachers can delete a student or class sooner. Backups made by the hosting company are overwritten on its normal schedule.</p>
      <h2>Your rights</h2><p>You can ask to see, correct, export or delete the data. Ask the school first, because it is responsible for student data. You can also complain to the Data Protection Commission at dataprotection.ie.</p>
      <h2>Cookies</h2><p>One cookie keeps you signed in. Progress and settings are also saved in your browser. We use nothing else, so there is no cookie banner.</p>
    </div>
  )
}
function StudentPrivacy() {
  return (
    <div className="wrap narrow prose">
      <p className="why"><b>Draft.</b> This notice needs to be checked by a solicitor before any school uses the Academy.</p>
      <h1>Your data, in plain words</h1>
      <h2>What we save</h2><p>The first name or nickname you type, your class, your programs and results, the missions you post, and what you write in reflections and your project.</p>
      <h2>What we don't ask for</h2><p>Your surname, email, age, photo or location. We don't show ads and we don't track you around the web.</p>
      <h2>Who sees it</h2><p>Your teacher sees your progress and reflections. Your class sees your name and your league runs, if the league is on, your team's project plan, and any mission you choose to post. Your teacher may show the class's answers on the board, without names unless they turn names on. Nobody else.</p>
      <h2>Keep it out of here</h2><p>Don't write anything private in a reflection: no surnames, addresses, health details or stories about other people.</p>
      <h2>When it goes</h2><p>Everything is deleted on 30 September after your school year. Print your portfolio before then if you want to keep it.</p>
      <h2>If you want something changed</h2><p>Ask your teacher. They can fix your name, give you a copy of everything, or delete it. If you are not happy with the answer, you can contact the Data Protection Commission.</p>
    </div>
  )
}
function Credits() {
  return (
    <div className="wrap narrow prose">
      <h1>Credits</h1>
      <p>Designed and built for Glow Group. The robot, the sites and all the pictures here are our own work.</p>
      <h2>Open source</h2><ul><li>React, by Meta and contributors (MIT)</li><li>three.js, by its authors (MIT)</li><li>qrcode-generator, by Kazuhiko Arase (MIT)</li><li>Inter, by Rasmus Andersson (SIL Open Font License)</li><li>Bricolage Grotesque, by Mathieu Triay (SIL Open Font License)</li><li>JetBrains Mono, by JetBrains (SIL Open Font License)</li><li>Lexend, by its authors (SIL Open Font License)</li></ul>
      <h2>Trademarks</h2><p>{LEGO_LINE}</p>
      <p>Python is a registered trademark of the Python Software Foundation. The Academy uses a small part of the Python language, written for our robot.</p>
    </div>
  )
}
