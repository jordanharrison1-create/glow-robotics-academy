import { useEffect, useMemo, useRef, useState } from 'react'
import { programOf } from '../../content/levels.ts'
import { findLevel } from '../../content/find.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import { toPython } from '../../engine/python.ts'
import type { RobotKind } from '../../engine/types.ts'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx } from '../ui/ui.tsx'

// The robots at work, live, on the front page. Each clip is a real mission running its real program in the
// same 3D the students use. It runs only while it is on screen, and waits to be asked on small or slow devices.

const CLIPS: [id: string, robot: RobotKind, what: string][] = [
  ['f-dog-stairs', 'dog', 'Climbs to a gauge nobody can reach on wheels'], ['f-drone-tower', 'drone', 'Rises past a turbine tower and lands on the pad'], ['f-arm-first', 'arm', 'Lifts a part off the line and sets it on the tray'],
  ['f-street-doors', 'courier', 'Drops parcels at the right doors'], ['f-worker-line', 'worker', 'Moves boxes to the pallet'], ['f-home-fetch', 'humanoid', 'Finds the right box and brings it over'],
]
const slow = () => innerWidth < 760 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4

export function Reel() {
  const motion = settings.use((s) => s.motion && s.quality !== 'low')
  const box = useRef<HTMLDivElement>(null)
  const [n, setN] = useState(0), [play, setPlay] = useState(motion && !slow()), [seen, setSeen] = useState(false)
  useEffect(() => { const o = new IntersectionObserver((e) => setSeen(e[e.length - 1].isIntersecting), { threshold: 0.35 }); o.observe(box.current!); return () => o.disconnect() }, [])
  const [id, robot, what] = CLIPS[n], l = findLevel(id)!, kind = l.sites[0].kind
  const pick = (i: number) => { setN(i); setPlay(true) }
  return (
    <div className="live" ref={box}>
      <div className="live-view" style={{ backgroundImage: `url(${asset(`art/${kind}.webp`)})` }}>
        {play && seen && <Scene key={id} id={id} onDone={() => setN((n + 1) % CLIPS.length)} />}
        <i className="corners" aria-hidden="true" />
        <p className="live-tag mono"><i className={cx(play && seen && 'on')} />{play && seen ? 'Running live' : 'Ready'}</p>
        <button className="ib live-play" onClick={() => setPlay(!play)} aria-label={play ? 'Stop the robots' : 'Watch the robots work'}><Icon id={play ? 'pause' : 'play'} size={24} /></button>
      </div>
      <div className="live-bar"><div><p className="kick mono">{SITE_KINDS[kind].name}</p><h3>{what}</h3></div><a className="btn" href={`#level-${id}`}>Program it yourself<Icon id="next" size={18} /></a></div>
      <div className="live-pick" role="group" aria-label="Choose a robot to watch">{CLIPS.map(([c, r, w], i) => <button key={c} aria-pressed={i === n} aria-label={w} onClick={() => pick(i)}><img src={asset(`art/unit/${r}-s.webp`)} alt="" loading="lazy" /></button>)}</div>
      <span className="sr" aria-live="off">{robot}</span>
    </div>
  )
}
function Scene({ id, onDone }: { id: string; onDone: () => void }) {
  const l = findLevel(id)!, sites = useMemo(() => [l.sites[0]], [l]), prog = useMemo(() => programOf(l.model), [l]), py = useMemo(() => toPython(prog), [prog])
  const run = useRun(sites, { goal: l, onEnd: () => 'stop' }), done = useRef(onDone)
  done.current = onDone
  useEffect(() => { const t = setTimeout(() => run.start(prog), 1500); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (run.state !== 'done') return; const t = setTimeout(() => done.current(), 2600); return () => clearTimeout(t) }, [run.state])
  const line = py.text.split('\n')[(py.lines[run.active] ?? 0) - 1]?.trim()
  return <div className="live-scene"><Stage run={run} title="" bare camera={l.sites[0].robot === 'arm' ? 'auto' : 'chase'} won={run.state === 'done' ? 3 : 0} />{line && <code className="live-line" key={line}>{line}</code>}</div>
}
