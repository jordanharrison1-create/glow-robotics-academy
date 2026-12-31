import type { ReactNode } from 'react'
import { CHECK, checkCount, checkScore, isCheck } from '../../content/check.ts'
import { modulesDone } from '../../content/game.ts'
import { findLevel } from '../../content/find.ts'
import { DESCRIPTOR } from '../../content/descriptor.ts'
import { MODULES } from '../../content/modules.ts'
import { Logo, PrintButton } from '../ui/ui.tsx'
import { CASES } from '../../content/cases.ts'
import { answered, DIMS, evidence, goals, HOW, moments, parts, partsDone, QUESTIONS, wrote } from '../../content/folder.ts'
import { GROUND_SITES } from '../../content/ground.ts'
import type { ClassInfo } from '../api/client.ts'
import { FolderPaper } from '../student/FolderPaper.tsx'
import { caseCount, part, starCount, useClass, type Pupil } from './data.ts'

// One page about one student, for a parent meeting or the TY folder. It shows evidence and leaves the
// judgement to the teacher: the three boxes are for a pen.

const CAN: [string, (id: string) => boolean][] = [
  ['Puts instructions in the right order', (x) => /^m2-(fix|corner)/.test(x)], ['Uses loops to avoid repeating code', (x) => x === 'm3-repeat' || /^j-(port-lap|ward-round|trk)/.test(x)],
  ['Breaks a big job into smaller blocks', (x) => x === 'm4-block'], ['Corrects a program that uses a sensor', (x) => /^m5-(stop|street)/.test(x)], ['Writes a sensor program from nothing', (x) => x === 'm5-stretch' || x === 'm5-dock' || /^j-(farm-gate|farm-dry|ward-trolley|port-barrier)/.test(x)], ['Writes programs that make decisions', (x) => x === 'm6-dog' || x === 'm6-both' || x === 'm6-stretch'],
  ['Reads and changes Python', (x) => /^m8-/.test(x)], ['Writes a Python program from a blank page', (x) => x === 'p-own'], ['Finishes a program for a robot with no set route', (x) => /^m9-auto/.test(x)], ['Solves a problem in three unseen places with one program', (x) => x === 'boss'],
]
function ReportPaper({ s, cls }: { s: Pupil; cls: ClassInfo }) {
  const p = s.p, passed = Object.keys(p.done).filter((k) => k.startsWith('l:')).map((k) => k.slice(2))
  const can = CAN.filter(([, f]) => passed.some(f)), q = Object.entries(p.quiz).filter(([k]) => !isCheck(k) && !k.startsWith('exit')).map(([, x]) => x), both = checkCount(p, 'end') === CHECK.length && checkCount(p, 'start') === CHECK.length
  const notes = MODULES.filter((m) => p.reflect[m.id]?.text && p.folder[`quote:${m.id}`]?.text === 'yes').slice(-2)
  const hard = Object.entries(p.tries).filter(([k, n]) => p.done[`l:${k}`] && n >= 4 && findLevel(k)).sort((a, b) => b[1] - a[1])[0]
  const all = evidence(p), sites = Math.max(0, ...Object.values(p.proof))
  return (
      <article className="paper" tabIndex={0} aria-label="Report to print">
        <div className="p-logo"><Logo full /></div>
        <p>Coding and Robotics, Transition Year. {cls.name}. {new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1>{s.name}</h1><hr />
        <div className="facts">{[[`${modulesDone(p)} of 12`, 'modules finished'], [String(passed.length), 'challenges passed'], [String(starCount(p)), 'stars'], [`${caseCount(p)} of ${CASES.length}`, 'faults traced'], [`${partsDone(p)} of ${parts(p).length}`, 'parts of the TY folder']].map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}</div>
        <h2>What {s.name} has shown</h2>
        {can.length ? <ul>{can.map(([n]) => <li key={n}>{n}</li>)}</ul> : <p>It is too early to say. Finished challenges will add to this list.</p>}
        {hard && <p><b>Kept going:</b> passed {findLevel(hard[0])!.title} after {hard[1]} tries.</p>}
        {q.length >= 4 && <p><b>Remembering earlier work:</b> {q.filter((x) => x.ok).length} of {q.length} warm-up questions right first time.</p>}
        {both && <p><b>Before and after:</b> {checkScore(p, 'start')} of 10 skills secure in the first week, {checkScore(p, 'end')} of 10 at the end.</p>}
        {sites > 0 && <p><b>Reliability:</b> one program worked on {sites} of {GROUND_SITES} sites it had never seen.</p>}
        <h2>The four areas of Transition Year</h2>
        <table className="areas"><thead><tr><th>Area</th><th>Evidence in the portal</th><th>Seen in class (tick)</th></tr></thead><tbody>{DIMS.map((d) => { const e = all.filter((x) => x.dims.includes(d.id)).sort((a, b) => (b.big ?? 0) - (a.big ?? 0)).slice(0, 3); return <tr key={d.id}><td><b>{d.name}</b></td><td>{e.length ? <ul>{e.map((x) => <li key={x.key}>{x.title}</li>)}</ul> : 'None yet'}</td><td>{d.signs.map((g) => <span key={g} style={{ display: 'flex', gap: 8 }}><span className="tickbox" />{g}</span>)}</td></tr> })}</tbody></table>
        <h2>Progress by module</h2>
        <div className="prog">{MODULES.map((m) => <div key={m.id}><span>{m.n + 1}. {m.title}</span><i><b style={{ width: `${part(p, m) * 100}%` }} /></i></div>)}</div>
        {(notes.length > 0 || p.folder.overall?.text) && <><h2>In {s.name}'s own words</h2>{p.folder.overall?.text && <blockquote>{p.folder.overall.text}<cite>Looking back</cite></blockquote>}{notes.map((m) => <blockquote key={m.id}>{p.reflect[m.id].text}<cite>{m.title}</cite></blockquote>)}</>}
        <h2>Teacher's judgement</h2>
        <table><tbody>{DESCRIPTOR.features.map(([n, t]) => <tr key={n}><td><span className="tickbox" /></td><td><b>{n}</b></td><td>{t}</td></tr>)}</tbody></table>
        <p>Comment:</p><div className="lines"><i /><i /><i /></div>
      </article>
  )
}

const Missing = () => <div className="wrap narrow intro"><h1>Student not found</h1><a className="btn" href="#teacher-class">Back to the class</a></div>
function One({ id, children }: { id: string; children: (s: Pupil, cls: ClassInfo) => ReactNode }) {
  const { cls, pupils } = useClass(), s = pupils?.find((x) => x.id === id)
  if (!pupils) return <div className="wrap mute">Loading</div>
  if (!s || !cls) return <Missing />
  return <div className="wrap" style={{ maxWidth: 860 }}><div className="row spread no-print" style={{ marginBottom: 16 }}><a className="btn ghost sm" href={`#teacher-student-${s.id}`}>Back</a><PrintButton /></div>{children(s, cls)}</div>
}
export const Report = ({ id }: { id: string }) => <One id={id}>{(s, cls) => <ReportPaper s={s} cls={cls} />}</One>
export const StudentFolder = ({ id }: { id: string }) => <One id={id}>{(s, cls) => <FolderPaper p={s.p} name={s.name} cls={cls.name} code />}</One>
export const InterviewSheet = ({ id }: { id: string }) => <One id={id}>{(s, cls) => <SheetPaper s={s} cls={cls} />}</One>
/** The same sheet for everybody, one page after another, for one trip to the printer. */
export function Pack({ what }: { what: string }) {
  const { cls, pupils } = useClass(), sheet = what === 'interview'
  if (!pupils) return <div className="wrap mute">Loading</div>
  if (!cls || !pupils.length) return <Missing />
  return <div className="wrap pack" style={{ maxWidth: 860 }}><div className="row spread no-print"><a className="btn ghost sm" href="#teacher-year">Back</a><PrintButton>Print all {pupils.length}</PrintButton></div>{pupils.map((s) => (sheet ? <SheetPaper key={s.id} s={s} cls={cls} /> : <ReportPaper key={s.id} s={s} cls={cls} />))}</div>
}

/** Five questions for a ten-minute talk, each with something this student has really done to ask about. */
function SheetPaper({ s, cls }: { s: Pupil; cls: ClassInfo }) {
  const p = s.p, all = evidence(p), g = goals(p), m = moments(p, all), used = new Set<string>()
  const picks = ['new', 'hard', m.length ? 'proud' : 'team', g.length ? 'goal' : 'again', 'job'].map((id) => {
    const q = QUESTIONS.find((x) => x.id === id)!, first = id === 'proud' ? m[0]?.e : all.filter((e) => q.from(e) && !used.has(e.key)).sort((a, b) => (b.big ?? 0) - (a.big ?? 0))[0]
    if (first) used.add(first.key)
    const goal = [...g].reverse().find((x) => x.how) ?? g[g.length - 1]
    return { q, hint: id === 'goal' && goal ? `Their goal: ${goal.text}. ${goal.how ? `They said: ${HOW.find((h) => h[0] === goal.how)![1]}.` : 'Not looked back at yet.'}` : first ? `Ask about: ${first.title}. ${first.line}` : '' }
  })
  return (
    <article className="paper" tabIndex={0} aria-label="Interview sheet to print">
      <div className="p-logo"><Logo full /></div>
      <p>TY interview, coding and robotics. {cls.name}. Date: ______________</p><h1>{s.name}</h1><hr />
      <p>About ten minutes. {answered(p) ? `${s.name} has prepared ${answered(p)} of ${QUESTIONS.length} practice questions.` : `${s.name} has not used the practice questions yet.`}{wrote(p, 'overall') && ' The folder has a look back at the year in it.'} Have the folder open and let them drive.</p>
      {picks.map(({ q, hint }, i) => <section key={q.id} className="fp-dim"><h3>{i + 1}. {q.q}</h3>{hint && <p className="sheet-hint">{hint}</p>}<div className="lines"><i /><i /></div></section>)}
      <h2>What came across</h2>
      <table className="areas"><tbody>{DIMS.map((d) => <tr key={d.id}><td><b>{d.name}</b></td><td>{d.signs.map((x) => <span key={x} style={{ display: 'flex', gap: 8 }}><span className="tickbox" />{x}</span>)}</td></tr>)}</tbody></table>
      <p>Credits, if your school uses them: ________ of ________</p><p>Interviewer: ______________________</p>
    </article>
  )
}
