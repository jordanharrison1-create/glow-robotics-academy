import { useEffect, useRef } from 'react'
import { Icon } from '../ui/icons.tsx'
import { moving } from '../ui/motion.ts'
import { Unit } from '../ui/unit.tsx'
import { settings } from '../store.ts'
import { asset, By, cx } from '../ui/ui.tsx'

/** The opening screen, laid out like the top of the asset sheet. The robot is drawn, then filled in. */
export function Hero() {
  return (
    <section className="hero">
      <div className="hero-in">
        <div className="hero-txt">
          <p className="kick mono"><b>01</b><i>/</i>Transition Year</p>
          <h1>Learn to program real‑world robots</h1>
          <p className="lead">Twelve weeks of robotics and coding. Nine robots, from an all-purpose rover to a humanoid, all in the browser. No kit to buy.</p>
          <div className="row"><a className="btn main slant" href="#m0-1">Start driving<Icon id="arrow" size={22} /></a><a className="btn frame" href="#teacher"><Icon id="users" size={18} />For teachers</a></div>
          <p className="slashes" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</p>
        </div>
        <div className="hero-pic"><div className="studio-wall" aria-hidden="true" /><Unit k="exo" draw eager alt="A grey armoured humanoid robot with bright eyes, from the waist up" /><i className="corners" aria-hidden="true" /></div>
      </div>
      <div className="hero-by"><By>Where Creativity Meets Coding</By></div>
    </section>
  )
}

/** What each part does, where it sits on the drawing (as a share of its width and height), and one line of the code that uses it. */
const PARTS: { t: string; p: string; code: string; at: [number, number]; r: number; tag: string }[] = [
  { t: 'It senses', p: 'The front sensors read distance and colour. Students turn those numbers into choices.', code: 'if robot.distance() < 10:', at: [0.29, 0.6], r: 0.135, tag: 'Sensor array' },
  { t: 'It thinks', p: 'The hub runs the program they wrote, one line at a time. They can watch every line.', code: 'for side in range(4):', at: [0.37, 0.36], r: 0.15, tag: 'Hub' },
  { t: 'It acts', p: 'Two motors turn code into movement, right to the centimetre.', code: 'robot.drive(60)', at: [0.68, 0.79], r: 0.21, tag: 'Drive motor' },
]
const mid = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)))
const soft = (x: number) => x * x * (3 - 2 * x)

/**
 * The rover as a working drawing that stays on screen while the page scrolls. The parts students program are
 * picked out one by one, then the whole robot is filled in. It is two pictures and a mask, so it stays smooth on
 * an old tablet.
 */
export function Anatomy() {
  const motion = settings.use((s) => s.motion)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current!
    if (!motion || !moving()) return
    const steps = [...el.querySelectorAll<HTMLElement>('.an-step')], marks = [...el.querySelectorAll<SVGGElement>('.an-mark')], pic = el.querySelector<HTMLElement>('.an-pic')!
    let raf = 0, cur = -1
    const f = () => {
      raf = 0
      const r = el.getBoundingClientRect(), want = mid(0, r.height - innerHeight, -r.top)
      cur = cur < 0 ? want : cur + (want - cur) * 0.16
      const n = steps.length, at = cur * n
      PARTS.forEach((p, i) => { const k = soft(mid(i + 0.75, i + 1.15, at)); pic.style.setProperty(`--n${i}`, String(k * p.r)); marks[i].style.opacity = String(k * (1 - mid(n - 0.8, n - 0.55, at))) ; marks[i].style.setProperty('--k', String(k)) })
      pic.style.setProperty('--fill', `${soft(mid(n - 1, n - 0.35, at)) * 104}%`)
      pic.style.setProperty('--zoom-in', String(1 + 0.05 * Math.sin(cur * Math.PI)))
      const on = Math.min(n - 1, Math.floor(at + 0.2))
      steps.forEach((s, i) => s.classList.toggle('on', i === on))
      if (Math.abs(want - cur) > 0.0004) raf = requestAnimationFrame(f)
    }
    const go = () => { if (!raf) raf = requestAnimationFrame(f) }
    addEventListener('scroll', go, { passive: true })
    addEventListener('resize', go)
    go()
    return () => { removeEventListener('scroll', go); removeEventListener('resize', go); cancelAnimationFrame(raf) }
  }, [motion])
  const W = 1400, H = 1157
  return (
    <section className={cx('anatomy', !motion && 'still')} ref={box}>
      <div className="an-stick">
        <i className="corners" aria-hidden="true" />
        <div className="an-pic">
          <img src={asset('art/unit/rover-line.webp')} width={W} height={H} alt="A working drawing of the all-purpose rover" loading="lazy" />
          <img className="an-full" src={asset('art/unit/rover.webp')} width={W} height={H} alt="" loading="lazy" />
          <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            {PARTS.map((p) => { const x = p.at[0] * W, y = p.at[1] * H, r = p.r * W; return <g key={p.t} className="an-mark"><circle cx={x} cy={y} r={r} /><circle className="thin" cx={x} cy={y} r={r + 16} /><path d={`M${x - r - 40} ${y}h40M${x + r} ${y}h40M${x} ${y - r - 40}v40M${x} ${y + r}v40`} /><text x={x + r + 50} y={y - 14}>{p.tag}</text></g> })}
          </svg>
        </div>
        <div className="an-txt">
          <div className="an-step on"><p className="kick mono"><b>02</b><i>/</i>R-01</p><h2>Every robot starts as a drawing</h2><p>This is the first one students program. Three of its parts matter most.</p></div>
          {PARTS.map((p) => <div key={p.t} className="an-step"><p className="kick mono">{p.tag}</p><h2>{p.t}</h2><p>{p.p}</p><code>{p.code}</code></div>)}
          <div className="an-step"><p className="kick mono"><b>R-01</b><i>/</i>Online</p><h2>Then it goes to work</h2><p>Their code drives it through warehouses, hospitals and collapsed buildings.</p><a className="btn main slant" href="#m0-1">Drive it now<Icon id="arrow" size={22} /></a></div>
        </div>
      </div>
    </section>
  )
}
