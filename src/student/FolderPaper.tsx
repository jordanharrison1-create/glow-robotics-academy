import { answered, dim, DIMS, evidence, goals, HOW, moments, practice, QUESTIONS, summary } from '../../content/folder.ts'
import { findLevel } from '../../content/find.ts'
import { MODULES } from '../../content/modules.ts'
import type { Progress } from '../../engine/progress.ts'
import { Logo } from '../ui/ui.tsx'

// The folder on paper: cover, contents, then each part. The same pages for the student and the teacher.

const full = (t: number) => new Date(t).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
export function FolderPaper({ p, name, cls, code }: { p: Progress; name: string; cls?: string; code?: boolean }) {
  const all = evidence(p), g = goals(p), m = moments(p, all), log = practice(p), said = (k: string) => p.folder[k]?.text
  const notes = MODULES.filter((x) => p.reflect[x.id]?.text), runs = [...new Set(m.flatMap(({ e }) => (e.run && p.best[e.run]?.py ? [e.run] : [])))]
  const secs = [g.length && 'Goals and reviews', 'Progress in four areas', m.length && 'Key moments', all.length && 'Record of learning', notes.length && 'Reflections', said('overall') && 'Looking back', log.length && 'Skill log', code && runs.length && 'Programs'].filter(Boolean) as string[]
  const has = (s: string) => secs.includes(s), H = ({ s }: { s: string }) => <h2><span className="mono">{secs.indexOf(s) + 1}</span> {s}</h2>
  return (
    <article className="paper folder-paper" tabIndex={0} aria-label="Folder to print">
      <header className="fp-cover"><div className="p-logo"><Logo full /></div><p>Transition Year portfolio</p><h1>{name || 'Name'}</h1><p>Coding and robotics{cls ? `, ${cls}` : ''}. {full(Date.now())}</p><p>{summary(p)}.</p><ol className="fp-toc">{secs.map((s) => <li key={s}>{s}</li>)}</ol></header>
      {has('Goals and reviews') && <section><H s="Goals and reviews" /><table><thead><tr><th>Goal</th><th>Area</th><th>Set</th><th>How it went</th></tr></thead><tbody>{g.map((x) => <tr key={x.id}><td><b>{x.text}</b></td><td>{dim(x.dim)!.name}</td><td>{full(x.t)}</td><td>{x.how ? <><b>{HOW.find((h) => h[0] === x.how)![1]}.</b> {x.review}</> : 'Still working on it'}</td></tr>)}</tbody></table></section>}
      <section><H s="Progress in four areas" />{DIMS.map((d) => { const e = all.filter((x) => x.dims.includes(d.id)).sort((a, b) => (b.big ?? 0) - (a.big ?? 0)).slice(0, 4); return <div key={d.id} className="fp-dim"><h3>{d.name}</h3>{said(`dim:${d.id}`) ? <p className="own">{said(`dim:${d.id}`)}</p> : <p className="mute">Not written yet.</p>}{e.length > 0 && <ul>{e.map((x) => <li key={x.key}><b>{x.title}.</b> {x.line}</li>)}</ul>}</div> })}</section>
      {has('Key moments') && <section><H s="Key moments" />{m.map(({ e, why }) => <div key={e.key} className="fp-dim"><h3>{e.title}</h3><p>{full(e.t)}. {e.line}</p>{why && <p className="own">{why}</p>}</div>)}</section>}
      {has('Record of learning') && <section><H s="Record of learning" /><table><tbody>{all.map((e) => <tr key={e.key}><td style={{ whiteSpace: 'nowrap' }}>{full(e.t)}</td><td><b>{e.title}</b></td><td>{e.line}</td></tr>)}</tbody></table></section>}
      {has('Reflections') && <section><H s="Reflections" />{notes.map((x) => <blockquote key={x.id}>{p.reflect[x.id].text}<cite>{x.title}, {full(p.reflect[x.id].t)}</cite></blockquote>)}</section>}
      {has('Looking back') && <section><H s="Looking back" /><p className="own">{said('overall')}</p></section>}
      {has('Skill log') && <section><H s="Skill log" /><table><thead><tr><th>Date</th><th>Minutes</th><th>What</th></tr></thead><tbody>{log.map((r) => <tr key={r.key}><td>{full(Date.parse(`${r.day}T12:00:00Z`))}</td><td>{r.mins}</td><td>{r.what}</td></tr>)}</tbody></table><p>Kept by the student. Supervisor's signature: ______________________</p></section>}
      {has('Programs') && <section><H s="Programs" />{runs.map((id) => <div key={id} className="fp-dim"><h3>{findLevel(id)?.title}</h3><pre className="fp-code">{p.best[id].py}</pre></div>)}</section>}
      <footer><p className="mute">A student's own record of work on the Robotics & Coding Academy course. It is not a State certificate. The school decides how it counts.{answered(p) > 0 && ` Interview practice: ${answered(p)} of ${QUESTIONS.length} questions prepared.`}</p></footer>
    </article>
  )
}
