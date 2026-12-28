import { useState } from 'react'
import { IDEAS } from '../../content/ideas.ts'
import { level } from '../../content/levels.ts'
import { Lab } from '../lab/Lab.tsx'
import { ls } from '../store.ts'
import { IdeaBench } from '../student/Explore.tsx'
import { Icon } from '../ui/icons.tsx'
import { cx } from '../ui/ui.tsx'
import { Answer } from './Player.tsx'

// Ten minutes for a teacher who has never coded. They do what students do, then see the safety nets.

const STEPS = ['Move the robot', 'Feel an idea', 'Meet the answer button', 'What to say', 'Ready'] as const
export function Training() {
  const [i, setI] = useState(() => Math.min(4, Number(ls.get('glow-training') ?? 0) || 0))
  const to = (n: number) => { setI(n); ls.set('glow-training', String(n)); scrollTo(0, 0) }
  const next = () => to(i + 1)
  return (
    <div className="with-path">
      <nav className="path" aria-label="Steps">{STEPS.map((n, k) => <button key={n} aria-current={k === i ? 'step' : undefined} onClick={() => to(k)} className={cx(k < i && 'done')}>{k + 1}. {n}</button>)}</nav>
      {i === 0 && <Lab level={level('m0-first')!} quiet extra={<p className="why">This is the first thing your students see. Tap the number, change it and press Run. It misses the first time on purpose.</p>} onNext={next} nextLabel="Next step" />}
      {i === 1 && <IdeaBench d={IDEAS.m3} onDone={next} doneLabel="Next step" />}
      {i === 2 && <div><p className="why" style={{ margin: 12 }}>If a class gets stuck, you are never on the spot. Every challenge has a tested answer you can run on the board. Press the button and watch. <button className="btn sm main" onClick={next} style={{ marginLeft: 8 }}>Next step</button></p><Answer id="m5-stop" /></div>}
      {i === 3 && (
        <div className="wrap narrow stack" style={{ paddingTop: 34 }}>
          <h1>Five questions do most of the teaching</h1>
          <p className="mute">You don't need to know the answer. Ask one of these and wait.</p>
          <ol className="ask-list">{['What did you want it to do?', 'What did it do instead?', 'What was the robot doing just before it went wrong?', 'Which one thing will you change?', 'How will you know if it worked?'].map((q) => <li key={q}>{q}</li>)}</ol>
          <p>If a student is still stuck after four tries, their name appears on your Today page with the challenge they are on.</p>
          <button className="btn main" onClick={next}>Next step<Icon id="next" size={18} /></button>
        </div>
      )}
      {i === 4 && (
        <div className="wrap narrow stack" style={{ paddingTop: 34 }}>
          <h1>You are ready for lesson one</h1>
          <ul className="plain">{[['Make a class', 'One name, one code', 'teacher-setup'], ['Print the join poster', 'Students scan it and type a first name', 'teacher-print-poster'], ['Read lesson one', 'Two minutes', 'teacher-lesson-m0'], ['Open the lesson player', 'It keeps the time for you', 'teacher-play-m0']].map(([n, t, h]) => <li key={h}><span><b>{n}</b><br /><span className="mute">{t}</span></span><a className="btn sm" href={`#${h}`}>Open</a></li>)}</ul>
          <button className="btn quiet" onClick={() => to(0)}>Start the training again</button>
        </div>
      )}
    </div>
  )
}
