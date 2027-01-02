import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Course } from '../../../content/drive.ts'
import { tidy } from '../../../content/matches.ts'
import { assist, type Rule } from '../../../engine/copilot.ts'
import { Drive } from '../../../engine/drive.ts'
import type { Rival } from '../../../engine/pilot.ts'
import { DT, type Sample, type Sim, type Stick } from '../../../engine/sim.ts'
import { wasAt, type Run, type Was } from '../../lab/useRun.ts'
import { ls } from '../../store.ts'
import { bellRing, cellUp, gatePass, go as goSound, thud, tick as click, whoosh } from '../../ui/sound.ts'
import { Controls } from './controls.ts'

// Runs a drive in real time. It gives the Stage the same shape a program's run has, so one window shows both.
// Every push of the stick is kept, so the same drive can be run again afterwards and filmed from the trackside.

export type Phase = 'ready' | 'count' | 'drive' | 'paused' | 'over'
const KEY = (k: string) => `glow-drive:${k}`
/** The student's own best run on a course, kept on this device. */
export const loadBest = (k: string): Rival | null => { try { const s = JSON.parse(ls.get(KEY(k)) ?? 'null') as Rival | null; return s && Array.isArray(s.trace) && s.trace.length > 3 ? { ...s, splits: s.splits ?? [] } : null } catch { return null } }

/** Another run, played back beside this one. */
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
export type Moment = { k: 'gate'; n: number; gap: number | null; clean: number } | { k: 'cell'; n: number } | { k: 'bump'; cost: number } | { k: 'bell' } | { k: 'held' } | { k: 'patches' }

export function useDrive(c: Course, opt: { /** Skip the countdown. */ quick?: boolean; rules: Rule[]; rival: Rival | null; /** The same people in the same places every time, for a class match. */ crowd?: number; /** Called as a run starts. False stops it. */ onStart?: () => boolean; onOver: (d: Drive) => void; onMoment?: (m: Moment) => void }) {
  const [phase, setPhase] = useState<Phase>('ready')
  const [n, setN] = useState(3)
  const [film, setFilm] = useState(false)
  const now = useRef<Phase>('ready')
  const drive = useRef<Drive>(null as never)
  drive.current ??= new Drive(c)
  const controls = useMemo(() => new Controls(c.kind), [c.kind])
  const live = useRef({ sim: null as Sim | null, whole: null as Sim | null, ghosts: [] as unknown[], version: 0, acc: 0, bumps: 0, fine: 0, stuck: 0, seen: false, cells: 0, was: null as Was | null, part: 1, quiet: false })
  /** What the driver did, step by step, and where in it the film is. */
  const reel = useRef<{ sticks: Stick[]; at: number }>({ sticks: [], at: 0 })
  /** Which rules hold right now, and which have at any time in this run. */
  const ruling = useRef<{ on: boolean[]; ever: boolean }>({ on: [], ever: false })
  const echo = useRef<Echo | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const o = useRef(opt)
  o.current = opt
  const go = (p: Phase) => { now.current = p; setPhase(p) }

  const fresh = useCallback(() => {
    clearTimeout(timer.current)
    const l = live.current, d = (drive.current = new Drive(c, o.current.crowd ?? 1 + Math.floor(Math.random() * 9999))), r = o.current.rival
    echo.current = r ? new Echo(c, r.trace) : null
    ruling.current = { on: [], ever: false }
    reel.current = { sticks: [], at: 0 }
    Object.assign(l, { sim: d.sim, ghosts: echo.current ? [echo.current] : [], acc: 0, bumps: 0, fine: 0, stuck: 0, seen: false, cells: 0, was: null, part: 1, quiet: false })
    l.version++
    setFilm(false)
  }, [c])
  const start = useCallback(() => {
    if (o.current.onStart?.() === false) return
    fresh()
    controls.clear()
    if (o.current.quick) { setN(-1); return go('drive') }
    go('count')
    const down = (k: number) => {
      setN(k)
      if (k === 0) { goSound(); controls.buzz(40); go('drive'); timer.current = setTimeout(() => setN(-1), 700) } else { click(); controls.buzz(10); timer.current = setTimeout(() => down(k - 1), 620) }
    }
    down(3)
  }, [fresh, controls])
  const pause = useCallback(() => { if (now.current === 'drive') { controls.clear(); go('paused') } }, [controls])
  const resume = useCallback(() => { if (now.current === 'paused') { live.current.acc = 0; go('drive') } }, [])
  /** Runs the same drive again, for the cameras. */
  const replay = useCallback(() => {
    if (!reel.current.sticks.length) return
    const l = live.current, d = (drive.current = new Drive(c, drive.current.crowd)), r = o.current.rival
    reel.current.at = 0
    echo.current = r ? new Echo(c, r.trace) : null
    Object.assign(l, { sim: d.sim, ghosts: echo.current ? [echo.current] : [], acc: 0, was: null, part: 1, quiet: true })
    l.version++
    setFilm(true)
  }, [c])
  useEffect(() => {
    fresh()
    const off = controls.attach(), hide = () => { if (document.hidden) pause() }
    controls.onRestart = () => { if (now.current !== 'ready' && now.current !== 'count') start() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'p') { if (now.current === 'drive') pause(); else resume() } }
    document.addEventListener('visibilitychange', hide)
    addEventListener('keydown', esc)
    return () => { off(); clearTimeout(timer.current); document.removeEventListener('visibilitychange', hide); removeEventListener('keydown', esc) }
  }, [fresh, controls, pause, resume, start])
  // A new rival takes its place on the start line at once
  useEffect(() => { if (now.current === 'ready') fresh() }, [opt.rival, fresh])

  const tick = useCallback((ms: number) => {
    const l = live.current, d = drive.current
    if (now.current === 'over' && l.quiet) {
      l.acc = Math.min(l.acc + ms / 1000, 0.25)
      const r = reel.current
      while (l.acc >= DT) {
        l.acc -= DT
        if (r.at >= r.sticks.length) { if (++r.at > r.sticks.length + 70) return replay(); continue }
        if (l.acc < DT) l.was = wasAt(d.sim)
        d.step(r.sticks[r.at++])
      }
      l.part = l.acc / DT
      echo.current?.to(d.sim.t - (1 - l.part) * DT)
      return
    }
    if (now.current !== 'drive') return
    l.acc = Math.min(l.acc + ms / 1000, 0.25)
    const mine = controls.read(), hands = (globalThis as { glowHands?: (d: Drive) => Stick }).glowHands // the browser tests drive with this
    const was = d.sim.power
    while (l.acc >= DT && !d.over) {
      l.acc -= DT
      if (l.acc < DT) l.was = wasAt(d.sim)
      const rung = d.sim.bellAt
      const { stick: raw, on } = assist(o.current.rules, d, hands?.(d) ?? mine), stick = o.current.crowd ? tidy(raw) : raw
      ruling.current.on = on
      if (on.some(Boolean)) ruling.current.ever = true
      // A rule that says stop can hold a robot for good. Say so, once it has had time to be a surprise.
      l.stuck = Math.abs(d.sim.v) < 2 && on.some((x, i) => x && o.current.rules[i]?.then === 'stop') ? l.stuck + 1 : 0
      if (l.stuck === 75) o.current.onMoment?.({ k: 'held' })
      if (!c.free) reel.current.sticks.push(stick)
      if (d.step(stick) >= 0) {
        const i = d.next - 1, theirs = o.current.rival?.splits[i]
        if (!d.over) gatePass(d.clean)
        controls.buzz(15)
        o.current.onMoment?.({ k: 'gate', n: d.next, gap: theirs === undefined ? null : d.splits[i] + d.fine - theirs, clean: d.clean })
      }
      if (d.sim.bellAt !== rung) { bellRing(); o.current.onMoment?.({ k: 'bell' }) }
    }
    if (d.sim.power && !was) { whoosh(); controls.buzz(25) }
    l.part = d.over ? 1 : l.acc / DT
    echo.current?.to(d.sim.t - (1 - l.part) * DT)
    if (d.got.size > l.cells) { l.cells = d.got.size; cellUp(); controls.buzz([12, 30, 12]); o.current.onMoment?.({ k: 'cell', n: l.cells }) }
    if (d.bumps > l.bumps) { l.bumps = d.bumps; thud(); controls.buzz(45); o.current.onMoment?.({ k: 'bump', cost: d.fine - l.fine }); l.fine = d.fine }
    const cover = c.job?.checks[0]
    if (!l.seen && !d.over && cover?.k === 'cover' && d.sim.coverage > cover.min - 18) { l.seen = true; o.current.onMoment?.({ k: 'patches' }) }
    if (d.over) { go('over'); o.current.onOver(d) }
  }, [controls, replay, c])
  /** Keeps a drive that beat the last one, thinned out, so it can be raced. */
  const keep = (d: Drive) => {
    const old = loadBest(c.key)
    if (old && old.time <= d.time) return
    const r = (v: number) => Math.round(v * 10) / 10
    ls.set(KEY(c.key), JSON.stringify({ time: d.time, splits: d.splits.map(r), trace: d.sim.trace.map((s: Sample) => [r(s.t), r(s.x), r(s.y), r(s.h), r(s.z ?? 0)]) }))
  }

  const run = { live, state: phase === 'drive' || film ? 'running' : phase === 'over' ? 'done' : 'idle', index: 0, site: c.site, active: '', speed: 1, at: null, tick } as unknown as Run
  return { run, phase, n, start, pause, resume, controls, drive, keep, ruling, film, replay, reel }
}
