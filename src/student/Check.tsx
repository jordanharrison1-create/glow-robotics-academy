import { useState } from 'react'
import { CHECK, checkCount, checkKey, checkScore, endOpen, UNSURE, type Part } from '../../content/check.ts'
import { answerQuiz, useProgress } from '../store.ts'
import { PyView } from '../editor/Python.tsx'
import { CountUp } from '../ui/CountUp.tsx'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, cx } from '../ui/ui.tsx'

/** Ten questions before the course and ten at the end. No marks are shown until both are done. */
export function Check() {
  const p = useProgress((x) => x)
  const began = checkCount(p, 'start') === CHECK.length, ended = checkCount(p, 'end') === CHECK.length
  const part: Part = began ? 'end' : 'start'
  const [on, setOn] = useState(false)
  if (ended) return <Result />
  if (began && !endOpen(p)) return <Card art="stop" title="Your starting point is saved" text="Ten more questions open when you have finished ten modules. Then you will see how far you have come." />
  if (!on) return (
    <Card art={part === 'start' ? 'unit/rover' : 'team'} title={part === 'start' ? 'Where are you starting from?' : 'How far have you come?'}
      text={part === 'start' ? 'Ten questions, about five minutes. This is not a test and it has no mark. If you don\'t know, say so. That is what a starting point is for.' : 'The same ten skills as week one, with new questions. At the end you see both results side by side.'}
      go={() => setOn(true)} label={checkCount(p, part) ? 'Carry on' : 'Start'} />
  )
  return <Ask key={part} part={part} onDone={() => setOn(false)} />
}

function Card({ art, title, text, go, label }: { art: string; title: string; text: string; go?: () => void; label?: string }) {
  return <div className="flood c-amber end"><img src={asset(`art/${art}.webp`)} alt="" className="end-art" /><div className="wrap narrow intro"><h1>{title}</h1><p>{text}</p>{go ? <button className="btn main" onClick={go}>{label}<Icon id="next" size={18} /></button> : <a className="btn main" href="#home">Back to missions</a>}</div></div>
}

function Ask({ part, onDone }: { part: Part; onDone: () => void }) {
  const quiz = useProgress((x) => x.quiz)
  const [i, setI] = useState(() => Math.max(0, CHECK.findIndex((s) => !quiz[checkKey(part, s.id)])))
  const s = CHECK[i], q = s[part]
  const pick = (k: number) => { answerQuiz(checkKey(part, s.id), k === q.answer); if (i + 1 < CHECK.length) { setI(i + 1); scrollTo(0, 0) } else onDone() }
  return (
    <div className={`flood check c-${toneOf(i)}`}>
      <div className="wrap narrow stack" key={i}>
        <div className="check-bar" role="img" aria-label={`Question ${i + 1} of ${CHECK.length}`}>{CHECK.map((x, k) => <i key={x.id} className={cx(k < i && 'on', k === i && 'now')} />)}</div>
        <h1 tabIndex={-1} ref={(e) => { if (i) e?.focus({ preventScroll: true }) }}>{q.q}</h1>
        {q.code && <div className="code-card"><PyView code={q.code} /></div>}
        <div className="opts">{q.options.map((o, k) => <button key={o} className="opt" onClick={() => pick(k)}>{o}</button>)}<button className="opt unsure" onClick={() => pick(-1)}>{UNSURE}</button></div>
      </div>
    </div>
  )
}

function Result() {
  const p = useProgress((x) => x)
  const a = checkScore(p, 'start'), b = checkScore(p, 'end')
  const got = CHECK.filter((s) => !p.quiz[checkKey('start', s.id)]?.ok && p.quiz[checkKey('end', s.id)]?.ok), left = CHECK.filter((s) => !p.quiz[checkKey('end', s.id)]?.ok)
  return (
    <div className="flood c-teal">
      <div className="wrap narrow stack">
        <h1>{b > a ? 'Look how far you came' : 'Both checks done'}</h1>
        <div className="then-now"><div><small>At the start</small><b>{a}</b></div><Icon id="next" size={34} /><div className="is-now"><small>Now</small><b><CountUp to={b} ms={1100} /></b></div><span>out of ten</span></div>
        {got.length > 0 && <div className="card"><h2>New since the start</h2><ul className="ticks">{got.map((s) => <li key={s.id}><Icon id="check" size={18} />{s.name}</li>)}</ul></div>}
        {left.length > 0 && <div className="card"><h2>Worth another look</h2>{left.map((s) => <details key={s.id}><summary>{s.name}</summary><p><b>{s.end.q}</b></p>{s.end.code && <PyView code={s.end.code} />}<p>{s.end.options[s.end.answer]}. {s.end.why}</p></details>)}</div>}
        <a className="btn main" href="#portfolio">Go to my portfolio</a>
      </div>
    </div>
  )
}
