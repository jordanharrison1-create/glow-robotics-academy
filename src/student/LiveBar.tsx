import { useEffect } from 'react'
import { guide, voteOf } from '../../content/live.ts'
import { useBackend } from '../api/client.ts'
import { lineUp, liveNow, sendVote } from '../api/live.ts'
import { useHash } from '../nav.ts'
import { Icon } from '../ui/icons.tsx'

/** What the teacher's live lesson shows on a student's screen: where to go, a quick vote, and "eyes up". */
export default function LiveBar() {
  const up = lineUp.use((x) => x), { live, mine } = liveNow.use((x) => x)
  const demo = useBackend((b) => b.status === 'demo')
  const at = useHash()
  const eyes = !!live?.eyes
  useEffect(() => {
    const page = document.querySelectorAll<HTMLElement>('main, .top, .tabbar')
    page.forEach((e) => { e.inert = eyes })
    return () => page.forEach((e) => { e.inert = false })
  }, [eyes, at])
  if (!live) return null
  if (eyes) return (
    <div className="eyes" role="alert"><h1>Eyes on the board</h1><p>Your work is saved. This screen comes back in a moment.</p>{demo && <button className="btn line" onClick={() => liveNow.set({ live: { ...live, eyes: false }, mine })}>This is a demo. Let me back in</button>}</div>
  )
  const g = guide(live), here = `#${at}` === g.href || (g.stage === 0 && at === g.module.id), v = voteOf(live.m)
  return (
    <aside className="livebar" aria-label="Live lesson">
      <div className="live-row" role="status"><i className="live-dot" /><span className="grow">{!up && <b className="warn-t">Not connected to the class. Trying again. </b>}<b>{g.module.title}</b> {here ? `You are with the class: ${g.step}.` : `The class is on ${g.step}.`}</span>{!here && <a className="btn sm main" href={g.href}>Go there<Icon id="next" size={16} /></a>}</div>
      {live.vote && (
        <div className="live-vote"><h2>{v.ask}</h2><div className="picks">{v.options.map((o, i) => <button key={o} aria-pressed={mine === i} onClick={() => sendVote(i)}>{o}</button>)}</div><p className="note" role="status">{mine === null ? 'No names are shown on the board.' : 'Sent. You can change your mind until the vote closes.'}</p></div>
      )}
    </aside>
  )
}
