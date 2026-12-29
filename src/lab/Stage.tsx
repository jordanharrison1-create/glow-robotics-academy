import { useEffect, useRef, useState } from 'react'
import { FINISHES } from '../../content/game.ts'
import { RANGE, type Sim } from '../../engine/sim.ts'
import type { RobotKind } from '../../engine/types.ts'
import { ls, setSettings, settings, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import type { Gate } from '../../engine/drive.ts'
import type { Gap } from '../../engine/judge.ts'
import type { CameraMode, Level, World } from '../three/world.ts'
import { motor, splash, thud } from '../ui/sound.ts'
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
export type Course = { gates: Gate[]; next: () => number; frame?: (w: World | null, s: Sim | null) => void }

export function Stage({ run, title, compact, dim, bare, won = 0, camera = 'auto', gap = null, course }: { course?: Course; run: Run; gap?: Gap | null; title: string; compact?: boolean; dim?: boolean; bare?: boolean; won?: number; camera?: CameraMode | 'auto' }) {
  const st = settings.use((s) => s)
  const look = useProgress((p) => p.look)
  const finish = FINISHES.find((f) => f.id === look.finish)?.hex ?? '#d8382c'
  const [fail, setFail] = useState(false)
  const [ready, setReady] = useState(false)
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
      const w = new m.World(canvas, site, level, { finish, part: look.part })
      b.querySelectorAll('canvas').forEach((c) => c.remove())
      world.current?.dispose()
      b.prepend(canvas)
      world.current = w
      w.still = !settings.get().motion
      w.inset = bare ? 0 : Math.min(0.24, 76 / Math.max(200, b.clientHeight))
      if (courseRef.current) w.setCourse(courseRef.current.gates)
      if (!opened.current && !courseRef.current) w.open()
      opened.current = true
      w.resize(b.clientWidth, b.clientHeight)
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
  }, [site, flat, finish, look.part, st.quality])

  // One loop drives the engine and the picture. It rests when nothing is moving.
  useEffect(() => {
    let raf = 0, last = 0, seen = -1, frames = 0, events = 0, gate = 0, idle = performance.now(), drawn = 0
    const poke = () => { idle = performance.now(); wake.current() }
    let cutAt = -1, won0 = wonRef.current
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
      motor(busy && s ? s.v + (Math.abs(s.w) > 5 ? 14 : 0) : 0)
      const ghosts = l.ghosts.filter((g) => g.site === site)
      const w = world.current
      let moving = false
      if (w) {
        const m = modeRef.current
        w.mode = m === 'auto' ? (busy && s && s.t > 0.3 && site.w > 120 && site.robot !== 'arm' ? 'follow' : 'site') : m
        if (s) {
          if (r.at !== null) { w.showTrail((l.whole ?? s).trace); events = s.events.length }
          w.setPose({ x: s.x, y: s.y, h: s.h, d: s.distance, v: s.v, light: s.light, screen: s.screen, z: s.z, reach: s.reach, stance: s.stance, hold: s.held?.size ?? 0, stoop: s.hands === null ? 0 : Math.max(0.12, 1 - s.hands / 27), under: site.robot === 'drone' || site.robot === 'arm' ? s.below(s.x, s.y, s.held) : 0 })
          if (s.items.length) w.setThings(s.items, s.held ? s.items.indexOf(s.held) : -1)
          w.setSolids(s.solids)
          if (s.lawnTotal && (s.mown !== cutAt && (frames % 6 === 0 || !busy))) {
            w.setCut(s.lawn)
            cutAt = s.mown
          }
          w.setGhosts(ghosts)
          for (; events < s.events.length; events++) {
            const e = s.events[events].type
            if (e === 'bump') { w.hit('bump'); thud() } else if (e === 'water') { w.hit('water'); splash() } else if (e === 'edge') { w.hit('edge'); thud() } else if (e === 'light') w.burst({ n: 8, y: 0.42, up: 0.5, out: 0.3, colour: '#ffe9a8', life: 0.5, size: 0.03, fall: 0 })
          }
        }
        if (wonRef.current !== won0) { won0 = wonRef.current; if (won0) w.cheer(won0) }
        w.measure(r.at !== null && l.sim !== l.whole ? null : (gapRef.current ?? null))
        for (const n = courseRef.current?.next() ?? 0; gate < n; gate++) w.passGate(gate)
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

  const cells: [string, string][] = site.robot && CELLS[site.robot] ? CELLS[site.robot]! : site.kind === 'garden' ? [['distance', 'Distance'], ['colour', 'Colour'], ['mowed', 'Mowed'], ['heading', 'Heading']] : [['distance', 'Distance'], ['colour', 'Colour'], ['speed', 'Speed'], ['heading', 'Heading']]
  return (
    <div className={`stage ${flat ? 'flat' : ''} ${compact ? 'compact' : ''} ${dim ? 'dim' : ''} k-${site.kind}`} ref={box}>
      {flat ? <SiteMap ref={map} site={site} finish={finish} /> : <SiteMap site={site} robot={false} className="sr" />}
      {!flat && !ready && <div className="stage-wait"><span className="spin" />Loading the site</div>}
      {!bare && <>
      <div className="stage-top">
        <b>{title}</b>
        <span className="mono" ref={clock}>00:00.0</span>
      </div>
      <div className="stage-tools">
        {!flat && (
          <button onClick={() => setMode(mode === 'auto' ? 'chase' : mode === 'chase' ? 'eye' : mode === 'eye' ? 'follow' : mode === 'follow' ? 'top' : mode === 'top' ? 'site' : 'auto')} aria-label={`Camera: ${mode === 'auto' ? 'automatic' : mode === 'site' ? 'whole site' : mode === 'top' ? 'from above' : mode === 'chase' ? 'behind the robot' : mode === 'eye' ? 'what the robot sees' : 'close up'}. Tap to change.`} title="Change camera"><Icon id="camera" /></button>
        )}
        {!fail && <button className="mono" onClick={() => setSettings({ view: flat ? '3d' : '2d' })} aria-label={flat ? 'Switch to 3D view' : 'Switch to flat view'}>{flat ? '3D' : '2D'}</button>}
      </div>
      <div className="tel" ref={tel} role="group" aria-label="Live readings">
        {cells.map(([k, n]) => <div key={k}><small>{n}</small><b className="mono" data-k={k}>--</b></div>)}
      </div>
      </>}
    </div>
  )
}
