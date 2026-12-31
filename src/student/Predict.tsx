import { useMemo, useRef, useState } from 'react'
import { askOf, closeness, dailyRounds, lastTurn, squares } from '../../content/daily.ts'
import { FINISHES, dayKey, moduleDone } from '../../content/game.ts'
import { programOf } from '../../content/levels.ts'
import { runAll } from '../../engine/sim.ts'
import { toPython } from '../../engine/python.ts'
import type { Site } from '../../engine/types.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyView } from '../editor/Python.tsx'
import { SiteMap, type MapHandle } from '../lab/SiteMap.tsx'
import { useRun } from '../lab/useRun.ts'
import { saveDaily, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { Bar, CopyButton } from '../ui/ui.tsx'

/** Read a program, tap where the robot will stop, then watch it run. */
export function PredictRound({ site, code, onDone, python, ask, target }: { site: Site; code: string; ask: string; /** The spot to find, when it is not where the robot stops. */ target?: { x: number; y: number }; python?: boolean; onDone: (score: number, cm: number) => void }) {
  const program = useMemo(() => programOf(code), [code])
  const last = useMemo(() => runAll(site, program), [site, program]), end = target ?? last
  const [g, setG] = useState<{ x: number; y: number } | null>(null)
  const map = useRef<MapHandle>(null)
  const finish = useProgress((p) => FINISHES.find((f) => f.id === p.look.finish)?.hex)
  const run = useRun(useMemo(() => [site], [site]), { onEnd: () => { const cm = Math.hypot(g!.x - end.x, g!.y - end.y); onDone(closeness(cm), cm); return 'stop' } })
  const raf = useRef(0)
  const play = () => {
    run.start(program)
    let last = 0
    const loop = (t: number) => {
      const s = run.live.current.sim
      tickRef.current(last ? Math.min(80, t - last) : 16)
      last = t
      map.current?.update(s)
      if (s && s.status === 'running') raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)
  }
  const tickRef = useRef(run.tick)
  tickRef.current = run.tick
  const put = (e: React.PointerEvent<HTMLDivElement>) => {
    if (run.state !== 'idle') return
    const svg = e.currentTarget.querySelector('svg')!
    const m = svg.getScreenCTM()!.inverse()
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    setG({ x: Math.min(site.w, Math.max(0, q.x)), y: Math.min(site.h, Math.max(0, q.y)) })
  }
  const key = (e: React.KeyboardEvent) => {
    const d = { ArrowUp: [0, -5], ArrowDown: [0, 5], ArrowLeft: [-5, 0], ArrowRight: [5, 0] }[e.key]
    if (!d || run.state !== 'idle') return
    e.preventDefault()
    const o = g ?? { x: site.start.x, y: site.start.y }
    setG({ x: Math.min(site.w, Math.max(0, o.x + d[0])), y: Math.min(site.h, Math.max(0, o.y + d[1])) })
  }
  const rel = g && `${Math.abs(Math.round(site.start.y - g.y))} cm ${g.y < site.start.y ? 'up' : 'down'} and ${Math.abs(Math.round(g.x - site.start.x))} cm ${g.x < site.start.x ? 'left' : 'right'} of the start`
  return (
    <div className="split">
      <div className="view">
        <div className="tapmap" onPointerDown={put} onKeyDown={key} tabIndex={0} role="application" aria-label={`Map. Use the arrow keys to move your marker. ${rel ? `Marker is ${rel}.` : ''}`}>
          <SiteMap ref={map} site={site} finish={finish}>
            {g && <g transform={`translate(${g.x} ${g.y})`}><circle r="5.5" fill="#fcbf1a" fillOpacity=".25" stroke="#fcbf1a" strokeWidth="1.2" /><path d="M-3 0H3M0-3V3" stroke="#fcbf1a" strokeWidth="1.2" /></g>}
            {run.state === 'done' && g && <path d={`M${g.x} ${g.y}L${end.x} ${end.y}`} stroke="#fff" strokeWidth=".8" strokeDasharray="2 1.5" />}
          </SiteMap>
        </div>
      </div>
      <div className="side">
        <h2>{ask}</h2>
        <p className="note">Grid squares are 10 cm. The arrow on the robot shows its front.</p>
        <div className="code-card">{python ? <PyView code={toPython(program).text} active={undefined} /> : <Blocks program={program} blocks={[]} site={site} active={run.active} />}</div>
        {run.state === 'idle' && <button className="btn main" disabled={!g} onClick={play}><Icon id="play" size={18} />{g ? 'Check my guess' : 'Tap the map first'}</button>}
        {run.state === 'running' && <p className="note" role="status">Running</p>}
      </div>
    </div>
  )
}

export function Daily() {
  const day = dayKey()
  const played = useProgress((p) => p.daily[day])
  const [practice, setPractice] = useState(0)
  const rounds = useMemo(() => dailyRounds(practice ? `${day}-p${practice}` : day), [day, practice])
  const [i, setI] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const [last, setLast] = useState<{ score: number; cm: number } | null>(null)
  const [open, setOpen] = useState(played === undefined)
  const ask = askOf(day, useProgress((p) => moduleDone(p, 'm8')))
  const total = scores.reduce((a, b) => a + b, 0)
  if (!open || i >= rounds.length)
    return (
      <div className="wrap narrow intro" style={{ minHeight: '70dvh', textAlign: 'center' }}>
        <h1>{open ? total : played} of 500</h1>
        <p className="mute">{open ? (total > 420 ? 'You read code like a robot. That is a compliment.' : total > 280 ? 'Solid. Watch the turns: most misses come from facing the wrong way.' : 'Try turning your body, or a pen, as you read each line. It helps more than you would think.') : 'You have played today. Five new rounds tomorrow.'}</p>
        {scores.length > 0 && <div className="row" style={{ justifyContent: 'center' }}>{scores.map((s, k) => <span key={k} className="pill mono">{s}</span>)}</div>}
        {scores.length > 0 && !practice && <div className="row" style={{ justifyContent: 'center' }}><span aria-hidden="true" style={{ fontSize: '1.6rem', letterSpacing: 4 }}>{squares(scores)}</span><CopyButton text={`Where Will It Stop? ${new Date(`${day}T12:00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })}, ${total} of 500\n${squares(scores)}`} >Copy to share</CopyButton></div>}
        <div className="row" style={{ justifyContent: 'center' }}><button className="btn" onClick={() => { setPractice(practice + 1); setI(0); setScores([]); setLast(null); setOpen(true) }}>Practise five more</button><a className="btn main" href="#home">Back to missions</a></div>
      </div>
    )
  const r = rounds[i]
  return (
    <div className="with-path">
      <div className="path" style={{ alignItems: 'center', height: 58 }}><b>Round {i + 1} of 5</b><span className="grow"><Bar part={(i + (last ? 1 : 0)) / 5} label="Rounds played" /></span><b className="mono">{total}</b>{practice > 0 && <span className="pill">Practice</span>}</div>
      <div style={{ position: 'relative' }}>
        <PredictRound key={`${practice}-${i}`} site={r.site} code={r.code} ask={ask === 'turn' ? 'Tap where the robot makes its last turn.' : 'Tap where the robot will stop.'} target={ask === 'turn' ? lastTurn(r.site, r.code) : undefined} python={ask === 'python'} onDone={(score, cm) => { setLast({ score, cm }); setScores([...scores, score]) }} />
        {last && <div className="result ok" style={{ position: 'fixed' }} role="status"><h3>{last.score === 100 ? 'Bullseye. 100' : `${last.score} of 100`}</h3><p>Your marker was {Math.round(last.cm)} cm from {ask === 'turn' ? 'where it last turned' : 'where it stopped'}.</p><button className="btn main" autoFocus onClick={() => { if (i === 4 && !practice) saveDaily(day, scores.reduce((a, b) => a + b, 0)); setLast(null); setI(i + 1) }}>{i === 4 ? 'See my score' : 'Next round'}<Icon id="next" size={18} /></button></div>}
      </div>
    </div>
  )
}
