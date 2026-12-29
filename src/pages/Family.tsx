import { useMemo } from 'react'
import { courseOf } from '../../content/drive.ts'
import { openSnap, TALK, talkFor } from '../../content/family.ts'
import { HOW } from '../../content/folder.ts'
import { MODULES } from '../../content/modules.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, PrintButton } from '../ui/ui.tsx'

// For parents and guardians. With a code from a student it is about their work. Without one it explains the course.

export function Family({ code }: { code: string }) {
  const s = useMemo(() => (code ? openSnap(code) : null), [code])
  const talk = talkFor(s?.done ?? []), drive = s?.drives[0], when = s && new Date(`${s.when}T12:00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="wrap family">
      {code && !s && <p className="note warn">That link looks incomplete. Ask for it again, or read about the course below.</p>}
      <section className="fam-top"><i className="corners" aria-hidden="true" /><img src={asset('art/unit/humanoid.webp')} alt="" />
        <div className="in"><p className="kick mono">For parents and guardians</p>
          {s ? <><h1>{s.name ? `What ${s.name} has been building` : 'What they have been building'}</h1><p className="lead">{s.name || 'They'} made this page and chose what is on it. It shows work up to {when}.</p><div className="facts"><div><b>{s.done.length} of {MODULES.length}</b><span>modules finished</span></div>{s.rank && <div><b>{s.rank}</b><span>rank</span></div>}{s.drives.length > 0 && <div><b>{s.drives.length}</b><span>robots driven by hand</span></div>}</div></>
            : <><h1>Robots, code and a year with room in it</h1><p className="lead">What your teenager is doing in this course, what they will have to show for it, and how to get more than "fine" when you ask.</p></>}
        </div></section>

      <section className="sec"><h2>Ask them this</h2><p className="lead">{s ? 'These go with what they did most recently.' : 'You do not need to know any code. You need to be curious.'}</p>
        <ol className="talk-cards">{talk.map((t) => <li key={t.id} className="card" data-rise><small className="mono">{t.title}</small><h3>{t.ask}</h3><p><b>Listen for:</b> {t.listen}</p></li>)}</ol>
        <details className="card more-talk"><summary>A question for every module</summary><dl>{MODULES.map((m) => <div key={m.id}><dt><small className="mono">{m.n + 1}. {m.title}</small>{TALK[m.id].ask}</dt><dd>{TALK[m.id].listen}</dd></div>)}</dl></details>
      </section>

      {s && s.moments.length > 0 && <section className="sec"><h2>Worth a look</h2><ul className="fam-moments">{s.moments.map((m) => <li key={m.title} className="card"><h3>{m.title}</h3><p className="mute">{m.line}</p>{m.why && <blockquote>{m.why}</blockquote>}</li>)}</ul></section>}
      {s && s.goals.length > 0 && <section className="sec"><h2>Goals {s.name ? `${s.name} set` : 'they set'}</h2><ul className="fam-goals">{s.goals.map((g) => <li key={g.text}><Icon id={g.how === 'met' ? 'check' : 'target'} /><span><b>{g.text}</b><span className="mute">{g.how ? HOW.find((h) => h[0] === g.how)![1] : 'Still working on it'}</span></span></li>)}</ul></section>}

      <section className="sec fam-try"><div><h2>{drive ? `Beat ${s!.name ? `${s!.name}'s` : 'their'} time` : 'Have a go yourself'}</h2><p>{drive ? `${drive.time.toFixed(1)} seconds on ${courseOf(drive.kind)!.name}. No account needed. Losing badly is a good way to start the conversation.` : 'Drive a rover round twelve gates. It takes a minute, needs no account and works on a phone.'}</p><div className="row"><a className="btn go" href={`#drive-${drive?.kind ?? 'rover'}`}><Icon id="wheel" size={18} />Take the controls</a><a className="btn line" href="#stop">Where Will It Stop?</a></div></div><img src={asset('art/drive.webp')} alt="" loading="lazy" /></section>

      <section className="sec two even">
        <div className="card"><h2>What it is for</h2><p>Transition Year asks students to grow in four areas: as a person, as a learner, in their community and in thinking about work. Students keep a portfolio, and many schools finish the year with a short interview about it.</p><p>This course fills one part of that portfolio with real evidence: programs, faults they traced, a design for a real person, goals they set and their own reflections.</p></div>
        <div className="card"><h2>What it is not</h2><p>It is not an exam, and there are no State marks for it. The school decides how it counts towards its own TY certificate. The course prepares students for Leaving Certificate Computer Science. It does not replace it.</p></div>
        <div className="card"><h2>How to help</h2><ul><li>Ask to see something work, then ask what went wrong first.</li><li>Leave the fixing to them, even if you can code.</li><li>Fifteen minutes is enough. It works on a phone, tablet or laptop.</li><li>Before the interview, let them practise one answer on you.</li></ul></div>
        <div className="card"><h2>Their data</h2><p>{s ? 'Everything on this page is inside the link itself. It is not saved on our server, and anyone with the link can read it, so treat it like a photo.' : 'We hold a first name or nickname, the class, progress and what they write. No surname, email or photo, no adverts and no open chat.'} Class data is deleted on 30 September after the school year.</p><a href="#privacy">Privacy notice</a></div>
      </section>
      <div className="row no-print"><PrintButton />{s && <a className="btn" href="#family">About the course</a>}</div>
    </div>
  )
}
