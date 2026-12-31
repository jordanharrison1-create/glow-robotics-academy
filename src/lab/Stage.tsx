import { useEffect, useRef, useState } from 'react'
import { FINISHES } from '../../content/game.ts'
import { RANGE, type Sim } from '../../engine/sim.ts'
import type { RobotKind } from '../../engine/types.ts'
import { ls, setSettings, settings, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { useRevive } from '../ui/lost.ts'
import type { Cell, Gate } from '../../engine/drive.ts'
import type { Gap } from '../../engine/judge.ts'
import type { CameraMode, Level, World } from '../three/world.ts'
import { footfall, motor, splash, thud, knock } from '../ui/sound.ts'
import { SiteMap, type MapHandle } from './SiteMap.tsx'
import type { Run } from './useRun.ts'

// The window onto the site: 3D or flat, with live readings on top.

let worldModule: Promise<typeof import('../three/world.ts')> | null = null
export const loadWorld = () => (worldModule ??= import('../three/world.ts'))
const CELLS: Partial<Record<RobotKind, [string, string][]>> = {
  drone: [['height', 'Height'], ['distance', 'Distance'], ['colour', 'Below'], ['speed', 'Speed']], dog: [['distance', 'Distance'], ['ahead', 'Height ahead'], ['legs', 'Legs'], ['colour', 'Colour']],
  arm: [['height', 'Height'], ['distance', 'Gap below'], ['holding', 'Holding'], ['colour', 'Colour']], humanoid: [['distance', 'Distance'], ['holding', 'Holding'], ['colour', 'Colour'], ['heading', 'Heading']], worker: [['distance', 'Distance'], ['holding', 'Holding'], ['colour', 'Colour'], ['heading', 'Heading']], cleaner: [['mowed', 'Cleaned'], ['distance', 'Distance'], ['speed', 'Speed'], ['heading', 'Heading']],
}
const QKEY = 'glow-quality'

/** A course to drive by hand: its gates, which one is next, and a look at the picture each frame. */
export type Course = { gates: Gate[]; cells?: Cell[]; next: () => number; got?: () => Set<number>; frame?: (w: World | null, s: Sim | null) => void }

export function Stage({ run, title, compact, dim, bare, won = 0, camera = 'auto', gap = null, course }: { course?: Course; run: Run; gap?: Gap | null; title: string; compact?: boolean; dim?: boolean; bare?: boolean; won?: number; camera?: CameraMode | 'auto' }) {
  const st = settings.use((s) => s)
  const look = useProgress((p) => p.look)
  const finish = FINISHES.find((f) => f.id === look.finish)?.hex ?? '#d8382c'
  const [fail, setFail] = useState(false)
  const [ready, setReady] = useState(false)
  const gl = useRevive(() => setFail(true)), { watch } = gl
  const [mode, setMode] = useState<CameraMode | 'auto'>(camera)
  const flat = st.view === '2d' || fail
  const site = run.site
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<MapHandle>(null)
  const tel = useRef<HTMLDivElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const world = useRef<World | null>(null)
  const gapRef = useRef(gap)
  gapRef.current = gap
  const courseRef = useRef(course)
  courseRef.current = course
  const runRef = useRef(run)
  runRef.current = run
  const modeRef = useRef(mode)
  modeRef.current = mode
  useEffect(() => setMode(camera), [camera])
  const opened = useRef(false)
  const wonRef = useRef(won)
  const wake = useRef<() => void>(() => {})

  // Build the 3D world when the site changes
  useEffect(() => {
    if (flat) return
    let dead = false
    let ro: ResizeObserver | null = null
    // A canvas can only be set up once, so each new scene gets a fresh one
    const build = (m: typeof import('../three/world.ts'), level: Level) => {
      const b = box.current!
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden', 'true')
      watch(canvas)
      const w = new m.World(canvas, site, level, { finish, part: look.part })
      if (world.current) w.view = world.current.view
      b.querySelectorAll('canvas').forEach((c) => c.remove())
      world.current?.dispose()
      b.prepend(canvas)
      world.current = w
      w.still = !settings.get().motion
      w.inset = bare ? 0 : Math.min(0.24, 76 / Math.max(200, b.clientHeight))
      if (courseRef.current) { w.setCourse(courseRef.current.gates); w.setDriven(courseRef.current.cells ?? []); w.driving = true }
      if (!opened.current && !courseRef.current) w.open()
      opened.current = true
      w.resize(b.clientWidth, b.clientHeight)
      w.onKnock = knock
      w.onStep = (heavy) => footfall(heavy)
      w.onSlow = (l) => {
        if (settings.get().quality !== 'auto') return
        ls.set(QKEY, l)
        setTimeout(() => !dead && build(m, l))
      }
      wake.current()
    }
    loadWorld().then(async (m) => {
      if (dead) return
      if (!m.webglWorks()) return setFail(true)
      await document.fonts?.load('700 20px "Barlow"').catch(() => null)
      if (dead) return
      try {
        const q = settings.get().quality
        build(m, q === 'auto' ? ((ls.get(QKEY) as Level | null) ?? m.guessLevel()) : q)
        ro = new ResizeObserver(() => {
          if (box.current) world.current?.resize(box.current.clientWidth, box.current.clientHeight)
          wake.current()
        })
        ro.observe(box.current!)
        setReady(true)
      } catch {
        setFail(true)
      }
    }, () => setFail(true))
    return () => {
      dead = true
      ro?.disconnect()
      world.current?.dispose()
      world.current = null
      box.current?.querySelectorAll('canvas').forEach((c) => c.remove())
      setReady(false)
    }
  }, [site, flat, finish, look.part, st.quality, gl.n, watch])

  // One loop drives the engine and the picture. It rests when nothing is moving.
  useEffect(() => {
    let raf = 0, last = 0, seen = -1, frames = 0, events = 0, gate = 0, idle = performance.now(), drawn = 0
    const poke = () => { idle = performance.now(); wake.current() }
    let shown: World | null = null, cutAt = -1, won0 = wonRef.current
    const paint = (s: Sim | null) => {
      const d = s ? s.distance : null
      const set = (k: string, v: string) => {
        const e = tel.current?.querySelector(`[data-k="${k}"]`)
        if (e && e.textContent !== v) e.textContent = v
      }
      set('distance', d === null ? '--' : d >= RANGE ? 'clear' : `${Math.round(d)} cm`)
      set('colour', s ? s.colour : '--')
      set('speed', `${s ? Math.round(Math.abs(s.v)) : 0} cm/s`)
      set('heading', `${s ? Math.round(s.heading) : 0}°`)
      set('height', `${s ? Math.round(s.z) : site.robot === 'arm' ? 45 : 0} cm`)
      set('ahead', `${s ? s.ahead : 0} cm`)
      set('legs', s ? s.stance : 'walk')
      set('holding', s?.held?.name ?? 'nothing')
      set('mowed', `${s ? Math.floor(s.coverage) : 0}%`)
      if (clock.current) {
        const t = s?.t ?? 0
        clock.current.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`
      }
    }
    const loop = (now: number) => {
      raf = 0
      const r = runRef.current, l = r.live.current
      const busy = r.state === 'running'
      // Between runs the site stays alive at half the frame rate, then rests after a minute
      if (!busy && now - drawn < 30) { raf = requestAnimationFrame(loop); return }
      drawn = now
      if (busy) r.tick(last ? Math.min(100, now - last) : 16)
      last = now
      const s = l.sim && l.sim.site === site ? l.sim : null
      if (l.version !== seen) {
        seen = l.version
        world.current?.reset()
        cutAt = -1
        events = 0
        gate = 0
      }
      if (busy) idle = now
      motor(busy && s && !(l as { quiet?: boolean }).quiet ? Math.abs(s.v) + (Math.abs(s.w) > 5 ? 14 : 0) : 0, site.robot ?? 'rover', busy && !!s && s.z > 0.3)
      const ghosts = l.ghosts.filter((g) => g.site === site)
      const w = world.current
      // A new picture part way through a run has not seen the gates or the mown grass
      if (w !== shown) { shown = w; gate = 0; cutAt = -1; if (s) events = s.events.length }
      let moving = false
      if (w) {
        const m = modeRef.current
        w.inset = bare && m === 'film' && box.current && box.current.clientWidth < 640 ? 0.34 : bare ? 0 : w.inset
        w.mode = m === 'auto' ? (busy && s && s.t > 0.3 && site.w > 120 && site.robot !== 'arm' ? 'follow' : 'site') : m
        if (s) {
          if (r.at !== null) { w.showTrail((l.whole ?? s).trace); events = s.events.length }
          // Draw between the last two steps: the engine works at 50 a second and screens at 60, 90 or 120
          const a = l.was?.of === s ? l.was : null, k = a ? l.part : 1, mix = (p: number, q: number) => (Math.abs(q - p) > 30 ? q : p + (q - p) * k)
          w.setPose({ x: a ? mix(a.x, s.x) : s.x, y: a ? mix(a.y, s.y) : s.y, h: a ? mix(a.h, s.h) : s.h, d: s.distance, v: s.v, light: s.light, screen: s.screen, z: a ? mix(a.z, s.z) : s.z, reach: a ? mix(a.reach, s.reach) : s.reach, stance: s.stance, hold: s.held?.size ?? 0, stoop: s.hands === null ? 0 : Math.max(0.12, 1 - s.hands / 27), under: site.robot === 'drone' || site.robot === 'arm' ? s.below(s.x, s.y, s.held) : 0, power: s.power, slip: s.sideways, sliding: s.sliding })
          if (s.items.length) w.setThings(a && a.items.length === s.items.length * 3 ? s.items.map((t, i) => ({ x: mix(a.items[i * 3], t.x), y: mix(a.items[i * 3 + 1], t.y), z: mix(a.items[i * 3 + 2], t.z) })) : s.items, s.held ? s.items.indexOf(s.held) : -1)
          let n = 0
          w.setSolids(a?.solids.length ? s.solids.map((o) => (o.move ? { ...o, x: mix(a.solids[n++], o.x), y: mix(a.solids[n++], o.y) } : o)) : s.solids)
          if (s.lawnTotal && (s.mown !== cutAt && (frames % 6 === 0 || !busy))) {
            w.setCut(s.lawn)
            cutAt = s.mown
          }
          w.setGhosts(ghosts)
          for (; events < s.events.length; events++) {
            const e = s.events[events].type
            const loud = !(l as { quiet?: boolean }).quiet
            if (e === 'bump') { w.hit('bump'); if (loud && !courseRef.current) thud() } else if (e === 'water') { w.hit('water'); if (loud) splash() } else if (e === 'edge') { w.hit('edge'); thud() } else if (e === 'light') w.burst({ n: 8, y: 0.42, up: 0.5, out: 0.3, colour: '#ffe9a8', life: 0.5, size: 0.03, fall: 0 })
          }
        }
        if (wonRef.current !== won0) { won0 = wonRef.current; if (won0) w.cheer(won0) }
        w.measure(r.at !== null && l.sim !== l.whole ? null : (gapRef.current ?? null))
        for (const n = courseRef.current?.next() ?? 0; gate < n; gate++) w.passGate(gate)
        const got = courseRef.current?.got?.()
        if (got) w.takeCells(got)
        moving = w.render(now, busy)
      }
      map.current?.update(s, ghosts)
      courseRef.current?.frame?.(w, s)
      if (frames++ % 4 === 0 || !busy) paint(s)
      const alive = !!world.current?.alive && now - idle < 60_000 && !document.hidden
      if (busy || moving || alive) raf = requestAnimationFrame(loop)
      else last = 0
    }
    wake.current = () => { if (!raf) raf = requestAnimationFrame(loop) }
    wake.current()
    addEventListener('pointerdown', poke)
    document.addEventListener('visibilitychange', poke)
    return () => { cancelAnimationFrame(raf); motor(0); removeEventListener('pointerdown', poke); document.removeEventListener('visibilitychange', poke) }
  }, [site, flat])
  useEffect(() => { wonRef.current = won; wake.current() }, [won])
  useEffect(() => wake.current(), [run.state, run.index, run.at, mode, ready, gap])

  // Drag to look round, pinch or scroll to come closer, tap twice to put it back
  const [turned, setTurned] = useState(false)
  const [tip, setTip] = useState(() => !ls.get('glow-looked'))
  const by = useRef(new Map<number, [number, number]>())
  const orbit = (x: number, y: number, z = 1) => { const w = world.current; if (!w || course) return; w.orbit(x, y, z); setTurned(w.turnedBy); if (tip) { setTip(false); ls.set('glow-looked', '1') } wake.current() }
  const back = () => { const w = world.current; if (w) { w.view = { yaw: 0, pitch: 0, zoom: 1 }; setTurned(false); wake.current() } }
  useEffect(back, [mode, site])
  useEffect(() => {
    const b = box.current
    if (!b || flat || course || bare) return
    const wheel = (e: WheelEvent) => { if (!(e.target as HTMLElement).closest('canvas')) return; if (!e.ctrlKey && !b.closest('.lab')) return; e.preventDefault(); orbit(0, 0, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.003)) }
    b.addEventListener('wheel', wheel, { passive: false })
    return () => b.removeEventListener('wheel', wheel)
  }, [flat, !!course, bare]) // eslint-disable-line react-hooks/exhaustive-deps
  const looks = flat || course || bare ? {} : {
    onPointerDown: (e: React.PointerEvent) => { if (!(e.target as HTMLElement).closest('canvas')) return; e.currentTarget.setPointerCapture(e.pointerId); by.current.set(e.pointerId, [e.clientX, e.clientY]) },
    onPointerMove: (e: React.PointerEvent) => {
      const m = by.current, p = m.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p[0], dy = e.clientY - p[1], other = [...m].find(([id]) => id !== e.pointerId)?.[1]
      if (other) {
        const was = Math.hypot(p[0] - other[0], p[1] - other[1]), is = Math.hypot(e.clientX - other[0], e.clientY - other[1])
        orbit(-dx * 0.002, dy * 0.002, Math.max(0.8, Math.min(1.25, was / Math.max(20, is))))
      } else orbit(-dx * 0.0065, dy * 0.005)
      p[0] = e.clientX
      p[1] = e.clientY
    },
    onPointerUp: (e: React.PointerEvent) => void by.current.delete(e.pointerId),
    onPointerCancel: (e: React.PointerEvent) => void by.current.delete(e.pointerId),
    onDoubleClick: (e: React.MouseEvent) => { if ((e.target as HTMLElement).closest('canvas')) back() },
  }
  const arrows = (e: React.KeyboardEvent) => {
    const k = ({ ArrowLeft: [-0.16, 0, 1], ArrowRight: [0.16, 0, 1], ArrowUp: [0, 0.1, 1], ArrowDown: [0, -0.1, 1], '+': [0, 0, 0.88], '=': [0, 0, 0.88], '-': [0, 0, 1.14] } as Record<string, [number, number, number]>)[e.key]
    if (k) { e.preventDefault(); orbit(...k) }
  }

  const cells: [string, string][] = site.robot && CELLS[site.robot] ? CELLS[site.robot]! : site.kind === 'garden' ? [['distance', 'Distance'], ['colour', 'Colour'], ['mowed', 'Mowed'], ['heading', 'Heading']] : [['distance', 'Distance'], ['colour', 'Colour'], ['speed', 'Speed'], ['heading', 'Heading']]
  return (
    <div className={`stage ${flat ? 'flat' : ''} ${compact ? 'compact' : ''} ${dim ? 'dim' : ''} k-${site.kind}${flat || course || bare ? '' : ' looks'}`} ref={box} {...looks}>
      {flat ? <SiteMap ref={map} site={site} finish={finish} /> : <SiteMap site={site} robot={false} className="sr" />}
      {!flat && !ready && <div className="stage-wait"><span className="spin" />{gl.away || gl.n ? 'The 3D view stopped. Starting it again' : 'Loading the site'}</div>}
      {gl.away && ready && <div className="stage-wait" role="status"><span className="spin" />The 3D view stopped. Starting it again. Your work is safe.</div>}
      {!bare && <>
      <div className="stage-top">
        <b>{title}</b>
        <span className="mono" ref={clock}>00:00.0</span>
      </div>
      <div className="stage-tools">
        {!flat && (
          <button onKeyDown={arrows} onClick={() => setMode(mode === 'auto' ? 'chase' : mode === 'chase' ? 'eye' : mode === 'eye' ? 'follow' : mode === 'follow' ? 'top' : mode === 'top' ? 'site' : 'auto')} aria-label={`Camera: ${mode === 'auto' ? 'automatic' : mode === 'site' ? 'whole site' : mode === 'top' ? 'from above' : mode === 'chase' ? 'behind the robot' : mode === 'eye' ? 'what the robot sees' : 'close up'}. Tap to change, or use the arrow keys, plus and minus to look round.`} title="Change camera. Drag the picture to look round"><Icon id="camera" /></button>
        )}
        {turned && !flat && <button onClick={back} aria-label="Put the view back" title="Put the view back"><Icon id="undo" /></button>}
        {!fail && <button className="mono" onClick={() => setSettings({ view: flat ? '3d' : '2d' })} aria-label={flat ? 'Switch to 3D view' : 'Switch to flat view'}>{flat ? '3D' : '2D'}</button>}
      </div>
      {tip && ready && !flat && !compact && !course && run.state === 'idle' && <p className="look-tip" aria-hidden="true">Drag to look round. Pinch or scroll to zoom.</p>}
      <div className="tel" ref={tel} role="group" aria-label="Live readings">
        {cells.map(([k, n]) => <div key={k}><small>{n}</small><b className="mono" data-k={k}>--</b></div>)}
      </div>
      </>}
    </div>
  )
}
