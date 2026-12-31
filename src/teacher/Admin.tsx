import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.ts'
import { cx, Seg } from '../ui/ui.tsx'

type T = { id: string; name: string; email: string | null; status: string; asked: string | null; role: string | null; schoolId: string | null; classes: number }
type Log = { at: number; who: string; what: string }
type Crash = { day: string; place: string; message: string; version: string; n: number }
type S = { id: string; name: string; seats: number; start: string; end: string; used: number; workshop: boolean; invited: string[] }
type Q = { id: string; school: string; contact: string; email: string; students: number; workshop: boolean; total: number; note: string; created: number }

/** For Glow Group only: approve teachers, record licences and answer invoice requests. */
export function Admin() {
  const [d, setD] = useState<{ address: string; teachers: T[]; schools: S[]; quotes: Q[]; mail: boolean; backup: number; activity: Log[]; crashes: Crash[] } | null>(null)
  const [tab, setTab] = useState<'teachers' | 'schools' | 'quotes' | 'service'>('teachers'), [find, setFind] = useState('')
  const [err, setErr] = useState('')
  const load = useCallback(() => { api<NonNullable<typeof d>>('/api/admin').then(setD, (e: Error) => setErr(e.message)) }, [])
  useEffect(load, [load])
  const act = (p: string, body: unknown, method = 'POST') => api(p, { method, body }).then(() => { setErr(''); load() }, (e: Error) => setErr(e.message))
  if (!d) return <div className="wrap mute">{err || 'Loading'}</div>
  const hit = (...x: (string | null)[]) => !find || x.some((y) => y?.toLowerCase().includes(find.toLowerCase()))
  const stale = !d.backup || Date.now() - d.backup > 3 * 36e5
  const waiting = d.teachers.filter((t) => t.status === 'pending' && t.asked)
  return (
    <div className="wrap">
      <div className="row spread" style={{ marginBottom: 18 }}><h1>Admin</h1><Seg label="Section" value={tab} onChange={setTab} options={[['teachers', `Teachers${waiting.length ? ` (${waiting.length} waiting)` : ''}`], ['schools', 'Schools'], ['quotes', `Invoice requests${d.quotes.length ? ` (${d.quotes.length})` : ''}`], ['service', 'Service']]} /></div>
      {err && <p className="note warn" role="alert">{err}</p>}
      {(tab === 'teachers' || tab === 'schools') && <label className="field" style={{ marginBottom: 14, maxWidth: 420 }}>Search<input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Name, email or school" /></label>}
      {tab === 'teachers' && <div className="stack">
        {!d.schools.length && <p className="why">Add a school first. A teacher is always approved into a school.</p>}
        {!d.teachers.length && <p className="mute">No teachers yet.</p>}
        {[...waiting, ...d.teachers.filter((t) => !waiting.includes(t))].filter((t) => hit(t.name, t.email, t.asked, d.schools.find((s) => s.id === t.schoolId)?.name ?? null)).map((t) => <TeacherRow key={t.id} t={t} others={d.teachers.filter((o) => o.id !== t.id && o.status === 'approved' && o.schoolId === t.schoolId)} schools={d.schools} act={act} />)}
        <p className="note">You are visiting from {d.address}. If that is not your own internet address, the limits on wrong class codes will not work properly. See the hosting guide.</p>
      </div>}
      {tab === 'schools' && <div className="stack">{d.schools.filter((s) => hit(s.name)).map((s) => <SchoolForm key={s.id} s={s} save={(b) => act(`/api/admin/schools/${s.id}`, b, 'PATCH')} invite={(emails) => act(`/api/admin/invites/${s.id}`, { emails }, 'PUT')} />)}<SchoolForm save={(b) => act('/api/admin/schools', b)} /></div>}
      {tab === 'service' && <div className="stack">
        <div className="card"><h2>Backups and email</h2><p>{d.backup ? `Last backup: ${new Date(d.backup).toLocaleString('en-IE')}.` : 'No backup has been made yet.'}{stale && <b> A backup is made every hour, so this needs a look.</b>}</p><p>{d.mail ? 'Email alerts are on.' : 'Email alerts are off, so nothing tells you when a teacher asks for access. The hosting guide says how to turn them on.'}</p></div>
        <div className="card"><h2>Pages that stopped working</h2>{d.crashes.length ? <div className="scroll"><table><thead><tr><th>Day</th><th>Page</th><th>What it said</th><th className="num">Times</th></tr></thead><tbody>{d.crashes.map((c, i) => <tr key={i}><td>{c.day}</td><td>{c.place || 'Front page'}</td><td>{c.message}</td><td className="num mono">{c.n}</td></tr>)}</tbody></table></div> : <p className="mute">None reported.</p>}<small>No names or accounts are in these reports.</small></div>
        <div className="card"><h2>What staff have done</h2>{d.activity.length ? <div className="scroll"><table><tbody>{d.activity.map((a, i) => <tr key={i}><td style={{ whiteSpace: 'nowrap' }}>{new Date(a.at).toLocaleString('en-IE')}</td><td>{a.who}</td><td>{a.what}</td></tr>)}</tbody></table></div> : <p className="mute">Nothing yet.</p>}</div>
      </div>}
      {tab === 'quotes' && <div className="stack">{!d.quotes.length && <p className="mute">No requests yet.</p>}{d.quotes.map((q) => <div key={q.id} className="card"><div className="row spread"><h2>{q.school}</h2><b className="mono">€{q.total.toFixed(2)}</b></div><p>{q.students} students{q.workshop ? ', with workshop' : ''}. {q.contact}, <a href={`mailto:${q.email}`}>{q.email}</a>. {new Date(q.created).toLocaleDateString('en-IE')}</p>{q.note && <p className="mute">{q.note}</p>}<button className="btn sm" style={{ justifySelf: 'start' }} onClick={() => void act(`/api/admin/quotes/${q.id}`, {}, 'DELETE')}>Dealt with, remove</button></div>)}</div>}
    </div>
  )
}
function TeacherRow({ t, others, schools, act }: { t: T; others: T[]; schools: S[]; act: (p: string, b: unknown, m?: string) => void }) {
  const [school, setSchool] = useState(t.schoolId ?? ''), [sure, setSure] = useState(false), [to, setTo] = useState('')
  return (
    <div className="card">
      <div className="row spread"><h2>{t.name}</h2><span className={cx('pill', t.status === 'approved' && 'good', t.status === 'pending' && 'amber')}>{t.status === 'approved' ? 'Approved' : t.status === 'denied' ? 'Not approved' : t.asked ? 'Waiting' : 'Has not asked yet'}</span></div>
      <p>{t.email}{t.asked && <>. Says: {t.role} at {t.asked}</>}</p>
      <div className="row"><select aria-label={`School for ${t.name}`} style={{ width: 'auto' }} value={school} onChange={(e) => setSchool(e.target.value)}><option value="">Choose a school</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <button className="btn sm main" disabled={!school} onClick={() => act(`/api/admin/teachers/${t.id}`, { status: 'approved', schoolId: school })}>{t.status === 'approved' ? 'Save' : 'Approve'}</button>
        {t.status !== 'denied' && <button className="btn sm" onClick={() => act(`/api/admin/teachers/${t.id}`, { status: 'denied' })}>{t.status === 'approved' ? 'Remove access' : 'Turn down'}</button>}
        {!sure && <button className="btn sm" onClick={() => setSure(true)}>Delete account</button>}</div>
      {sure && <div className="row"><p><b>This deletes the account{t.classes && !to ? `, ${t.classes} class${t.classes === 1 ? '' : 'es'} and all their students' work` : ''}.</b>{to && ' The classes and all the work in them go to the colleague you picked.'} It cannot be undone.</p>{t.classes > 0 && others.length > 0 && <select aria-label="What happens to the classes" style={{ width: 'auto' }} value={to} onChange={(e) => setTo(e.target.value)}><option value="">Delete the classes too</option>{others.map((o) => <option key={o.id} value={o.id}>Give the classes to {o.name}</option>)}</select>}<button className="btn sm" onClick={() => setSure(false)}>Keep it</button><button className="btn sm danger" onClick={() => act(`/api/admin/teachers/${t.id}${to ? `?to=${to}` : ''}`, {}, 'DELETE')}>Delete for good</button></div>}
    </div>
  )
}
function SchoolForm({ s, save, invite }: { s?: S; save: (b: unknown) => Promise<void>; invite?: (emails: string) => Promise<void> }) {
  const [mail, setMail] = useState(s?.invited.join('\n') ?? '')
  useEffect(() => setMail(s?.invited.join('\n') ?? ''), [s?.invited.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const y = new Date().getMonth() >= 6 ? new Date().getFullYear() : new Date().getFullYear() - 1
  const blank = { name: '', seats: 30, start: `${y}-09-01`, end: `${y + 1}-08-31`, workshop: false }
  const [f, setF] = useState(s ?? blank)
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); void save(f).then(() => { if (!s) setF(blank) }) }}>
      <h2>{s ? s.name : 'Add a school'}</h2>{s && <p className="mute">{s.used} of {s.seats} places used</p>}
      <div className="cards"><label className="field">School<input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label><label className="field">Places<input required type="number" min={1} max={2000} value={f.seats} onChange={(e) => setF({ ...f, seats: +e.target.value })} /></label><label className="field">From<input required type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label><label className="field">To<input required type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></label></div>
      <button className="btn sm main" style={{ justifySelf: 'start' }}>{s ? 'Save' : 'Add school'}</button>
      {invite && <details><summary>Teachers you are expecting{s!.invited.length ? ` (${s!.invited.length})` : ''}</summary><div className="stack"><label className="field">Their school email addresses, one on each line<textarea rows={4} value={mail} onChange={(e) => setMail(e.target.value)} /><small>They go straight in the first time they sign in with this address. Anyone else at the school waits for you to approve them. An address is removed once it has been used.</small></label><button type="button" className="btn sm" style={{ justifySelf: 'start' }} onClick={() => void invite(mail)}>Save the list</button></div></details>}
    </form>
  )
}
