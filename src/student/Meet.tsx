import { now } from '../../engine/clock.ts'
import { useEffect, useRef, useState } from 'react'
import { ASKS, PEOPLE, type Person } from '../../content/people.ts'
import { patchProgress, progress, settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx } from '../ui/ui.tsx'
import { blank } from './Project.tsx'

/** Three questions to find out what someone really needs, before anyone designs anything. */
export function Meet({ onDone }: { onDone: () => void }) {
  const [who, setWho] = useState<Person | null>(null)
  if (!who) return (
    <div className="flood c-coral"><div className="wrap stack">
      <div><h1>Meet the person</h1><p>Everybody asks for a gadget. Your job is to find out what they need. Pick someone to interview.</p></div>
      <div className="meet-pick">{PEOPLE.map((p) => <button key={p.id} onClick={() => setWho(p)}><img src={asset(`art/${p.art}.webp`)} alt="" /><b>{p.who}</b><span>“{p.hello}”</span></button>)}</div>
      <p className="note">These people are made up, so you can practise. Later, interview somebody real.</p>
    </div></div>
  )
  return <Interview key={who.id} p={who} again={() => setWho(null)} onDone={onDone} />
}

function Interview({ p, again, onDone }: { p: Person; again: () => void; onDone: () => void }) {
  const [asked, setAsked] = useState<number[]>([])
  const [review, setReview] = useState(false)
  const [pick, setPick] = useState<number>()
  const chat = useRef<HTMLOListElement>(null)
  // On a phone the answer would otherwise appear above the screen
  useEffect(() => { if (asked.length) chat.current?.querySelectorAll('.me')[asked.length - 1]?.scrollIntoView({ block: 'center', behavior: settings.get().motion ? 'smooth' : 'auto' }) }, [asked.length])
  const left = ASKS - asked.length, good = asked.filter((i) => p.asks[i].good).length, right = pick === p.answer
  const use = () => { const old = progress.get().plan ?? blank; patchProgress({ plan: { ...old, user: p.user, need: p.need, site: p.site, zone: p.zone, py: old.site === p.site ? old.py : undefined, t: now() } }); onDone() }
  return (
    <div className="flood c-coral"><div className="wrap meet">
      <div className="meet-who"><img src={asset(`art/${p.art}.webp`)} alt="" /><p>{p.who}</p></div>
      <div className="stack">
        <ol ref={chat} className="chat" aria-live="polite">
          <li>{p.hello}</li>
          {asked.map((i) => [<li key={`q${i}`} className="me">{p.asks[i].q}</li>, <li key={`a${i}`}>{p.asks[i].a}</li>, review && <li key={`w${i}`} className={cx('verdict', p.asks[i].good && 'good')}><Icon id={p.asks[i].good ? 'check' : 'x'} size={18} /><span>{p.asks[i].why}</span></li>])}
        </ol>
        {left > 0 ? (
          <section className="meet-ask"><h2>{left === ASKS ? `You have time for ${ASKS} questions` : left === 1 ? 'One question left' : `${left} questions left`}</h2><div className="opts">{p.asks.map((a, i) => !asked.includes(i) && <button key={a.q} className="opt" onClick={() => setAsked([...asked, i])}>{a.q}</button>)}</div></section>
        ) : !review ? (
          <section className="meet-ask"><h2>What do they really need?</h2><div className="opts">{p.needs.map((n, i) => <button key={n.text} className={cx('opt', pick === i && (right ? 'right' : 'wrong'))} disabled={right} aria-pressed={pick === i} onClick={() => setPick(i)}>{n.text}{pick === i && <Icon id={right ? 'check' : 'x'} />}</button>)}</div>
            {pick !== undefined && <p className="why" role="status">{p.needs[pick].reply}</p>}
            {right && <button className="btn main" onClick={() => setReview(true)}>How good were my questions?<Icon id="next" size={18} /></button>}
            {pick !== undefined && !right && <button className="btn quiet" onClick={() => { setAsked([]); setPick(undefined) }}>Interview them again</button>}
          </section>
        ) : (
          <section className="meet-ask"><h2>{good === ASKS ? 'Three for three' : `${good} of ${ASKS} told you something useful`}</h2><p>{good === ASKS ? 'You asked about real events, not opinions. That is what designers are paid for.' : 'The best questions ask about the last time something happened. The weakest ask what people think of your idea.'}</p>
            <div className="row"><button className="btn main" onClick={use}>Design for this person<Icon id="next" size={18} /></button><button className="btn quiet" onClick={onDone}>I have my own person in mind</button><button className="btn quiet" onClick={again}>Interview someone else</button></div>
          </section>
        )}
      </div>
    </div></div>
  )
}
