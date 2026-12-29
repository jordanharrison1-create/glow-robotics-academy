import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Icon } from '../ui/icons.tsx'
import type { Sim } from '../../engine/sim.ts'
import type { Run } from './useRun.ts'

// Going back over a run that has finished. The engine always gives the same answer, so any moment can
// be worked out again: where everything was, what the sensors read and which block was running.

/** Plays a finished run again from wherever it is, without asking React to draw every frame. */
export function useReplay(run: Run) {
  const [playing, setPlaying] = useState(false)
  const r = useRef(run)
  r.current = run
  useEffect(() => {
    if (!playing) return
    const end = r.current.length()
    let raf = 0, last = 0, told = 0, t = r.current.at ?? end
    if (t >= end - 0.05) t = 0
    const loop = (now: number) => {
      t = Math.min(end, t + (last ? Math.min(100, now - last) / 1000 : 0))
      last = now
      const tell = now - told > 90 || t >= end
      if (tell) told = now
      r.current.seek(t, !tell)
      if (t < end) raf = requestAnimationFrame(loop)
      else setPlaying(false)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing])
  return [playing, setPlaying] as const
}

/** The things worth jumping to. */
const NOTE = { bump: 'Bump', water: 'Water', edge: 'Edge', miss: 'Missed grab' } as const
const troubles = (s: Sim | null) => (s?.events ?? []).flatMap((e) => (e.type in NOTE ? [{ t: e.t, name: NOTE[e.type as keyof typeof NOTE] }] : []))
/** Goes to the moment before the first thing went wrong. Shows nothing if nothing did. */
export function Jump({ run }: { run: Run }) {
  const m = troubles(run.live.current.whole ?? run.live.current.sim)[0]
  return m ? <button className="btn quiet" onClick={() => run.seek(Math.max(0, m.t - 0.4))}>Before the {m.name.toLowerCase()}</button> : null
}
export function Rewind({ run }: { run: Run }) {
  const [playing, setPlaying] = useReplay(run)
  const end = run.length(), at = run.at ?? end, s = run.live.current.sim, whole = run.live.current.whole ?? s
  const marks = troubles(whole).filter((m, i, a) => !i || m.t - a[i - 1].t > end * 0.04).slice(0, 8)
  const go = (t: number) => { setPlaying(false); run.seek(t) }
  const did = s?.log[s.log.length - 1] ?? 'Ready to start.'
  return (
    <div className="rewind">
      <div className="rw-row">
        <button className="rw-play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}><Icon id={playing ? 'pause' : 'play'} size={18} /></button>
        <div className="rw-track">
          <input type="range" min={0} max={end} step={0.1} value={at} onChange={(e) => go(+e.target.value)} style={{ '--p': `${(at / (end || 1)) * 100}%` } as CSSProperties} aria-label="Move through the run" aria-valuetext={`${at.toFixed(1)} seconds. ${did}`} />
          {marks.map((m, i) => <i key={i} style={{ '--f': m.t / (end || 1) } as CSSProperties} />)}
        </div>
        <b className="mono">{at.toFixed(1)} s</b>
      </div>
      <p>{did}</p>
    </div>
  )
}
