import { useEffect, useRef, useState } from 'react'
import { FINISHES } from '../../content/game.ts'
import type { Site } from '../../engine/types.ts'
import { RANGE, type Sim } from '../../engine/sim.ts'
import { ls, setSettings, settings, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import type { CameraMode, Level, World } from '../three/world.ts'
import { SiteMap, type MapHandle } from './SiteMap.tsx'
import type { Run } from './useRun.ts'

// The window onto the site: 3D or flat, with live readings on top.

let worldModule: Promise<typeof import('../three/world.ts')> | null = null
export const loadWorld = () => (worldModule ??= import('../three/world.ts'))
const QKEY = 'glow-quality'

export function Stage({ run, title, compact, dim }: { run: Run; title: string; compact?: boolean; dim?: boolean }) {
  const st = settings.use((s) => s)
  const look = useProgress((p) => p.look)
  const finish = FINISHES.find((f) => f.id === look.finish)?.hex ?? '#f0806f'
  const [fail, setFail] = useState(false)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState<CameraMode | 'auto'>('auto')
  const flat = st.view === '2d' || fail
  const site = run.site
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<MapHandle>(null)
  const tel = useRef<HTMLDivElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const world = useRef<World | null>(null)
  const runRef = useRef(run)
  runRef.current = run
  const modeRef = useRef(mode)
  modeRef.current = mode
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
      w.inset = Math.min(0.24, 76 / Math.max(200, b.clientHeight))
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
      await document.fonts?.load('700 20px "Inter Variable"').catch(() => null)
      if (dead) return
      try {
        const q = settings.get().quality
        build(m, q === 'auto' ? ((ls.get(QKEY) as Level | null) ?? m.guessLevel()) : q)
        ro = new ResizeObserver(() => {
          world.current?.resize(box.current!.clientWidth, box.current!.clientHeight)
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
    let raf = 0, last = 0, seen = -1, frames = 0
    let cutAt = 0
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
      if (busy) r.tick(last ? Math.min(100, now - last) : 16)
      last = now
      const s = l.sim && l.sim.site === site ? l.sim : null
      if (l.version !== seen) {
        seen = l.version
        world.current?.reset()
        cutAt = 0
      }
      const ghosts = l.ghosts.filter((g) => g.site === site)
      const w = world.current
      let moving = false
      if (w) {
        const m = modeRef.current
        w.mode = m === 'auto' ? (busy && s && s.t > 0.3 && site.w > 120 ? 'follow' : 'site') : m
        if (s) {
          w.setPose({ x: s.x, y: s.y, h: s.h, d: s.distance, v: s.v, light: s.light, screen: s.screen })
          if (s.lawnTotal && (s.mown !== cutAt && (frames % 6 === 0 || !busy))) {
            w.setCut(s.lawn)
            cutAt = s.mown
          }
          w.setGhosts(ghosts)
        }
        moving = w.render(now, busy)
      }
      map.current?.update(s, ghosts)
      if (frames++ % 4 === 0 || !busy) paint(s)
      if (busy || moving) raf = requestAnimationFrame(loop)
      else last = 0
    }
    wake.current = () => { if (!raf) raf = requestAnimationFrame(loop) }
    wake.current()
    return () => cancelAnimationFrame(raf)
  }, [site, flat])
  useEffect(() => wake.current(), [run.state, run.index, mode, ready])

  const cells: [string, string][] = site.kind === 'garden' ? [['distance', 'Distance'], ['colour', 'Colour'], ['mowed', 'Mowed'], ['heading', 'Heading']] : [['distance', 'Distance'], ['colour', 'Colour'], ['speed', 'Speed'], ['heading', 'Heading']]
  return (
    <div className={`stage ${flat ? 'flat' : ''} ${compact ? 'compact' : ''} ${dim ? 'dim' : ''} k-${site.kind}`} ref={box}>
      {flat ? <SiteMap ref={map} site={site} finish={finish} /> : <SiteMap site={site} robot={false} className="sr" />}
      {!flat && !ready && <div className="stage-wait"><span className="spin" />Loading the site</div>}
      <div className="stage-top">
        <b>{title}</b>
        <span className="mono" ref={clock}>00:00.0</span>
      </div>
      <div className="stage-tools">
        {!flat && (
          <button onClick={() => setMode(mode === 'auto' ? 'follow' : mode === 'follow' ? 'top' : mode === 'top' ? 'site' : 'auto')} aria-label={`Camera: ${mode === 'auto' ? 'automatic' : mode === 'site' ? 'whole site' : mode === 'top' ? 'from above' : 'close up'}. Tap to change.`} title="Change camera"><Icon id="camera" /></button>
        )}
        {!fail && <button className="mono" onClick={() => setSettings({ view: flat ? '3d' : '2d' })} aria-label={flat ? 'Switch to 3D view' : 'Switch to flat view'}>{flat ? '3D' : '2D'}</button>}
      </div>
      <div className="tel" ref={tel} role="group" aria-label="Live readings">
        {cells.map(([k, n]) => <div key={k}><small>{n}</small><b className="mono" data-k={k}>--</b></div>)}
      </div>
    </div>
  )
}
