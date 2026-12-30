import { useState } from 'react'
import { EXITS, shuffled, SURE } from '../../content/exit.ts'
import { IDEAS } from '../../content/ideas.ts'
import { programOf } from '../../content/levels.ts'
import type { Module } from '../../content/modules.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyView } from '../editor/Python.tsx'
import { answerQuiz } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { cx } from '../ui/ui.tsx'

/** Short code inside a question, in blocks until the course moves to Python. */
export const CodeCard = ({ code, python }: { code: string; python?: boolean }) => <div className="code-card">{python ? <PyView code={code} /> : <Blocks program={programOf(code)} blocks={[]} site={IDEAS.m0.site({})} />}</div>

/** One question, how sure you are, then why. A wrong answer is explained for what it is, and gets a second go. */
export function ExitCheck({ m, onDone }: { m: Module; onDone: () => void }) {
  const e = EXITS[m.id], py = m.n >= 8
  const [pick, setPick] = useState<number>(), [sure, setSure] = useState<number>(), [two, setTwo] = useState<number | null>(null), [second, setSecond] = useState(false)
  const shown = pick !== undefined && sure !== undefined, right = pick === e.answer
  const tell = (c: number) => { setSure(c); answerQuiz(`exit:${m.id}`, right, { a: pick, c }) }
  if (second) {
    const x = e.again, done = two !== null
    return (
      <div className="wrap narrow intro xcheck">
        <p className="eyebrow">Quick check, second go</p><h1>{x.q}</h1>
        {x.code && <CodeCard code={x.code} python={py} />}
        <div className="opts">{shuffled(x.options, m.n + 2).map((i) => [x.options[i], i] as const).map(([o, i]) => <button key={o} className={cx('opt', done && i === x.answer && 'right', done && i === two && i !== x.answer && 'wrong')} disabled={done} onClick={() => { setTwo(i); answerQuiz(`exit2:${m.id}`, i === x.answer) }}>{o}{done && (i === x.answer || i === two) && <Icon id={i === x.answer ? 'check' : 'x'} />}</button>)}</div>
        <div role="status">{done && <p className="why"><b>{two === x.answer ? 'That is it. ' : 'Not yet. '}</b>{x.why}{two !== x.answer && ' Your teacher will go over this one next time.'}</p>}</div>
        {done && <button className="btn main" autoFocus onClick={onDone}>Next<Icon id="next" size={18} /></button>}
      </div>
    )
  }
  return (
    <div className="wrap narrow intro xcheck">
      <p className="eyebrow">Quick check. One question, no mark</p><h1>{e.q}</h1>
      {e.code && <CodeCard code={e.code} python={py} />}
      <div className="opts">{shuffled(e.options, m.n).map((i) => [e.options[i], i] as const).map(([o, i]) => <button key={o} className={cx('opt', pick === i && !shown && 'on', shown && i === e.answer && 'right', shown && i === pick && !right && 'wrong')} aria-pressed={pick === i} disabled={shown} onClick={() => setPick(i)}>{o}{shown && (i === e.answer || i === pick) && <Icon id={i === e.answer ? 'check' : 'x'} />}</button>)}</div>
      {pick !== undefined && !shown && <div className="sure"><h2>How sure are you?</h2><div className="picks">{SURE.map((s, i) => <button key={s} onClick={() => tell(i)}>{s}</button>)}</div></div>}
      <div role="status">{shown && <div className="stack">
        {!right && <p className="why"><b>Not this one. </b>{e.wrong[pick]!.reply}</p>}
        <p className={right ? 'why' : 'mute'}>{right && <b>Yes. </b>}{e.why}</p>
        {right && sure === 0 && <p className="note">You said you were guessing. You had it. Read the reason once more so that next time you know.</p>}
        {!right && sure === 2 && <p className="note">You were certain, which is useful. People remember a surprise like this longer than an easy answer.</p>}
      </div>}</div>
      {shown && <button className="btn main" autoFocus onClick={() => (right ? onDone() : setSecond(true))}>{right ? 'Next' : 'Try one more like it'}<Icon id="next" size={18} /></button>}
    </div>
  )
}
