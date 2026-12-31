import { useEffect, useRef, useState } from 'react'
import { modulesDone } from '../../content/game.ts'
import { parts, partsDone } from '../../content/folder.ts'
import { MODULES } from '../../content/modules.ts'
import { saveMarks } from '../api/sync.ts'
import { Icon } from '../ui/icons.tsx'
import { cx } from '../ui/ui.tsx'
import { saveCsv } from './ClassPage.tsx'
import { useClass, type Pupil } from './data.ts'

// The end of Transition Year for a whole class. Schools certify TY in their own way and many use
// credits, so every box is blank until the teacher fills it. The faint numbers only say how much is finished.
// Marks are saved with the class, so they follow the teacher to another device. Students never get them.

type W = [number, number, number]
type Mark = { w: W; m: (number | null)[] }
const isMark = (x: unknown): x is Mark => !!x && Array.isArray((x as Mark).w) && Array.isArray((x as Mark).m)
const COLS = ['Course work', 'TY folder', 'Interview'] as const
export function Year() {
  const { cls, pupils, demo } = useClass()
  const [mine, setMine] = useState<Record<string, (number | null)[]>>({}), [ownW, setOwnW] = useState<W | null>(null), [say, setSay] = useState(''), left = useRef(new Set<string>()), later = useRef(0), again = useRef<() => void>(() => {})
  // Leaving the page, or closing it, saves what is still waiting
  useEffect(() => { const now = () => { clearTimeout(later.current); again.current() }; addEventListener('pagehide', now); return () => { removeEventListener('pagehide', now); now() } }, [])
  if (!pupils) return <div className="wrap mute">Loading</div>
  if (!cls || !pupils.length) return <div className="wrap narrow intro"><h1>No students yet</h1><p>Folders and reports appear here once students have joined.</p><a className="btn main" href="#teacher-setup">Class set-up</a></div>
  const w: W = ownW ?? pupils.map((s) => s.marks).find(isMark)?.w ?? [40, 30, 30]
  const marks = (s: Pupil) => mine[s.id] ?? (isMark(s.marks) ? s.marks.m : [null, null, null])
  const auto = (s: Pupil) => [Math.round((modulesDone(s.p) / MODULES.length) * w[0]), Math.round((partsDone(s.p) / parts(s.p).length) * w[1]), null]
  // Typing changes the page at once. The save goes when the teacher leaves the box or stops typing for a moment.
  const put = (id: string, row: (number | null)[]) => { left.current.add(id); setMine((m) => ({ ...m, [id]: row })); clearTimeout(later.current); later.current = window.setTimeout(() => again.current(), 900) }
  const save = (rows: Record<string, (number | null)[]> = {}) => {
    const ids = [...left.current]
    left.current.clear()
    if (demo || !ids.length) return
    setSay('Saving')
    void Promise.all(ids.map((x) => saveMarks(cls.id, x, { w, m: rows[x] ?? marks(pupils.find((s) => s.id === x)!) }))).then(() => setSay('Saved'), (e: Error) => { ids.forEach((x) => left.current.add(x)); setSay(`Not saved. ${e.message}`) })
  }
  again.current = () => save()
  const total = (s: Pupil) => marks(s).reduce<number>((a, b) => a + (b ?? 0), 0), of = w.reduce((a, b) => a + b, 0)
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
        <div className="row spread"><h2>Credits helper</h2><button className="btn sm" onClick={() => saveCsv(`${cls.name} TY credits`, [['Name', ...COLS.map((c, i) => `${c} (of ${w[i]})`), `Total (of ${of})`, 'Modules finished', 'Folder parts'], ...pupils.map((s) => [s.name, ...marks(s).map((x) => x ?? ''), total(s), modulesDone(s.p), partsDone(s.p)])])}>Download as a spreadsheet</button></div>
        <p>Schools award Transition Year in their own way, and many use credits. Set what this course is worth in yours. Every box is blank until you fill it. The faint number is how much of the course or folder is finished, not how good it is, so read the folder first.</p>
        <div className="year-w">{COLS.map((c, i) => <label key={c} className="field">{c}, out of<input type="number" inputMode="numeric" min={0} max={400} value={w[i]} onChange={(e) => { const n = [...w] as W; n[i] = num(e.target.value, 400) ?? 0; setOwnW(n); pupils.forEach((s) => marks(s).some((x) => x != null) && left.current.add(s.id)) }} onBlur={() => save()} /></label>)}</div>
        <div className="scroll"><table className="year-table"><thead><tr><th>Student</th><th>Folder</th>{COLS.map((c) => <th key={c}>{c}</th>)}<th className="num">Total</th><th><span className="sr">Open</span></th></tr></thead><tbody>
          {pupils.map((s) => <tr key={s.id}><td><a href={`#teacher-student-${s.id}`}><b>{s.name}</b></a></td><td><span role="img" aria-label={`${partsDone(s.p)} of ${names.length} parts`} style={{ whiteSpace: 'nowrap' }}>{parts(s.p).map((x) => <i key={x.name} className={cx('pt', x.done && 'on')} title={x.name} />)}</span></td>
            {COLS.map((c, i) => <td key={c} data-l={c}><input type="number" inputMode="numeric" min={0} max={w[i]} aria-label={`${s.name}, ${c}${auto(s)[i] != null ? `. ${auto(s)[i]} would match how much is finished` : ''}`} placeholder={auto(s)[i] != null ? String(auto(s)[i]) : ''} value={marks(s)[i] ?? ''} onChange={(e) => { const row = [...marks(s)]; row[i] = num(e.target.value, w[i]); put(s.id, row) }} onBlur={() => save()} /></td>)}
            <td className="num mono yt">{marks(s).every((x) => x == null) ? <span className="mute">Not marked</span> : <><b>{total(s)}</b> / {of}</>}</td><td><a className="btn sm" href={`#teacher-folder-${s.id}`}>Folder<span className="sr"> of {s.name}</span></a></td></tr>)}
        </tbody></table></div>
        <p className="note" role="status">{say && <><b>{say}.</b> </>}{demo ? 'Marks in the sample class are not kept.' : 'Marks are saved with the class and deleted with it.'} Students do not see them on their pages, but a student who asks for a copy of their data gets them. The Academy does not award credits: your school does.</p>
      </section>
    </div>
  )
}
