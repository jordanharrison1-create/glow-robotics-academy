import { LADDER } from '../../content/ladder.ts'
import { InquiryGuide } from '../student/Inquiry.tsx'
import { lazy, useState, type ReactNode } from 'react'
import { moduleDone } from '../../content/game.ts'
import { iso, sayDate } from '../../content/calendar.ts'
import { courseFor, dateOf, nextOn } from '../../content/course.ts'
import { LESSONS, lessonById, SETTLE, SPARE, TIMES } from '../../content/lessons.ts'
import { findLevel } from '../../content/find.ts'
import { MODULES, moduleById } from '../../content/modules.ts'
import { JC_CODING, LC_NOTE } from '../../content/curriculum.ts'
import { api, teacher, useBackend } from '../api/client.ts'
import { refreshMe, updateClass } from '../api/sync.ts'
import { go } from '../nav.ts'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, Bar } from '../ui/ui.tsx'
import { FilmSlot } from '../ui/unit.tsx'
import { Answer, Player } from './Player.tsx'
import { SignIn } from '../pages/SignIn.tsx'
import { ClassPage, StudentPage } from './ClassPage.tsx'
import { FixCard, Groups, starter } from './Quick.tsx'
import { NewClass, Setup } from './Setup.tsx'
import { currentModule, demoOn, isLive, part, stuckOn, suggest, useClass, useDemo } from './data.ts'
const Print = lazy(() => import('./Print.tsx').then((m) => ({ default: m.Print })))
const Replay = lazy(() => import('./Replay.tsx').then((m) => ({ default: m.Replay })))
const InterviewSheet = lazy(() => import('./Report.tsx').then((m) => ({ default: m.InterviewSheet })))
const Pack = lazy(() => import('./Report.tsx').then((m) => ({ default: m.Pack })))
const Report = lazy(() => import('./Report.tsx').then((m) => ({ default: m.Report })))
const StudentFolder = lazy(() => import('./Report.tsx').then((m) => ({ default: m.StudentFolder })))
const Year = lazy(() => import('./Year.tsx').then((m) => ({ default: m.Year })))
const Training = lazy(() => import('./Training.tsx').then((m) => ({ default: m.Training })))
const Extras = lazy(() => import('./Extra.tsx').then((m) => ({ default: m.Extras })))
const ExtraGuide = lazy(() => import('./Extra.tsx').then((m) => ({ default: m.ExtraGuide })))
const Cup = lazy(() => import('./Extra.tsx').then((m) => ({ default: m.Cup })))
const NightBoard = lazy(() => import('./Night.tsx').then((m) => ({ default: m.NightBoard })))
const CrewDesk = lazy(() => import('./Crews.tsx').then((m) => ({ default: m.CrewDesk })))
const CrewBoard = lazy(() => import('./Crews.tsx').then((m) => ({ default: m.CrewBoard })))
const Admin = lazy(() => import('./Admin.tsx').then((m) => ({ default: m.Admin })))

export function Teacher({ at }: { at: string }) {
  const b = useBackend((x) => x)
  const t = teacher(b)
  const demo = useDemo()
  if (b.status === 'checking') return <div className="wrap mute" style={{ minHeight: '60dvh' }}>Loading</div>
  if (b.me?.user?.kind === 'student') return <Box title="This page is for teachers"><p>You are signed in as a student on this device. A teacher needs to use another device, or sign you out in Settings first.</p><a className="btn main" href="#home">Back to missions</a></Box>
  if (!t && !demo) return <SignIn as="teacher" />
  if (t && t.status !== 'approved') return <Pending status={t.status} />
  const view = at.replace(/^teacher-?/, '')
  const [, kind, id = ''] = /^([a-z]+)-?(.*)$/.exec(view) ?? []
  const banner = demo && b.status !== 'demo' ? <p className="demo no-print">Demo. The class shown here is made up. <button style={{ textDecoration: 'underline', fontWeight: 700 }} onClick={() => { demoOn.set(false); go('teacher') }}>Leave the demo</button></p> : null
  return <>{banner}{pick()}</>
  function pick(): ReactNode {
    if (kind === 'lesson' && lessonById(id)) return <LessonPage id={id} />
    if (kind === 'lessons') return <Lessons />
    if (kind === 'play' && lessonById(id)) return <Player id={id} />
    if (kind === 'answer' && findLevel(id)) return <Answer id={id} />
    if (kind === 'class') return <ClassPage />
    if (kind === 'student') return <StudentPage id={id} />
    if (kind === 'inquiry') return <InquiryGuide />
    if (kind === 'extras') return <Extras />
    if (kind === 'extra') return <ExtraGuide key={id} id={id} />
    if (kind === 'cup') return <Cup />
    if (kind === 'crews') return id === 'show' ? <CrewBoard /> : <CrewDesk />
    if (kind === 'night') return <NightBoard />
    if (kind === 'groups') return <Groups key={id} id={id} />
    if (kind === 'replay') return <Replay id={id} />
    if (kind === 'report') return <Report id={id} />
    if (kind === 'folder') return <StudentFolder id={id} />
    if (kind === 'interview') return <InterviewSheet id={id} />
    if (kind === 'pack') return <Pack what={id} />
    if (kind === 'year') return <Year />
    if (kind === 'training') return <Training />
    if (kind === 'setup') return id === 'new' ? <NewClass /> : <Setup />
    if (kind === 'print') return <Print what={id} />
    if (kind === 'admin' && t?.admin) return <Admin />
    return <Today />
  }
}
export function Box({ title, children }: { title: string; children: ReactNode }) {
  return <div className="wrap narrow intro" style={{ minHeight: '64dvh' }}><h1>{title}</h1>{children}</div>
}
function Pending({ status }: { status: string }) {
  const me = useBackend(teacher)!
  const [school, setSchool] = useState(me.school ?? ''), [role, setRole] = useState(''), [sent, setSent] = useState(!!me.school), [err, setErr] = useState('')
  if (status === 'denied') return <Box title="We couldn't approve this account"><p>If you think that is a mistake, reply to the email you had from Glow Group.</p></Box>
  if (sent) return <Box title="Thanks. We're checking"><p>We approve each teacher by hand, so students stay safe. You can look around with a sample class while you wait.</p><div className="row"><button className="btn main" onClick={() => void refreshMe(true)}>Check again</button><a className="btn" href="#teacher-lessons" onClick={() => demoOn.set(true)}>See the lessons</a></div></Box>
  return (
    <Box title={`Hello, ${me.name.split(' ')[0]}`}>
      <p>Tell us where you teach. We check each request by hand before opening an account.</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); api('/api/access', { body: { school, role } }).then(() => { setSent(true); return refreshMe(false) }, (x: Error) => setErr(x.message)) }}>
        <label className="field">School<input required maxLength={80} value={school} onChange={(e) => setSchool(e.target.value)} /></label>
        <label className="field">Your role<input required maxLength={60} value={role} onChange={(e) => setRole(e.target.value)} placeholder="TY coordinator" /></label>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn main">Ask for access</button>
      </form>
    </Box>
  )
}

function Today() {
  const { cls, pupils, err, demo } = useClass()
  const admin = useBackend(teacher)?.admin
  const list = pupils ?? []
  const m = currentModule(list, cls)
  const l = LESSONS[m.n], due = cls && dateOf(cls.settings, m.id), plan = cls ? courseFor(cls.settings) : [], nextUp = cls && nextOn(plan, iso(new Date()))
  const stuck = list.map((s) => ({ s, on: stuckOn(s.p)[0] })).filter((x) => x.on)
  const done = list.filter((s) => moduleDone(s.p, m.id))
  const tips = suggest(list, m), first = starter(list, MODULES[m.n - 1])
  const start = async () => {
    if (cls && !demo && cls.settings.pace === 'together' && cls.settings.open < m.n) await updateClass(cls.id, { settings: { open: m.n } }).catch(() => null)
    go(`teacher-play-${m.id}`)
  }
  return (
    <div className="wrap">
      <div className="row spread" style={{ marginBottom: 16 }}><h1>{cls ? cls.name : 'Welcome'}</h1><div className="row">{admin && <a className="btn sm" href="#teacher-admin">Admin</a>}<a className="btn sm" href="#teacher-setup"><Icon id="users" size={18} />{cls ? 'Class set-up' : 'Make a class'}</a></div></div>
      {err && <p className="note warn">{err}</p>}
      {nextUp && nextUp.m !== m.id && <div className="card row spread next-up"><span><small className="mono">Next on your plan, {sayDate(nextUp.slot!.date, true)}</small><b>{nextUp.title}</b><span className="mute">{nextUp.line}</span></span><span className="row">{(nextUp.more ?? [['Open the plan', nextUp.href] as [string, string]]).map(([t, h]) => <a key={h} className="btn sm" href={`#${h}`}>{t}</a>)}</span></div>}
      <div className="two">
        <div className={`shot big wide c-${toneOf(m.n)}`}>
          <img src={asset(`art/${m.id}.webp`)} alt="" />
          <i className="corners" aria-hidden="true" /><div className="in"><p className="kick mono"><b>{String(m.n + 1).padStart(2, '0')}</b><i>/</i>{due ? `Lesson ${m.n + 1}, ${sayDate(due, true)}` : `Lesson ${m.n + 1} of 12`}</p><h2>{m.title}</h2><p>{l.goal}</p><div className="row" style={{ marginTop: 12 }}><button className="btn main" onClick={() => void start()}><Icon id="play" size={18} />Start lesson</button><a className="btn" href={`#teacher-lesson-${m.id}`}>Read the plan</a></div></div>
        </div>
        <div className="card">
          {!cls ? <><h2>Start with a class</h2><p className="mute">Give it a name and you get a code. Students type the code and their first name. That's all they need.</p><a className="btn main" href="#teacher-setup-new">Make a class</a></>
            : !pupils ? <p className="mute">Loading</p>
            : !list.length ? <><h2>No students yet</h2><p className="mute">Put the join poster on the board. Names appear here as students join.</p><p className="mono" style={{ fontSize: '1.7rem', fontWeight: 700 }}>{cls.code}</p><a className="btn main" href="#teacher-print-poster">Open the join poster</a></>
            : <><div className="row spread"><h2>Right now</h2><span className="mono mute">{list.filter(isLive).length} of {list.length} active in the last 10 minutes</span></div>
              <div><b>{done.length} finished {m.title}</b><div style={{ marginTop: 8 }}><Bar part={done.length / list.length} label="Students finished" /></div></div>
              <h3>May need you</h3>
              {stuck.length ? <ul className="plain">{stuck.slice(0, 5).map(({ s, on }) => <li key={s.id}><a href={`#teacher-student-${s.id}`}>{s.name}</a><span className="mute">{on.title}, {on.n} tries</span></li>)}</ul> : <p className="mute">Nobody looks stuck.</p>}</>}
        </div>
      </div>
      {first && <section className="sec"><h2>Start with this</h2><div className="two even"><FixCard m={first.m} n={`Before ${m.title}`} /><div className="card"><h3>Why</h3><p><b className="mono big-n">{first.r.n - first.r.right}</b> of {first.r.n} missed the quick check in {first.m.title}. Most of them think this: <b>{first.w.think.toLowerCase()}</b>.</p>{first.r.fixed > 0 && <p className="mute">{first.r.fixed} got it on a second go.</p>}<div className="row"><a className="btn main" href={`#teacher-groups-${first.m.id}`}><Icon id="users" size={18} />Groups for this class</a></div></div></div></section>}
      {tips.length > 0 && <section className="sec"><h2>Worth doing next</h2><div className="cards">{tips.map((t) => <div key={t.text} className="card"><p>{t.text}</p><a className="btn sm" style={{ justifySelf: 'start' }} href={t.href}>{t.link}</a></div>)}</div></section>}
      <section className="sec quick">
        {([['extras', 'users', 'More classes', 'The Inquiry, the AI lesson, a hearing, a real client, the class cup and ten more'], ['year', 'folder', 'End of the year', 'Folders, interview sheets, reports and a helper for your school\'s credits'], ['crews', 'flag', 'Crews and matches', 'Share the class into crews, see the League and who is playing whom'], ['replay', 'play', 'Class replay', 'Run every student\'s answer at the same time and talk about the differences'], ['training', 'bolt', 'New to this?', 'Ten minutes, hands on. Enough to teach lesson one'], ['print-module', 'print', 'TY module descriptor', 'Ready for your TY plan, with outcomes and features of quality']] as const).map(([h, ic, n, t], i) => <a key={h} data-rise href={`#teacher-${h}`} className={`c-${toneOf(i)}`}><Icon id={ic} size={26} /><b>{n}</b><span>{t}</span></a>)}
        <a data-rise href="#studio" className="c-blue"><Icon id="wrench" size={26} /><b>Mission Studio</b><span>Build a challenge of your own and set it for the class</span></a>
      </section>
      <section className="sec"><div className="sec-head"><h2>From us to you</h2></div><FilmSlot id="teachers" wide /></section>
      <section className="sec"><h2>All lessons</h2><LessonList pupils={list} /></section>
    </div>
  )
}
function LessonList({ pupils }: { pupils: { p: Parameters<typeof part>[0] }[] }) {
  return <div className="mods">{MODULES.map((m) => <a key={m.id} className={`mod c-${toneOf(m.n)}`} href={`#teacher-lesson-${m.id}`}><img src={asset(`art/s/${m.id}.webp`)} alt="" width={84} height={76} loading="lazy" /><span><b>{m.n + 1}. {m.title}</b><small>{m.idea}</small></span><span className="mono mute">{pupils.length ? `${pupils.filter((s) => part(s.p, m) === 1).length}/${pupils.length}` : ''}</span></a>)}</div>
}
function Lessons() {
  const { pupils } = useClass()
  return <div className="wrap"><h1>Lessons</h1><p className="mute" style={{ margin: '8px 0 20px', maxWidth: '62ch' }}>Each one is 30 minutes of teaching inside a 40-minute class. Allow about 15 minutes to read it and try it as a student first. No coding knowledge needed.</p><LessonList pupils={pupils ?? []} /></div>
}

function Ladder({ id }: { id: string }) {
  const r = LADDER[id]
  return <div className="rungs"><div><b>If they are stuck</b><ul>{r.support.map((x) => <li key={x}>{x}</li>)}</ul></div><div className="now"><b>Everybody, by the end</b><p>{r.core}</p></div><div><b>If they are flying</b><ul>{r.stretch.map((x) => <li key={x}>{x}</li>)}</ul></div><div><b>For the {r.link.subject} teacher</b><p>{r.link.line}. {r.link.task}</p></div><p className="row"><a className="btn sm" href={`#handbook-${id}`}><Icon id="book" size={16} />One-page explanation</a></p></div>
}
function LessonPage({ id }: { id: string }) {
  const m = moduleById(id)!, l = lessonById(id)!
  return (
    <div className="wrap">
      <div className={`hero-tile c-${toneOf(m.n)}`}><img src={asset(`art/${m.id}.webp`)} alt="" /><div><p className="kick mono"><b>{String(m.n + 1).padStart(2, '0')}</b><i>/</i>{m.classes ? `${m.classes} classes` : 'One class'}. {m.idea}</p><h1>{m.title}</h1><p>{l.goal}</p><div className="row"><a className="btn main" href={`#teacher-play-${id}`}><Icon id="play" size={18} />Start lesson</a><a className="btn" href={`#${id}-1`}>Try it as a student</a></div></div></div>
      <div className="two even sec brief-row"><div className="card tone c-lime"><h2>If you only read one thing</h2><p>{l.brief}</p></div><div className="card"><h2>Short of time?</h2><p>{l.short}</p></div></div>
      <div className="two sec">
        <div className="stack"><div className="card">
          <h2>The 40 minutes</h2><p><b>Groups:</b> {l.group}</p>
          <ul className="plan-line"><li><b className="mono">{SETTLE.min} min</b><span><b>Settle</b><br />{SETTLE.say}</span></li>{TIMES.map(([k, n, min]) => <li key={k}><b className="mono">{min} min</b><span><b>{n}</b><br />“{l[k].say}”</span></li>)}<li><b className="mono">{SPARE.min} min</b><span><b>In hand</b><br />{SPARE.say}</span></li></ul>
        </div>
        <div className="card"><h2>Help, and more</h2><Ladder id={id} /></div></div>
        <div className="stack">
          <div className="card"><h3>Three words to know</h3><dl className="words">{l.words.map(([w, d]) => <div key={w}><dt>{w}</dt><dd>{d}</dd></div>)}</dl></div>
          <div className="card"><h3>If something goes wrong</h3>{l.problems.map((p) => <details key={p.what}><summary>{p.what}</summary><p className="mute">{p.fix}</p></details>)}</div>
          <div className="card"><h3>Discussion questions, with good answers</h3>{l.share.ask.map((q, n) => <details key={q}><summary>{q}</summary><p className="mute">{l.share.listen[n]}</p></details>)}</div>
          {l.answers.length > 0 && <div className="card"><h3>Answers</h3><div className="row">{l.answers.map((a) => <a key={a} className="btn sm" href={`#teacher-answer-${a}`}><Icon id="play" size={14} />{findLevel(a)!.title}</a>)}</div></div>}
          <div className="card"><h3>Printables</h3><div className="row">{[['sheet', 'Worksheet'], ['offline', 'No Wi-Fi activity'], ['kit', 'Own a kit?'], ['plan', 'Lesson plan']].map(([k, n]) => <a key={k} className="btn sm" href={`#teacher-print-${k}-${id}`}>{n}</a>)}</div></div>
          <div className="card"><h3>Curriculum links</h3><p><b>TY student dimensions:</b> {l.ty.join(', ')}</p><p><b>Junior Cycle Coding:</b> {l.jc.map((j) => `${j} ${JC_CODING[j].toLowerCase()}`).join('; ')}</p><p><b>Leads towards Leaving Cert Computer Science:</b> {l.lc}</p><small>{LC_NOTE}</small></div>
        </div>
      </div>
    </div>
  )
}
