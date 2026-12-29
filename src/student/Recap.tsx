import { useEffect, useMemo, useState } from 'react'
import { student, useBackend } from '../api/client.ts'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { progress, settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { burst } from '../ui/motion.ts'
import { asset } from '../ui/ui.tsx'
import { recapOf, type Slide } from './recap.ts'

// The end-of-course film. Behind each line, the student's own program drives the robot.

const SECONDS = 7
export function Recap() {
  const name = useBackend((b) => student(b)?.user?.name ?? '')
  const slides = useMemo(() => recapOf(progress.get(), name), [name])
  const auto = settings.use((s) => s.motion)
  const [i, setI] = useState(0), [paused, setPaused] = useState(!auto)
  const n = slides.length
  useEffect(() => {
    if (paused || i >= n - 1) return
    const t = setTimeout(() => setI(i + 1), SECONDS * 1000)
    return () => clearTimeout(t)
  }, [i, paused, n])
  useEffect(() => { if (n && i === n - 1) burst(innerWidth / 2, innerHeight * 0.55, 60, 1.2) }, [i, n])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') setI((x) => Math.min(n - 1, x + 1)); if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1)); if (e.key === 'Escape') location.hash = 'portfolio' }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [n])
  if (!n) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Your story starts after three passes</h1><p>Finish three challenges and we will cut them into a short film of your robot.</p><a className="btn main" href="#home">Back to missions</a></div>
  const s = slides[i]
  return (
    <div className={`film c-${s.tone}`}>
      {s.run ? <Clip key={i} run={s.run} paused={paused} /> : <img className="film-bot" src={asset('art/unit/exo.webp')} alt="" />}
      <div className="film-bars" aria-hidden="true">{slides.map((_, k) => <i key={k}><b className={k < i ? 'full' : k === i && !paused ? 'run' : ''} style={{ animationDuration: `${SECONDS}s` }} /></i>)}</div>
      <div className="film-text" key={`t${i}`} aria-live="polite"><h1>{s.big}</h1><p>{s.small}</p>{i === n - 1 && <div className="row"><a className="btn main" href="#studio">Open Mission Studio</a><button className="btn line" onClick={() => setI(0)}>Watch it again</button></div>}</div>
      <div className="film-tools"><button className="ib" disabled={!i} onClick={() => setI(i - 1)} aria-label="Back one"><Icon id="back" /></button><button className="ib" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play' : 'Pause'}><Icon id={paused ? 'play' : 'pause'} /></button><button className="ib" disabled={i === n - 1} onClick={() => setI(i + 1)} aria-label="Forward one"><Icon id="next" /></button><a className="btn sm" href="#portfolio">Close</a></div>
    </div>
  )
}
export function Clip({ run: r, paused }: { run: NonNullable<Slide['run']>; paused: boolean }) {
  const sites = useMemo(() => [r.l.sites[0]], [r])
  const run = useRun(sites, { goal: r.l, onEnd: () => 'stop' })
  useEffect(() => { const t = setTimeout(() => { run.setSpeed(1.5); run.start(r.prog) }, 700); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (paused && run.state === 'running') run.pause(); else if (!paused && run.state === 'paused') run.resume() }, [paused]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="film-clip"><Stage run={run} title="" bare camera="chase" won={run.state === 'done' ? 3 : 0} /></div>
}
