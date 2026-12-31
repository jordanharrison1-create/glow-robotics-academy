import { cosDeg, sinDeg, wrap } from './maths.ts'
import { runCheck, type Goal } from './judge.ts'
import { parsePython } from './python.ts'
import { FEEL, HANDS_OFF, Sim, topSpeed, type Ev, type Sample, type Stick } from './sim.ts'
import type { Program, RobotKind, Site } from './types.ts'
import { robotOf } from './types.ts'

// Driving a robot by hand: a course with gates or a job, a clock, and a way to turn what the person did
// into a program. The robot itself is the same Sim the programs use.

/** Somewhere to pass through. z is the height of a ring's middle, for the drone. */
export type Gate = { x: number; y: number; r: number; z?: number }
/** A battery cell lying on the course. It charges the robot's ability, and picking up all of them is a goal. */
export type Cell = { x: number; y: number; z?: number }
export type Track = { site: Site; gates: Gate[]; job?: Goal; max: number; cells?: Cell[]; grip?: number; wind?: number; /** No gates, no job and no end: just looking round. */ free?: boolean }
/** How much of the battery one cell fills. */
export const CELL = 0.4
export const EMPTY: Program = { main: [], defs: [] }
/** Seconds added for each bump. */
export const PENALTY = 2
/** Seconds added for driving into somebody. Standing still while they walk into you costs the same as any other bump. */
export const PERSON = 5

export class Drive {
  sim: Sim
  track: Track
  /** The next gate. */
  next = 0
  /** When each gate was passed. */
  splits: number[] = []
  /** Cells picked up, by number. */
  got = new Set<number>()
  /** Gates in a row without touching anything. */
  clean = 0
  private seen = 0
  over: 'done' | 'late' | 'wet' | null = null
  /** Puts the people on the course somewhere new each time. 0 leaves them where the programs find them. */
  readonly crowd: number
  constructor(track: Track, crowd = 0) {
    this.crowd = crowd
    this.track = track
    this.sim = new Sim(track.site, EMPTY, { maxTime: track.max })
    this.sim.stick = { ...HANDS_OFF }
    this.sim.grip = track.grip ?? 1
    this.sim.wind = track.wind ?? 0
    if (crowd) this.sim.mingle(crowd)
  }
  get bumps() { return this.sim.events.reduce((n, e) => n + (e.type === 'bump' ? 1 : 0), 0) }
  /** People driven into. */
  people = 0
  /** Seconds added so far. */
  get fine() { return this.bumps * PENALTY + this.people * (PERSON - PENALTY) }
  get time() { return this.sim.t + this.fine }
  /** How much of the job is done, 0 to 1. */
  get part() {
    const g = this.track.gates
    if (this.track.free) return 0
    if (g.length) return this.next / g.length
    const c = this.track.job!.checks, k = c.map((x) => (x.k === 'cover' ? Math.min(1, this.sim.coverage / x.min) : x.k === 'placed' ? Math.min(1, this.there(x.zone, x.colour) / (x.n ?? 1)) : 0))
    return k.reduce((a, b) => a + b, 0) / Math.max(1, k.length)
  }
  private there(zone: string, colour?: string) {
    const zs = this.sim.site.zones.filter((z) => z.name === zone)
    return this.sim.items.filter((i) => i !== this.sim.held && (!colour || i.colour === colour) && zs.some((z) => i.x >= z.x && i.x <= z.x + z.w && i.y >= z.y && i.y <= z.y + z.h)).length
  }
  /** One fiftieth of a second. Returns the gate just passed, or -1. */
  step(stick: Stick) {
    if (this.over) return -1
    const s = this.sim
    const pace = Math.abs(s.v)
    s.stick = stick
    s.step()
    let hit = -1
    if (this.bumps > this.seen) {
      this.seen = this.bumps
      this.clean = 0
      if (pace > 6 && /person|cyclist/.test(s.events.filter((e) => e.type === 'bump').pop()?.what ?? '')) this.people++
    }
    this.track.cells?.forEach((c, i) => { if (!this.got.has(i) && near(c, s)) { this.got.add(i); s.charge = Math.min(1, s.charge + CELL) } })
    const g = this.track.gates[this.next]
    if (g && passes(g, s)) {
      hit = this.next++
      this.clean++
      this.splits.push(s.t)
    }
    if (this.track.free) { if (s.status !== 'running') this.over = s.status === 'water' ? 'wet' : 'late'; return hit }
    if (s.status === 'water') this.over = 'wet'
    else if (s.status !== 'running') this.over = 'late'
    else if (this.track.gates.length ? this.next >= this.track.gates.length : this.track.job!.checks.every((c) => runCheck(c, s, this.track.job!).ok)) this.over = 'done'
    return hit
  }
}
export const passes = (g: Gate, s: { x: number; y: number; z: number }) => (s.x - g.x) ** 2 + (s.y - g.y) ** 2 < g.r ** 2 && (g.z === undefined || Math.abs(s.z + 5 - g.z) < g.r)

/** What a measuring tape says about getting from one place to another, in the words a program would use. */
export type Leg = { turn: number; cm: number; up: number }
export type Spot = { x: number; y: number; z: number; h: number; reach: number }
export function tape(kind: RobotKind, a: Spot, b: Spot): Leg {
  const up = Math.round(b.z - a.z)
  if (kind === 'arm') return { turn: Math.round(wrap(b.h - a.h)), cm: Math.round(b.reach - a.reach), up }
  const dx = b.x - a.x, dy = b.y - a.y, cm = Math.round(Math.hypot(dx, dy))
  return { turn: cm < 3 ? Math.round(wrap(b.h - a.h)) : Math.round(wrap(bearing(dx, dy) - a.h)), cm: cm < 3 ? 0 : cm, up: kind === 'drone' ? up : 0 }
}
/** Where a note leaves the next one starting from: facing along the line just measured. */
export const markAt = (kind: RobotKind, a: Spot, b: Spot): Spot => { const l = tape(kind, a, b); return { ...b, h: kind === 'arm' ? b.h : a.h + l.turn } }

export const near = (c: Cell, s: { x: number; y: number; z: number }) => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 < 12 ** 2 && (c.z === undefined || Math.abs(s.z - c.z) < 15)

// ---------- from hands to code ----------
type P = { x: number; y: number; z: number; h: number; do?: string }
const far = (p: P, a: P, b: P) => {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy, p.z - a.z - t * dz)
}
/** Keeps only the corners that matter: no point it drops is further than `tol` from the line that is left. */
function corners(p: P[], tol: number): P[] {
  if (p.length < 3) return p
  let k = 0, d = 0
  for (let i = 1; i < p.length - 1; i++) { const e = far(p[i], p[0], p[p.length - 1]); if (e > d) { d = e; k = i } }
  return d <= tol ? [p[0], p[p.length - 1]] : [...corners(p.slice(0, k + 1), tol).slice(0, -1), ...corners(p.slice(k), tol)]
}
const bearing = (dx: number, dy: number) => (Math.atan2(dx, -dy) * 180) / Math.PI

/** Writes the path as drives and turns, in whole numbers, the way a person would. */
function write(site: Site, runs: P[][], tol: number, speed: number) {
  const out: string[] = [], air = robotOf(site) === 'drone'
  let { x, y, h } = site.start, z = 0
  const turn = (to: number) => {
    const d = Math.round(wrap(to - h))
    if (Math.abs(d) > 1) { out.push(`robot.turn(${d})`); h += d }
  }
  const rise = (to: number) => {
    const d = Math.round(to - z)
    if (Math.abs(d) > 2) { out.push(d > 0 ? `robot.up(${d})` : `robot.down(${-d})`); z += d }
  }
  if (speed !== 25) out.push(`robot.speed(${speed})`)
  runs.forEach((run) => {
    const c = corners(run, tol)
    for (const p of c.slice(1)) {
      if (air && p.z > z) rise(p.z)
      const d = Math.round(Math.hypot(p.x - x, p.y - y))
      if (d >= 2) {
        turn(bearing(p.x - x, p.y - y))
        const was = /^robot\.drive\((\d+)\)$/.exec(out[out.length - 1] ?? '')
        if (was) out[out.length - 1] = `robot.drive(${Number(was[1]) + d})`
        else out.push(`robot.drive(${d})`)
        x += sinDeg(h) * d
        y -= cosDeg(h) * d
      }
      if (air && p.z < z) rise(p.z)
    }
    const last = run[run.length - 1]
    if (last?.do) {
      if (!last.do.includes('stance')) turn(last.h)
      out.push(last.do)
    }
  })
  if (air && z > 0) out.push(`robot.down(${Math.ceil(z) + 1})`)
  return out.join('\n')
}

/** People press Climb a little late and let go a little early. Code can't, so each stance gets a few centimetres more. */
function stances(trace: Sample[], room = 11) {
  return trace.map((s, i) => {
    if ((s.st ?? 'walk') !== 'walk') return s.st!
    for (const d of [1, -1]) for (let j = i + d; trace[j] && Math.hypot(trace[j].x - s.x, trace[j].y - s.y) < room; j += d) if ((trace[j].st ?? 'walk') !== 'walk') return trace[j].st!
    return 'walk'
  })
}

export type Draft = { py: string; lines: number; time: number; clean: boolean; part: number }
/**
 * Turns a drive into a program that does the same thing. It starts with few corners and adds more until the program
 * really passes. If a person bumped, or somebody walked in the way, no tidy copy may pass: then the closest one comes
 * back with clean false, as a draft to repair. Null when hands and code are too different to compare.
 */
export function toCode(t: Track, trace: Sample[], events: Ev[]): Draft | null {
  const kind = robotOf(t.site)
  if (kind === 'arm' || t.job?.checks.some((c) => c.k === 'cover') || trace.length < 5) return null
  const runs: P[][] = [[]]
  const acts = events.filter((e) => e.type === 'grab' || e.type === 'drop'), legs = kind === 'dog' ? stances(trace) : []
  let st = 'walk', a = 0, idle = 0
  trace.forEach((s, i) => {
    const p: P = { x: s.x, y: s.y, z: s.z ?? 0, h: s.h }
    const cut = (what: string) => { runs[runs.length - 1].push({ ...p, do: what }); runs.push([p]) }
    runs[runs.length - 1].push(p)
    if (a < acts.length && acts[a].t <= s.t + 0.05) cut(acts[a++].type === 'grab' ? 'robot.grab()' : 'robot.release()')
    // Standing still while somebody passes is a decision, so it goes in the code too.
    const rest = Math.abs(s.v) < 1.5
    if (!rest && idle > 3 && i > 12 && t.site.obstacles.some((o) => o.move)) cut(`robot.wait(${idle / 10})`)
    idle = rest ? idle + 1 : 0
    if (legs[i] && legs[i] !== st) { st = legs[i]; cut(`robot.stance("${st}")`) }
  })
  // The clock stops at the edge of the last gate. The program drives to the middle of it.
  const end = t.gates[t.gates.length - 1], z = trace[trace.length - 1]
  if (end && Math.hypot(z.x - end.x, z.y - end.y) < end.r + 9) runs[runs.length - 1].push({ x: end.x, y: end.y, z: end.z === undefined ? 0 : end.z - 5, h: z.h })
  const speed = t.site.quick ? Math.round((topSpeed(t.site) * 0.8) / 5) * 5 : Math.min(50, Math.max(25, Math.round((FEEL[kind].top * 0.6) / 5) * 5))
  let best: (Draft & { score: number }) | null = null
  for (const tol of [9, 7, 5.5, 4, 3, 2, 1.2]) {
    const py = write(t.site, runs, tol, speed)
    const sim = new Sim(t.site, parsePython(py), { maxTime: 240 })
    let next = 0
    while (sim.status === 'running') { sim.step(); while (t.gates[next] && passes({ ...t.gates[next], r: t.gates[next].r + 1 }, sim)) next++ }
    const part = t.gates.length ? next / t.gates.length : t.job!.checks.filter((c) => runCheck(c, sim, t.job!).ok).length / t.job!.checks.length
    const bumps = sim.events.filter((e) => e.type === 'bump').length, clean = part >= 1 && !bumps && sim.status === 'done'
    const score = part * 10 - Math.min(5, bumps)
    if (!best || score > best.score) best = { py, lines: py.split('\n').length, time: sim.t, clean, part, score }
    if (clean) break
  }
  return best
}
