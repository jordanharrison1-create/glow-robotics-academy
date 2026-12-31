import { useState } from 'react'
import { byExample, byRules, KNOWN, right, SENSES, STRANGE, type Fruit, type Kind, type Rule } from '../../content/learn.ts'
import { Icon } from '../ui/icons.tsx'
import { cx } from '../ui/ui.tsx'
import { FruitPic } from './Fruit.tsx'

// Two sorters for the same fruit. On the left somebody writes the rules. On the right nobody does.

const NAME: Record<Kind, string> = { banana: 'Banana', apple: 'Apple' }
const Mark = ({ ok }: { ok: boolean }) => <Icon id={ok ? 'check' : 'x'} size={16} />

export function LearnLab() {
  const [rules, setRules] = useState<Rule[]>([{ on: 'yellow', op: '>', n: 7, then: 'banana' }]), [other, setOther] = useState<Kind>('apple')
  const [shown, setShown] = useState<string[]>(['b1', 'b3', 'a1', 'a4']), [met, setMet] = useState(false)
  const ex = KNOWN.filter((x) => shown.includes(x.id)), set = (i: number, r: Partial<Rule>) => setRules(rules.map((x, k) => (k === i ? { ...x, ...r } : x)))
  const rRight = KNOWN.filter((x) => right(x, byRules(x, rules, other).say)).length, rest = KNOWN.filter((x) => !shown.includes(x.id)), lRight = rest.filter((x) => { const b = byExample(x, ex); return b && right(x, b.say) }).length
  return (
    <div className="stack learn">
      <section className="card">
        <h2>1. Write the rules</h2><p className="mute">Two sensors measure each fruit. The sorter reads your rules from the top and does the first one that is true.</p>
        <ol className="learn-rules">{rules.map((r, i) => { const s = SENSES[r.on]; return (
          <li key={i}><span className="lr-in"><b>If</b><select aria-label={`Rule ${i + 1}, sensor`} value={r.on} onChange={(e) => set(i, { on: e.target.value as Rule['on'], n: e.target.value === 'long' ? 2 : 5 })}>{(Object.keys(SENSES) as Rule['on'][]).map((k) => <option key={k} value={k}>{SENSES[k].name}</option>)}</select><select aria-label={`Rule ${i + 1}, more or less`} value={r.op} onChange={(e) => set(i, { op: e.target.value as Rule['op'] })}><option value=">">is over</option><option value="<">is under</option></select><b className="mono">{r.n}</b></span>
            <input type="range" aria-label={`Rule ${i + 1}, number`} min={s.min} max={s.max} step={s.step} value={r.n} style={{ '--p': `${((r.n - s.min) / (s.max - s.min)) * 100}%` } as React.CSSProperties} onChange={(e) => set(i, { n: +e.target.value })} />
            <span className="lr-in">it is <select aria-label={`Rule ${i + 1}, answer`} value={r.then} onChange={(e) => set(i, { then: e.target.value as Kind })}><option value="banana">a banana</option><option value="apple">an apple</option></select>{rules.length > 1 && <button className="ib" aria-label={`Remove rule ${i + 1}`} onClick={() => setRules(rules.filter((_, k) => k !== i))}><Icon id="trash" size={18} /></button>}</span></li>) })}</ol>
        <div className="row"><span>Otherwise, it is <select aria-label="Otherwise" value={other} onChange={(e) => setOther(e.target.value as Kind)}><option value="apple">an apple</option><option value="banana">a banana</option></select></span>{rules.length < 3 && <button className="btn sm" onClick={() => setRules([...rules, { on: 'long', op: '>', n: 2, then: 'banana' }])}>Add a rule</button>}</div>
        <div className="learn-row">{KNOWN.map((x) => { const r = byRules(x, rules, other), ok = right(x, r.say); return <div key={x.id} className={cx('lf', ok ? 'ok' : 'no')}><FruitPic x={x} /><b>{x.name}</b><small className="mono">{x.long.toFixed(1)} long, {x.yellow} yellow</small><span><Mark ok={ok} />{NAME[r.say]}</span></div> })}</div>
        <p role="status"><b>{rRight} of {KNOWN.length} right.</b> {rRight === KNOWN.length ? 'Your rules sort every fruit on the table.' : 'Which one is wrong, and which rule sent it there?'}</p>
      </section>
      <section className="card">
        <h2>2. Teach by example</h2><p className="mute">No rules here. Tap the fruit to choose which ones the learner is shown. For anything new, it finds the three most like it and copies the answer.</p>
        <div className="learn-row">{KNOWN.map((x) => { const on = shown.includes(x.id); return <button key={x.id} className={cx('lf', on && 'on')} aria-pressed={on} onClick={() => setShown(on ? shown.filter((k) => k !== x.id) : [...shown, x.id])}><FruitPic x={x} /><b>{x.name}</b><span>{on ? 'Shown' : 'Not shown'}</span></button> })}</div>
        <Plot ex={ex} met={met} />
        <p role="status">{ex.length ? <>The colours are what it would say for any fruit measured there. Nobody drew that line. {rest.length > 0 && <><b>{lRight} of {rest.length} right</b> on the fruit you kept back.</>}</> : 'It has been shown nothing, so it knows nothing.'}</p>
      </section>
      <section className="card">
        <h2>3. Strangers</h2>
        {!met ? <><p>Five fruits that neither of them has met. Guess the scores first.</p><button className="btn main" style={{ justifySelf: 'start' }} onClick={() => setMet(true)}>Bring them in</button></> : <>
          <div className="scroll"><table className="learn-table"><thead><tr><th>Fruit</th><th>Your rules</th><th>The learner</th></tr></thead><tbody>
            {STRANGE.map((x) => { const r = byRules(x, rules, other), l = byExample(x, ex), rk = right(x, r.say), lk = !!l && right(x, l.say); return <tr key={x.id}><td><FruitPic x={x} size={44} /><b>{x.name}</b></td><td className={rk ? 'ok' : 'no'}><b><Mark ok={rk} />{NAME[r.say]}</b><small>{r.line < 0 ? 'No rule was true, so “otherwise”' : `Because of rule ${r.line + 1}`}</small></td><td className={lk ? 'ok' : 'no'}>{l ? <><b><Mark ok={lk} />{NAME[l.say]}</b><small>Most like: {l.near.map((n) => n.name.toLowerCase()).join(', ')}</small></> : 'Nothing to copy'}</td></tr> })}
          </tbody></table></div>
          <p>The lemon isn't either of them. Neither sorter said so, because nobody gave it that answer. A rule can be found and fixed. To fix the learner, all you can do is change what it is shown. Go back and try.</p></>}
      </section>
    </div>
  )
}

const W = 340, H = 220, L = 44, B = 34, px = (long: number) => L + ((long - 0.5) / 3.7) * (W - L - 10), py = (y: number) => H - B - (y / 10) * (H - B - 12)
function Plot({ ex, met }: { ex: Fruit[]; met: boolean }) {
  const cells = []
  for (let i = 0; i < 26; i++) for (let j = 0; j < 16; j++) { const l = byExample({ long: 0.5 + ((i + 0.5) / 26) * 3.7, yellow: ((j + 0.5) / 16) * 10 }, ex); if (l) cells.push(<rect key={`${i}.${j}`} x={px(0.5 + (i / 26) * 3.7)} y={py(((j + 1) / 16) * 10)} width={(W - L - 10) / 26 + 0.3} height={(H - B - 12) / 16 + 0.3} className={l.say} />) }
  return (
    <figure className="learn-plot"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`A map of what the learner would say. Long, yellow fruit is called a banana and round fruit an apple. It has been shown ${ex.length}.`}>
      {cells}<path d={`M${L} 12V${H - B}H${W - 10}`} className="ax" /><text x={L + 4} y={H - 8}>round</text><text x={W - 12} y={H - 8} textAnchor="end">long</text><text x={L - 6} y={H - B} textAnchor="end">0</text><text x={L - 6} y="20" textAnchor="end">10</text><text x="12" y={(H - B) / 2 + 20} transform={`rotate(-90 12 ${(H - B) / 2 + 20})`}>yellow</text>
      {met && STRANGE.map((x) => <g key={x.id} className="new"><path d={`M${px(x.long) - 4} ${py(x.yellow) - 4}l8 8m0-8l-8 8`} /></g>)}
      {ex.map((x) => <g key={x.id} className={`dot ${x.is}`}><circle cx={px(x.long)} cy={py(x.yellow)} r="6" /><text x={px(x.long)} y={py(x.yellow) + 3.5} textAnchor="middle">{x.is === 'banana' ? 'B' : 'A'}</text></g>)}
    </svg><figcaption>B: banana it was shown. A: apple it was shown.{met && ' Crosses: the strangers.'}</figcaption></figure>
  )
}
