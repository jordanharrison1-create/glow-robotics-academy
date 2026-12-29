import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Course } from '../../../content/drive.ts'
import { Drive } from '../../../engine/drive.ts'
import { DT, type Sample, type Sim, type Stick } from '../../../engine/sim.ts'
import { wasAt, type Run, type Was } from '../../lab/useRun.ts'
import { ls } from '../../store.ts'
import { chime, thud, tick as click } from '../../ui/sound.ts'
import { Controls } from './controls.ts'

// Runs a drive in real time. It gives the Stage the same shape a program's run has, so one window shows both.

export type Phase = 'ready' | 'count' | 'drive' | 'paused' | 'over'
type Saved = { time: number; trace: number[][] }
const KEY = (k: string) => `glow-drive:${k}`
const loadBest = (k: string): Saved | null => { try { const s = JSON.parse(ls.get(KEY(k)) ?? 'null') as Saved | null; return s && Array.isArray(s.trace) ? s : null } catch { return null } }

/** The best drive so far, played back beside this one. */
class Echo {
  site; x; y; h; z = 0
  private i = 0
  private t: number[][]
  constructor(c: Course, t: number[][]) { this.site = c.site; this.t = t; [, this.x, this.y, this.h, this.z] = t[0] }
  to(now: number) {
    while (this.i < this.t.length - 2 && this.t[this.i + 1][0] <= now) this.i++
    const a = this.t[this.i], b = this.t[this.i + 1] ?? a, k = b[0] > a[0] ? Math.min(1, Math.max(0, (now - a[0]) / (b[0] - a[0]))) : 0
    this.x = a[1] + (b[1] - a[1]) * k
    this.y = a[2] + (b[2] - a[2]) * k
    this.h = a[3] + (b[3] - a[3]) * k
    this.z = a[4] + (b[4] - a[4]) * k
  }
}

export function useDrive(c: Course, onOver: (d: Drive) => void) {
  const [phase, setPhase] = useState<Phase>('ready')
  const [n, setN] = useState(3)
  const now = useRef<Phase>('ready')
  const drive = useRef<Drive>(null as never)
  drive.current ??= new Drive(c)
  const controls = useMemo(() => new Controls(c.kind), [c.kind])
  const live = useRef({ sim: null as Sim | null, whole: null as Sim | null, ghosts: [] as unknown[], version: 0, acc: 0, bumps: 0, was: null as Was | null, part: 1 })
  const best = useRef<Saved | null>(null)
  const echo = useRef<Echo | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const over = useRef(onOver)
  over.current = onOver
  const go = (p: Phase) => { now.current = p; setPhase(p) }

  const fresh = useCallback(() => {
    clearTimeout(timer.current)
    const l = live.current, d = (drive.current = new Drive(c))
    best.current = loadBest(c.kind)
    echo.current = best.current && best.current.trace.length > 3 ? new Echo(c, best.current.trace) : null
    Object.assign(l, { sim: d.sim, ghosts: echo.current ? [echo.current] : [], acc: 0, bumps: 0 })
    l.version++
  }, [c])
  const start = useCallback(() => {
    fresh()
    go('count')
    const down = (k: number) => {
      setN(k)
      if (k === 0) { chime(); go('drive'); timer.current = setTimeout(() => setN(-1), 700) } else { click(); timer.current = setTimeout(() => down(k - 1), 650) }
    }
    down(3)
  }, [fresh])
  const pause = useCallback(() => { if (now.current === 'drive') go('paused') }, [])
  const resume = useCallback(() => { if (now.current === 'paused') { live.current.acc = 0; go('drive') } }, [])
  useEffect(() => {
    fresh()
    const off = controls.attach(), hide = () => { if (document.hidden) pause() }
    controls.onRestart = () => { if (now.current !== 'ready' && now.current !== 'count') start() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'p') { if (now.current === 'drive') pause(); else resume() } }
    document.addEventListener('visibilitychange', hide)
    addEventListener('keydown', esc)
    return () => { off(); clearTimeout(timer.current); document.removeEventListener('visibilitychange', hide); removeEventListener('keydown', esc) }
  }, [fresh, controls, pause, resume, start])

  const tick = useCallback((ms: number) => {
    const l = live.current, d = drive.current
    if (now.current !== 'drive') return
    l.acc = Math.min(l.acc + ms / 1000, 0.25)
    const stick = controls.read(), hands = (globalThis as { glowHands?: (d: Drive) => Stick }).glowHands // the browser tests drive with this
    while (l.acc >= DT && !d.over) {
      l.acc -= DT
      if (l.acc < DT) l.was = wasAt(d.sim)
      if (d.step(hands?.(d) ?? stick) >= 0 && !d.over) chime()
    }
    l.part = d.over ? 1 : l.acc / DT
    echo.current?.to(d.sim.t - (1 - l.part) * DT)
    if (d.bumps > l.bumps) { l.bumps = d.bumps; thud(); try { navigator.vibrate?.(35) } catch { /* not on this device */ } }
    if (d.over) { go('over'); over.current(d) }
  }, [controls])
  /** Keeps a drive that beat the last one, thinned out, so it can be raced. */
  const keep = (d: Drive) => {
    if (best.current && best.current.time <= d.time) return
    const r = (v: number) => Math.round(v * 10) / 10
    ls.set(KEY(c.kind), JSON.stringify({ time: d.time, trace: d.sim.trace.map((s: Sample) => [r(s.t), r(s.x), r(s.y), r(s.h), r(s.z ?? 0)]) }))
  }

  const run = { live, state: phase === 'drive' ? 'running' : phase === 'over' ? 'done' : 'idle', index: 0, site: c.site, active: '', speed: 1, at: null, tick } as unknown as Run
  return { run, phase, n, start, pause, resume, controls, drive, keep, best: () => best.current }
}
