import { useEffect, useRef, useState } from 'react'
import { whBlocked } from '../../content/sites.ts'
import { programOf } from '../../content/levels.ts'
import { useRun } from '../lab/useRun.ts'
import { Stage } from '../lab/Stage.tsx'
import { settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { CopyButton } from '../ui/ui.tsx'

/** Measures how smoothly this device draws the robot. The number that matters is on a real school tablet. */
export function Speed() {
  const sites = useRef([whBlocked])
  const run = useRun(sites.current, { onEnd: () => 'stop' })
  const [res, setRes] = useState<{ avg: number; low: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const raf = useRef(0)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const start = () => {
    setBusy(true)
    setRes(null)
    run.start(programOf('robot.drive(30)\nrobot.turn(90)\nrobot.drive(45)\nrobot.turn(-90)\nrobot.drive(60)\nrobot.turn(180)\nrobot.drive(60)\nrobot.turn(90)\nrobot.drive(40)'))
    const gaps: number[] = []
    let last = 0
    const t0 = performance.now()
    const f = (t: number) => {
      if (last) gaps.push(t - last)
      last = t
      if (t - t0 < 8000) raf.current = requestAnimationFrame(f)
      else {
        const s = gaps.slice(10).sort((a, b) => a - b)
        const avg = 1000 / (s.reduce((a, b) => a + b, 0) / s.length)
        setRes({ avg, low: 1000 / s[Math.floor(s.length * 0.95)] })
        setBusy(false)
      }
    }
    raf.current = requestAnimationFrame(f)
  }
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const text = res ? `Average ${res.avg.toFixed(0)} frames a second, slowest moments ${res.low.toFixed(0)}. Screen ${innerWidth} by ${innerHeight}. View ${settings.get().view}. Page ready in ${nav ? (nav.domContentLoadedEventEnd / 1000).toFixed(1) : '?'} s.` : ''
  return (
    <div className="wrap narrow stack">
      <h1>Speed test</h1>
      <p className="mute">Runs the busiest site for eight seconds and counts how often the picture refreshes. 30 a second or more feels smooth.</p>
      <div style={{ height: 'min(52dvh, 460px)', borderRadius: 16, overflow: 'hidden' }}><Stage run={run} title="Warehouse" /></div>
      <button className="btn main" onClick={start} disabled={busy}><Icon id="play" size={18} />{busy ? 'Measuring' : 'Start the test'}</button>
      {res && <div className="card" role="status"><h2>{res.avg >= 50 ? 'Very smooth' : res.avg >= 30 ? 'Smooth enough' : 'Too slow'}</h2><p>{text}</p>{res.avg < 30 && <p>Choose the flat map or low 3D detail in Settings and try again.</p>}<CopyButton text={text}>Copy the result</CopyButton></div>}
    </div>
  )
}
