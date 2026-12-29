import { useState } from 'react'
import { modulesDone } from '../../content/game.ts'
import { parts, partsDone } from '../../content/folder.ts'
import { MODULES } from '../../content/modules.ts'
import { ls } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { cx } from '../ui/ui.tsx'
import { saveCsv } from './ClassPage.tsx'
import { useClass, type Pupil } from './data.ts'

// The end of Transition Year for a whole class. Schools certify TY in their own way and many use
// credits, so the numbers here are a first draft that the teacher can overtype. Marks stay on this device.

type Marks = { w: [number, number, number]; m: Record<string, (number | null)[]> }
const COLS = ['Course work', 'TY folder', 'Interview'] as const
export function Year() {
  const { cls, pupils } = useClass(), id = cls?.id ?? ''
  const key = `glow-marks:${id}`, [mk, setMk] = useState<Marks | null>(null)
  if (!pupils) return <div className="wrap mute">Loading</div>
  if (!cls || !pupils.length) return <div className="wrap narrow intro"><h1>No students yet</h1><p>Folders and reports appear here once students have joined.</p><a className="btn main" href="#teacher-setup">Class set-up</a></div>
  let old: Marks | null = null
  try { old = JSON.parse(ls.get(key) ?? 'null') as Marks | null } catch { /* start again */ }
  const now: Marks = mk ?? (old && Array.isArray(old.w) && old.m ? old : { w: [40, 30, 30], m: {} })
  const save = (n: Marks) => { setMk(n); ls.set(key, JSON.stringify(n)) }
  const auto = (s: Pupil) => [Math.round((modulesDone(s.p) / MODULES.length) * now.w[0]), Math.round((partsDone(s.p) / parts(s.p).length) * now.w[1]), null]
  const marks = (s: Pupil) => auto(s).map((a, i) => now.m[s.id]?.[i] ?? a)
  const total = (s: Pupil) => marks(s).reduce<number>((a, b) => a + (b ?? 0), 0), of = now.w.reduce((a, b) => a + b, 0)
  const num = (v: string, max: number) => (v === '' ? null : Math.max(0, Math.min(max, Math.round(+v) || 0)))
  const names = parts(pupils[0].p).map((x) => x.name)
  const behind = names.map((n, i) => ({ n, c: pupils.filter((s) => parts(s.p)[i].done).length }))
  return (
    <div className="wrap folder">
      <header className="page-head"><p className="kick mono">{cls.name}</p><h1>End of the year</h1><p className="lead">Every student leaves with a folder, a report and something to talk about. Start this a few weeks before interviews, not the night before.</p></header>
      <section className="folder-go">
        <a className="card" href="#teacher-pack-interview"><Icon id="speaker" /><h2>Interview sheets</h2><p>Five questions each, with something that student really did to ask about.</p></a>
        <a className="card" href="#teacher-pack-report"><Icon id="print" /><h2>Reports</h2><p>One for each student, set out under the four areas of Transition Year.</p></a>
        <a className="card" href="#family"><Icon id="users" /><h2>For parents</h2><p>A page to link from your TY bulletin. Students can also make their own.</p></a>
      </section>
      <section className="card"><h2>How the folders are coming on</h2><div className="prog">{behind.map((x) => <div key={x.n}><span>{x.n}</span><i><b style={{ width: `${(x.c / pupils.length) * 100}%` }} /></i><span className="mono">{x.c}/{pupils.length}</span></div>)}</div></section>
      <section className="card">
        <div className="row spread"><h2>Credits helper</h2><button className="btn sm" onClick={() => saveCsv(`${cls.name} TY credits`, [['Name', ...COLS.map((c, i) => `${c} (of ${now.w[i]})`), `Total (of ${of})`, 'Modules finished', 'Folder parts'], ...pupils.map((s) => [s.name, ...marks(s).map((x) => x ?? ''), total(s), modulesDone(s.p), partsDone(s.p)])])}>Download as a spreadsheet</button></div>
        <p>Schools award Transition Year in their own way, and many use credits. Set what this course is worth in yours. Course work and folder start from how much is finished, not how good it is, so read the folder and change any number. Interview marks are yours to enter.</p>
        <div className="year-w">{COLS.map((c, i) => <label key={c} className="field">{c}, out of<input type="number" inputMode="numeric" min={0} max={400} value={now.w[i]} onChange={(e) => { const w = [...now.w] as Marks['w']; w[i] = num(e.target.value, 400) ?? 0; save({ ...now, w }) }} /></label>)}</div>
        <div className="scroll"><table className="year-table"><thead><tr><th>Student</th><th>Folder</th>{COLS.map((c) => <th key={c}>{c}</th>)}<th className="num">Total</th><th><span className="sr">Open</span></th></tr></thead><tbody>
          {pupils.map((s) => <tr key={s.id}><td><a href={`#teacher-student-${s.id}`}><b>{s.name}</b></a></td><td><span role="img" aria-label={`${partsDone(s.p)} of ${names.length} parts`} style={{ whiteSpace: 'nowrap' }}>{parts(s.p).map((x) => <i key={x.name} className={cx('pt', x.done && 'on')} title={x.name} />)}</span></td>
            {COLS.map((c, i) => { const own = now.m[s.id]?.[i]; return <td key={c} data-l={c}><input type="number" inputMode="numeric" min={0} max={now.w[i]} aria-label={`${s.name}, ${c}`} className={cx(own == null && 'auto')} value={marks(s)[i] ?? ''} onChange={(e) => { const row = [...(now.m[s.id] ?? [null, null, null])]; row[i] = num(e.target.value, now.w[i]); save({ ...now, m: { ...now.m, [s.id]: row } }) }} /></td> })}
            <td className="num mono yt"><b>{total(s)}</b> / {of}</td><td><a className="btn sm" href={`#teacher-folder-${s.id}`}>Folder<span className="sr"> of {s.name}</span></a></td></tr>)}
        </tbody></table></div>
        <p className="note">Grey numbers are worked out for you. Clear a box to get the suggestion back. Marks are kept on this device only and students never see them. The Academy does not award credits: your school does.</p>
      </section>
    </div>
  )
}
