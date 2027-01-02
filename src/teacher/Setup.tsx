import { useEffect, useState, type FormEvent } from 'react'
import { calendarFile, DAYS, iso, pastSummer, sayDate } from '../../content/calendar.ts'
import { courseFor, COURSES, spareFor, type Course, type Dated } from '../../content/course.ts'
import { MODULES } from '../../content/modules.ts'
import { teacher, useBackend, type ClassSettings } from '../api/client.ts'
import { addStudents, createClass, deleteClass, helpers, newClassCode, newFamilyCodes, setActiveClass, shareClass, unshareClass, updateClass, type Helper } from '../api/sync.ts'
import { go } from '../nav.ts'
import { toast } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { CopyButton, cx, Seg, Switch } from '../ui/ui.tsx'
import { demoClass, useClass } from './data.ts'

// Making a class and running it. The plan gives every lesson a real date, missing out the school holidays.

const today = () => iso(new Date())
const namesIn = (t: string) => t.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean)

function Timetable({ start, days, set }: { start: string; days: number[]; set: (p: { start?: string; days?: number[] }) => void }) {
  return (
    <>
      <label className="field">First lesson<input type="date" value={start} onChange={(e) => set({ start: e.target.value })} /></label>
      <div className="field" role="group" aria-label="Lesson days">Lesson days<div className="days">{DAYS.map((d, i) => { const on = days.includes(i + 1); return <button type="button" key={d} aria-pressed={on} title={d} onClick={() => set({ days: on ? days.filter((x) => x !== i + 1) : [...days, i + 1].sort() })}>{d.slice(0, 3)}</button> })}</div></div>
    </>
  )
}
function CoursePick({ course, double, set }: { course: Course; double: boolean; set: (p: { course?: Course; double?: boolean }) => void }) {
  return <><div className="course-pick" role="radiogroup" aria-label="Length of the course">{COURSES.map((c) => <button type="button" key={c.id} role="radio" aria-checked={course === c.id} onClick={() => set({ course: c.id })}><b>{c.name}</b><small>{c.line}</small></button>)}</div><Switch on={double} onChange={(v) => set({ double: v })} label="Double classes" line="Plans about 70 minutes of teaching, with a break and one longer piece of making" /></>
}
function PlanList({ plan, open, course }: { plan: Dated[]; open?: number; course: Course }) {
  const dated = plan.some((x) => x.slot), spare = spareFor(course)
  return (
    <>
      {!dated && <p className="mute">Choose a first lesson and at least one day to see the dates.</p>}
      <ol className="dated">{plan.map((x) => <li key={x.key} className={cx(open !== undefined && x.m === MODULES[open]?.id && 'now')}>{x.slot?.after && <em>After {x.slot.after}</em>}<span className="mono">{x.slot ? sayDate(x.slot.date) : x.n + 1}</span><a href={`#${x.href}`}>{x.title}</a></li>)}</ol>
      {spare.length > 0 && <p className="note">For home, or for students who want more: {spare.map((m) => m.title).join(', ')}.</p>}
      {pastSummer(plan.flatMap((x) => x.slot ?? [])) && <p className="note warn">This runs past the end of May. Start sooner or add a second day.</p>}
      {dated && <p className="note">Dates miss out the Department of Education's standard holidays. Check them against your own school calendar.</p>}
    </>
  )
}
function saveCalendar(name: string, plan: Dated[]) {
  const text = calendarFile(name, plan.flatMap((x) => (x.slot ? [{ date: x.slot.date, title: `${x.n + 1}. ${x.title}`, note: `${x.line}. ${location.origin}/#${x.href}` }] : [])), new Date().toISOString().replace(/[-:]|\.\d+/g, ''))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
  a.download = `${name.replace(/[^\w -]/g, '') || 'class'}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function NewClass() {
  const { demo, cls } = useClass()
  const [name, setName] = useState(''), [start, setStart] = useState(today()), [days, setDays] = useState<number[]>([]), [names, setNames] = useState(''), [families, setFamilies] = useState(false), [cards, setCards] = useState(true)
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [course, setCourse] = useState<Course>('twelve'), [double, setDouble] = useState(false), [workshop, setWorkshop] = useState(false)
  const plan = courseFor({ start, days, course }), list = namesIn(names), last = plan.at(-1)?.slot
  const make = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setErr('Give the class a name first')
    const settings = { start: days.length ? start : '', days, families, course, double, workshop, join: list.length && cards ? 'cards' as const : 'open' as const }
    if (demo) { demoClass.set({ ...demoClass.get(), name: name.trim(), settings: { ...demoClass.get().settings, ...settings } }); toast('Sample class updated', 'The made-up students stay in it'); return go('teacher-setup') }
    setBusy(true); setErr('')
    try {
      const c = await createClass(name, settings)
      if (list.length) {
        const r = await addStudents(c.id, list).catch((x: Error) => ({ added: [], skipped: [{ name: 'The student list', why: x.message }] }))
        toast(`${r.added.length} student${r.added.length === 1 ? '' : 's'} added`, r.skipped.length ? `Left out: ${r.skipped.map((s) => `${s.name}, ${s.why}`).join('; ')}` : 'Print their login cards next')
      }
      go('teacher-setup')
    } catch (x) { setErr((x as Error).message) }
    setBusy(false)
  }
  return (
    <div className="wrap">
      {cls && <a className="btn ghost sm" href="#teacher-setup"><Icon id="back" size={16} />Class set-up</a>}
      <h1 style={{ margin: '6px 0 4px' }}>Make a class</h1><p className="lead" style={{ marginBottom: 22 }}>Only the name is needed. You can fill in or change the rest later.</p>
      <form className="two new-class" onSubmit={make} noValidate>
        <ol className="make">
          <li className="card"><h2>Name</h2><label className="field">Class name<input maxLength={40} value={name} onChange={(e) => { setName(e.target.value); setErr('') }} placeholder="TY Tuesday" /></label></li>
          <li className="card"><h2>Timetable</h2><CoursePick course={course} double={double} set={(p) => { if (p.course) setCourse(p.course); if (p.double !== undefined) setDouble(p.double) }} /><Timetable start={start} days={days} set={(p) => { if (p.start !== undefined) setStart(p.start); if (p.days) setDays(p.days) }} /><Switch on={workshop} onChange={setWorkshop} label="They had the Glow Group workshop" line="Adds a short step that links what they built with real robots to the ones here" /></li>
          <li className="card"><h2>Students</h2><p className="mute">Leave this empty and students add themselves with the class code. Or paste first names here and print a login card for each one, so nobody loses their work.</p><label className="field">First names, one on each line<textarea rows={5} value={names} onChange={(e) => setNames(e.target.value)} placeholder={'Aoife K\nAoife M\nBen'} /><small>{list.length ? `${list.length} name${list.length === 1 ? '' : 's'}. ` : ''}First names only. Add one letter if two are the same.</small></label>{list.length > 0 && <Switch on={cards} onChange={setCards} label="Login cards only" line="Each student signs in with the code on their own card, so nobody can take a classmate's name. Turn this off to let them type their names." />}</li>
          <li className="card"><h2>Families</h2><Switch on={families} onChange={setFamilies} label="Let parents follow along" line="Each student gets a family code. A parent sees modules finished, rank and badges. They never see reflections, code or other students. Tell students before you switch it on." /></li>
          <li className="make-go">{err && <p className="note warn" role="alert">{err}</p>}<button className="btn main" disabled={busy}>{busy ? 'Making it' : 'Make the class'}<Icon id="next" size={18} /></button></li>
        </ol>
        <aside className="card plan-side"><p className="kick mono">Your plan</p><h2>{name.trim() || 'New class'}</h2>{last && <p>{plan.length} classes, finishing {sayDate(last.date, true)}.</p>}<PlanList plan={plan} course={course} /></aside>
      </form>
    </div>
  )
}

export function Setup() {
  const { cls, pupils, demo, reload } = useClass()
  const classes = useBackend((b) => b.classes), t = useBackend(teacher)
  const [err, setErr] = useState(''), [del, setDel] = useState(false), [names, setNames] = useState(''), [said, setSaid] = useState('')
  if (!cls) return <NewClass />
  const s = cls.settings, list = pupils ?? [], never = list.filter((x) => !x.lastSeen).length, plan = courseFor(s)
  const set = (p: Partial<ClassSettings>) => { if (demo) return demoClass.set({ ...cls, settings: { ...s, ...p } }); void updateClass(cls.id, { settings: p }).then(() => setErr(''), (e: Error) => setErr(e.message)) }
  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (demo) { setNames(''); return setSaid('This is the sample class, so nobody was added.') }
    try { const r = await addStudents(cls.id, namesIn(names)); setNames(''); setErr(''); setSaid(`${r.added.length} added.${r.skipped.length ? ` Left out: ${r.skipped.map((x) => `${x.name}, ${x.why}`).join('; ')}.` : ''}`); reload() } catch (x) { setErr((x as Error).message) }
  }
  return (
    <div className="wrap">
      <div className="row spread" style={{ marginBottom: 18 }}><h1>Class set-up</h1><div className="row">{!demo && classes.length > 1 && <select aria-label="Class" value={cls.id} onChange={(e) => setActiveClass(e.target.value)} style={{ width: 'auto' }}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}<a className="btn sm" href="#teacher-setup-new"><Icon id="users" size={16} />New class</a></div></div>
      {err && <p className="note warn" role="alert">{err}</p>}
      <div className="two even">
        <div className="stack">
          <div className="card join-card">
            <h2>{cls.name}</h2><p className="big-code">{cls.code}</p>
            <p className="mute">{s.join === 'open' ? 'Students type this and their first name. Send them the link, or put the poster on the board.' : s.join === 'cards' ? 'Students type this and the code on their login card.' : 'Nobody new can join. Students who have joined before still get in with their comeback code.'}</p>
            <div className="field">Who can join<Seg label="Who can join" value={s.join} onChange={(join) => set({ join })} options={[['open', 'Anyone with the code'], ['cards', 'Login cards only'], ['closed', 'Nobody new']]} /></div>
            <p className="mute">{s.join === 'open' ? 'Close joining once everyone is in. Until then, anyone who has the code can take a name on your list that has not been used yet.' : 'School Google and Microsoft accounts work too, unless joining is closed.'}</p>
            <div className="row"><a className="btn main" href="#teacher-print-poster">Join poster</a>{!demo && <CopyButton text={`${location.origin}/#join-${cls.code}`}>Copy the link</CopyButton>}{!demo && <button className="btn ghost sm" onClick={() => void newClassCode(cls.id).then((c) => toast(`New code: ${c}`, 'The old one lets nobody new in. Printed login cards still work'), (e: Error) => setErr(e.message))}>Change the code</button>}</div>
          </div>
          <div className="card">
            <div className="row spread"><h2>Students</h2><span className="mono mute">{list.length}{never > 0 && `, ${never} not signed in yet`}</span></div>
            <form className="stack" onSubmit={(e) => void add(e)}><label className="field">Add first names, one on each line<textarea rows={3} value={names} onChange={(e) => { setNames(e.target.value); setSaid('') }} placeholder={'Aoife K\nBen'} /></label><button className="btn" style={{ justifySelf: 'start' }} disabled={!namesIn(names).length}>Add {namesIn(names).length || ''} to the class</button></form>
            {said && <p className="note" role="status">{said}</p>}
            {list.length > 0 && <a className="act" href="#teacher-print-cards"><Icon id="print" /><span><b>Print login cards</b><small>One each, with a QR code that signs them in on any device</small></span><Icon id="next" size={18} /></a>}
          </div>
          <div className="card">
            <h2>Families</h2>
            <Switch on={s.families} onChange={(families) => set({ families })} label="Let parents follow along" line="They see modules finished, rank and badges. Never reflections, code, tries or other students. Tell students before you switch it on." />
            {s.families && list.length > 0 && <a className="act" href="#teacher-print-families"><Icon id="print" /><span><b>Print family slips</b><small>One each, with the student's family code</small></span><Icon id="next" size={18} /></a>}
            {s.families && list.length > 0 && !demo && <button className="btn sm ghost" style={{ justifySelf: 'start' }} onClick={() => void newFamilyCodes(cls.id).then(() => { toast('Every family code is new', 'The old ones have stopped working'); reload() }, (e: Error) => setErr(e.message))}>Stop all family codes and make new ones</button>}
          </div>
          <div className="card">
            <h2>How the class works</h2>
            <Seg label="Pace" value={s.pace} onChange={(pace) => set({ pace })} options={[['together', 'Together'], ['own', 'At their own pace']]} />
            <p className="mute">{s.pace === 'together' ? 'Everyone works up to the lesson you have opened. Starting a lesson opens it.' : 'Every module is open. Students use hints and read-aloud to work by themselves, inside your class.'}</p>
            {s.pace === 'together' && <label className="field">Open up to<select value={s.open} onChange={(e) => set({ open: +e.target.value })}>{MODULES.map((m) => <option key={m.id} value={m.n}>{m.n + 1}. {m.title}</option>)}</select></label>}
            <Switch on={s.shared} onChange={(shared) => set({ shared })} label="Students share devices" line="Signs each student out after class unless they say the device is their own" />
            <Switch on={s.workshop} onChange={(workshop) => set({ workshop })} label="They had the Glow Group workshop" line="Adds a short step that links what they built with real robots to the ones here" />
            <Switch on={s.league} onChange={(league) => set({ league })} label="Robot League" line="A weekly mission with a class-only board. Students choose whether their run goes up." />
            <div className="field">Class matches<Seg label="Class matches" value={s.matches} onChange={(matches) => set({ matches })} options={[['on', 'Any time'], ['lesson', 'In lessons'], ['off', 'Off']]} /><small>{s.matches === 'off' ? 'Nobody can challenge anybody.' : s.matches === 'lesson' ? 'Students can play while you are running a lesson.' : 'Students challenge each other and answer in their own time. There are no messages.'}</small></div>
            {s.matches !== 'off' && <Switch on={s.matchAll} onChange={(matchAll) => set({ matchAll })} label="Open every kind of match" line="Otherwise each module a student finishes opens a new one" />}
            <Switch on={s.crews} onChange={(crews) => set({ crews })} label="Crews" line="Groups of three or four who share a score. New crews every four weeks." />
            {(s.crews || s.matches !== 'off') && <a className="act" href="#teacher-crews"><Icon id="users" /><span><b>Crews and matches</b><small>Who is with whom, this week's League and recent matches</small></span><Icon id="next" size={18} /></a>}
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="row spread"><h2>Term plan</h2>{plan[0].slot && <button className="btn sm" onClick={() => saveCalendar(cls.name, plan)}><Icon id="flag" size={16} />Add to my calendar</button>}</div>
            <CoursePick course={s.course} double={s.double} set={(p) => set(p)} />
            <div className="plan-pick"><Timetable start={s.start} days={s.days} set={(p) => set(p)} /></div>
            <PlanList plan={plan} course={s.course} open={s.pace === 'together' ? s.open : undefined} />
          </div>
          {!demo && <Helpers id={cls.id} own={cls.own !== false} onGone={() => void updateClass(cls.id, {})} />}
          {!demo && cls.own !== false && <div className="card"><h2>Data</h2><p className="mute">Everything in this class is deleted on {new Date(cls.retainUntil).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}. You can delete it sooner.</p>{del ? <div className="row"><button className="btn warn" onClick={() => void deleteClass(cls.id).then(() => setDel(false), (e: Error) => setErr(e.message))}>Delete {cls.name} and all its work</button><button className="btn" onClick={() => setDel(false)}>Keep it</button></div> : <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setDel(true)}>Delete this class</button>}</div>}
          {t?.school && <p className="note">School: {t.school}</p>}
        </div>
      </div>
    </div>
  )
}

/** Sharing a class with a substitute or a second teacher, and passing it on for good. */
function Helpers({ id, own, onGone }: { id: string; own: boolean; onGone: () => void }) {
  const [list, setList] = useState<Helper[]>([]), [email, setEmail] = useState(''), [err, setErr] = useState(''), [sure, setSure] = useState(false)
  useEffect(() => { let on = true; helpers(id).then((l) => on && setList(l), () => null); return () => { on = false } }, [id])
  const go2 = (give: boolean) => void shareClass(id, email.trim(), give).then((r) => { setErr(''); setEmail(''); setSure(false); if (give) { toast('Class passed on', 'You can still open it until they take you off'); onGone() } else setList(r.teachers ?? []) }, (e: Error) => setErr(e.message))
  if (!own) return <div className="card"><h2>Shared with you</h2><p className="mute">A colleague owns this class. You can teach it and see the students' work, but only they can delete it or pass it on.</p></div>
  return (
    <div className="card"><h2>Teachers</h2><p className="mute">Share the class with a substitute or a second teacher at your school. They see everything you see.</p>
      {list.length > 0 && <ul className="plain">{list.map((t) => <li key={t.id} className="row spread"><span>{t.name}<small style={{ display: 'block' }}>{t.email}</small></span><button className="btn sm" onClick={() => void unshareClass(id, t.id).then(setList, (e: Error) => setErr(e.message))}>Remove</button></li>)}</ul>}
      <form className="stack" onSubmit={(e) => { e.preventDefault(); go2(false) }}><label className="field">Their school email<input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setSure(false) }} maxLength={120} /></label>{err && <p className="note warn" role="alert">{err}</p>}
        <div className="row"><button className="btn" disabled={!email.includes('@')}>Share</button>{sure ? <button type="button" className="btn warn" onClick={() => go2(true)}>Yes, make it their class</button> : <button type="button" className="btn ghost" disabled={!email.includes('@')} onClick={() => setSure(true)}>Pass the class on</button>}</div></form>
    </div>
  )
}
