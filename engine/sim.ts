import { cosDeg, rng, round1, sinDeg, wrap } from './maths.ts'
import { COLOUR_WORDS, nearest } from './python.ts'
import { robotOf, twoLegs } from './types.ts'
import type { Colour, Def, Expr, Item, Obstacle, Program, Rect, RobotKind, Site, Stmt } from './types.ts'

// The virtual robot. No screen, no clock, no browser: give it a site and a program, call step(),
// and it moves on by exactly 1/50 of a second. Centimetres, degrees and seconds throughout.

export const DT = 1 / 50
/** Body radius, how far ahead the sensors sit, wheel reach and mowing width (each side), in cm. */
export const ROBOT = { r: 8, nose: 8, eye: 7, wheel: 7, cut: 7 }
/** r: body radius. tall: how high it stands. feel: where the colour sensor looks, ahead of the middle. */
export const BODY: Record<RobotKind, { r: number; tall: number; feel: number }> = {
  rover: { r: 8, tall: 16, feel: 7 }, mower: { r: 8, tall: 13, feel: 7 }, worker: { r: 8, tall: 56, feel: 13 }, courier: { r: 8, tall: 24, feel: 7 }, cleaner: { r: 8, tall: 7, feel: 7 },
  drone: { r: 10, tall: 7, feel: 0 }, dog: { r: 8, tall: 26, feel: 7 }, humanoid: { r: 8, tall: 52, feel: 13 }, arm: { r: 4, tall: 6, feel: 0 },
}
export const STANCES = ['walk', 'climb', 'crouch'] as const
/** The dog can step up this high when climbing, and needs this much room when crouching. */
export const DOG = { step: 22, low: 14 }
export const ARM = { min: 24, max: 96, home: 45, z: 45, top: 75 }
/** How far in front of its middle the humanoid works. */
export const HANDS = 14
const CEILING = 160
export const DEFAULT_SPEED = 25
export const MAX_SPEED = 50
/** The fastest a program may drive here. On a Test Drive course it gets what a person gets, battery and all. */
export const topSpeed = (s: Site) => (s.quick ? Math.round((FEEL[s.robot ?? 'rover'].top * POWER[s.robot ?? 'rover'].top) / 5) * 5 : MAX_SPEED)
const ACCEL = 110
const BRAKE = 420
const TURN_RATE = 130
const TURN_ACCEL = 700
/** How sharply a program moves: at its working pace, and on a Test Drive course, where it has the same motors a person has. */
const SLOW = { pull: ACCEL, turn: TURN_RATE, twist: TURN_ACCEL, rise: 32 }, QUICK = { pull: 190, turn: 230, twist: 1500, rise: 60 }
export const RANGE = 200
/** Seconds of no movement before a run is called off. */
const STUCK = 12

export type Ev = {
  t: number
  type: 'bump' | 'water' | 'edge' | 'light' | 'beep' | 'touch' | 'show' | 'grab' | 'drop' | 'miss' | 'land'
  what?: string
  x: number
  y: number
  z: number
  /** Turns finished before this happened, so feedback can say "after your second turn". */
  turns: number
}
export type Sample = { t: number; x: number; y: number; h: number; d: number; v: number; c: Colour; id: string; z?: number; hold?: number; st?: string }
export type Thing = Item & { z: number }
export type Status = 'running' | 'done' | 'timeout' | 'water' | 'edge' | 'error'
export type SimOptions = { /** Real-world wobble: true for the usual amount, or a number for that many times it. */ real?: boolean | number; seed?: number; maxTime?: number; /** How well the brakes hold, 1 on a dry floor. Experiments use it. */ hold?: number }
type Val = number | string | boolean

export class RobotError extends Error {
  id: string
  constructor(message: string, id: string) {
    super(message)
    this.id = id
  }
}

/** What a person's hands are asking for, each from -1 to 1. `lift` is height for the drone and the arm. */
export type Stick = { go: number; turn: number; lift: number; act: boolean; stance: string
  /** Spend the battery on the robot's own ability. */
  boost?: boolean
  /** The handbrake: the back lets go, and the robot slides round. */
  slide?: boolean
  bell?: boolean
}
export const HANDS_OFF: Stick = { go: 0, turn: 0, lift: 0, act: false, stance: 'walk' }
/** How each robot drives by hand. top: cm/s. pull: how hard it gets away. grip: how fast sideways slide dies. spin: degrees/s. */
export const FEEL: Record<RobotKind, { top: number; pull: number; brake: number; grip: number; spin: number }> = {
  rover: { top: 78, pull: 95, brake: 190, grip: 7, spin: 165 }, mower: { top: 58, pull: 80, brake: 170, grip: 12, spin: 150 }, cleaner: { top: 52, pull: 130, brake: 260, grip: 20, spin: 210 },
  courier: { top: 66, pull: 70, brake: 150, grip: 10, spin: 135 }, dog: { top: 74, pull: 130, brake: 240, grip: 12, spin: 170 }, drone: { top: 92, pull: 85, brake: 62, grip: 2.2, spin: 150 },
  worker: { top: 44, pull: 90, brake: 200, grip: 20, spin: 150 }, humanoid: { top: 40, pull: 90, brake: 200, grip: 20, spin: 150 }, arm: { top: 42, pull: 160, brake: 320, grip: 20, spin: 105 },
}

/**
 * What the battery is spent on. top and pull make a robot faster; wide makes it cut or clean a wider strip.
 * last: seconds from full to empty. Braking and sliding charge it, as they do on a real electric robot.
 */
export type Power = { name: string; does: string; top: number; pull: number; wide: number; last: number; fill: number }
const fast = (name: string, does: string, top = 1.38, pull = 1.9, last = 2.4, fill = 0.03): Power => ({ name, does, top, pull, wide: 1, last, fill })
export const POWER: Record<RobotKind, Power> = {
  rover: fast('Boost', 'More speed while it lasts'), courier: fast('Boost', 'More speed while it lasts'), dog: fast('Sprint', 'Runs flat out', 1.35, 1.6), drone: fast('Dash', 'Full power to the rotors', 1.35, 1.8),
  worker: fast('Stride', 'Longer steps', 1.45, 1.6, 3), humanoid: fast('Stride', 'Longer steps', 1.45, 1.6, 3), arm: fast('Fast', 'Quicker joints', 1.6, 1.6, 3, 0.06),
  mower: { ...fast('Wide cut', 'Cuts a wider strip', 1, 1, 3.2, 0.055), wide: 1.6 }, cleaner: { ...fast('Turbo', 'Cleans a wider strip', 1, 1, 3.2, 0.055), wide: 1.6 },
}
/** The robots with a handbrake. */
export const SLIDES = (k: RobotKind) => k === 'rover' || k === 'mower'
/** How long the bell makes people wait, how far it carries, and how long until it can ring again. */
export const BELL = { hush: 2.2, far: 70, rest: 5 }

type Cmd = { k: 'drive' | 'turn' | 'rise' | 'reach'; rem: number; dir: number; total: number } | { k: 'wait'; rem: number } | { k: 'brake' }
type Signal = 'break' | 'continue' | { ret: Val } | undefined

const inside = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
export const inRect = inside
function circleHits(r: Rect, x: number, y: number, rad: number) {
  const dx = x < r.x ? r.x - x : x > r.x + r.w ? x - r.x - r.w : 0
  const dy = y < r.y ? r.y - y : y > r.y + r.h ? y - r.y - r.h : 0
  return dx * dx + dy * dy < rad * rad
}

export class Sim {
  site: Site
  program: Program
  t = 0
  x: number
  y: number
  h: number
  /** Height of the feet, skids or gripper above the floor. */
  z = 0
  kind: RobotKind
  stance = 'walk'
  /** How far the arm is stretched out from its base. */
  reach = 0
  items: Thing[]
  held: Thing | null = null
  /** While picking up or putting down: how high the hands are working, or null. */
  hands: number | null = null
  /** Where everything solid is at this moment. Some of it moves. */
  solids: Obstacle[]
  private moving: boolean
  private vz = 0
  v = 0
  /** The fastest it has gone so far. */
  fastest = 0
  w = 0
  speed = DEFAULT_SPEED
  light = ''
  screen = ''
  status: Status = 'running'
  error = ''
  /** The block running now. */
  active = ''
  /** Goes up by one each time a new block starts. Step mode watches it. */
  started = 0
  turns = 0
  bumping = false
  private pressed = false
  events: Ev[] = []
  /** Called as each command starts, before it does anything. */
  watch: (() => void) | null = null
  trace: Sample[] = []
  log: string[] = []
  visited = new Set<string>()
  /** When the switch was pressed, if there is one. */
  private openAt: number | null = null
  visits: string[] = []
  lawn: Uint8Array
  lawnTotal = 0
  mown = 0
  maxTime: number
  private real: number
  private hold: number
  private zip = SLOW
  private rand: () => number
  private cmd: Cmd | null = null
  private go = 0
  private gen: Generator<void, Signal>
  private vars = new Map<string, Val>()
  private depth = 0
  private ending = false
  private tick = 0
  /** True when nothing has moved for a long time and nothing is going to. */
  stuck = false
  private still = 0
  private usesTimer: boolean
  private hasWater: boolean
  private goFrom = 0
  /** Set this to drive by hand. The program is ignored while it is there. */
  stick: Stick | null = null
  private side = 0
  private was = false
  private busy = 0
  private odo = 0

  constructor(site: Site, program: Program, opt: SimOptions = {}) {
    this.site = site
    this.program = program
    if (site.quick) this.zip = QUICK
    this.usesTimer = JSON.stringify(program).includes('"timer"')
    this.x = site.start.x
    this.y = site.start.y
    this.h = site.start.h
    this.kind = robotOf(site)
    this.items = (site.items ?? []).map((i) => ({ ...i, z: i.z ?? 0 }))
    this.solids = site.obstacles
    this.moving = site.obstacles.some((o) => o.move)
    if (this.moving) this.shift()
    if (this.kind === 'arm') {
      this.reach = ARM.home
      this.z = ARM.z
      this.swing()
    }
    this.real = Number(opt.real ?? 0)
    this.hold = opt.hold ?? 1
    this.rand = rng(opt.seed ?? 1)
    this.maxTime = opt.maxTime ?? 120
    this.hasWater = site.zones.some((z) => z.role === 'water')
    this.lawn = new Uint8Array(site.kind === 'garden' || site.clean ? site.w * site.h : 0)
    for (let i = 0; i < this.lawn.length; i++)
      if (this.colourAt((i % site.w) + 0.5, Math.floor(i / site.w) + 0.5) === (site.clean ?? 'green') && !(site.clean && site.obstacles.some((o) => inside(o, (i % site.w) + 0.5, Math.floor(i / site.w) + 0.5)))) {
        this.lawn[i] = 1
        this.lawnTotal++
      }
    this.gen = this.block(program.main, null)
    this.afterMove()
    this.sample()
  }

  // ---------- what the robot senses ----------
  colourAt(x: number, y: number): Colour {
    let c: Colour = this.site.floor
    for (const z of this.site.zones) if (z.colour && inside(z, x, y)) c = z.colour
    return c
  }
  get colour(): Colour {
    if (this.held) return this.held.colour
    if (this.items.length && this.kind !== 'rover') {
      const i = this.itemNear(twoLegs(this.kind) ? 12 : 6)
      if (i) return i.colour
    }
    if (BODY[this.kind].feel !== ROBOT.eye) return this.colourAt(this.x + sinDeg(this.h) * BODY[this.kind].feel, this.y - cosDeg(this.h) * BODY[this.kind].feel)
    return this.colourAt(this.x + sinDeg(this.h) * ROBOT.eye, this.y - cosDeg(this.h) * ROBOT.eye)
  }
  /** Distance from the front of the robot to the nearest solid thing in a narrow cone. */
  get distance() {
    if (this.kind === 'arm') return Math.max(0, this.base - this.below(this.x, this.y, this.held))
    const dirt = this.site.dirt
    if (dirt && this.t % dirt.every > dirt.every - dirt.lasts) return dirt.reads
    let best = RANGE
    const nx = this.x + sinDeg(this.h) * ROBOT.nose
    const ny = this.y - cosDeg(this.h) * ROBOT.nose
    for (const a of [-9, 0, 9]) {
      const d = this.ray(nx, ny, sinDeg(this.h + a), -cosDeg(this.h + a))
      if (d < best) best = d
    }
    return best
  }
  private seen: Obstacle | null = null
  /** How tall the nearest thing ahead is, or 0 when nothing is within 40 cm. */
  get ahead() {
    this.seen = null
    const d = this.ray(this.x + sinDeg(this.h) * ROBOT.nose, this.y - cosDeg(this.h) * ROBOT.nose, sinDeg(this.h), -cosDeg(this.h))
    return d <= 40 && this.seen ? (this.seen as Obstacle).tall : 0
  }
  /** The lowest point of the robot and whatever it carries. */
  private get base() { return this.held && !twoLegs(this.kind) ? this.z - this.held.size : this.z }
  /** True when the robot goes over or under this without touching it. */
  private clears(o: Obstacle) {
    if (this.kind === 'drone' || this.kind === 'arm') return this.base >= o.tall - 0.01 || (o.under !== undefined && this.z + BODY[this.kind].tall < o.under)
    if (this.kind === 'dog') return false
    return o.under !== undefined && BODY[this.kind].tall < o.under
  }
  private passes(o: Obstacle) {
    if (this.kind !== 'dog') return this.clears(o)
    return this.stance === 'climb' ? o.tall <= DOG.step : this.stance === 'crouch' ? o.under !== undefined && DOG.low <= o.under : false
  }
  /** Height of whatever is under a point: the floor, the top of something solid, or a thing standing on it. */
  below(x: number, y: number, skip: Thing | null = null) {
    let top = 0
    for (const o of this.solids) if (inside(o, x, y) && !(this.kind === 'dog' && o.under !== undefined)) top = Math.max(top, o.tall)
    if (this.kind !== 'dog') for (const i of this.items) if (i !== skip && i !== this.held && Math.abs(i.x - x) < i.size / 2 + 2 && Math.abs(i.y - y) < i.size / 2 + 2) top = Math.max(top, i.z + i.size)
    return top
  }
  /** The nearest thing within reach of the gripper, the hands or the winch. */
  private itemNear(far: number): Thing | null {
    const k = twoLegs(this.kind) ? HANDS : 0, x = this.x + sinDeg(this.h) * k, y = this.y - cosDeg(this.h) * k
    let best: Thing | null = null, near = far * far
    for (const i of this.items) {
      if (i === this.held) continue
      const d = (i.x - x) ** 2 + (i.y - y) ** 2
      if (d < near || (best && d < near + 1 && i.z > best.z)) { near = d; best = i }
    }
    return best
  }
  /** Moves the parts of the site that move by themselves. */
  /** Everybody out walking starts from a different place in their round. The same number gives the same street. */
  mingle(seed: number) {
    this.site.obstacles.forEach((o, i) => {
      if (!o.move) return
      const r = Math.abs(Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1
      this.lag[i] = -r * (o.move.every + o.move.wait) * 2
    })
    if (this.moving) this.shift()
  }
  private shift() {
    this.solids = this.site.obstacles.map((o, i) => {
      if (!o.move) return o
      if (this.t < this.quiet && this.near.has(i)) {
        // Whoever is already in the way hurries on. Everybody else waits where they are.
        const p = this.solids[i] ?? o, x = p.x + p.w / 2 - this.x, y = p.y + p.h / 2 - this.y, fx = sinDeg(this.h), fy = -cosDeg(this.h)
        this.lag[i] = (this.lag[i] ?? 0) + (x * fx + y * fy > 0 && Math.abs(x * fy - y * fx) < 17 ? -DT * 0.7 : DT)
      }
      if (o.move.by) {
        // A door with a switch: shut until the robot has been there, then open for good
        if (this.openAt === null && this.visited.has(o.move.by)) this.openAt = this.t
        const k = this.openAt === null ? 0 : Math.min(1, (this.t - this.openAt) / o.move.every)
        return { ...o, x: o.x + o.move.dx * k, y: o.y + o.move.dy * k }
      }
      const { dx, dy, every, wait } = o.move, lap = (every + wait) * 2, t = (this.t - (this.lag[i] ?? 0)) % lap
      const k = t < wait ? 0 : t < wait + every ? (t - wait) / every : t < wait * 2 + every ? 1 : 1 - (t - wait * 2 - every) / every
      return { ...o, x: o.x + dx * k, y: o.y + dy * k }
    })
  }
  /** Puts the gripper where the arm is pointing. */
  private swing() {
    this.x = this.site.start.x + sinDeg(this.h) * this.reach
    this.y = this.site.start.y - cosDeg(this.h) * this.reach
  }
  private ray(x: number, y: number, dx: number, dy: number) {
    let best = RANGE
    const s = this.site
    if (s.walled || s.rail) {
      if (dx > 0) best = Math.min(best, (s.w - x) / dx)
      if (dx < 0) best = Math.min(best, -x / dx)
      if (dy > 0) best = Math.min(best, (s.h - y) / dy)
      if (dy < 0) best = Math.min(best, -y / dy)
    }
    for (const o of this.solids) {
      if (this.clears(o) || inside(o, this.x, this.y)) continue
      const ix = dx === 0 ? 1e12 : 1 / dx
      const iy = dy === 0 ? 1e12 : 1 / dy
      const ax = (o.x - x) * ix, bx = (o.x + o.w - x) * ix
      const ay = (o.y - y) * iy, by = (o.y + o.h - y) * iy
      const near = Math.max(Math.min(ax, bx), Math.min(ay, by))
      const far = Math.min(Math.max(ax, bx), Math.max(ay, by))
      if (far >= 0 && near <= far && near < best) { best = Math.max(0, near); this.seen = o }
    }
    return Math.max(0, best)
  }
  private hit(x: number, y: number, r: number): string | null {
    const s = this.site
    for (const o of this.solids) if (circleHits(o, x, y, r) && !this.passes(o)) return o.name
    if (this.kind === 'arm') {
      // The arm must lift clear of the other things on the bench
      for (const i of this.items) if (i !== this.held && i.z + i.size > this.base + 0.5 && Math.abs(i.x - x) < i.size / 2 + 3 && Math.abs(i.y - y) < i.size / 2 + 3 && !(Math.abs(i.x - this.x) < i.size / 2 + 3 && Math.abs(i.y - this.y) < i.size / 2 + 3)) return i.name
      return null
    }
    if ((s.walled || s.rail) && (x < r || y < r || x > s.w - r || y > s.h - r)) return 'wall'
    return null
  }
  /** The bumper is only on the front. */
  get touching() {
    return this.hit(this.x + sinDeg(this.h), this.y - cosDeg(this.h), BODY[this.kind].r) !== null
  }
  /** Degrees turned since the start, -180 to 180. */
  get heading() {
    return wrap(this.h - this.site.start.h)
  }
  get coverage() {
    return this.lawnTotal ? (this.mown / this.lawnTotal) * 100 : 0
  }
  /** What each name in the program holds now. */
  names(): Record<string, number | string> {
    return Object.fromEntries([...this.vars].map(([k, v]) => [k, typeof v === 'boolean' ? String(v) : typeof v === 'number' ? Math.round(v * 100) / 100 : v]))
  }
  inZone(name: string) {
    return this.site.zones.some((z) => z.name === name && inside(z, this.x, this.y))
  }

  // ---------- running the program ----------
  private *block(list: Stmt[], locals: Map<string, Val> | null): Generator<void, Signal> {
    for (const s of list) {
      const r = yield* this.exec(s, locals)
      if (r) return r
    }
    return undefined
  }
  private *loop(list: Stmt[], locals: Map<string, Val> | null): Generator<void, Signal> {
    const r = yield* this.block(list, locals)
    yield // every time round a loop takes at least one tick, so an endless loop can never freeze the page
    return r === 'continue' ? undefined : r
  }
  private *numeric(e: Expr, s: Stmt, locals: Map<string, Val> | null): Generator<void, number> {
    const v = yield* this.value(e, s, locals)
    if (typeof v === 'number' && Number.isFinite(v)) return v
    if (typeof v === 'boolean') return v ? 1 : 0
    if (typeof v === 'number') throw new RobotError('That sum came out far too big for the robot to use.', s.id)
    throw new RobotError(v.trim() && !isNaN(Number(v)) ? `Take the quotes off "${v}" so it is a number, not text.` : s.t === 'turn' && /^(left|right)$/i.test(v) ? 'Turns are numbers: 90 is a right turn and -90 is a left turn.' : `This needs a number, but it got "${v}".`, s.id)
  }

  private *exec(s: Stmt, locals: Map<string, Val> | null): Generator<void, Signal> {
    this.active = s.id
    this.started++
    this.watch?.()
    switch (s.t) {
      case 'drive': {
        this.ready(s)
        const cm = (yield* this.numeric(s.cm, s, locals)) * (s.back ? -1 : 1)
        this.go = 0
        const x0 = this.x, y0 = this.y
        if (cm !== 0) {
          this.cmd = { k: 'drive', rem: Math.abs(cm) * this.slip(), dir: cm < 0 ? -1 : 1, total: Math.abs(cm) }
          yield
        }
        const moved = Math.sqrt((this.x - x0) ** 2 + (this.y - y0) ** 2)
        this.say(`${cm < 0 ? 'Reversed' : 'Drove'} ${Math.round(moved)} cm${moved < Math.abs(cm) - 2 ? `, blocked before finishing ${Math.abs(Math.round(cm))} cm` : ''}.`)
        return
      }
      case 'turn': {
        const deg = (yield* this.numeric(s.deg, s, locals)) * (s.left ? -1 : 1)
        this.go = 0
        if (deg !== 0) {
          this.cmd = { k: 'turn', rem: Math.abs(deg) * this.slip(0.015), dir: deg < 0 ? -1 : 1, total: Math.abs(deg) }
          yield
        }
        this.turns++
        this.say(`Turned ${deg < 0 ? 'left' : 'right'} ${Math.abs(Math.round(deg))} degrees.`)
        return
      }
      case 'go':
        this.ready(s)
        this.go = s.back ? -1 : 1
        this.goFrom = this.odo
        this.say(s.back ? 'Started reversing.' : 'Started driving.')
        return
      case 'stop': {
        this.go = 0
        this.cmd = { k: 'brake' }
        yield
        const d = this.distance
        this.say(`Stopped after ${Math.round(Math.abs(this.odo - this.goFrom))} cm${d < 60 ? `, ${Math.round(d)} cm from the nearest thing ahead` : ''}.`)
        return
      }
      case 'speed':
        this.speed = Math.min(topSpeed(this.site), Math.max(5, Math.abs(yield* this.numeric(s.v, s, locals))))
        return
      case 'wait': {
        const sec = Math.max(0, yield* this.numeric(s.s, s, locals))
        this.cmd = { k: 'wait', rem: sec }
        yield
        return
      }
      case 'waitUntil':
        while (!truthy(yield* this.value(s.c, s, locals))) yield
        return
      case 'repeat': {
        const n = Math.floor(yield* this.numeric(s.n, s, locals))
        for (let i = 0; i < n; i++) {
          const r = yield* this.loop(s.body, locals)
          if (r === 'break') break
          if (r) return r
          this.active = s.id
        }
        return
      }
      case 'forever':
        for (;;) {
          const r = yield* this.loop(s.body, locals)
          if (r === 'break') return
          if (r) return r
        }
      case 'until':
      case 'while':
        while (truthy(yield* this.value(s.c, s, locals)) === (s.t === 'while')) {
          const r = yield* this.loop(s.body, locals)
          if (r === 'break') return
          if (r) return r
          this.active = s.id
        }
        return
      case 'for': {
        const from = yield* this.numeric(s.from, s, locals)
        const to = yield* this.numeric(s.to, s, locals)
        const by = yield* this.numeric(s.by, s, locals)
        if (by === 0) throw new RobotError('range() cannot count in steps of 0.', s.id)
        for (let i = from; by > 0 ? i < to : i > to; i += by) {
          ;(locals ?? this.vars).set(s.name, i)
          const r = yield* this.loop(s.body, locals)
          if (r === 'break') return
          if (r) return r
        }
        return
      }
      case 'if':
        if (truthy(yield* this.value(s.c, s, locals))) return yield* this.block(s.body, locals)
        if (s.else) return yield* this.block(s.else, locals)
        return
      case 'set':
        ;(locals ?? this.vars).set(s.name, yield* this.value(s.v, s, locals))
        return
      case 'change': {
        const scope = locals?.has(s.name) ? locals : this.vars
        const old = scope.get(s.name)
        if (old === undefined) throw new RobotError(`Nothing is stored in "${s.name}" yet. Set it first.`, s.id)
        if (typeof old === 'string') throw new RobotError(`"${s.name}" holds words, so you can't add a number to it.`, s.id)
        scope.set(s.name, Number(old) + (yield* this.numeric(s.v, s, locals)))
        return
      }
      case 'call':
        yield* this.callDef(s.name, s.args ?? [], s, locals)
        return
      case 'light':
        this.light = String(yield* this.value(s.colour, s, locals)).toLowerCase()
        if (!COLOUR_WORDS.includes(this.light)) throw new RobotError(`The light can't show "${this.light}". It can be red, yellow, green, blue, teal, white or off.`, s.id)
        this.event('light', this.light)
        this.say(this.light === 'off' ? 'Light off.' : `Light turned ${this.light}.`)
        return
      case 'beep':
        this.event('beep')
        this.say('Beeped.')
        return
      case 'show': {
        const v = yield* this.value(s.v, s, locals)
        this.screen = (typeof v === 'number' ? String(round1(v)) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : v).slice(0, 24)
        this.event('show', this.screen)
        this.say(`Screen shows "${this.screen}".`)
        return
      }
      case 'rise': {
        const cm = (yield* this.numeric(s.cm, s, locals)) * (s.down ? -1 : 1)
        if (this.kind !== 'drone' && this.kind !== 'arm') throw new RobotError(`This robot can't fly or lift itself. Up and down are for the drone and the factory arm.`, s.id)
        this.go = 0
        const z0 = this.z
        if (cm !== 0) {
          this.cmd = { k: 'rise', rem: Math.abs(cm), dir: cm < 0 ? -1 : 1, total: Math.abs(cm) }
          yield
        }
        const got = Math.round(Math.abs(this.z - z0))
        const low = this.kind === 'drone' && cm < 0 && this.z <= this.below(this.x, this.y) + 0.5
        if (low) this.event('land')
        this.say(low ? 'Landed.' : `Moved ${cm < 0 ? 'down' : 'up'} ${got} cm, to ${Math.round(this.z)} cm high.`)
        return
      }
      case 'reach': {
        const cm = (yield* this.numeric(s.cm, s, locals)) * (s.back ? -1 : 1)
        if (this.kind !== 'arm') throw new RobotError("This robot has no arm to reach with. Use drive to move it.", s.id)
        if (cm !== 0) {
          this.cmd = { k: 'reach', rem: Math.abs(cm), dir: cm < 0 ? -1 : 1, total: Math.abs(cm) }
          yield
        }
        this.say(`${cm < 0 ? 'Pulled in' : 'Reached out'} to ${Math.round(this.reach)} cm from the base.`)
        return
      }
      case 'grab': {
        if (this.kind !== 'arm' && !twoLegs(this.kind) && this.kind !== 'drone') throw new RobotError("This robot has nothing to pick things up with.", s.id)
        this.hands = this.itemNear(11)?.z ?? 0
        this.cmd = { k: 'wait', rem: twoLegs(this.kind) ? 0.8 : 0.5 }
        yield
        this.hands = null
        if (this.held) { this.say(`Already holding the ${this.held.name}.`); return }
        this.take()
        return
      }
      case 'drop': {
        this.hands = this.below(this.x + sinDeg(this.h) * (twoLegs(this.kind) ? HANDS : 0), this.y - cosDeg(this.h) * (twoLegs(this.kind) ? HANDS : 0), this.held)
        this.cmd = { k: 'wait', rem: twoLegs(this.kind) ? 0.7 : 0.4 }
        yield
        this.hands = null
        if (!this.held) { this.say('Let go, but nothing was in the gripper.'); return }
        this.put()
        return
      }
      case 'stance': {
        const v = String(yield* this.value(s.v, s, locals))
        if (this.kind !== 'dog') throw new RobotError('Only the robot dog can change how it walks.', s.id)
        if (!(STANCES as readonly string[]).includes(v)) throw new RobotError(`The dog doesn't know "${v}". It can walk, climb or crouch.`, s.id)
        this.cmd = { k: 'wait', rem: v === this.stance ? 0 : 0.5 }
        this.stance = v
        yield
        this.say(v === 'walk' ? 'Standing tall.' : v === 'climb' ? 'Lifting its feet high to climb.' : 'Crouching low.')
        return
      }
      case 'break':
      case 'continue':
        return s.t
      case 'return':
        return { ret: s.v ? yield* this.value(s.v, s, locals) : 0 }
    }
  }

  /** Some robots have to do something else before they can drive. */
  private ready(s: Stmt) {
    if (this.kind === 'arm') throw new RobotError('The arm is bolted to the floor, so it can\'t drive. Use turn, reach, up and down.', s.id)
    if (this.kind === 'drone' && this.z <= this.below(this.x, this.y, this.held) + 1) throw new RobotError('The drone is still on the ground. Fly up before you fly forward.', s.id)
  }
  /** Closes the hands on whatever is there. */
  private take() {
    const i = this.itemNear(this.kind === 'arm' ? 6 : this.kind === 'drone' ? 9 : 11)
    const gap = i ? this.z - (i.z + i.size) : 0
    const ok = i && (this.kind === 'arm' ? Math.abs(gap) <= 3 : this.kind === 'drone' ? gap <= 12 : true)
    if (!i || !ok) {
      this.event('miss', i ? `${i.name}, ${Math.round(gap)} cm too high` : '')
      this.say(i ? `Tried to grab, but the ${i.name} was ${Math.round(gap)} cm further down.` : 'Tried to grab, but nothing was there.')
      return false
    }
    this.held = i
    // It settles in the middle of the gripper, so it can't trail to one side
    if (this.kind === 'drone' && this.z < i.z + i.size + 2) this.z = i.z + i.size + 2
    this.carry()
    this.event('grab', i.name)
    this.say(`Picked up the ${i.name}.`)
    return true
  }
  private put() {
    const i = this.held!
    this.held = null
    const k = twoLegs(this.kind) ? HANDS : 0
    i.x = this.x + sinDeg(this.h) * k
    i.y = this.y - cosDeg(this.h) * k
    const from = i.z
    i.z = this.below(i.x, i.y, i)
    this.event('drop', `${i.name}${!twoLegs(this.kind) && from - i.z > 12 ? ', from too high' : ''}`)
    this.say(`Put down the ${i.name}${i.z > 1 ? `, ${Math.round(i.z)} cm up` : ''}.`)
  }
  private carry() {
    const i = this.held
    if (!i) return
    const k = twoLegs(this.kind) ? 11 : 0
    i.x = this.x + sinDeg(this.h) * k
    i.y = this.y - cosDeg(this.h) * k
    i.z = twoLegs(this.kind) ? 27 : this.z - i.size
  }

  private *callDef(name: string, args: Expr[], s: Stmt, locals: Map<string, Val> | null): Generator<void, Val> {
    const d: Def | undefined = this.program.defs.find((x) => x.name === name)
    if (!d) {
      const g = nearest(name, this.program.defs.map((x) => x.name))
      throw new RobotError(name === 'input' ? 'The robot has no keyboard, so input() has nothing to read. Store a number instead.' : `Nothing called ${name}() has been made yet.${g ? ` Did you mean ${g}()?` : ''}`, s.id)
    }
    if (args.length !== (d.params?.length ?? 0)) throw new RobotError(d.params?.length ? `${name}() needs ${d.params.length === 1 ? 'one value' : `${d.params.length} values`} in its brackets (${d.params.join(', ')}), but it got ${args.length || 'none'}.` : `${name}() doesn't take a value, so leave its brackets empty.`, s.id)
    if (this.depth > 40) throw new RobotError(`"${name}" keeps calling itself and never finishes.`, s.id)
    const own = new Map<string, Val>()
    for (let i = 0; i < args.length; i++) own.set(d.params![i], yield* this.value(args[i], s, locals))
    this.depth++
    // Blocks without inputs share the main program's variables, as they do in block languages.
    const r = yield* this.block(d.body, d.params?.length ? own : null)
    this.depth--
    return r && typeof r === 'object' ? r.ret : 0
  }

  private *value(e: Expr, s: Stmt, locals: Map<string, Val> | null): Generator<void, Val> {
    switch (e.t) {
      case 'num':
      case 'str':
      case 'bool':
        return e.v
      case 'sensor':
        if (e.s === 'distance') return this.noisy(this.distance)
        if (e.s === 'colour') return this.colour
        if (e.s === 'touch') return this.touching
        if (e.s === 'heading') return this.heading
        if (e.s === 'height') return this.z
        if (e.s === 'ahead') return this.ahead
        return this.t
      case 'at':
        return this.inZone(e.zone)
      case 'var': {
        const v = locals?.get(e.name) ?? this.vars.get(e.name)
        if (v === undefined) {
          const n = e.name, g = nearest(n.toLowerCase(), [...(locals?.keys() ?? []), ...this.vars.keys()])
          throw new RobotError(s.t === 'turn' && /^(left|right)$/i.test(n) ? 'Turns are numbers: 90 is a right turn and -90 is a left turn.' : COLOUR_WORDS.includes(n) ? `Text needs quotes round it: "${n}"` : `The robot doesn't know what "${n}" is. ${g ? `Did you mean "${g}"?` : 'Give it a value first.'}`, s.id)
        }
        return v
      }
      case 'not':
        return !truthy(yield* this.value(e.a, s, locals))
      case 'random': {
        const a = Math.ceil(yield* this.numeric(e.a, s, locals))
        const b = Math.floor(yield* this.numeric(e.b, s, locals))
        return a + Math.floor(this.rand() * (Math.max(a, b) - a + 1))
      }
      case 'fn':
        return yield* this.callDef(e.name, e.args, s, locals)
      case 'op': {
        const a = yield* this.value(e.a, s, locals)
        if (e.op === 'and') return truthy(a) ? yield* this.value(e.b, s, locals) : a
        if (e.op === 'or') return truthy(a) ? a : yield* this.value(e.b, s, locals)
        const b = yield* this.value(e.b, s, locals)
        if (e.op === '==') return a === b
        if (e.op === '!=') return a !== b
        if (e.op === '+' && typeof a === 'string' && typeof b === 'string') return (a + b).slice(0, 60)
        if (typeof a === 'string' || typeof b === 'string') throw new RobotError(`You can't use ${e.op} between "${a}" and "${b}".`, s.id)
        const x = Number(a), y = Number(b)
        switch (e.op) {
          case '+': return x + y
          case '-': return x - y
          case '*': return x * y
          case '<': return x < y
          case '>': return x > y
          case '<=': return x <= y
          case '>=': return x >= y
        }
        if (y === 0) throw new RobotError("You can't divide by zero.", s.id)
        return e.op === '/' ? x / y : e.op === '//' ? Math.floor(x / y) : x - Math.floor(x / y) * y
      }
    }
  }

  private slip(size = 0.06) {
    return this.real ? 1 + (this.rand() - 0.5) * size * this.real : 1
  }
  private noisy(d: number) {
    return this.real ? Math.max(0, d + (this.rand() - 0.5) * 2 * this.real) : d
  }
  private say(s: string) {
    if (this.log.length < 200) this.log.push(s)
  }
  private event(type: Ev['type'], what?: string) {
    if (this.events.length < 500) this.events.push({ t: this.t, type, what, x: this.x, y: this.y, z: this.z, turns: this.turns })
  }

  // ---------- moving ----------
  /** Moves the whole world on by 1/50 of a second. */
  step() {
    if (this.status !== 'running') return
    if (this.stick) return this.byHand(this.stick)
    if (!this.cmd && !this.ending) {
      try {
        if (this.gen.next().done) {
          this.ending = true
          this.go = 0
          this.cmd = { k: 'brake' }
        }
      } catch (e) {
        if (!(e instanceof RobotError)) throw e
        this.status = 'error'
        this.error = e.message
        this.active = e.id
        return
      }
    }
    const c = this.cmd
    const x0 = this.x, y0 = this.y, h0 = this.h, z0 = this.z
    if (this.moving) this.shift()
    if (c?.k === 'rise' || c?.k === 'reach') {
      this.v = 0
      this.vz = Math.min(this.vz + this.zip.pull * DT, this.zip.rise, Math.max(2, Math.sqrt(2 * this.zip.pull * c.rem)))
      const d = Math.min(c.rem, this.vz * DT)
      c.rem -= d
      const clear = c.k === 'rise' ? this.lift(d * c.dir, c.rem) : this.extend(d * c.dir)
      if (c.rem <= 1e-9 || !clear) {
        this.vz = 0
        this.cmd = null
      }
    } else if (c?.k === 'turn') {
      this.v = 0
      this.w = Math.min(this.w + this.zip.twist * DT, this.zip.turn, Math.max(12, Math.sqrt(2 * this.zip.twist * c.rem)))
      const d = Math.min(c.rem, this.w * DT)
      this.h += d * c.dir
      c.rem -= d
      if (this.kind === 'arm') {
        const n = { x: this.site.start.x + sinDeg(this.h) * this.reach, y: this.site.start.y - cosDeg(this.h) * this.reach }
        const name = this.hit(n.x, n.y, BODY.arm.r)
        if (name) {
          this.h = h0
          if (!this.bumping) { this.event('bump', name); this.say(`Knocked into the ${name}.`) }
          this.bumping = true
          c.rem = 0
        } else { this.bumping = false; this.swing() }
      }
      if (c.rem <= 1e-9) {
        this.h = Math.round(this.h * 1e6) / 1e6
        this.w = 0
        this.cmd = null
      }
    } else if (c?.k === 'drive') {
      const now = this.v * c.dir > 0 ? Math.abs(this.v) : 0
      const v = Math.min(now + this.zip.pull * DT, this.pace, Math.max(2, Math.sqrt(2 * this.zip.pull * c.rem)))
      const d = Math.min(c.rem, v * DT)
      this.v = v * c.dir
      this.advance(d * c.dir)
      c.rem -= d
      if (c.rem <= 1e-9) {
        this.v = 0
        this.cmd = null
      }
    } else {
      const target = c?.k === 'brake' ? 0 : this.go * this.pace
      const rate = (Math.abs(target) < Math.abs(this.v) || target * this.v < 0 ? BRAKE * this.hold : this.zip.pull) * DT
      this.v = Math.abs(target - this.v) <= rate ? target : this.v + (target > this.v ? rate : -rate)
      if (this.v !== 0) this.advance(this.v * DT)
      if (c?.k === 'wait' && (c.rem -= DT) <= 1e-9) this.cmd = null
      if (c?.k === 'brake' && this.v === 0) this.cmd = null
    }
    if (Math.abs(this.v) > this.fastest) this.fastest = Math.abs(this.v)
    this.tick++
    this.t = this.tick / 50
    this.afterMove()
    if (this.tick % 5 === 0) this.sample()
    if (this.status !== 'running') return void this.sample()
    if (this.ending && !this.cmd) {
      this.status = 'done'
      this.sample()
    } else if ((this.still = this.usesTimer || c?.k === 'wait' || this.moving || Math.abs(this.x - x0) + Math.abs(this.y - y0) + Math.abs(this.z - z0) > 1e-6 || this.h !== h0 ? 0 : this.still + 1) >= STUCK * 50) {
      this.stuck = true
      this.status = 'timeout'
      this.sample()
    } else if (this.t >= this.maxTime) {
      this.status = 'timeout'
      this.sample()
    }
  }

  /**
   * One tick with a person driving. It has weight: it takes time to get away and to stop, and it slides a little in a
   * fast corner. It slips along a wall and doesn't stop dead, because nobody means to press into one.
   */
  private byHand(s: Stick) {
    const P = POWER[this.kind], base = FEEL[this.kind]
    this.power = !!s.boost && (this.power ? this.charge > 0 : this.charge > 0.12)
    this.charge = Math.max(0, Math.min(1, this.charge + (this.power ? -1 / P.last : P.fill) * DT))
    this.sliding = !!s.slide && SLIDES(this.kind) && Math.abs(this.v) > 12
    if (s.bell && this.kind === 'courier') this.ring()
    const grip = this.grip * (this.kind !== 'drone' && this.site.puddles?.some((p) => (this.x - p.x) ** 2 + (this.y - p.y) ** 2 < p.r ** 2) ? 0.35 : 1)
    const hold = grip * (this.sliding ? 0.2 : 1), quick = this.power ? P : null
    const f = { top: base.top * (quick?.top ?? 1), pull: base.pull * (quick?.pull ?? 1) * (0.5 + 0.5 * grip), brake: base.brake * (0.35 + 0.65 * grip), grip: base.grip * hold, spin: base.spin * (this.sliding ? 1.4 : 1) }
    const v0 = Math.abs(this.v), soft = (now: number, want: number, up: number, down: number) => {
      const r = (Math.abs(want) < Math.abs(now) || want * now < 0 ? down : up) * DT
      return Math.abs(want - now) <= r ? want : now + (want > now ? r : -r)
    }
    if (this.moving) this.shift()
    this.busy = Math.max(0, this.busy - DT)
    if (this.busy <= 0) this.hands = null
    if (s.act && !this.was && this.busy <= 0) {
      if (this.held) { this.put(); this.busy = 0.35 } else if (this.close()) this.busy = 0.45
      if (this.busy > 0 && twoLegs(this.kind)) this.hands = this.held ? 0 : this.below(this.x, this.y)
    }
    this.was = s.act
    if (this.kind === 'arm' && !this.held && !s.turn && !s.go && Math.abs(this.w) < 4 && this.busy <= 0) {
      // Let go near a part and the wrist settles over it, the way a good hoist does
      const i = this.itemNear(9), b = this.site.start
      if (i) {
        const e = wrap((Math.atan2(i.x - b.x, b.y - i.y) * 180) / Math.PI - this.h), r = Math.hypot(i.x - b.x, i.y - b.y) - this.reach, h = this.h, k = this.reach
        this.h += Math.max(-24 * DT, Math.min(24 * DT, e * 0.12))
        this.reach = Math.min(ARM.max, Math.max(ARM.min, this.reach + Math.max(-14 * DT, Math.min(14 * DT, r * 0.12))))
        if (this.hit(b.x + sinDeg(this.h) * this.reach, b.y - cosDeg(this.h) * this.reach, BODY.arm.r)) { this.h = h; this.reach = k } else this.swing()
      }
    }
    const calm = this.busy > 0 && this.kind !== 'drone' ? 0.25 : 1
    if (this.kind === 'dog') {
      // It can't stand up under a pipe or drop its feet while it is on a step
      const old = this.stance
      this.stance = s.stance
      if (this.hit(this.x, this.y, BODY.dog.r)) this.stance = old
    }
    this.w = soft(this.w, s.turn * f.spin * calm * (1 - 0.22 * Math.min(1, Math.abs(this.v) / base.top)), f.spin * 6, f.spin * 9)
    const h0 = this.h
    this.h += this.w * DT
    if (this.kind === 'arm') {
      const swing = (r: number) => this.hit(this.site.start.x + sinDeg(this.h) * r, this.site.start.y - cosDeg(this.h) * r, BODY.arm.r)
      let name = this.w ? swing(this.reach) : null
      if (name) { this.h = h0; this.w = 0 } else this.swing()
      this.v = soft(this.v, s.go * f.top, f.pull, f.brake)
      if (this.v) {
        const r = Math.min(ARM.max, Math.max(ARM.min, this.reach + this.v * DT)), n = swing(r)
        if (n) { name = n; this.v = 0 } else { this.reach = r; this.swing() }
      }
      if (name && !this.bumping) this.event('bump', name)
      this.bumping = !!name
    } else {
      const flying = this.kind === 'drone', down = flying && this.z <= this.below(this.x, this.y, this.held) + 0.5
      const slow = this.kind === 'dog' && this.stance !== 'walk' ? 0.62 : 1
      this.v = down && s.lift <= 0 ? soft(this.v, 0, f.pull, 200) : soft(this.v, (down ? 0 : s.go) * f.top * calm * slow * (s.go < 0 ? 0.6 : 1), f.pull, f.brake)
      if (this.sliding) this.v -= this.v * 0.55 * DT
      // Slowing down on purpose turns movement back into charge, and so does a slide
      if (Math.abs(s.go) < 0.3 || s.go * this.v < 0) this.charge = Math.min(1, this.charge + (Math.max(0, v0 - Math.abs(this.v)) / base.top) * 0.16)
      this.charge = Math.min(1, this.charge + (this.sliding ? (Math.abs(this.side) / base.top) * 0.9 * DT : 0))
      const [wx, wy] = this.gust
      // Turning at speed throws some of the movement sideways, and the grip brings it back
      this.side += -this.v * ((this.w * DT * Math.PI) / 180) * (flying ? 0.85 : this.sliding ? 0.95 : 0.5)
      this.side -= this.side * Math.min(1, f.grip * DT)
      const fx = sinDeg(this.h), fy = -cosDeg(this.h), dx = (fx * this.v - fy * this.side + wx) * DT, dy = (fy * this.v + fx * this.side + wy) * DT, r = BODY[this.kind].r
      let name: string | null = null
      if (!this.hit(this.x + dx, this.y + dy, r)) { this.x += dx; this.y += dy } else {
        name = this.hit(this.x + dx, this.y + dy, r)
        const ok = (a: number, b: number) => !this.hit(this.x + a, this.y + b, r)
        const [a, b] = ok(dx, 0) && Math.abs(dx) >= Math.abs(dy) * 0.12 ? [dx, 0] : ok(0, dy) ? [0, dy] : [0, 0]
        this.x += a * 0.8
        this.y += b * 0.8
        const kept = Math.hypot(a, b) / (Math.hypot(dx, dy) || 1)
        // A scrape costs speed. A square hit costs all of it.
        this.v *= kept > 0.5 ? 0.97 : kept > 0.15 ? 0.86 : -0.12
        this.side *= 0.5
      }
      if (name && !this.bumping && this.kept(name)) this.event('bump', name)
      this.bumping = !!name
    }
    if (this.kind === 'drone' || this.kind === 'arm') {
      this.vz = soft(this.vz, s.lift * (this.kind === 'arm' ? 40 : 52), 210, 260)
      if (this.vz && !this.lift(this.vz * DT, 0)) this.vz = 0
      const low = this.below(this.x, this.y, this.held) + this.z - this.base
      if (this.kind === 'drone' && this.z < low) this.z = low
    }
    this.tick++
    this.t = this.tick / 50
    this.afterMove()
    if (this.tick % 5 === 0) this.sample()
    if (this.status === 'running' && this.t >= this.maxTime) this.status = 'timeout'
  }
  private lastHit = -9
  // ---------- driving by hand ----------
  /** The battery for the robot's ability, 0 to 1. */
  charge = 0.4
  /** The ability is on now. */
  power = false
  sliding = false
  /** How well the wheels hold: 1 when dry. */
  grip = 1
  /** How hard the wind blows on a flying robot, in cm/s. */
  wind = 0
  private quiet = -1
  private near = new Set<number>()
  private lag: number[] = []
  /** When the bell can ring again. */
  bellAt = 0
  ring() {
    if (this.t < this.bellAt) return false
    this.bellAt = this.t + BELL.rest
    this.quiet = this.t + BELL.hush
    this.near = new Set(this.solids.flatMap((o, i) => (o.move && o.kind === 'person' && Math.hypot(o.x + o.w / 2 - this.x, o.y + o.h / 2 - this.y) < BELL.far ? [i] : [])))
    return true
  }
  /** Which way the wind pushes at this moment. It comes in gusts and swings about, but is the same on every run. */
  get gust(): [number, number] {
    if (!this.wind || this.z < 3) return [0, 0]
    const k = this.wind * (0.55 + 0.45 * Math.sin(this.t * 1.1) * Math.sin(this.t * 0.37 + 1)), a = 0.9 + Math.sin(this.t * 0.23) * 0.7
    return [Math.cos(a) * k, Math.sin(a) * k]
  }
  /** How much sideways slip there is, in cm/s. */
  get sideways() { return Math.abs(this.side) }
  /** Hands are less exact than code, so the gripper settles the last few centimetres by itself. */
  private close() {
    const i = this.kind === 'arm' ? this.itemNear(10) : null
    if (i && this.z - (i.z + i.size) <= 16) {
      this.reach = Math.min(ARM.max, Math.max(ARM.min, Math.hypot(i.x - this.site.start.x, i.y - this.site.start.y)))
      const was = this.h, to = (Math.atan2(i.x - this.site.start.x, this.site.start.y - i.y) * 180) / Math.PI
      this.h = was + wrap(to - was)
      this.z = i.z + i.size
      this.swing()
    }
    return this.take()
  }
  /** Touches less than half a second apart are one bump. */
  private kept(_name: string) { const ok = this.t - this.lastHit > 0.5; this.lastHit = this.t; return ok }

  private get pace() {
    return this.speed * (this.kind === 'dog' && this.stance !== 'walk' ? 0.6 : 1)
  }
  /** Up or down. Returns false when something is in the way. */
  private lift(d: number, left: number) {
    const top = this.kind === 'arm' ? ARM.top : CEILING
    const off = this.z - this.base
    const floor = this.below(this.x, this.y, this.held) + off
    const to = this.z + d
    if (d < 0 && to <= floor) {
      this.z = floor
      // Touching down is fine. Being told to go much further than that is not.
      if (this.kind === 'arm' && left > 4 && !this.bumping) { this.event('bump', 'bench'); this.say('Pressed into something below.') }
      return false
    }
    if (d > 0) for (const o of this.solids) if (o.under !== undefined && circleHits(o, this.x, this.y, BODY[this.kind].r) && this.z + BODY[this.kind].tall <= o.under && to + BODY[this.kind].tall > o.under) return false
    this.z = Math.min(top, to)
    return this.z < top
  }
  private extend(d: number) {
    const r = Math.min(ARM.max, Math.max(ARM.min, this.reach + d))
    const x = this.site.start.x + sinDeg(this.h) * r, y = this.site.start.y - cosDeg(this.h) * r
    const name = this.hit(x, y, BODY.arm.r)
    if (name) {
      if (!this.bumping) { this.event('bump', name); this.say(`Knocked into the ${name}.`) }
      this.bumping = true
      return false
    }
    this.bumping = false
    const end = r !== this.reach + d
    this.reach = r
    this.swing()
    if (end) this.say(d > 0 ? 'The arm is fully stretched.' : 'The arm is fully folded.')
    return !end
  }
  private advance(d: number) {
    const fx = sinDeg(this.h), fy = -cosDeg(this.h)
    this.odo += d
    let k = d
    let name = this.hit(this.x + fx * k, this.y + fy * k, BODY[this.kind].r)
    if (name) {
      // Creep up to the surface, then stay there with the wheels spinning.
      let lo = 0
      for (let i = 0; i < 6; i++) {
        const mid = (lo + k) / 2
        if (this.hit(this.x + fx * mid, this.y + fy * mid, BODY[this.kind].r)) k = mid
        else lo = mid
      }
      k = lo
      if (!this.bumping) {
        this.event('bump', name)
        this.say(`Touched the ${name}.`)
      }
    }
    this.bumping = !!name
    this.x += fx * k
    this.y += fy * k
  }

  private afterMove() {
    const s = this.site
    if (this.kind === 'dog') this.z = this.below(this.x, this.y)
    if (this.held) this.carry()
    if (this.moving) {
      const who = this.solids.find((o) => o.move && circleHits(o, this.x, this.y, BODY[this.kind].r - 0.5) && !this.passes(o))
      if (who && !this.bumping) { this.event('bump', who.name); this.say(`In the way of the ${who.name}.`) }
      this.bumping = !!who || (this.bumping && this.v !== 0)
    }
    const front = this.v > 0 ? this.hit(this.x + sinDeg(this.h), this.y - cosDeg(this.h), BODY[this.kind].r) : null
    if (front && !this.pressed) this.event('touch', front)
    if (this.v !== 0 || this.w !== 0) this.pressed = !!front
    for (const z of s.zones)
      if (inside(z, this.x, this.y)) {
        if (this.visits[this.visits.length - 1] !== z.name && (z.role === 'goal' || z.role === 'mark')) this.visits.push(z.name)
        this.visited.add(z.name)
      }
    if (this.hasWater && !(this.kind === 'drone' && this.z > 2) && this.kind !== 'arm')
      for (const z of s.zones)
        if (z.role === 'water' && circleHits(z, this.x, this.y, ROBOT.wheel)) {
          this.event('water', z.name)
          this.say(`Touched the ${z.name}.`)
          this.status = 'water'
          return
        }
    if (!s.walled && !s.rail && this.kind !== 'arm' && (this.x < 0 || this.y < 0 || this.x > s.w || this.y > s.h)) {
      this.event('edge')
      this.say('Drove off the edge.')
      this.status = 'edge'
      return
    }
    if (this.lawnTotal) {
      const r = ROBOT.cut * (this.power ? POWER[this.kind].wide : 1)
      for (let j = Math.max(0, Math.floor(this.y - r)); j < Math.min(s.h, this.y + r); j++)
        for (let i = Math.max(0, Math.floor(this.x - r)); i < Math.min(s.w, this.x + r); i++) {
          const dx = i + 0.5 - this.x, dy = j + 0.5 - this.y
          if (dx * dx + dy * dy <= r * r && this.lawn[j * s.w + i] === 1) {
            this.lawn[j * s.w + i] = 2
            this.mown++
          }
        }
    }
  }
  private sample() {
    this.trace.push({ t: this.t, x: this.x, y: this.y, h: this.h, d: this.distance, v: this.v, c: this.colour, id: this.active, ...(this.kind === 'rover' ? {} : { z: this.z, st: this.stance }) })
  }
}
const truthy = (v: Val) => (typeof v === 'string' ? v !== '' : !!v)

/** Runs a program to the end in one go. `until` can stop it early. */
export function runAll(site: Site, program: Program, opt: SimOptions = {}, until?: (s: Sim) => boolean) {
  const s = new Sim(site, program, opt)
  let n = 0
  while (s.status === 'running') {
    s.step()
    if (until && ++n % 25 === 0 && until(s)) break
  }
  return s
}
export type { Obstacle }
