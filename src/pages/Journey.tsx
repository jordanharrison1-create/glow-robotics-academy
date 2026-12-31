import { useEffect, useRef, useState } from 'react'
import { onLost } from '../ui/lost.ts'
import { MODULES } from '../../content/modules.ts'
import type { Journey as World } from '../three/journey.ts'
import { levelNow, settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx } from '../ui/ui.tsx'

// The twelve weeks on the front page: one 3D set that the camera travels through as the page scrolls. The robots
// hand over to each other along the way. With movement off, or on a device that can't draw it, it is a list.

/** Who is on the set each week, and one line of what happens there. */
const SCENES: [unit: string, line: string][] = [
  ['R-01 All-purpose rover', 'The bay door is up and the rover makes its first move.'], ['R-01 All-purpose rover', 'It comes apart so you can see what each piece does.'], ['Q-04 Quadcopter', 'Take off, fly the rings, in the right order.'],
  ['M-01 Mower', 'One side, one corner, four times.'], ['M-01 Mower', 'A hard route becomes five easy ones.'], ['D-02 Delivery robot', 'It sees the van and waits.'], ['K-09 Quadruped', 'If there are steps, climb. If it is low, crouch.'],
  ['R-01 All-purpose rover', 'It hits the block. Wind it back and find out why.'], ['A-01 Robot arm', 'The same program, now written in Python.'], ['M-01 Mower', 'No route given. It finds its own way.'], ['H-01 Home humanoid', 'Somebody needed a hand, so they built one.'], ['All nine units', 'Everything they can do, on one stage.'],
]
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function Journey() {
  const motion = settings.use((s) => s.motion), picked = settings.use((s) => s.quality)
  const [flat, setFlat] = useState(false)
  if (!motion || flat || settings.get().view === '2d') return <Weeks />
  return <Film key={picked} onFail={() => setFlat(true)} />
}
/** The same twelve weeks as a plain list of links. */
function Weeks() {
  return <div className="wrap"><ol className="weeks jy-list">{MODULES.map((m) => <li key={m.id}><a href={`#${m.id}-1`}><b className="wk"><img src={asset(`art/s/${m.id}.webp`)} alt="" loading="lazy" /><i className="mono">{String(m.n + 1).padStart(2, '0')}</i></b><span><b>{m.title}</b><small>{m.idea}</small></span></a></li>)}</ol></div>
}

function Film({ onFail }: { onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null)
  const [n, setN] = useState(0), [ready, setReady] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => {
    const el = box.current!, v = view.current!
    let world: World | null = null, dead = false, raf = 0, last = 0, cur = -1, seen = false, shown = -1
    const want = () => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - v.clientHeight), 0, 1) * 12 }
    const size = () => { if (!world) return; const wide = v.clientWidth > 900; world.room = wide ? [0.15, 0] : [0, 0.13]; world.resize(v.clientWidth, v.clientHeight) }
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!world || document.hidden) return
      const to = want()
      // Follow the page closely, but never faster than the robots can be seen to move
      if (cur < 0 || Math.abs(to - cur) > 3) cur = to
      else { const gap = to - cur, go = gap * (1 - Math.exp(-dt * 6)); cur += clamp(go, -dt * 2.6, dt * 2.6) }
      world.u = cur
      world.frame(dt)
      bar.current?.style.setProperty('--k', String(cur / 12))
      const k = clamp(Math.floor(cur + 0.04), 0, 11)
      if (k !== shown) setN((shown = k))
    }
    const wake = () => { if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } else if (!seen && raf) { cancelAnimationFrame(raf); raf = 0 } }
    const near = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; near.disconnect(); setBusy(true); void start() }, { rootMargin: '900px' })
    const start = async () => {
      const [j, w] = await Promise.all([import('../three/journey.ts'), import('../three/world.ts')])
      if (dead) return
      if (!w.webglWorks()) return onFail()
      const level = levelNow(w.guessLevel)
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden', 'true')
      onLost(canvas, () => !dead && onFail())
      try { world = new j.Journey(canvas, level) } catch { return onFail() }
      world.onSlow = () => !dead && onFail()
      v.prepend(canvas)
      size()
      cur = -1
      if (location.search.includes('jy')) (window as unknown as { jy: World }).jy = world
      setReady(true)
    }
    near.observe(el)
    const on = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() })
    on.observe(el)
    const ro = new ResizeObserver(size)
    ro.observe(v)
    const move = (e: PointerEvent) => { if (world && e.pointerType === 'mouse') world.look = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 } }
    addEventListener('pointermove', move, { passive: true })
    return () => { dead = true; cancelAnimationFrame(raf); near.disconnect(); on.disconnect(); ro.disconnect(); removeEventListener('pointermove', move); world?.dispose(); v.querySelector('canvas')?.remove() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const jump = (i: number) => { const el = box.current!, r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + ((i + 0.5) / 12) * (r.height - view.current!.clientHeight), behavior: Math.abs(i - n) < 3 ? 'smooth' : 'auto' }) }
  const m = MODULES[n], [unit, line] = SCENES[n]
  return (
    <div className="jy" ref={box}>
      <div className="jy-view" ref={view}>
        {busy && !ready && <p className="jy-wait" role="status"><i className="spin" />Setting up the course</p>}
        <i className="corners" aria-hidden="true" />
        <div className="jy-card" key={n}>
          <p className="kick mono"><b>Week {n + 1}</b><i>/</i>{unit}</p>
          <h3>{m.title}</h3>
          <p>{line}</p>
          <p className="jy-idea"><Icon id="check" size={17} />{m.idea}</p>
          <a className="btn sm" href={`#${m.id}-1`}>Open week {n + 1}<Icon id="next" size={16} /></a>
        </div>
        <div className="jy-bar" ref={bar} role="group" aria-label="Go to a week">
          {MODULES.map((x, i) => <button key={x.id} className={cx(i < n && 'done')} aria-current={i === n ? 'step' : undefined} aria-label={`Week ${i + 1}: ${x.title}. ${x.idea}`} onClick={() => jump(i)}><span className="mono">{i + 1}</span></button>)}
        </div>
        <a className="jy-skip" href="#" onClick={(e) => { e.preventDefault(); const r = box.current!.getBoundingClientRect(); scrollTo({ top: scrollY + r.bottom - 60 }) }}>Skip</a>
      </div>
    </div>
  )
}
