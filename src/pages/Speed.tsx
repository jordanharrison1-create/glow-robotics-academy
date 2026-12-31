import { useEffect, useMemo, useRef, useState } from 'react'
import { brainCode, STARTER } from '../../engine/arena.ts'
import { whBlocked } from '../../content/sites.ts'
import { streetBusy } from '../../content/fleet-sites.ts'
import { programOf } from '../../content/levels.ts'
import { useRun } from '../lab/useRun.ts'
import { Stage } from '../lab/Stage.tsx'
import { ArenaPage } from '../student/Arena.tsx'
import { settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { CopyButton } from '../ui/ui.tsx'

/** Measures how smoothly this device draws the three heaviest kinds of page. The number that matters is on a real school tablet. */
type Res = { avg: number; low: number }
const PARTS = [['Warehouse', 12], ['Street, with people and traffic', 12], ['Robot football', 25]] as const
const LONG = 'robot.drive(30)\nrobot.turn(90)\nrobot.drive(45)\nrobot.turn(-90)\nrobot.drive(40)\nrobot.turn(180)\nrobot.drive(40)\nrobot.turn(90)\nrobot.drive(40)\nrobot.wait(5)'

function frames(seconds: number, done: (r: Res) => void) {
  const gaps: number[] = []
  let last = 0, id = 0
  const t0 = performance.now()
  const f = (t: number) => {
    // The first second is spent loading, and says nothing about how it runs.
    if (last && t - t0 > 1000) gaps.push(t - last)
    last = t
    if (t - t0 < seconds * 1000) { id = requestAnimationFrame(f); return }
    const s = gaps.sort((a, b) => a - b)
    done(s.length ? { avg: 1000 / (s.reduce((a, b) => a + b, 0) / s.length), low: 1000 / s[Math.floor(s.length * 0.95)] } : { avg: 0, low: 0 })
  }
  id = requestAnimationFrame(f)
  return () => cancelAnimationFrame(id)
}
function Place({ busy, on, done }: { busy: boolean; on: boolean; done: (r: Res) => void }) {
  const sites = useMemo(() => [busy ? streetBusy(3, 5) : whBlocked], [busy])
  const run = useRun(sites, { onEnd: () => 'stop' }), { start } = run
  useEffect(() => { if (!on) return; start(programOf(LONG)); return frames(busy ? PARTS[1][1] : PARTS[0][1], done) }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Stage run={run} title={busy ? 'Street' : 'Warehouse'} />
}
function Football({ done }: { done: (r: Res) => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let stop = () => {}
    const t = setInterval(() => { const b = box.current?.querySelector<HTMLButtonElement>('.drive-card .btn.main'); if (!b || b.disabled) return; clearInterval(t); b.click(); stop = frames(PARTS[2][1], done) }, 400)
    return () => { clearInterval(t); stop() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const code = brainCode('football', 'rover', STARTER.football)
  return <div ref={box} style={{ position: 'relative', height: '100%', transform: 'translateZ(0)' }}><ArenaPage id={`show.football.7.${code}.${code}.One.Two`} /></div>
}
export function Speed() {
  const [at, setAt] = useState(-1), [res, setRes] = useState<Res[]>([])
  const take = (r: Res) => { setRes((o) => [...o, r]); setAt((n) => n + 1) }
  const over = at >= PARTS.length, worst = over ? Math.min(...res.map((r) => r.avg)) : 0
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const text = `${PARTS.map(([n], i) => (res[i] ? `${n}: average ${res[i].avg.toFixed(0)} pictures a second, slowest moments ${res[i].low.toFixed(0)}` : '')).filter(Boolean).join('. ')}. Screen ${innerWidth} by ${innerHeight}. View ${settings.get().view}. Page ready in ${nav ? (nav.domContentLoadedEventEnd / 1000).toFixed(1) : '?'} s.`
  return (
    <div className="wrap narrow stack">
      <h1>Speed test</h1>
      <p className="mute">Runs a warehouse, a busy street and a football match, about a minute in all, and counts how often the picture is redrawn. 30 a second or more feels smooth.</p>
      <div style={{ height: 'min(52dvh, 460px)', borderRadius: 16, overflow: 'hidden' }}>{at === 2 ? <Football done={take} /> : <Place key={at === 1 ? 'street' : 'warehouse'} busy={at === 1} on={at === 0 || at === 1} done={take} />}</div>
      <button className="btn main" onClick={() => { setRes([]); setAt(0) }} disabled={at >= 0 && !over}><Icon id="play" size={18} />{at >= 0 && !over ? `Measuring ${at + 1} of ${PARTS.length}: ${PARTS[at][0]}` : over ? 'Run it again' : 'Start the test'}</button>
      {over && <div className="card" role="status"><h2>{worst >= 50 ? 'Very smooth' : worst >= 30 ? 'Smooth enough' : 'Too slow'}</h2><ul>{PARTS.map(([n], i) => <li key={n}>{n}: <b>{res[i].avg.toFixed(0)}</b> a second</li>)}</ul>{worst < 30 && <p>Choose the flat map or low 3D detail in Settings and try again.</p>}<small>{text}</small><CopyButton text={text} /></div>}
    </div>
  )
}
