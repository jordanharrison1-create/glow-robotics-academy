import { CHECK, checkCount, checkScore, isCheck } from '../../content/check.ts'
import { modulesDone, rankOf } from '../../content/game.ts'
import { findLevel } from '../../content/find.ts'
import { DESCRIPTOR } from '../../content/descriptor.ts'
import { MODULES } from '../../content/modules.ts'
import { asset, PrintButton } from '../ui/ui.tsx'
import { CASES } from '../../content/cases.ts'
import { caseCount, part, starCount, useClass, xpOf } from './data.ts'

// One page about one student, for a parent meeting or the TY folder. It shows evidence and leaves the
// judgement to the teacher: the three boxes are for a pen.

const CAN: [string, (id: string) => boolean][] = [
  ['Puts instructions in the right order', (x) => /^m2-(fix|corner)/.test(x)], ['Uses loops to avoid repeating code', (x) => x === 'm3-repeat' || /^j-(port-lap|ward-round|trk)/.test(x)],
  ['Breaks a big job into smaller blocks', (x) => x === 'm4-block'], ['Uses sensors to react to the surroundings', (x) => /^m5-/.test(x)], ['Writes programs that make decisions', (x) => x === 'm6-dog' || x === 'm6-both' || x === 'm6-stretch'],
  ['Reads and changes Python', (x) => /^m8-/.test(x)], ['Builds a robot that works without a set route', (x) => /^m9-auto/.test(x)], ['Solves a problem in three unseen places with one program', (x) => x === 'boss'],
]
export function Report({ id }: { id: string }) {
  const { cls, pupils } = useClass()
  const s = pupils?.find((x) => x.id === id)
  if (!pupils) return <div className="wrap mute">Loading</div>
  if (!s || !cls) return <div className="wrap narrow intro"><h1>Student not found</h1><a className="btn" href="#teacher-class">Back to the class</a></div>
  const p = s.p, passed = Object.keys(p.done).filter((k) => k.startsWith('l:')).map((k) => k.slice(2))
  const can = CAN.filter(([, f]) => passed.some(f)), q = Object.entries(p.quiz).filter(([k]) => !isCheck(k)).map(([, x]) => x), both = checkCount(p, 'end') === CHECK.length && checkCount(p, 'start') === CHECK.length
  const notes = MODULES.filter((m) => p.reflect[m.id]).slice(-2)
  const hard = Object.entries(p.tries).filter(([k, n]) => p.done[`l:${k}`] && n >= 4 && findLevel(k)).sort((a, b) => b[1] - a[1])[0]
  return (
    <div className="wrap" style={{ maxWidth: 860 }}>
      <div className="row spread no-print" style={{ marginBottom: 16 }}><a className="btn ghost sm" href={`#teacher-student-${s.id}`}>Back</a><PrintButton /></div>
      <article className="paper" tabIndex={0} aria-label="Report to print">
        <img src={asset('logo.png')} alt="Glow Group" height={54} style={{ justifySelf: 'start' }} />
        <p>Coding and Robotics, Transition Year. {cls.name}. {new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1>{s.name}</h1><hr />
        <div className="facts">{[[`${modulesDone(p)} of 12`, 'modules finished'], [String(passed.length), 'challenges passed'], [String(starCount(p)), 'stars'], [`${caseCount(p)} of ${CASES.length}`, 'faults traced'], [rankOf(xpOf(p)).name, 'rank']].map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}</div>
        <h2>What {s.name} has shown</h2>
        {can.length ? <ul>{can.map(([n]) => <li key={n}>{n}</li>)}</ul> : <p>It is too early to say. Finished challenges will add to this list.</p>}
        {hard && <p><b>Kept going:</b> passed {findLevel(hard[0])!.title} after {hard[1]} tries.</p>}
        {q.length >= 4 && <p><b>Remembering earlier work:</b> {q.filter((x) => x.ok).length} of {q.length} warm-up questions right first time.</p>}
        {both && <p><b>Before and after:</b> {checkScore(p, 'start')} of 10 skills secure in the first week, {checkScore(p, 'end')} of 10 at the end.</p>}
        <h2>Progress by module</h2>
        <div className="prog">{MODULES.map((m) => <div key={m.id}><span>{m.n + 1}. {m.title}</span><i><b style={{ width: `${part(p, m) * 100}%` }} /></i></div>)}</div>
        {notes.length > 0 && <><h2>In {s.name}'s own words</h2>{notes.map((m) => <blockquote key={m.id}>{p.reflect[m.id].text}<cite>{m.title}</cite></blockquote>)}</>}
        <h2>Teacher's judgement</h2>
        <table><tbody>{DESCRIPTOR.features.map(([n, t]) => <tr key={n}><td><span className="tickbox" /></td><td><b>{n}</b></td><td>{t}</td></tr>)}</tbody></table>
        <p>Comment:</p><div className="lines"><i /><i /><i /></div>
      </article>
    </div>
  )
}
