import { useState } from 'react'
import { moments, parts, partsDone } from '../../content/folder.ts'
import { findLevel } from '../../content/find.ts'
import { CHECK, checkKey, growth } from '../../content/check.ts'
import { MODULES, stageKey, STAGE_NAME } from '../../content/modules.ts'
import { modulesDone, rankOf } from '../../content/game.ts'
import { teacher, useBackend } from '../api/client.ts'
import { createClass, deleteClass, exportUrl, nudgeStudent, removeStudent, renameStudent, setActiveClass, updateClass } from '../api/sync.ts'
import { go } from '../nav.ts'
import { toast } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, CopyButton, cx, Seg, Sheet, Stars, Switch } from '../ui/ui.tsx'
import { CodeSheet } from './Replay.tsx'
import { ago, caseCount, demoClass, part, recallGaps, slips, starCount, stuckOn, useClass, xpOf, type Pupil } from './data.ts'

/** One lesson opened up: a column for every step, so you can see where each student is. */
function StepGrid({ list, at, set }: { list: Pupil[]; at: number; set: (n: number | null) => void }) {
  const m = MODULES[at]
  const [code, setCode] = useState<{ s: Pupil; id: string } | null>(null)
  const keys = m.stages.map((_, i) => stageKey(m, i))
  const on = list.map((s) => keys.findIndex((k) => !s.p.done[k])), started = list.filter((s) => keys.some((k) => s.p.done[k])).length, done = on.filter((x) => x < 0).length
  const wait = keys.map((_, i) => list.filter((s, k) => on[k] === i && (i > 0 || part(s.p, m) > 0)).length), most = wait.indexOf(Math.max(...wait))
  return (
    <div className="card">
      {code && <CodeSheet s={code.s} id={code.id} onClose={() => setCode(null)} />}
      <div className="row spread"><div className="row"><button className="btn sm" onClick={() => set(null)}><Icon id="back" size={16} />All lessons</button><h2>{m.n + 1}. {m.title}</h2></div><div className="row"><button className="ib" disabled={!at} aria-label="Lesson before" onClick={() => set(at - 1)}><Icon id="back" /></button><button className="ib" disabled={at === MODULES.length - 1} aria-label="Lesson after" onClick={() => set(at + 1)}><Icon id="next" /></button></div></div>
      <p className="mute">{!started ? 'Nobody has started this lesson.' : `${done} of ${list.length} finished.${Math.max(...wait) > 1 ? ` The biggest group still working is on step ${most + 1}, ${stageName(m.stages[most])}.` : ''} A star count or a number of tries opens the student's code.`}</p>
      <div className="scroll"><table className="heat steps-heat"><thead><tr><th>Student</th>{m.stages.map((s, i) => <th key={i}><small>{i + 1}</small>{stageName(s)}</th>)}</tr></thead><tbody>
        {list.map((s, k) => <tr key={s.id}><td><a href={`#teacher-student-${s.id}`}>{s.name}</a></td>{m.stages.map((g, i) => {
          const d = s.p.done[keys[i]], id = g.k === 'level' ? g.id : '', tries = id ? s.p.tries[id] ?? 0 : 0, here = on[k] === i && part(s.p, m) > 0, bad = !d && tries >= 4
          const inner = d ? (id && d.stars ? <>{d.stars}<Icon id="star" size={13} fill /></> : <Icon id="check" size={15} />) : tries ? `${tries} tr${tries === 1 ? 'y' : 'ies'}` : here ? 'Here' : ''
          const say = `${s.name}, ${stageName(g)}: ${d ? (id && d.stars ? `${d.stars} stars` : 'done') : tries ? `not passed, ${tries} tries` : here ? 'working on this' : 'not started'}`
          const c = cx('cell', d ? 'full' : (here || tries > 0) && 'part', bad && 'stuck')
          return <td key={i}>{id && (s.p.best[id] || s.p.last[id]) ? <button className={c} aria-label={`${say}. See the code`} onClick={() => setCode({ s, id })}>{inner}</button> : <span className={c}><span aria-hidden="true">{inner}</span><span className="sr">{say}</span></span>}</td>
        })}</tr>)}
      </tbody></table></div>
    </div>
  )
}
const stageName = (s: (typeof MODULES)[number]['stages'][number]) => (s.k === 'level' ? s.role : STAGE_NAME[s.k])

export function ClassPage() {
  const { cls, pupils, err, demo } = useClass()
  const classes = useBackend((b) => b.classes)
  const [open, setOpen] = useState<number | null>(null)
  if (!cls) return <None />
  const list = pupils ?? []
  const common = slips(list).slice(0, 6)
  return (
    <div className="wrap">
      <div className="row spread" style={{ marginBottom: 16 }}>
        <h1>{cls.name}</h1>
        <div className="row">{!demo && classes.length > 1 && <select aria-label="Class" value={cls.id} onChange={(e) => setActiveClass(e.target.value)} style={{ width: 'auto' }}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}<span className="pill mono">{cls.code}</span><a className="btn sm main" href="#teacher-replay"><Icon id="play" size={16} />Class replay</a><a className="btn sm" href="#teacher-setup">Set-up</a></div>
      </div>
      {err && <p className="note warn">{err}</p>}
      {!pupils ? <p className="mute">Loading</p> : !list.length ? <div className="card"><h2>No data yet</h2><p className="mute">Nobody has joined this class. Results show here once students start work.</p><a className="btn main" style={{ justifySelf: 'start' }} href="#teacher-print-poster">Open the join poster</a></div> : (
        <>
          {open !== null ? <StepGrid list={list} at={open} set={setOpen} /> : <div className="card">
            <div className="row spread"><div><h2>Progress</h2><p className="note">Choose a lesson number to see every step in it.</p></div><span className="note row"><i className="cell full" style={{ width: 18, height: 18, margin: 0 }} />Finished <i className="cell part" style={{ width: 18, height: 18, margin: 0 }} />Started <i className="cell stuck" style={{ width: 18, height: 18, margin: 0 }} />Stuck</span></div>
            <div className="scroll"><table className="heat"><thead><tr><th>Student</th>{MODULES.map((m) => <th key={m.id} title={m.title}><button className="lesson-n" onClick={() => setOpen(m.n)}>{m.n + 1}<span className="sr">. {m.title}, see every step</span></button></th>)}</tr></thead><tbody>
              {list.map((s) => { const st = stuckOn(s.p); return <tr key={s.id}><td><a href={`#teacher-student-${s.id}`}>{s.name}</a></td>{MODULES.map((m) => { const n = part(s.p, m), stuck = st.some((x) => findLevel(x.id)?.module === m.n); return <td key={m.id}><span className={cx('cell', n === 1 ? 'full' : n > 0 && 'part', stuck && 'stuck')}>{n === 1 ? <Icon id="check" size={15} /> : n > 0 ? `${Math.round(n * 100)}%` : ''}<span className="sr">{n === 1 ? 'finished' : n > 0 ? '' : 'not started'}{stuck ? ', stuck' : ''}</span></span></td> })}</tr> })}
            </tbody></table></div>
          </div>}
          <Growth list={list} demo={demo} />
          <Gaps list={list} />
          <div className="two even sec">
            <div className="card"><h2>Common slips</h2>{common.length ? <ul className="plain">{common.map((c) => <li key={c.level + c.what}><span>{c.what}<small style={{ display: 'block' }}>{c.title}</small></span><span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><b className="mono">{c.n}</b><a className="btn sm" href={`#teacher-answer-${c.level}`}>Answer</a></span></li>)}</ul> : <p className="mute">No failed runs so far. That is unusual, and fine.</p>}</div>
            <div className="card"><div className="row spread"><h2>Everyone</h2><button className="btn sm" onClick={() => csv(cls.name, list)}>Download as a spreadsheet</button></div><div className="scroll"><table><thead><tr><th>Name</th><th className="num">XP</th><th className="num">Stars</th><th className="num">Tries</th><th className="num">Hints</th><th>Last seen</th></tr></thead><tbody>{list.map((s) => <tr key={s.id}><td><a href={`#teacher-student-${s.id}`}>{s.name}</a></td><td className="num mono">{xpOf(s.p)}</td><td className="num mono">{starCount(s.p)}</td><td className="num mono">{Object.values(s.p.tries).reduce((a, b) => a + b, 0)}</td><td className="num mono">{Object.values(s.p.hints).reduce((a, b) => a + b, 0)}</td><td className="mute">{ago(s.lastSeen)}</td></tr>)}</tbody></table></div></div>
          </div>
        </>
      )}
    </div>
  )
}
/** What the class could do in week one against what it can do now. */
function Growth({ list, demo }: { list: Pupil[]; demo: boolean }) {
  const [later, setLater] = useState(false)
  const g = growth(list.map((s, i) => (demo && later ? laterOn(s.p, i) : s.p)))
  if (!g.began) return <section className="sec"><div className="growth c-blue"><div><h2>Before and after</h2><p>Ask the class to do the ten questions at the top of their Course list before lesson one. They repeat them at the end with new questions, and the difference shows here.</p></div></div></section>
  const few = g.both > 0 && g.both < 4
  return (
    <section className="sec"><div className="growth c-blue">
      <div className="growth-top">
        <div><h2>Before and after</h2><p>{g.both ? `${g.both} student${g.both === 1 ? '' : 's'} finished both checks.` : `${g.began} of ${list.length} have done the first check. The second opens after ten modules.`}{few && ' With fewer than four, treat this as a rough guide.'}</p></div>
        <div className="then-now"><div><small>Week one</small><b>{g.start.toFixed(1)}</b></div>{g.end !== null && <><Icon id="next" size={30} /><div className="is-now"><small>Now</small><b>{g.end.toFixed(1)}</b></div></>}<span>average, out of ten</span></div>
      </div>
      <ul className="growth-bars">{g.skills.map(({ s, start, end }) => <li key={s.id}><span>{s.name}</span><i role="img" aria-label={`${Math.round(start * 100)}% at the start${end === null ? '' : `, ${Math.round(end * 100)}% now`}`}>{end !== null && <b className="now" style={{ width: `${end * 100}%` }} />}<b style={{ width: `${start * 100}%` }} /></i><span className="mono" aria-hidden="true">{end !== null ? `${Math.round(start * 100)} to ${Math.round(end * 100)}%` : `${Math.round(start * 100)}%`}</span></li>)}</ul>
      {demo && <button className="btn sm" aria-pressed={later} onClick={() => setLater(!later)}>{later ? 'Back to week six' : 'See an example from the last week'}</button>}
    </div></section>
  )
}
/** Sample class only: made-up answers to the second check, so a teacher can see what the finished page looks like. */
const laterOn = (p: Pupil['p'], i: number): Pupil['p'] => ({ ...p, quiz: { ...p.quiz, ...Object.fromEntries(CHECK.map((s, k) => [checkKey('end', s.id), { ok: (i * 37 + k * 61 + i * k * 13) % 100 < [92, 85, 90, 78, 62, 94, 74, 68, 57, 72][k], t: 0 }])) } })
function Gaps({ list }: { list: Pupil[] }) {
  const g = recallGaps(list).filter((x) => x.right / x.n < 0.7).slice(0, 3)
  if (!g.length) return null
  return <section className="sec"><div className="sec-head"><h2>Worth going over again</h2><span className="note">From the warm-up questions</span></div><div className="cards">{g.map(({ q, n, right }) => <div key={q.id} className="card"><p><b className="mono big-n">{Math.round((right / n) * 100)}%</b> got this right first time</p><h3>{q.q}</h3>{q.code && <pre className="py mini">{q.code}</pre>}<details><summary>What to say</summary><p className="mute">{q.options[q.answer]}. {q.why}</p></details></div>)}</div></section>
}
const None = () => <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Make a class first</h1><p>It takes about a minute. Give it a name and you get a code for your students.</p><a className="btn main" href="#teacher-setup">Make a class</a></div>

/** A plain CSV for the school's own records. Built on this device. */
export function saveCsv(name: string, rows: (string | number)[][]) {
  const safe = (v: string | number) => { const t = String(v); return `"${(/^[=+@-]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"` }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff', rows.map((r) => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv' }))
  a.download = `${name.replace(/[^\w -]/g, '') || 'class'}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const csv = (name: string, list: Pupil[]) => saveCsv(name, [['Name', 'Modules finished', 'XP', 'Stars', 'Cases closed', 'Reflections', ...MODULES.map((m) => `${m.n + 1}. ${m.title}`)], ...list.map((s) => [s.name, modulesDone(s.p), xpOf(s.p), starCount(s.p), caseCount(s.p), Object.keys(s.p.reflect).length, ...MODULES.map((m) => `${Math.round(part(s.p, m) * 100)}%`)])])

export function StudentPage({ id }: { id: string }) {
  const { cls, pupils, demo, reload } = useClass()
  const s = pupils?.find((x) => x.id === id)
  const [ask, setAsk] = useState<'delete' | 'rename' | 'nudge' | null>(null)
  if (!pupils) return <div className="wrap mute">Loading</div>
  if (!s || !cls) return <div className="wrap narrow intro"><h1>Student not found</h1><a className="btn" href="#teacher-class">Back to the class</a></div>
  const st = stuckOn(s.p), r = rankOf(xpOf(s.p))
  return (
    <div className="wrap">
      <a className="btn ghost sm" href="#teacher-class"><Icon id="back" size={16} />Class</a>
      <div className={`hero-tile who c-${toneOf(modulesDone(s.p))}`}><img src={asset('art/unit/rover.webp')} alt="" /><div><p className="eyebrow">{r.name}. Last seen: {ago(s.lastSeen).toLowerCase()}</p><h1>{s.name}</h1><div className="facts">{([[modulesDone(s.p), 'of 12 modules'], [starCount(s.p), 'stars'], [caseCount(s.p), 'faults traced']] as const).map(([n, t]) => <span key={t}><b>{n}</b>{t}</span>)}</div><div className="row"><button className="btn main" onClick={() => setAsk('nudge')}>Send a message</button><a className="btn" href={`#teacher-report-${s.id}`}><Icon id="print" size={18} />Report</a><button className="btn" onClick={() => setAsk('rename')}>Rename</button></div></div></div>
      <div className="two even">
        <div className="card"><h2>Challenges</h2>{st.length > 0 && <p className="why">Stuck on <b>{st[0].title}</b> after {st[0].n} tries and {st[0].hints} hint{st[0].hints === 1 ? '' : 's'}. <a href={`#teacher-answer-${st[0].id}`}>See the answer</a></p>}
          <Results s={s} /></div>
        <div className="stack">
          <div className="card"><h2>TY folder</h2><p>{partsDone(s.p)} of {parts(s.p).length} parts ready.{moments(s.p).length > 0 && ` Key moments: ${moments(s.p).map((m) => m.e.title).join(', ')}.`}</p><div className="row"><a className="btn sm" href={`#teacher-folder-${s.id}`}>Read the folder</a><a className="btn sm" href={`#teacher-interview-${s.id}`}>Interview sheet</a></div></div>
          <div className="card"><h2>Reflections</h2>{MODULES.filter((m) => s.p.reflect[m.id]).map((m) => <div key={m.id}><h3>{m.title}</h3><p style={{ whiteSpace: 'pre-wrap' }}>{s.p.reflect[m.id].text}</p></div>)}{!Object.keys(s.p.reflect).length && <p className="mute">None yet.</p>}</div>
          {s.p.plan && <div className="card"><h2>Project</h2><p><b>For:</b> {s.p.plan.user}</p><p><b>Need:</b> {s.p.plan.need}</p><p><b>Test:</b> {s.p.plan.test}</p></div>}
          <div className="card"><h2>Account</h2><p>Comeback code: <b className="mono">{s.comeback}</b></p><small>Give this to {s.name} if they change device.</small><div className="row">{demo ? <p className="mute">Export and delete work with a real class.</p> : <><a className="btn sm" href={exportUrl(cls.id, s.id)}>Download all data</a><button className="btn sm warn" onClick={() => setAsk('delete')}>Delete student</button></>}</div></div>
        </div>
      </div>
      {ask && <Ask kind={ask} s={s} demo={demo} onClose={(ch) => { setAsk(null); if (ch) reload() }} classId={cls.id} />}
    </div>
  )
}
function Results({ s }: { s: Pupil }) {
  const [open, setOpen] = useState<string | null>(null)
  const rows = Object.entries(s.p.tries).filter(([id]) => findLevel(id)).sort((a, b) => findLevel(a[0])!.module - findLevel(b[0])!.module)
  if (!rows.length) return <p className="mute">No runs yet.</p>
  return <>{open && <CodeSheet s={s} id={open} onClose={() => setOpen(null)} />}<div className="scroll"><table><thead><tr><th>Challenge</th><th>Stars</th><th className="num">Tries</th><th className="num">Hints</th></tr></thead><tbody>{rows.map(([id, n]) => <tr key={id}><td>{s.p.best[id] || s.p.last[id] ? <button className="link" onClick={() => setOpen(id)}>{findLevel(id)!.title}</button> : findLevel(id)!.title}</td><td>{s.p.done[`l:${id}`] ? <Stars n={s.p.done[`l:${id}`].stars ?? 1} size={15} /> : <span className="mute">Not yet</span>}</td><td className="num mono">{n}</td><td className="num mono">{s.p.hints[id] ?? 0}</td></tr>)}</tbody></table></div></>
}
function Ask({ kind, s, classId, demo, onClose }: { kind: 'delete' | 'rename' | 'nudge'; s: Pupil; classId: string; demo: boolean; onClose: (changed: boolean) => void }) {
  const [v, setV] = useState(kind === 'rename' ? s.name : ''), [err, setErr] = useState('')
  const go2 = async () => {
    if (demo) { toast('This is the demo', 'Nothing was sent.'); return onClose(false) }
    try {
      if (kind === 'delete') { await removeStudent(classId, s.id); go('teacher-class') } else if (kind === 'rename') await renameStudent(classId, s.id, v); else { await nudgeStudent(classId, s.id, v); toast('Sent', `${s.name} will see it on the missions page.`) }
      onClose(true)
    } catch (e) { setErr((e as Error).message) }
  }
  if (kind === 'delete') return <Sheet title={`Delete ${s.name}?`} onClose={() => onClose(false)}><p>This deletes their progress, reflections and league runs from our server now. It can't be undone.</p>{err && <p className="note warn">{err}</p>}<div className="row"><button className="btn warn" onClick={() => void go2()}>Delete for good</button><button className="btn" onClick={() => onClose(false)}>Keep</button></div></Sheet>
  return (
    <Sheet title={kind === 'rename' ? 'Rename student' : `Message to ${s.name}`} onClose={() => onClose(false)}>
      <form onSubmit={(e) => { e.preventDefault(); void go2() }}>
        {kind === 'nudge' && <div className="picks">{['Good progress. Try the stretch task next.', 'Have a look at the second hint.', 'Come and show me your run.'].map((x) => <button type="button" key={x} onClick={() => setV(x)}>{x}</button>)}</div>}
        <label className="field">{kind === 'rename' ? 'First name or nickname' : 'Message'}<input required value={v} maxLength={kind === 'rename' ? 20 : 200} onChange={(e) => setV(e.target.value)} /></label>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn main">{kind === 'rename' ? 'Save' : 'Send'}</button>
      </form>
    </Sheet>
  )
}

export function Setup() {
  const { cls, demo } = useClass()
  const classes = useBackend((b) => b.classes)
  const t = useBackend(teacher)
  const [name, setName] = useState(''), [err, setErr] = useState(''), [del, setDel] = useState(false)
  const set = (p: Partial<NonNullable<typeof cls>['settings']>) => { if (!cls) return; if (demo) return demoClass.set({ ...cls, settings: { ...cls.settings, ...p } }); void updateClass(cls.id, { settings: p }).catch((e: Error) => setErr(e.message)) }
  const link = cls ? `${location.origin}/#join-${cls.code}` : ''
  return (
    <div className="wrap">
      <h1 style={{ marginBottom: 18 }}>Class set-up</h1>
      {err && <p className="note warn" role="alert">{err}</p>}
      <div className="two even">
        {cls && (
          <div className="stack">
            <div className="card join-card">
              <div className="row spread"><h2>{cls.name}</h2>{!demo && classes.length > 1 && <select aria-label="Class" value={cls.id} onChange={(e) => setActiveClass(e.target.value)} style={{ width: 'auto' }}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</div>
              <p className="big-code">{cls.code}</p>
              <p className="mute">Students type this and their first name. Send them the link, or put the poster on the board.</p>
              <div className="row"><a className="btn main" href="#teacher-print-poster">Join poster</a>{!demo && <CopyButton text={link}>Copy the link</CopyButton>}</div>
            </div>
            <div className="card">
              <h2>How the class works</h2>
              <Seg label="Pace" value={cls.settings.pace} onChange={(pace) => set({ pace })} options={[['together', 'Together'], ['own', 'At their own pace']]} />
              <p className="mute">{cls.settings.pace === 'together' ? 'Everyone works up to the lesson you have opened. Starting a lesson opens it.' : 'Every module is open. Students use hints and read-aloud to work by themselves, inside your class.'}</p>
              {cls.settings.pace === 'together' && <label className="field">Open up to<select value={cls.settings.open} onChange={(e) => set({ open: +e.target.value })}>{MODULES.map((m) => <option key={m.id} value={m.n}>{m.n + 1}. {m.title}</option>)}</select></label>}
              <Switch on={cls.settings.league} onChange={(league) => set({ league })} label="Robot League" line="A weekly mission with a class-only board" />
            </div>
          </div>
        )}
        <div className="stack">
          {demo ? <div className="card"><h2>This is the demo</h2><p className="mute">With a teacher account you can make as many classes as your licence covers.</p></div> : (
            <form className="card" onSubmit={(e) => { e.preventDefault(); createClass(name).then(() => { setName(''); setErr('') }, (x: Error) => setErr(x.message)) }}><h2>{cls ? 'Another class' : 'Make a class'}</h2><label className="field">Name<input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="TY Tuesday" /></label><button className={cx('btn', !cls && 'main')}>Make the class</button></form>
          )}
          {cls && !demo && <div className="card"><h2>Data</h2><p className="mute">Everything in this class is deleted on {new Date(cls.retainUntil).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}. You can delete it sooner.</p>{del ? <div className="row"><button className="btn warn" onClick={() => void deleteClass(cls.id).then(() => setDel(false), (e: Error) => setErr(e.message))}>Delete {cls.name} and all its work</button><button className="btn" onClick={() => setDel(false)}>Keep it</button></div> : <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setDel(true)}>Delete this class</button>}</div>}
          {t?.school && <p className="note">School: {t.school}</p>}
        </div>
      </div>
    </div>
  )
}
