import { useEffect, useRef, useState } from 'react'
import { ls, settings } from '../store.ts'
import type { Draft, Stage } from '../three/draft.ts'
import type { Level } from '../three/world.ts'
import { asset, cx } from '../ui/ui.tsx'

// The robot at the top of the front page. Labels come and go on lines drawn from the part to the margin, the way
// Jordan's working drawing sets them out. The picture underneath is there from the first moment, and stays if the
// device can't draw in 3D or movement is off.

/** Words from the working drawing: the part, its name, and one line. */
const NOTES: Record<string, [name: string, line: string]> = {
  head: ['Head & optical sensors', 'Sees colour, heat and depth'], chest: ['Reinforced torso', 'Protects the core systems'], shoulder: ['Shoulder joint', 'Turns three ways'], upper: ['Upper arm actuators', 'High-torque electric motors'],
  elbow: ['Elbow joint', 'Precise, sealed, one axis'], forearm: ['Forearm assembly', 'Carries the sensor cables'], hand: ['Articulated hand', 'Grips parts and tools'], power: ['Central power system', 'Battery swaps while it runs'], hip: ['Hip joint', 'Balance starts here'],
  thigh: ['Thigh armour', 'Spreads the load'], knee: ['Knee joint', 'Takes the shock of each step'], shin: ['Lower leg', 'Composite armour'], ankle: ['Ankle joint', 'Adapts to rough ground'], foot: ['Foot & balance sensors', 'Feels pressure and force'],
  pack: ['Backpack power unit', 'Cooling and heavy-duty power'], neck: ['Neck interface', 'Power, data and cooling'], core: ['Core frame', 'Bends and braces'], yoke: ['Shoulder yoke', 'Holds the arms on'],
}
const SHOWN = ['head', 'shoulder', 'knee', 'hand', 'chest', 'foot', 'elbow', 'thigh', 'power', 'ankle', 'forearm', 'hip', 'upper', 'shin']
const SAY: Record<Stage, string> = { drawing: 'Working drawing', building: 'Fitting parts', waking: 'Starting up', live: 'Online', erasing: 'Back to the drawing' }
const bare = (id: string) => id.replace(/[LR]$/, '')
type Slot = { side: -1 | 1; y: number; el: HTMLElement; line: SVGPolylineElement; dot: SVGCircleElement; id: string; until: number; from: number }

export function HeroRobot() {
  const motion = settings.use((s) => s.motion), view = settings.use((s) => s.view), quality = settings.use((s) => s.quality)
  const box = useRef<HTMLDivElement>(null), [live, setLive] = useState(false), [stage, setStage] = useState<Stage>('drawing')
  const on = motion && view !== '2d'
  useEffect(() => {
    if (!on) return
    const el = box.current!, svg = el.querySelector<SVGSVGElement>('.hr-lines')!, tag = el.querySelector<HTMLElement>('.hr-part')!, bar = el.querySelector<HTMLElement>('.hr-bar')!
    let d: Draft | null = null, dead = false, raf = 0, last = 0, seen = true, next = 0.5, clock = 0, order = 0
    const slots: Slot[] = [...el.querySelectorAll<HTMLElement>('.hr-note')].map((n, i) => ({ side: n.classList.contains('r') ? 1 : -1, y: 0, el: n, line: svg.querySelectorAll('polyline')[i], dot: svg.querySelectorAll('circle')[i], id: '', until: 0, from: 0 }))
    const wmark = svg.querySelector<SVGGElement>('.hr-wide')!, hmark = svg.querySelector<SVGGElement>('.hr-tall')!
    const hide = (s: Slot) => { s.id = ''; s.el.classList.remove('on'); s.line.classList.remove('on'); s.dot.classList.remove('on') }
    const show = (s: Slot, id: string, secs: number) => {
      const [name, line] = NOTES[bare(id)]
      s.id = id; s.from = clock; s.until = clock + secs
      s.el.children[0].textContent = name; s.el.children[1].textContent = line
      for (const x of [s.el, s.line, s.dot]) { x.classList.remove('on'); void (x as HTMLElement).getBoundingClientRect(); x.classList.add('on') }
    }
    /** The copy of a part that is on this side of the picture and nearest to us. */
    const pickSide = (base: string, side: number) => {
      const w = el.clientWidth / 2, c = [base, `${base}L`, `${base}R`].map((id) => ({ id, at: d!.spot(id) })).filter((q) => q.at && q.at.z > -0.7)
      return c.find((q) => (q.at!.x - w) * side > -14 && (c.length < 2 || (q.at!.x - w) * side === Math.max(...c.map((k) => (k.at!.x - w) * side))))?.id
    }
    const labels = () => {
      const W = el.clientWidth, quiet = d!.stage === 'waking' || d!.stage === 'erasing'
      for (const s of slots) if (s.id && (clock > s.until || (quiet && clock > s.from + 0.4))) hide(s)
      const gap = d!.stage === 'live' ? 2.4 : 0.85, most = W < 560 ? 3 : 4
      if (!quiet && clock > next && slots.filter((s) => s.id).length < most) {
        const free = slots.filter((s) => !s.id && s.el.offsetParent), busy = slots.map((s) => bare(s.id))
        for (let i = 0; i < SHOWN.length && free.length; i++) {
          const base = SHOWN[(order + i) % SHOWN.length]
          if (busy.includes(base)) continue
          const best = free.map((s) => ({ s, id: pickSide(base, s.side) })).filter((q) => q.id).map((q) => ({ ...q, gap: Math.abs(d!.spot(q.id!)!.y - (q.s.el.offsetTop + 14)) })).sort((a, b) => a.gap - b.gap)[0]
          if (!best || best.gap > el.clientHeight * 0.3) continue
          show(best.s, best.id!, 2.7 + Math.random())
          order += i + 1; next = clock + gap
          break
        }
      }
      for (const s of slots) {
        if (!s.id) continue
        const p = d!.spot(s.id)!, y = s.el.offsetTop + 17, x = s.side < 0 ? s.el.offsetLeft + s.el.offsetWidth : s.el.offsetLeft, k = x - s.side * Math.min(20, Math.abs(p.x - x) * 0.3)
        s.line.setAttribute('points', `${p.x},${p.y} ${k},${y} ${s.side < 0 ? s.el.offsetLeft : s.el.offsetLeft + s.el.offsetWidth},${y}`)
        s.dot.setAttribute('cx', String(p.x)); s.dot.setAttribute('cy', String(p.y))
        // Let it go once its part has turned away
        if (p.z < -1.1 || (p.x - W / 2) * s.side < -46) s.until = Math.min(s.until, clock + 0.1)
      }
      // Dimensions, as on the drawing
      const draw = d!.stage === 'drawing' || d!.stage === 'building' ? 1 - d!.built : 0, a = d!.at(-200, 948), b = d!.at(200, 948), face = Math.abs(d!.facing)
      wmark.style.opacity = String(draw * Math.max(0, (face - 0.45) * 2.4))
      if (draw > 0.02) {
        const l = Math.min(a.x, b.x), r = Math.max(a.x, b.x), y = (a.y + b.y) / 2
        wmark.innerHTML = `<path d="M${l} ${y - 7}V${y + 16}M${r} ${y - 7}V${y + 16}M${l} ${y}H${r}M${l + 7} ${y - 3}L${l} ${y}l7 3M${r - 7} ${y - 3}L${r} ${y}l-7 3"/><text x="${(l + r) / 2}" y="${y - 6}">1,040 mm</text>`
        const f = d!.at(0, 0), t = d!.at(0, 913), hx = W / 2 - Math.min(W * 0.44, (f.y - t.y) * 0.46)
        hmark.innerHTML = `<path d="M${hx - 7} ${t.y}h30M${hx - 7} ${f.y}h30M${hx} ${t.y}V${f.y}M${hx - 3} ${t.y + 7}l3-7 3 7M${hx - 3} ${f.y - 7}l3 7 3-7"/><text transform="translate(${hx - 8} ${(t.y + f.y) / 2}) rotate(-90)">2,380 mm</text>`
      }
      hmark.style.opacity = String(slots.some((s) => s.id && s.side < 0) && W < 860 ? 0 : draw)
    }
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!d || document.hidden) return
      clock += dt
      d.tick(dt)
      labels()
      el.style.setProperty('--built', d.built.toFixed(3))
    }
    const wake = () => { if (seen && d && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } else if (!seen && raf) { cancelAnimationFrame(raf); raf = 0 } }
    const start = async () => {
      const [m, w] = await Promise.all([import('../three/draft.ts'), import('../three/world.ts')]).catch(() => [])
      if (dead || !m || !w || !w.webglWorks()) return
      const level: Level = quality === 'auto' ? ((ls.get('glow-quality') as Level | null) ?? w.guessLevel()) : quality
      const c = document.createElement('canvas')
      c.setAttribute('aria-hidden', 'true')
      try { d = new m.Draft(c, level === 'low') } catch { return }
      el.prepend(c)
      d.size(el.clientWidth, el.clientHeight, 26)
      d.onStage = (s) => { setStage(s); if (s === 'drawing') { bar.style.setProperty('--k', '0'); tag.textContent = '' } if (s === 'live') next = clock + 1.5; if (s === 'building') bar.style.setProperty('--k', '0') }
      d.onFit = (id, n, of) => { bar.style.setProperty('--k', String(n / of)); tag.textContent = `${NOTES[bare(id)][0]} ${String(n).padStart(2, '0')}/${of}` }
      // To look at one moment: open the site with ?hr and step window.hr.tick(seconds)
      if (location.search.includes('hr')) (window as unknown as { hr: Draft }).hr = d
      setLive(true)
      wake()
    }
    // Let the words arrive first
    const idle = (window as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => number }).requestIdleCallback
    const wait = setTimeout(() => (idle ? idle(() => void start(), { timeout: 900 }) : void start()), 250)
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() })
    io.observe(el)
    const ro = new ResizeObserver(() => d?.size(el.clientWidth, el.clientHeight, 26))
    ro.observe(el)
    const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const }
    const down = (e: PointerEvent) => { d?.down(e.clientX); el.classList.add('held') }
    const move = (e: PointerEvent) => { if (!d) return; d.drag(e.clientX); if (e.pointerType === 'mouse') { const r = el.getBoundingClientRect(); d.look = { x: ((e.clientX - r.left) / r.width - 0.5) * 1.3, y: ((e.clientY - r.top) / r.height - 0.25) * 1.4 } } }
    const up = (e: PointerEvent) => {
      el.classList.remove('held')
      const id = d?.up(...at(e))
      if (!id || !NOTES[bare(id)]) return
      const p = d!.spot(id)!, side = p.x < el.clientWidth / 2 ? -1 : 1, s = slots.filter((q) => q.side === side && q.el.offsetParent).sort((a, b) => Math.abs(a.el.offsetTop - p.y) - Math.abs(b.el.offsetTop - p.y))[0]
      slots.forEach((q) => { if (q !== s && q.id === id) hide(q) })
      if (s) show(s, id, 3.4)
    }
    const drop = () => { el.classList.remove('held'); d?.drop() }
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerup', up); addEventListener('pointercancel', drop); addEventListener('blur', drop)
    const off = (e: PointerEvent) => { if (!el.contains(e.target as Node)) drop() }
    addEventListener('pointerup', off)
    return () => {
      dead = true; clearTimeout(wait); cancelAnimationFrame(raf); io.disconnect(); ro.disconnect()
      el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); removeEventListener('pointercancel', drop); removeEventListener('blur', drop); removeEventListener('pointerup', off)
      d?.dispose(); el.querySelector('canvas')?.remove(); setLive(false)
    }
  }, [on, quality])
  return (
    <div className={cx('hr', live && 'live', !on && 'still')} ref={box} data-stage={live ? stage : undefined}>
      <div className="hr-pic"><img src={asset('art/exo-line.webp')} width={900} height={1200} alt="A working drawing of an armoured humanoid robot, turning into the finished machine" fetchPriority="high" /><img className="hr-real" src={asset('art/exo-real.webp')} width={900} height={1200} alt="" loading={on ? 'lazy' : 'eager'} /></div>
      <svg className="hr-lines" aria-hidden="true"><g className="hr-tall" /><g className="hr-wide" />{[0, 1, 2, 3, 4, 5].map((i) => <polyline key={i} pathLength={1} />)}{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} r={3.4} />)}</svg>
      {['l s1', 'r s1', 'l s2', 'r s2', 'l s3', 'r s3'].map((c) => <p key={c} className={`hr-note ${c}`} aria-hidden="true"><b /><span /></p>)}
      <p className="hr-say mono" aria-hidden="true"><b>EXO unit</b><span>{on && live ? SAY[stage] : 'Working drawing'}</span><i className="hr-part" /><i className="hr-bar" /></p>
    </div>
  )
}
