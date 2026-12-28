import { cosDeg, rng, round1, sinDeg, wrap } from './maths.ts'
import type { Colour, Def, Expr, Obstacle, Program, Rect, Site, Stmt } from './types.ts'

// The virtual robot. No screen, no clock, no browser: give it a site and a program, call step(),
// and it moves on by exactly 1/50 of a second. Centimetres, degrees and seconds throughout.

export const DT = 1 / 50
/** Body radius, how far ahead the sensors sit, wheel reach and mowing width (each side), in cm. */
export const ROBOT = { r: 8, nose: 8, eye: 7, wheel: 7, cut: 7 }
export const DEFAULT_SPEED = 25
export const MAX_SPEED = 50
const ACCEL = 110
const BRAKE = 420
const TURN_RATE = 130
const TURN_ACCEL = 700
export const RANGE = 200
/** Seconds of no movement before a run is called off. */
const STUCK = 12

export type Ev = {
  t: number
  type: 'bump' | 'water' | 'edge' | 'light' | 'beep' | 'touch' | 'show'
  what?: string
  x: number
  y: number
  /** Turns finished before this happened, so feedback can say "after your second turn". */
  turns: number
}
export type Sample = { t: number; x: number; y: number; h: number; d: number; v: number; c: Colour; id: string }
export type Status = 'running' | 'done' | 'timeout' | 'water' | 'edge' | 'error'
export type SimOptions = { real?: boolean; seed?: number; maxTime?: number }
type Val = number | string | boolean

export class RobotError extends Error {
  id: string
  constructor(message: string, id: string) {
    super(message)
    this.id = id
  }
}

type Cmd = { k: 'drive' | 'turn'; rem: number; dir: number; total: number } | { k: 'wait'; rem: number } | { k: 'brake' }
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
  v = 0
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
  trace: Sample[] = []
  log: string[] = []
  visited = new Set<string>()
  visits: string[] = []
  lawn: Uint8Array
  lawnTotal = 0
  mown = 0
  maxTime: number
  private real: boolean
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
  private odo = 0

  constructor(site: Site, program: Program, opt: SimOptions = {}) {
    this.site = site
    this.program = program
    this.usesTimer = JSON.stringify(program).includes('"timer"')
    this.x = site.start.x
    this.y = site.start.y
    this.h = site.start.h
    this.real = !!opt.real
    this.rand = rng(opt.seed ?? 1)
    this.maxTime = opt.maxTime ?? 120
    this.hasWater = site.zones.some((z) => z.role === 'water')
    this.lawn = new Uint8Array(site.kind === 'garden' ? site.w * site.h : 0)
    for (let i = 0; i < this.lawn.length; i++)
      if (this.colourAt((i % site.w) + 0.5, Math.floor(i / site.w) + 0.5) === 'green') {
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
  get colour() {
    return this.colourAt(this.x + sinDeg(this.h) * ROBOT.eye, this.y - cosDeg(this.h) * ROBOT.eye)
  }
  /** Distance from the front of the robot to the nearest solid thing in a narrow cone. */
  get distance() {
    let best = RANGE
    const nx = this.x + sinDeg(this.h) * ROBOT.nose
    const ny = this.y - cosDeg(this.h) * ROBOT.nose
    for (const a of [-9, 0, 9]) {
      const d = this.ray(nx, ny, sinDeg(this.h + a), -cosDeg(this.h + a))
      if (d < best) best = d
    }
    return best
  }
  private ray(x: number, y: number, dx: number, dy: number) {
    let best = RANGE
    const s = this.site
    if (s.walled) {
      if (dx > 0) best = Math.min(best, (s.w - x) / dx)
      if (dx < 0) best = Math.min(best, -x / dx)
      if (dy > 0) best = Math.min(best, (s.h - y) / dy)
      if (dy < 0) best = Math.min(best, -y / dy)
    }
    for (const o of s.obstacles) {
      const ix = dx === 0 ? 1e12 : 1 / dx
      const iy = dy === 0 ? 1e12 : 1 / dy
      const ax = (o.x - x) * ix, bx = (o.x + o.w - x) * ix
      const ay = (o.y - y) * iy, by = (o.y + o.h - y) * iy
      const near = Math.max(Math.min(ax, bx), Math.min(ay, by))
      const far = Math.min(Math.max(ax, bx), Math.max(ay, by))
      if (far >= 0 && near <= far && near < best) best = Math.max(0, near)
    }
    return Math.max(0, best)
  }
  private hit(x: number, y: number, r: number): string | null {
    const s = this.site
    for (const o of s.obstacles) if (circleHits(o, x, y, r)) return o.name
    if (s.walled && (x < r || y < r || x > s.w - r || y > s.h - r)) return 'wall'
    return null
  }
  /** The bumper is only on the front. */
  get touching() {
    return this.hit(this.x + sinDeg(this.h), this.y - cosDeg(this.h), ROBOT.r) !== null
  }
  /** Degrees turned since the start, -180 to 180. */
  get heading() {
    return wrap(this.h - this.site.start.h)
  }
  get coverage() {
    return this.lawnTotal ? (this.mown / this.lawnTotal) * 100 : 0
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
    throw new RobotError(`This needs a number, but it got "${v}".`, s.id)
  }

  private *exec(s: Stmt, locals: Map<string, Val> | null): Generator<void, Signal> {
    this.active = s.id
    this.started++
    switch (s.t) {
      case 'drive': {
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
        this.speed = Math.min(MAX_SPEED, Math.max(5, Math.abs(yield* this.numeric(s.v, s, locals))))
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
        this.light = String(yield* this.value(s.colour, s, locals))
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
      case 'break':
      case 'continue':
        return s.t
      case 'return':
        return { ret: s.v ? yield* this.value(s.v, s, locals) : 0 }
    }
  }

  private *callDef(name: string, args: Expr[], s: Stmt, locals: Map<string, Val> | null): Generator<void, Val> {
    const d: Def | undefined = this.program.defs.find((x) => x.name === name)
    if (!d) throw new RobotError(`There is no block called "${name}".`, s.id)
    if (args.length !== (d.params?.length ?? 0)) throw new RobotError(`${name}() needs ${d.params?.length ?? 0} value(s), but it got ${args.length}.`, s.id)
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
        return this.t
      case 'at':
        return this.inZone(e.zone)
      case 'var': {
        const v = locals?.get(e.name) ?? this.vars.get(e.name)
        if (v === undefined) throw new RobotError(`The robot doesn't know what "${e.name}" is yet. Give it a value first.`, s.id)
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
    return this.real ? 1 + (this.rand() - 0.5) * size : 1
  }
  private noisy(d: number) {
    return this.real ? Math.max(0, d + (this.rand() - 0.5) * 2) : d
  }
  private say(s: string) {
    if (this.log.length < 200) this.log.push(s)
  }
  private event(type: Ev['type'], what?: string) {
    if (this.events.length < 500) this.events.push({ t: this.t, type, what, x: this.x, y: this.y, turns: this.turns })
  }

  // ---------- moving ----------
  /** Moves the whole world on by 1/50 of a second. */
  step() {
    if (this.status !== 'running') return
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
    const x0 = this.x, y0 = this.y, h0 = this.h
    if (c?.k === 'turn') {
      this.v = 0
      this.w = Math.min(this.w + TURN_ACCEL * DT, TURN_RATE, Math.max(12, Math.sqrt(2 * TURN_ACCEL * c.rem)))
      const d = Math.min(c.rem, this.w * DT)
      this.h += d * c.dir
      c.rem -= d
      if (c.rem <= 1e-9) {
        this.h = Math.round(this.h * 1e6) / 1e6
        this.w = 0
        this.cmd = null
      }
    } else if (c?.k === 'drive') {
      const now = this.v * c.dir > 0 ? Math.abs(this.v) : 0
      const v = Math.min(now + ACCEL * DT, this.speed, Math.max(2, Math.sqrt(2 * ACCEL * c.rem)))
      const d = Math.min(c.rem, v * DT)
      this.v = v * c.dir
      this.advance(d * c.dir)
      c.rem -= d
      if (c.rem <= 1e-9) {
        this.v = 0
        this.cmd = null
      }
    } else {
      const target = c?.k === 'brake' ? 0 : this.go * this.speed
      const rate = (Math.abs(target) < Math.abs(this.v) || target * this.v < 0 ? BRAKE : ACCEL) * DT
      this.v = Math.abs(target - this.v) <= rate ? target : this.v + (target > this.v ? rate : -rate)
      if (this.v !== 0) this.advance(this.v * DT)
      if (c?.k === 'wait' && (c.rem -= DT) <= 1e-9) this.cmd = null
      if (c?.k === 'brake' && this.v === 0) this.cmd = null
    }
    this.tick++
    this.t = this.tick / 50
    this.afterMove()
    if (this.tick % 5 === 0) this.sample()
    if (this.status !== 'running') return void this.sample()
    if (this.ending && !this.cmd) {
      this.status = 'done'
      this.sample()
    } else if ((this.still = this.usesTimer || c?.k === 'wait' || Math.abs(this.x - x0) + Math.abs(this.y - y0) > 1e-6 || this.h !== h0 ? 0 : this.still + 1) >= STUCK * 50) {
      this.stuck = true
      this.status = 'timeout'
      this.sample()
    } else if (this.t >= this.maxTime) {
      this.status = 'timeout'
      this.sample()
    }
  }

  private advance(d: number) {
    const fx = sinDeg(this.h), fy = -cosDeg(this.h)
    this.odo += d
    let k = d
    let name = this.hit(this.x + fx * k, this.y + fy * k, ROBOT.r)
    if (name) {
      // Creep up to the surface, then stay there with the wheels spinning.
      let lo = 0
      for (let i = 0; i < 6; i++) {
        const mid = (lo + k) / 2
        if (this.hit(this.x + fx * mid, this.y + fy * mid, ROBOT.r)) k = mid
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
    const front = this.v > 0 ? this.hit(this.x + sinDeg(this.h), this.y - cosDeg(this.h), ROBOT.r) : null
    if (front && !this.pressed) this.event('touch', front)
    if (this.v !== 0 || this.w !== 0) this.pressed = !!front
    for (const z of s.zones)
      if (inside(z, this.x, this.y)) {
        if (this.visits[this.visits.length - 1] !== z.name && (z.role === 'goal' || z.role === 'mark')) this.visits.push(z.name)
        this.visited.add(z.name)
      }
    if (this.hasWater)
      for (const z of s.zones)
        if (z.role === 'water' && circleHits(z, this.x, this.y, ROBOT.wheel)) {
          this.event('water', z.name)
          this.say(`Touched the ${z.name}.`)
          this.status = 'water'
          return
        }
    if (!s.walled && (this.x < 0 || this.y < 0 || this.x > s.w || this.y > s.h)) {
      this.event('edge')
      this.say('Drove off the edge.')
      this.status = 'edge'
      return
    }
    if (this.lawnTotal) {
      const r = ROBOT.cut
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
    this.trace.push({ t: this.t, x: this.x, y: this.y, h: this.h, d: this.distance, v: this.v, c: this.colour, id: this.active })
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
