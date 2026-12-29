import { useState, type FormEvent } from 'react'
import { calendarFile, DAYS, iso, pastSummer, planDates, sayDate, type Slot } from '../../content/calendar.ts'
import { lessonById } from '../../content/lessons.ts'
import { MODULES } from '../../content/modules.ts'
import { teacher, useBackend, type ClassSettings } from '../api/client.ts'
import { addStudents, createClass, deleteClass, setActiveClass, updateClass } from '../api/sync.ts'
import { go } from '../nav.ts'
import { toast } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { CopyButton, cx, Seg, Switch } from '../ui/ui.tsx'
import { demoClass, useClass } from './data.ts'

// Making a class and running it. The plan gives every lesson a real date, missing out the school holidays.

const today = () => iso(new Date())
const namesIn = (t: string) => t.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean)
/** Which lessons go on which dates. The dates past the twelfth lesson are not needed. */
export const planFor = (s: Pick<ClassSettings, 'start' | 'days'>) => planDates(s.start, s.days, MODULES.length)

function Timetable({ start, days, set }: { start: string; days: number[]; set: (p: { start?: string; days?: number[] }) => void }) {
  return (
    <>
      <label className="field">First lesson<input type="date" value={start} onChange={(e) => set({ start: e.target.value })} /></label>
      <div className="field" role="group" aria-label="Lesson days">Lesson days<div className="days">{DAYS.map((d, i) => { const on = days.includes(i + 1); return <button type="button" key={d} aria-pressed={on} title={d} onClick={() => set({ days: on ? days.filter((x) => x !== i + 1) : [...days, i + 1].sort() })}>{d.slice(0, 3)}</button> })}</div></div>
    </>
  )
}
function PlanList({ slots, open }: { slots: Slot[]; open?: number }) {
  if (!slots.length) return <p className="mute">Choose a first lesson and at least one day to see the dates.</p>
  return (
    <>
      <ol className="dated">{MODULES.map((m, i) => slots[i] && <li key={m.id} className={cx(open === i && 'now')}>{slots[i].after && <em>After {slots[i].after}</em>}<span className="mono">{sayDate(slots[i].date)}</span><b>{m.title}</b></li>)}</ol>
      {pastSummer(slots) && <p className="note warn">This runs past the end of May. Start sooner or add a second day.</p>}
      <p className="note">Dates miss out the Department of Education's standard holidays. Check them against your own school calendar.</p>
    </>
  )
}
function saveCalendar(name: string, slots: Slot[]) {
  const text = calendarFile(name, slots.map((s, i) => ({ date: s.date, title: `${i + 1}. ${MODULES[i].title}`, note: `${lessonById(MODULES[i].id)!.goal} ${location.origin}/#teacher-lesson-${MODULES[i].id}` })), new Date().toISOString().replace(/[-:]|\.\d+/g, ''))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
  a.download = `${name.replace(/[^\w -]/g, '') || 'class'}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function NewClass() {
  const { demo, cls } = useClass()
  const [name, setName] = useState(''), [start, setStart] = useState(today()), [days, setDays] = useState<number[]>([]), [names, setNames] = useState(''), [families, setFamilies] = useState(false)
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const slots = planFor({ start, days }), list = namesIn(names), last = slots.at(-1)
  const make = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setErr('Give the class a name first')
    const settings = { start: days.length ? start : '', days, families }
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
          <li className="card"><h2>Timetable</h2><Timetable start={start} days={days} set={(p) => { if (p.start !== undefined) setStart(p.start); if (p.days) setDays(p.days) }} /></li>
          <li className="card"><h2>Students</h2><p className="mute">Leave this empty and students add themselves with the class code. Or paste first names here and print a login card for each one, so nobody loses their work.</p><label className="field">First names, one on each line<textarea rows={5} value={names} onChange={(e) => setNames(e.target.value)} placeholder={'Aoife K\nAoife M\nBen'} /><small>{list.length ? `${list.length} name${list.length === 1 ? '' : 's'}. ` : ''}First names only. Add one letter if two are the same.</small></label></li>
          <li className="card"><h2>Families</h2><Switch on={families} onChange={setFamilies} label="Let parents follow along" line="Each student gets a family code. A parent sees modules finished, rank and badges. They never see reflections, code or other students. Tell students before you switch it on." /></li>
          <li className="make-go">{err && <p className="note warn" role="alert">{err}</p>}<button className="btn main" disabled={busy}>{busy ? 'Making it' : 'Make the class'}<Icon id="next" size={18} /></button></li>
        </ol>
        <aside className="card plan-side"><p className="kick mono">Your plan</p><h2>{name.trim() || 'New class'}</h2>{last && <p>Twelve lessons, finishing {sayDate(last.date, true)}.</p>}<PlanList slots={slots} /></aside>
      </form>
    </div>
  )
}

export function Setup() {
  const { cls, pupils, demo, reload } = useClass()
  const classes = useBackend((b) => b.classes), t = useBackend(teacher)
  const [err, setErr] = useState(''), [del, setDel] = useState(false), [names, setNames] = useState(''), [said, setSaid] = useState('')
  if (!cls) return <NewClass />
  const s = cls.settings, list = pupils ?? [], never = list.filter((x) => !x.lastSeen).length, slots = planFor(s)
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
            <p className="mute">Students type this and their first name. Send them the link, or put the poster on the board.</p>
            <div className="row"><a className="btn main" href="#teacher-print-poster">Join poster</a>{!demo && <CopyButton text={`${location.origin}/#join-${cls.code}`}>Copy the link</CopyButton>}</div>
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
          </div>
          <div className="card">
            <h2>How the class works</h2>
            <Seg label="Pace" value={s.pace} onChange={(pace) => set({ pace })} options={[['together', 'Together'], ['own', 'At their own pace']]} />
            <p className="mute">{s.pace === 'together' ? 'Everyone works up to the lesson you have opened. Starting a lesson opens it.' : 'Every module is open. Students use hints and read-aloud to work by themselves, inside your class.'}</p>
            {s.pace === 'together' && <label className="field">Open up to<select value={s.open} onChange={(e) => set({ open: +e.target.value })}>{MODULES.map((m) => <option key={m.id} value={m.n}>{m.n + 1}. {m.title}</option>)}</select></label>}
            <Switch on={s.league} onChange={(league) => set({ league })} label="Robot League" line="A weekly mission with a class-only board" />
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="row spread"><h2>Term plan</h2>{slots.length > 0 && <button className="btn sm" onClick={() => saveCalendar(cls.name, slots)}><Icon id="flag" size={16} />Add to my calendar</button>}</div>
            <div className="plan-pick"><Timetable start={s.start} days={s.days} set={(p) => set(p)} /></div>
            <PlanList slots={slots} open={s.pace === 'together' ? s.open : undefined} />
          </div>
          {!demo && <div className="card"><h2>Data</h2><p className="mute">Everything in this class is deleted on {new Date(cls.retainUntil).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}. You can delete it sooner.</p>{del ? <div className="row"><button className="btn warn" onClick={() => void deleteClass(cls.id).then(() => setDel(false), (e: Error) => setErr(e.message))}>Delete {cls.name} and all its work</button><button className="btn" onClick={() => setDel(false)}>Keep it</button></div> : <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setDel(true)}>Delete this class</button>}</div>}
          {t?.school && <p className="note">School: {t.school}</p>}
        </div>
      </div>
    </div>
  )
}
