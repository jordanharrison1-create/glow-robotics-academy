import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.ts'
import { cx, Seg } from '../ui/ui.tsx'

type T = { id: string; name: string; email: string | null; status: string; asked: string | null; role: string | null; schoolId: string | null; classes: number }
type S = { id: string; name: string; seats: number; start: string; end: string; used: number; workshop: boolean; invited: string[] }
type Q = { id: string; school: string; contact: string; email: string; students: number; workshop: boolean; total: number; note: string; created: number }

/** For Glow Group only: approve teachers, record licences and answer invoice requests. */
export function Admin() {
  const [d, setD] = useState<{ address: string; teachers: T[]; schools: S[]; quotes: Q[] } | null>(null)
  const [tab, setTab] = useState<'teachers' | 'schools' | 'quotes'>('teachers')
  const [err, setErr] = useState('')
  const load = useCallback(() => { api<NonNullable<typeof d>>('/api/admin').then(setD, (e: Error) => setErr(e.message)) }, [])
  useEffect(load, [load])
  const act = (p: string, body: unknown, method = 'POST') => api(p, { method, body }).then(() => { setErr(''); load() }, (e: Error) => setErr(e.message))
  if (!d) return <div className="wrap mute">{err || 'Loading'}</div>
  const waiting = d.teachers.filter((t) => t.status === 'pending' && t.asked)
  return (
    <div className="wrap">
      <div className="row spread" style={{ marginBottom: 18 }}><h1>Admin</h1><Seg label="Section" value={tab} onChange={setTab} options={[['teachers', `Teachers${waiting.length ? ` (${waiting.length} waiting)` : ''}`], ['schools', 'Schools'], ['quotes', `Invoice requests${d.quotes.length ? ` (${d.quotes.length})` : ''}`]]} /></div>
      {err && <p className="note warn" role="alert">{err}</p>}
      {tab === 'teachers' && <div className="stack">
        {!d.schools.length && <p className="why">Add a school first. A teacher is always approved into a school.</p>}
        {!d.teachers.length && <p className="mute">No teachers yet.</p>}
        {[...waiting, ...d.teachers.filter((t) => !waiting.includes(t))].map((t) => <TeacherRow key={t.id} t={t} schools={d.schools} act={act} />)}
        <p className="note">You are visiting from {d.address}. If that is not your own internet address, the limits on wrong class codes will not work properly. See the hosting guide.</p>
      </div>}
      {tab === 'schools' && <div className="stack">{d.schools.map((s) => <SchoolForm key={s.id} s={s} save={(b) => act(`/api/admin/schools/${s.id}`, b, 'PATCH')} invite={(emails) => act(`/api/admin/invites/${s.id}`, { emails }, 'PUT')} />)}<SchoolForm save={(b) => act('/api/admin/schools', b)} /></div>}
      {tab === 'quotes' && <div className="stack">{!d.quotes.length && <p className="mute">No requests yet.</p>}{d.quotes.map((q) => <div key={q.id} className="card"><div className="row spread"><h2>{q.school}</h2><b className="mono">€{q.total.toFixed(2)}</b></div><p>{q.students} students{q.workshop ? ', with workshop' : ''}. {q.contact}, <a href={`mailto:${q.email}`}>{q.email}</a>. {new Date(q.created).toLocaleDateString('en-IE')}</p>{q.note && <p className="mute">{q.note}</p>}<button className="btn sm" style={{ justifySelf: 'start' }} onClick={() => void act(`/api/admin/quotes/${q.id}`, {}, 'DELETE')}>Dealt with, remove</button></div>)}</div>}
    </div>
  )
}
function TeacherRow({ t, schools, act }: { t: T; schools: S[]; act: (p: string, b: unknown, m?: string) => void }) {
  const [school, setSchool] = useState(t.schoolId ?? ''), [sure, setSure] = useState(false)
  return (
    <div className="card">
      <div className="row spread"><h2>{t.name}</h2><span className={cx('pill', t.status === 'approved' && 'good', t.status === 'pending' && 'amber')}>{t.status === 'approved' ? 'Approved' : t.status === 'denied' ? 'Not approved' : t.asked ? 'Waiting' : 'Has not asked yet'}</span></div>
      <p>{t.email}{t.asked && <>. Says: {t.role} at {t.asked}</>}</p>
      <div className="row"><select aria-label={`School for ${t.name}`} style={{ width: 'auto' }} value={school} onChange={(e) => setSchool(e.target.value)}><option value="">Choose a school</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <button className="btn sm main" disabled={!school} onClick={() => act(`/api/admin/teachers/${t.id}`, { status: 'approved', schoolId: school })}>{t.status === 'approved' ? 'Save' : 'Approve'}</button>
        {t.status !== 'denied' && <button className="btn sm" onClick={() => act(`/api/admin/teachers/${t.id}`, { status: 'denied' })}>{t.status === 'approved' ? 'Remove access' : 'Turn down'}</button>}
        {!sure && <button className="btn sm" onClick={() => setSure(true)}>Delete account</button>}</div>
      {sure && <div className="row"><p><b>This deletes the account{t.classes ? `, ${t.classes} class${t.classes === 1 ? '' : 'es'} and all their students' work` : ''}.</b> It cannot be undone.</p><button className="btn sm" onClick={() => setSure(false)}>Keep it</button><button className="btn sm danger" onClick={() => act(`/api/admin/teachers/${t.id}`, {}, 'DELETE')}>Delete for good</button></div>}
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
