import { useEffect, useRef, type ReactNode } from 'react'
import { settings } from '../store.ts'
import { asset, cx } from '../ui/ui.tsx'

// The front page. The robot stays on screen while the page scrolls: it turns, comes apart so you can see what does
// the sensing, the thinking and the moving, and goes back together. The pictures are 48 frames made in advance,
// so this runs smoothly on an old tablet too. At the end the other six robots come in for a team picture.

const N = 48
const frame = (i: number) => asset(`spin/f${String(i).padStart(2, '0')}.webp`)
const PARTS: [string, string, string][] = [
  ['It senses', 'Two sensors read distance and colour. Students turn those numbers into choices.', 'if robot.distance() < 10:'],
  ['It thinks', 'The hub runs the program they wrote, one line at a time. They can watch every line.', 'for side in range(4):'],
  ['It acts', 'Two motors turn code into movement, right to the centimetre.', 'robot.drive(60)'],
]
/** Who comes in, from which side (in screen widths and heights), and how far into the last act. */
const GANG: [string, number, number, number][] = [['humanoid', -0.7, 0, 0], ['arm', 0.7, 0, 0.08], ['dog', -0.6, 0, 0.2], ['courier', 0.6, 0, 0.28], ['drone', 0.35, -0.7, 0.4], ['cleaner', 0.8, 0, 0.5]]
/** Where the rover's part ends and the team picture begins. */
const SOLO = 0.78
const settle = (t: number) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2
const mid = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)))

export function Spin({ children }: { children: ReactNode }) {
  const motion = settings.use((s) => s.motion)
  const box = useRef<HTMLDivElement>(null), pin = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!motion) return
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
    const pics: (HTMLImageElement | undefined)[] = []
    let raf = 0, all = 0, drawn = -1, gone = false
    const load = (i: number) => new Promise<void>((ok) => { const m = new Image(); m.onload = () => { pics[i] = m; go(); ok() }; m.onerror = () => ok(); m.src = frame(i) })
    const pans = [...pin.current!.querySelectorAll<HTMLElement>('.pan')], gang = [...pin.current!.querySelectorAll<HTMLElement>('.gang img')]
    const draw = (want: number) => {
      // The nearest picture that has arrived, so scrolling never waits for the network
      let i = -1
      for (let k = 0; k < N && i < 0; k++) i = pics[want - k] ? want - k : pics[want + k] ? want + k : -1
      if (i < 0 || i === drawn) return
      drawn = i
      const c = cv.current!, g = c.getContext('2d')!, m = pics[i]!
      if (c.height !== m.height) { c.width = m.width; c.height = m.height }
      g.clearRect(0, 0, c.width, c.height)
      g.drawImage(m, 0, 0)
      pin.current!.classList.add('drawn')
    }
    const f = () => {
      raf = 0
      if (gone || !box.current || !pin.current) return
      const r = box.current!.getBoundingClientRect(), want = mid(0, r.height - innerHeight, -r.top + 60 * +(r.top < 0))
      all += (want - all) * 0.2
      const cur = Math.min(1, all / SOLO), team = mid(SOLO - 0.02, 0.96, all)
      draw(Math.round(cur * (N - 1)))
      pin.current!.style.setProperty('--g', String(1 - (1 - mid(0, 0.55, team)) ** 3))
      if (all > 0.3) gang.forEach((e) => { if (!e.getAttribute('src')) e.setAttribute('src', e.dataset.src!) }) // not needed for the first view, so not asked for yet
      gang.forEach((e, i) => {
        const [, dx, dy, at] = GANG[i], t = mid(at, at + 0.5, team), k = 1 - settle(t)
        e.style.transform = `translate(${dx * k * innerWidth}px, ${dy * k * innerHeight}px)`
        e.style.visibility = t ? 'visible' : 'hidden'
      })
      pin.current!.style.setProperty('--dark', String(mid(0.1, 0.22, cur) * (1 - mid(0.86, 0.97, cur))))
      const step = 0.24
      pans.forEach((p, i) => {
        const at = i ? 0.2 + (i - 1) * step : 0, end = i === pans.length - 1
        const o = end ? mid(0.25, 0.6, team) : i ? mid(at, at + 0.05, cur) * (1 - mid(at + step - 0.04, at + step, cur)) : 1 - mid(0.05, 0.13, cur)
        p.style.opacity = String(o)
        p.style.transform = `translateY(${end ? (1 - o) * 40 : (i ? (1 - mid(at, at + 0.06, cur)) * 60 : 0) - (i ? mid(at + step - 0.05, at + step, cur) : mid(0.05, 0.13, cur)) * 50}px)`
        p.classList.toggle('on', o > 0.02)
      })
      if (Math.abs(want - all) > 0.0005) raf = requestAnimationFrame(f)
    }
    const go = () => { if (!raf && !gone) raf = requestAnimationFrame(f) }
    // Every eighth picture first, then the ones between, so the turn works early and gets smoother
    const order = [0, ...[8, 4, 2, 1].flatMap((s) => Array.from({ length: N }, (_, i) => i).filter((i) => i % s === 0))].filter((x, i, a) => a.indexOf(x) === i)
    void (async () => { for (let i = 0; i < order.length && !gone; i += 6) { await Promise.all(order.slice(i, i + 6).map(load)); if (saving) return } })()
    addEventListener('scroll', go, { passive: true })
    go()
    return () => { gone = true; removeEventListener('scroll', go); cancelAnimationFrame(raf) }
  }, [motion])
  return (
    <div className="pinned" ref={box}>
      <section className="pin" ref={pin}>
        <div className="pin-dark" /><div className="halo" />
        <img src={asset('art/hero.webp')} alt="A white wheeled robot with coral trim, a screen on top and two round sensors at the front" fetchPriority="high" />
        {motion && <canvas ref={cv} aria-hidden="true" />}
        {motion && <div className="gang" aria-hidden="true">{GANG.map(([k]) => <img key={k} className={`g-${k}`} data-src={asset(`art/bot-${k}.webp`)} alt="" />)}</div>}
        <div className="pan on" style={{ opacity: 1 }}>{children}</div>
        {motion && PARTS.map(([h, t, c]) => <div key={h} className={cx('pan w')}><h2>{h}</h2><p>{t}</p><code>{c}</code></div>)}
        {motion && <div className="pan team"><h2>Then meet the other six</h2></div>}
      </section>
      {!motion && <div className="acts wrap">{PARTS.map(([h, t]) => <div key={h}><h2>{h}</h2><p>{t}</p></div>)}</div>}
    </div>
  )
}
