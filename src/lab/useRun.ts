import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DT, Sim, type SimOptions } from '../../engine/sim.ts'
import { stopEarly, type Goal } from '../../engine/judge.ts'
import type { Program, Site } from '../../engine/types.ts'
import { beep } from '../ui/sound.ts'

// Plays a simulation in real time: run, pause, step, slow and fast. The picture calls tick() once a
// frame; the engine always moves in the same fixed steps, so speed never changes the result.

/** Where everything was one step ago, so the picture can glide between steps on any screen. */
export type Was = { of: object; x: number; y: number; h: number; z: number; reach: number; items: number[]; solids: number[] }
export const wasAt = (s: Sim): Was => ({ of: s, x: s.x, y: s.y, h: s.h, z: s.z, reach: s.reach, items: s.items.flatMap((i) => [i.x, i.y, i.z]), solids: s.solids.flatMap((o) => (o.move ? [o.x, o.y] : [])) })

export type RunState = 'idle' | 'running' | 'paused' | 'done'
export type Run = ReturnType<typeof useRun>

export function useRun(sites: Site[], opt: { goal?: Goal; onEnd?: (s: Sim, i: number) => 'next' | 'stop' } = {}) {
  const [state, setState] = useState<RunState>('idle')
  const [index, setIndex] = useState(0)
  const [active, setActive] = useState('')
  const [speed, setSpeed] = useState(1)
  /** The moment being looked at after a run, in seconds, or null when nobody has gone back. */
  const [at, setAt] = useState<number | null>(null)
  const site = sites[Math.min(index, sites.length - 1)]
  const live = useRef({ sim: null as Sim | null, over: null as Sim | null, whole: null as Sim | null, ghosts: [] as Sim[], acc: 0, checks: 0, stepFrom: -1, prog: null as Program | null, sim0: {} as SimOptions, ghostProgs: [] as Program[], beeps: 0, version: 0, was: null as Was | null, part: 1 })
  const onEnd = useRef(opt.onEnd)
  onEnd.current = opt.onEnd
  const stop = useMemo(() => (opt.goal ? stopEarly(opt.goal) : undefined), [opt.goal])
  const maxTime = opt.goal?.maxTime
  const stateRef = useRef(state)
  stateRef.current = state
  const speedRef = useRef(speed)
  speedRef.current = speed
  const sitesRef = useRef(sites)
  sitesRef.current = sites

  const load = useCallback((i: number) => {
    const l = live.current
    const s = sitesRef.current[i]
    l.sim = new Sim(s, l.prog!, { maxTime, ...l.sim0 })
    l.ghosts = l.ghostProgs.map((p) => new Sim(s, p, { maxTime }))
    l.acc = 0
    l.checks = 0
    l.beeps = 0
    l.version++
    l.whole = null
    setAt(null)
    setIndex(i)
  }, [maxTime])

  const start = useCallback((prog: Program, o: SimOptions & { ghosts?: Program[]; from?: number } = {}) => {
    const { ghosts = [], from = 0, ...sim0 } = o
    Object.assign(live.current, { prog: structuredClone(prog), sim0, ghostProgs: ghosts, stepFrom: -1 })
    load(from)
    setState('running')
  }, [load])
  const reset = useCallback(() => {
    live.current.sim = null
    live.current.ghosts = []
    live.current.version++
    live.current.whole = null
    setAt(null)
    setActive('')
    setIndex(0)
    setState('idle')
  }, [])
  /** Runs one block, then waits. Starts the program if it isn't running. */
  const step = useCallback((prog: Program, o: SimOptions = {}) => {
    const l = live.current
    if (stateRef.current !== 'paused' && stateRef.current !== 'running') {
      Object.assign(l, { prog: structuredClone(prog), sim0: o, ghostProgs: [] })
      load(0)
      l.stepFrom = 1
    } else l.stepFrom = (l.sim?.started ?? 0) + 1
    setState('running')
  }, [load])

  /** Goes to any moment of a finished run. The engine is exact, so the run is simply worked out again up to there. */
  const seek = useCallback((t: number, quiet = false) => {
    const l = live.current
    if (!l.sim) return
    const whole = (l.whole ??= l.sim)
    let s = l.sim
    if (!quiet) l.was = null
    if (t >= whole.t - DT / 2) s = whole
    else {
      if (s === whole || s.t > t + DT / 2) s = new Sim(whole.site, l.prog!, { maxTime, ...l.sim0 })
      while (s.t < t - DT / 2 && s.status === 'running') { if (quiet) l.was = wasAt(s); s.step() }
      l.part = quiet ? Math.max(0, Math.min(1, (t - s.t) / DT + 0.5)) : 1
    }
    l.sim = s
    if (quiet) return
    setAt(t)
    setActive(s.active)
  }, [maxTime])
  /** Works a whole run out at once, ready to look back over. */
  const open = useCallback((prog: Program) => {
    const l = live.current
    Object.assign(l, { prog, sim0: {}, ghostProgs: [], stepFrom: -1 })
    load(0)
    const s = l.sim!
    let n = 0
    while (s.status === 'running') { s.step(); if (stop && ++n % 25 === 0 && stop(s)) break }
    l.over = s
    stateRef.current = 'done'
    setState('done')
    seek(s.t)
  }, [load, seek, stop])

  const tick = useCallback((ms: number) => {
    const l = live.current
    const s = l.sim
    if (!s || l.over === s || stateRef.current !== 'running') return
    l.acc = Math.min(l.acc + (ms / 1000) * speedRef.current, 0.5 * Math.max(1, speedRef.current))
    let ended = false
    while (l.acc >= DT && !ended) {
      l.acc -= DT
      if (l.acc < DT) l.was = wasAt(s) // only the last step of a frame is ever drawn
      s.step()
      for (const g of l.ghosts) g.step()
      if (stop && ++l.checks % 25 === 0 && stop(s)) ended = true
      if (s.status !== 'running') ended = true
      if (l.stepFrom >= 0 && s.started > l.stepFrom) {
        l.acc = 0
        stateRef.current = 'paused'
        setState('paused')
        break
      }
    }
    l.part = ended || stateRef.current === 'paused' ? 1 : l.acc / DT
    const b = s.events.reduce((n, e) => n + (e.type === 'beep' ? 1 : 0), 0)
    if (b > l.beeps) beep()
    l.beeps = b
    setActive(s.active)
    if (!ended) return
    l.over = s // so a site is judged once, however many frames pass before the next one loads
    const more = onEnd.current?.(s, sitesRef.current.indexOf(s.site))
    const i = sitesRef.current.indexOf(s.site)
    if (more === 'next' && i + 1 < sitesRef.current.length) {
      stateRef.current = 'paused'
      setTimeout(() => {
        if (live.current.sim !== s) return
        load(i + 1)
        stateRef.current = 'running'
        setState('running')
      }, 900)
    } else {
      stateRef.current = 'done'
      setState('done')
      setActive(s.status === 'error' ? s.active : '')
    }
  }, [load, stop])

  useEffect(() => () => void (live.current.sim = null), [])
  return {
    live, state, index, site, active, speed, setSpeed, start, reset, step, tick, at, seek, open,
    length: () => (live.current.whole ?? live.current.sim)?.t ?? 0,
    pause: () => setState('paused'),
    resume: () => { live.current.stepFrom = -1; setState('running') },
  }
}
