import { useEffect, useState } from 'react'
import { voteOf, type Live } from '../../content/live.ts'
import type { Part } from '../../content/lessons.ts'
import { useBackend } from '../api/client.ts'
import { lineUp, liveCount, setLive, watchClass } from '../api/live.ts'
import { CountUp } from '../ui/CountUp.tsx'
import { Icon } from '../ui/icons.tsx'
import { cx } from '../ui/ui.tsx'
import { useClass } from './data.ts'

/** Follows the lesson player and passes each move on to the class. */
export function useLive(m: string, k: Part) {
  const { cls } = useClass()
  const demo = useBackend((b) => b.status === 'demo')
  const id = cls?.id ?? ''
  const c = liveCount.use((x) => x)
  const [err, setErr] = useState('')
  const on = c.live?.m === m ? c.live : null
  const send = (p: Partial<Live> | null) => { setErr(''); void setLive(id, p && { m, k, eyes: false, vote: false, ...(on?.k === k ? on : {}), ...p }, voteOf(m).options.length).catch((e: Error) => setErr(e.message)) }
  useEffect(() => (id ? watchClass(id) : undefined), [id])
  // Turning the page in the lesson player moves the class on, and closes any vote
  useEffect(() => { if (on && on.k !== k) send({ k, vote: false, eyes: false }) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  return { id, on, c, send, err, demo }
}
export type LiveState = ReturnType<typeof useLive>
export function LiveButtons({ l }: { l: LiveState }) {
  const up = lineUp.use((x) => x)
  if (!l.id) return null
  return l.on ? (
    <>
      {!up && <span className="pill warn" role="status">Not connected. Trying again</span>}
      <button className={cx('btn sm', l.on.eyes ? 'main' : '')} aria-pressed={l.on.eyes} onClick={() => l.send({ eyes: !l.on!.eyes })}><Icon id="eye" size={16} />{l.on.eyes ? 'Screens back on' : 'Eyes up'}</button>
      <button className="btn sm live-on" onClick={() => l.send(null)}><i className="live-dot" />{l.c.here} joined. Stop live</button>
    </>
  ) : <button className="btn sm" onClick={() => l.send({})}><i className="live-dot off" />Go live</button>
}
/** The class vote, big enough to read from the back row. */
export function VoteBoard({ l, m }: { l: LiveState; m: string }) {
  if (!l.on) return null
  const v = voteOf(m), total = l.c.votes.reduce((a, b) => a + b, 0), top = Math.max(1, ...l.c.votes)
  if (!l.on.vote) return <button className="btn main vote-go" onClick={() => l.send({ vote: true })}><Icon id="chart" size={18} />Vote on it</button>
  return (
    <div className="vote" aria-label={`${total} votes`}>
      {v.options.map((o, i) => <div key={o} className={`vote-row c-${(['teal', 'coral', 'amber', 'blue'] as const)[i % 4]}`}><b>{o}</b><span className="vote-bar"><i style={{ width: `${((l.c.votes[i] ?? 0) / top) * 100}%` }} /></span><strong className="mono"><CountUp to={l.c.votes[i] ?? 0} ms={300} /></strong></div>)}
      <div className="row"><span className="mute grow">{total} of {l.c.here} have voted. Nobody's name is kept.</span><button className="btn sm" onClick={() => l.send({ vote: false })}>Close the vote</button></div>
    </div>
  )
}
