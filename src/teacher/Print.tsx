import { useMemo, type ReactNode } from 'react'
import qrcode from 'qrcode-generator'
import { JC_CODING, LC_NOTE, TY_DIMENSIONS } from '../../content/curriculum.ts'
import { DESCRIPTOR as D } from '../../content/descriptor.ts'
import { LEGO_LINE, LESSONS, lessonById, openNext, SETTLE, SPARE, TIMES } from '../../content/lessons.ts'
import { LADDER } from '../../content/ladder.ts'
import { MODULES, moduleById } from '../../content/modules.ts'
import { toneOf } from '../ui/tone.ts'
import { asset, cx, Logo, PrintButton } from '../ui/ui.tsx'
import { useClass } from './data.ts'

// Everything a teacher can print. Each page is plain black on white, with the logo once.

export function Print({ what }: { what: string }) {
  const [, k, id] = /^([a-z]+)(?:-(m\d+))?$/.exec(what) ?? []
  const page = k === 'poster' ? <Poster /> : k === 'cards' ? <Slips /> : k === 'families' ? <Slips home /> : k === 'rubric' ? <Rubric /> : k === 'letter' ? <Letter /> : k === 'principal' ? <Principal /> : k === 'map' ? <Map /> : k === 'module' ? <ModuleDoc /> : id && lessonById(id) ? <LessonDoc k={k} id={id} /> : null
  if (!page) return <Hub />
  return <div className="wrap" style={{ maxWidth: 860 }}><div className="row spread no-print" style={{ marginBottom: 16 }}><a className="btn ghost sm" href={id ? `#teacher-lesson-${id}` : '#teacher-print'}>Back</a><PrintButton /></div>{page}</div>
}
function Hub() {
  return (
    <div className="wrap">
      <h1 style={{ marginBottom: 18 }}>Print</h1>
      <div className="cards">{[['module', 'TY module descriptor', 'The whole course under the headings your TY plan needs'], ['poster', 'Join poster', 'Class code and QR code for the wall'], ['cards', 'Login cards', 'One for each student, to cut out. Works on any device'], ['families', 'Family slips', 'A code for each home, so a parent can follow along'], ['rubric', 'TY rubric', 'Four strands, four levels'], ['letter', 'Letter to parents', 'Explains the course and the data we hold'], ['principal', "Principal's guide", 'One page: what it is, costs and data'], ['year', 'End of the year', 'Interview sheets, reports and folders for the class'], ['map', 'Curriculum map', 'Twelve lessons against TY and Junior Cycle']].map(([k, n, l], i) => <a key={k} className={`card tone print-tile c-${toneOf(i)}`} href={k === 'year' ? '#teacher-year' : `#teacher-print-${k}`}><h2>{n}</h2><p className="mute">{l}</p><span className="sheet-pic" aria-hidden="true"><img src={asset('logo.png')} alt="" />{k === 'poster' ? <b>GLOW-4K7</b> : <i />}{k === 'rubric' || k === 'map' ? <s /> : <u />}</span></a>)}</div>
      <section className="sec"><h2>For each lesson</h2><div className="card"><div className="scroll"><table><tbody>{MODULES.map((m) => <tr key={m.id}><td><b>{m.n + 1}. {m.title}</b></td>{[['crib', 'One page'], ['plan', 'Plan'], ['sheet', 'Worksheet'], ['offline', 'No Wi-Fi'], ['kit', 'Kit card']].map(([k, n]) => <td key={k}><a href={`#teacher-print-${k}-${m.id}`} aria-label={`${n}, ${m.title}`}>{n}</a></td>)}</tr>)}</tbody></table></div></div></section>
    </div>
  )
}
const Paper = ({ children, cls = '' }: { children: ReactNode; cls?: string }) => <article className={`paper ${cls}`} tabIndex={0} aria-label="Page to print"><div className={cx('p-logo', cls && 'mid')}><Logo full /></div>{children}</article>

function Poster() {
  const { cls, demo } = useClass()
  const url = `${location.origin}/#join-${cls?.code ?? ''}`
  const svg = useMemo(() => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) }, [url])
  if (!cls) return <p>Make a class first, then come back for its poster. <a href="#teacher-setup">Make a class</a></p>
  return (
    <Paper cls="poster">
      <h1>Join {cls.name}</h1>
      {demo ? <p>This is a sample poster, so the code will not work.</p> : <div dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label="QR code that opens the join page" style={{ display: 'contents' }} />}
      <p className="code">{cls.code}</p>
      <ol><li>Scan the code, or go to <b>{location.host}</b></li><li>Type the class code and your first name</li><li>Write down your comeback code</li></ol>
      <p style={{ color: '#22262d', fontWeight: 650 }}>Where Creativity Meets Coding</p>
    </Paper>
  )
}
const qr = (text: string) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) }
/** A slip for each student, to cut out: their own login card, or the code that goes home. */
function Slips({ home }: { home?: boolean }) {
  const { cls, pupils, demo } = useClass()
  if (!cls) return <p>Make a class first. <a href="#teacher-setup-new">Make a class</a></p>
  if (!pupils) return <p className="mute">Loading</p>
  if (home && !cls.settings.families) return <div className="card"><h1>Family sign-in is off</h1><p>Switch it on in class set-up, then print the slips.</p><a className="btn main" style={{ justifySelf: 'start' }} href="#teacher-setup">Class set-up</a></div>
  if (!pupils.length) return <div className="card"><h1>No students yet</h1><p>Add first names in class set-up, then print a card for each one.</p><a className="btn main" style={{ justifySelf: 'start' }} href="#teacher-setup">Class set-up</a></div>
  return (
    <>
      <p className="no-print mute" style={{ marginBottom: 14 }}>{demo ? 'Sample cards. The codes on them do not work.' : home ? 'Give each student their own slip to bring home. Anyone holding it can see that student\'s progress, so hand them out one at a time.' : 'Cut these out and give each student their own. A card signs its owner in, so keep spares in a drawer and not on the wall.'}</p>
      <article className="slips" tabIndex={0} aria-label="Cards to print">
        {pupils.map((s) => <section key={s.id} className="slip"><div><div className="p-logo"><Logo full /></div><h2>{s.name}</h2><small>{cls.name}</small>
          {home ? <p>See {s.name}'s progress in coding and robotics. Scan the square, or go to <b>{location.host}</b>, choose Sign in, then Parent.</p> : <p>Scan the square. Or go to <b>{location.host}</b>, choose Sign in and type <b className="mono">{cls.code}</b>, then your comeback code.</p>}
          <b className="slip-code mono">{home ? s.family : s.comeback}</b></div>
          {demo ? <i className="qr-no" aria-hidden="true" /> : <div className="qr" role="img" aria-label={`QR code for ${s.name}`} dangerouslySetInnerHTML={{ __html: qr(`${location.origin}/#${home ? `parent-${s.family}` : `join-${cls.code}-${s.comeback}`}`) }} />}
        </section>)}
      </article>
    </>
  )
}
const Lines = ({ n }: { n: number }) => (n ? <div className="lines">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div> : <div style={{ height: 210, border: '1px solid #9aa8c0', borderRadius: 6, backgroundImage: 'linear-gradient(#e3e9f2 1px, transparent 1px), linear-gradient(90deg, #e3e9f2 1px, transparent 1px)', backgroundSize: '21px 21px' }} />)

function LessonDoc({ k, id }: { k: string; id: string }) {
  const m = moduleById(id)!, l = lessonById(id)!
  if (k === 'sheet')
    return <><Paper><p>Name: ______________________</p><h1>{m.title}</h1><hr />{l.sheet.map((q, i) => <div key={q.task}><h3>{i + 1}. {q.task}</h3><Lines n={q.lines} /></div>)}</Paper>{l.sheetAnswers.some(Boolean) && <div style={{ marginTop: 18 }}><Paper><h1>Answers: {m.title}</h1><p>For the teacher.</p><hr /><ol>{l.sheetAnswers.map((a, i) => <li key={i}>{a || 'Open answer.'}</li>)}</ol></Paper></div>}</>
  if (k === 'offline')
    return <Paper><p>No Wi-Fi activity. Works in place of the main task, about 20 minutes</p><h1>{l.offline.title}</h1><hr /><p><b>Links to:</b> {m.title}. {l.goal}</p><p><b>You need:</b> {l.offline.need}</p><ol style={{ fontSize: '1.1rem', display: 'grid', gap: 10 }}>{l.offline.steps.map((s) => <li key={s}>{s}</li>)}</ol><h2>Finish with</h2><ul>{l.share.ask.map((s, i) => <li key={s}>{s}<br /><i>{l.share.listen[i]}</i></li>)}</ul></Paper>
  if (k === 'crib')
    return (
      <Paper cls="crib">
        <p>Lesson {m.n + 1}. The whole class on one page</p><h1>{m.title}</h1><p style={{ fontSize: '1.1rem' }}>{l.brief}</p><hr />
        <table style={{ minWidth: 0 }}><tbody>
          <tr><td><b>{SETTLE.min} min</b></td><td><b>Settle.</b> Everybody signed in, and the course page open. Go back over last week's quick check.</td></tr>
          {TIMES.map(([p, n, min]) => <tr key={p}><td style={{ whiteSpace: 'nowrap' }}><b>{min} min</b></td><td><b>{n}.</b> {p === 'reflect' ? 'One question, on their own.' : p === 'share' ? l.share.ask[0] : p === 'main' ? l.main.steps[0] : p === 'predict' ? openNext(id, p) || l.predict.see : openNext(id, p) || l.hook.do}</td></tr>)}
        </tbody></table>
        <h2>If they are stuck</h2><p>{LADDER[id].support[0]}</p>
        <h2>Most likely to go wrong</h2><p><b>{l.problems[0].what}.</b> {l.problems[0].fix}</p>
        <h2>They have it if they can</h2><p>{LADDER[id].core}</p>
        <p><b>Short of time?</b> {l.short}</p>
      </Paper>
    )
  if (k === 'kit')
    return <Paper><p>Optional. You don't need a kit for any part of this course</p><h1>Own a kit? {l.kit.title}</h1><hr /><p>Works with any classroom robot that has two motors, such as LEGO® Education SPIKE™ Prime. Use the building guide and app that came with your kit.</p><ol style={{ fontSize: '1.1rem', display: 'grid', gap: 10 }}>{l.kit.steps.map((s) => <li key={s}>{s}</li>)}</ol><h2>What we found</h2><Lines n={4} /><small>{LEGO_LINE} SPIKE is also a trademark of the LEGO Group.</small></Paper>
  return (
    <Paper>
      <p>Lesson {m.n + 1} of 12. {m.classes ? `${m.classes} classes` : 'One class'} of 40 minutes, with 30 minutes of teaching in each</p><h1>{m.title}</h1><p style={{ fontSize: '1.1rem' }}>{l.goal}</p><p><b>If you only read one thing:</b> {l.brief}</p><p><b>Groups:</b> {l.group}</p><hr />
      <table style={{ minWidth: 560 }}><thead><tr><th>Time</th><th>Say</th><th>Students do or see</th></tr></thead><tbody><tr><td><b>Settle</b><br />{SETTLE.min} min</td><td>{SETTLE.say}</td><td>Signed in, with the course page open.</td></tr>{TIMES.map(([p, n, min]) => <tr key={p}><td style={{ whiteSpace: 'nowrap' }}><b>{n}</b><br />{min} min</td><td>{l[p].say}{openNext(id, p) && <><br /><i>{openNext(id, p)}</i></>}</td><td>{p === 'hook' ? l.hook.do : p === 'predict' ? l.predict.see : p === 'main' ? <><p>{l.main.see}</p><ol>{l.main.steps.map((s) => <li key={s}>{s}</li>)}</ol></> : p === 'share' ? <ul>{l.share.ask.map((s) => <li key={s}>{s}</li>)}</ul> : 'One question, on their own.'}</td></tr>)}<tr><td><b>In hand</b><br />{SPARE.min} min</td><td>{SPARE.say}</td><td>The Finish page, with everything left to try.</td></tr></tbody></table>
      <h2>What good answers sound like</h2><ol>{l.share.listen.map((x) => <li key={x}>{x}</li>)}</ol><p><b>Short of time?</b> {l.short}</p>
      <h2>Help, and more</h2><p><b>If they are stuck:</b> {LADDER[id].support.join(' ')}</p><p><b>Everybody, by the end:</b> {LADDER[id].core}</p><p><b>If they are flying:</b> {LADDER[id].stretch.join(' ')}</p><p><b>For the {LADDER[id].link.subject} teacher:</b> {LADDER[id].link.line}. {LADDER[id].link.task}</p>
      <h2>If something goes wrong</h2><ul>{l.problems.map((p) => <li key={p.what}><b>{p.what}.</b> {p.fix}</li>)}</ul>
      <h2>Words</h2><p>{l.words.map(([w, d]) => `${w}: ${d}`).join(' ')}</p>
      <small>TY: {l.ty.join(', ')}. Junior Cycle Coding: {l.jc.join(', ')}.</small>
    </Paper>
  )
}
function Rubric() {
  const rows: [string, string, string, string, string][] = [
    ['Thinking in steps', 'Follows a given program', 'Changes a program to get a better result', 'Plans and writes a program for a new task', 'Writes a program that works in places not seen before'],
    ['Finding and fixing faults', 'Notices that something is wrong', 'Tries changes until it works', 'Uses the replay or data to find the cause', 'Changes one thing, proves it and explains why'],
    ['Working with others', 'Works beside others', 'Shares the device and listens', 'Explains ideas and gives useful feedback', 'Helps others improve without doing it for them'],
    ['Designing for people', 'Describes an idea', 'Names who it is for', 'Links the design to a real need and tests it', 'Changes the design because of what the test showed'],
  ]
  return <Paper><h1>Transition Year rubric</h1><p>Student: ______________________ Date: ______________</p><hr /><table style={{ minWidth: 560 }}><thead><tr><th>Strand</th><th>1. Starting</th><th>2. Developing</th><th>3. Confident</th><th>4. Going further</th></tr></thead><tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{i ? c : <b>{c}</b>}</td>)}</tr>)}</tbody></table><p>If your school awards Distinction, Merit and Achieved, levels 4, 3 and 2 are the closest match. Your school decides.</p><h2>Where to find evidence</h2><p>Lab results show thinking in steps. Closed cases show fault finding. The project page and presentation show teamwork and design. Reflections in the portfolio support all four.</p><h2>Comment</h2><Lines n={4} /></Paper>
}
function Letter() {
  const { cls } = useClass(), families = cls?.settings.families
  return (
    <Paper>
      <p>Date: ______________</p><h1>Coding and robotics in Transition Year</h1><hr />
      <p>Dear parent or guardian,</p>
      <p>This year your teenager will take a coding and robotics course with the Robotics & Coding Academy. Students program nine virtual robots in a web browser, from a small rover to a drone, a robot dog and a humanoid. They start with blocks and move on to Python, the language used in many workplaces and colleges.</p>
      <p>The course is planned in classes of 40 minutes, once a week. Nothing needs to be bought or installed. It works on a phone, tablet or laptop.</p>
      <h2>What they will have at the end</h2>
      <p>Students build a folder through the year: goals they set, programs they are proud of, a design for a real person and their own reflections. It is there to support the portfolio and interview many schools use to finish Transition Year. The school decides how it counts. There are no State marks for this course.</p>
      <h2>How to help</h2>
      <p>Ask to see something work, then ask what went wrong first. There is a question for every module at {location.host}/#family, and a robot you can drive yourself. Your teenager can also send you a page about their own work.{families && ' You will also get a slip with a family code. Choose Sign in, then Parent, to see the modules finished, rank and badges. You will not see reflections or programs.'}</p>
      <h2>What we store</h2>
      <p>A first name or nickname, the class, the student's progress, short written reflections and what they write in their TY folder. We do not ask for a surname, email address, date of birth, photo or location. There are no adverts and no open chat. Reflections and the folder are for the student and their teacher. I may quote a reflection in a report or at a parent-teacher meeting only where the student has agreed. Classmates can see a student's first name in the weekly league, class matches and the class cup, which I can turn off. They cannot send each other messages. Some classes design something for a real person. Students write that person's role, never their name.</p>
      <p>All class data is deleted by 30 September after the school year. You can ask the school for a copy, or ask for it to be deleted, at any time.</p>
      <p>The full privacy notice is at {location.host}/#privacy.</p>
      <p>If you have a question, please contact me at the school.</p>
      <p style={{ marginTop: 26 }}>______________________<br />Teacher</p>
    </Paper>
  )
}
function Principal() {
  return (
    <Paper>
      <h1>A one-page guide for principals</h1><hr />
      <h2>What it is</h2><p>Planned 40-minute classes in coding and robotics for Transition Year. Students program nine virtual robots in the browser, from a small rover to a drone, a factory arm and a humanoid, so the school buys no kits and installs no software. Choose six classes, twelve, or a full year with projects.</p>
      <h2>Who can teach it</h2><p>Any teacher, including cover. Allow about 15 minutes to read a plan before class. Each class has a full script, a timer, common problems with fixes and a tested answer to run on the board. There is also a no Wi-Fi activity for every class.</p>
      <h2>What students gain</h2><p>Coding in blocks and Python, fault finding, teamwork, and a design project for a real need. Work collects in a TY folder with goals, evidence and interview practice, ready to print or present. {LC_NOTE}</p>
      <h2>What it costs</h2><p>€12 per student for the school year. The least a school pays is €300 and the most is €1,250. Schools that book the Glow Group workshop get 25% off.</p>
      <h2>Data protection</h2><p>We hold a first name or nickname, class, progress and reflections. No student emails, photos or dates of birth. The school is the data controller and signs an agreement with us before students start. Data is deleted by 30 September.</p>
      <h2>What the school needs</h2><p>One device for every one or two students and ordinary Wi-Fi. The slowest device we design for is the Samsung Galaxy Tab A8.</p>
    </Paper>
  )
}
function Map() {
  return <Paper><h1>Curriculum map</h1><hr /><table style={{ minWidth: 560 }}><thead><tr><th>Lesson</th>{TY_DIMENSIONS.map((d) => <th key={d}>{d}</th>)}<th>Junior Cycle Coding</th></tr></thead><tbody>{LESSONS.map((l) => <tr key={l.id}><td><b>{moduleById(l.id)!.n + 1}. {moduleById(l.id)!.title}</b></td>{TY_DIMENSIONS.map((d) => <td key={d}>{l.ty.includes(d) ? 'Yes' : ''}</td>)}<td>{l.jc.map((j) => `${j} ${JC_CODING[j]}`).join('. ')}</td></tr>)}</tbody></table><small>{LC_NOTE} Outcome wording is shortened. See curriculumonline.ie for the official text.</small></Paper>
}

function ModuleDoc() {
  const row = (n: string, x: ReactNode) => <section key={n}><h2>{n}</h2>{x}</section>
  return (
    <Paper>
      <p>Transition Year module descriptor</p><h1>{D.title}</h1><p>{D.provider}</p><hr />
      {row('Time allocation', <p>{D.time}</p>)}{row('Rationale', <p>{D.rationale}</p>)}{row('Aim', <p>{D.aim}</p>)}
      {row('Key competencies of senior cycle', <table><tbody>{D.competencies.map(([a, b]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td></tr>)}</tbody></table>)}
      {row('Student dimensions', <table><tbody>{D.dimensions.map(([a, b]) => <tr key={a}><td><b>{a}</b></td><td><ul>{b.map((x) => <li key={x}>{x}</li>)}</ul></td></tr>)}</tbody></table>)}
      {row('Learning outcomes', <><p>Students should be able to:</p><ol>{D.outcomes.map((x) => <li key={x}>{x}</li>)}</ol></>)}
      {row('Teaching for student learning', <p>{D.teaching}</p>)}
      {row('Lesson sequence', <table><thead><tr><th>Lesson</th><th>Idea</th><th>By the end</th></tr></thead><tbody>{MODULES.map((m) => <tr key={m.id}><td><b>{m.n + 1}. {m.title}</b></td><td>{m.idea}</td><td>{lessonById(m.id)!.goal}</td></tr>)}</tbody></table>)}
      {row('Assessment', <ul>{D.assessment.map((x) => <li key={x}>{x}</li>)}</ul>)}
      {row('Features of quality', <table><tbody>{D.features.map(([a, b]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td></tr>)}</tbody></table>)}
      {row('Reporting', <p>{D.reporting}</p>)}{row('Evaluating the module', <p>{D.evaluating}</p>)}{row('Resources', <p>{D.resources}</p>)}
      <small>Written by Glow Group to help with planning. It is not an NCCA document. Check it against your own TY programme.</small>
    </Paper>
  )
}
