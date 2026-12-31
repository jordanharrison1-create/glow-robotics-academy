import { FEEL, POWER } from './sim.ts'
import type { RobotKind } from './types.ts'

// The Arena: two robots, one floor. Football is won on goals, sumo by pushing the other robot out of the ring. Both
// are real robot sports. A robot here is driven by a person's hands or by a brain, a short list of rules a student
// writes. The robots a student plays against are brains too, written in the same rules, so anyone can read them.

export type Game = 'football' | 'sumo'
/** Wheels and legs only: something that flies or is bolted down cannot play. */
export const PLAYERS = ['rover', 'courier', 'mower', 'cleaner', 'dog', 'worker', 'humanoid'] as const satisfies readonly RobotKind[]
export type Player = (typeof PLAYERS)[number]
/** How heavy each one is, with the rover as 1. */
export const MASS: Record<Player, number> = { rover: 1, courier: 1.08, mower: 1.06, cleaner: 0.94, dog: 0.95, worker: 1.12, humanoid: 1.08 }
/** Every robot plays on a competition set of motors, so they are close to even and the driving decides. The rest is its own. */
const even = (own: number, mean: number, k: number) => own * k + mean * (1 - k)
export const TUNE = Object.fromEntries(PLAYERS.map((k) => { const f = FEEL[k]; return [k, { top: even(f.top, 72, 0.3), pull: even(f.pull, 100, 0.2), brake: even(f.brake, 200, 0.4), grip: even(f.grip, 9, 0.5), spin: even(f.spin, 190, 0.4) }] })) as Record<Player, { top: number; pull: number; brake: number; grip: number; spin: number }>

/** In the ring every robot carries a trim weight, worked out by playing thousands of matches, so that no choice of robot wins on its own. */
export const TRIM: Record<Player, number> = { rover: 1.028, courier: 1.003, mower: 0.994, cleaner: 1.013, dog: 1.038, worker: 0.943, humanoid: 0.976 }

export const FIELD = { w: 320, h: 200, goal: 50, high: 28, cut: 34 }
export const RING = { r: 78, small: 15, from: 14, to: 44 }
export const BALL = 6, BOT = 12.5, TICK = 1 / 50
export const LAST = { football: 90, sumo: 60 }
const EXTRA = 30, WINS = 2
const G = 420, SLIP = 0.09

export type Push = { go: number; turn: number; boost: boolean; kick: boolean }
export const REST: Push = { go: 0, turn: 0, boost: false, kick: false }
export type Bot = {
  kind: Player; x: number; y: number; /** Degrees, 0 is up the page, as in the missions. */ h: number
  vx: number; vy: number; w: number; v: number; charge: number; power: boolean
  /** Seconds until it can kick again. */ rest: number; /** The other robot has got under it: it has little grip. */ tipped: number
  /** How well its tyres are biting, about 1. It wanders, so a shoving match is never settled by weight alone. */ bite: number
  /** It ran its battery right down, and pushes weakly until a third is back. */ flat: boolean
}
export type Ball = { x: number; y: number; z: number; vx: number; vy: number; vz: number }
/** How a point was lost, seen from the side that lost it. */
export type Loss = { k: 'goal' | 'out'; who: number; t: number; /** Its own last touch put the ball in. */ own: boolean; /** Nobody pushed it: it drove out. */ alone: boolean; /** Seconds in the last four with the rival under it. */ under: number; flat: boolean; /** The ring was already shrinking. */ late: boolean; /** Far from its own goal when the ball went in. */ away: boolean }
export type ArenaEvent = { t: number; k: 'goal' | 'out' | 'kick' | 'post' | 'wall' | 'clash' | 'over' | 'restart'; who: number; hard: number; x: number; y: number }

const rad = Math.PI / 180, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180
const to = (dx: number, dy: number) => Math.atan2(dx, -dy) / rad
const rnd = (seed: number) => { let s = (seed * 48271 + 11) % 2147483647; return () => (s = (s * 48271) % 2147483647) / 2147483647 }

/** A change to the rules for one week, so last week's brain may need another look. */
export type RuleId = 'heavy' | 'wet' | 'tired' | 'small'
export const RULES: Record<RuleId, { name: string; line: string; think: string }> = {
  heavy: { name: 'Heavy ball', line: 'The ball weighs twice as much. Kicks die sooner and nudges hardly move it.', think: 'How close do you need to be now before a shot is worth it?' },
  wet: { name: 'Wet floor', line: 'Half the grip and longer braking. Robots slide past where they meant to stop.', think: 'Which line needs to start earlier, because stopping takes longer?' },
  tired: { name: 'Tired batteries', line: 'Batteries fill at a third of the usual rate. A boost has to count.', think: 'When is a boost worth it, if you only get two or three?' },
  small: { name: 'Small ring', line: 'The ring starts at two thirds of its size, and drops away sooner.', think: 'How much room can you leave at the edge when there is less of it?' },
}
const TURNS: Record<Game, RuleId[]> = { football: ['heavy', 'wet', 'tired'], sumo: ['small', 'wet', 'tired'] }
/** This week's rule. Weeks are named by their Monday. */
export const ruleFor = (game: Game, week: string): RuleId => TURNS[game][Math.floor(Date.parse(`${week}T12:00:00Z`) / 6048e5) % TURNS[game].length]
/** The rival that matters to a robot: the only one, or in two a side the nearer of the two. */
const rivalOf = (m: Match, i: number): Bot => {
  const l = m.bots, b = l[i], p = l[1 - (i & 1)]
  if (l.length < 4) return p
  const q = l[3 - (i & 1)]
  return Math.hypot(p.x - b.x, p.y - b.y) <= Math.hypot(q.x - b.x, q.y - b.y) ? p : q
}

export class Match {
  game: Game
  /** Two, or four for two a side. Even ones attack the right-hand goal and odd ones the left. */
  bots: Bot[]
  readonly rule: RuleId | null
  ball: Ball = { x: 0, y: 0, z: BALL, vx: 0, vy: 0, vz: 0 }
  t = 0
  /** Since the last kick-off. */
  since = 0
  score: [number, number] = [0, 0]
  /** Seconds the robots stand still after a goal or a round. */
  hold = 0
  /** In the last seconds of a level match the next goal wins. */
  golden = false
  over: null | { won: -1 | 0 | 1 } = null
  events: ArenaEvent[] = []
  losses: Loss[] = []
  private last = -1
  private under: [number, number] = [0, 0]
  private touched = -9
  private roll: () => number
  constructor(game: Game, kinds: Player[], seed = 1, rule: RuleId | null = null) {
    this.game = game
    this.rule = rule
    this.roll = rnd(seed)
    const b = (kind: Player): Bot => ({ kind, x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, v: 0, charge: 0.5, power: false, rest: 0, tipped: 0, bite: 1, flat: false })
    this.bots = kinds.map(b)
    this.place()
  }
  /** How far out the ring still goes. */
  get ring() { const k = this.rule === 'small', r = k ? RING.r * 0.68 : RING.r, from = k ? 8 : RING.from; return r - (r - RING.small) * clamp((this.since - from) / (RING.to - RING.from), 0, 1) }
  /** Seconds left on the clock. */
  get left() { return Math.max(0, this.game === 'football' ? (this.golden ? LAST.football + EXTRA : LAST.football) - this.t : LAST.sumo - this.since) }
  private place() {
    const f = this.game === 'football', d = f ? 74 : 34, k = this.roll() - 0.5
    this.bots.forEach((b, i) => { const e = i & 1 ? 1 : -1, far = i > 1; Object.assign(b, { x: e * (far ? d * 1.5 : d), y: far ? (i & 1 ? 1 : -1) * (30 + this.roll() * 20) : f ? (this.roll() - 0.5) * 50 : (this.roll() - 0.5) * 44, h: (i & 1 ? 270 : 90) + (this.roll() - 0.5) * (f ? 30 : 90), vx: 0, vy: 0, w: 0, v: 0, power: false, rest: 0, tipped: 0 }) })
    // Never quite the same start twice, and never fairer to one side than the other
    Object.assign(this.ball, { x: 0, y: f ? k * 26 : 0, z: f ? 34 : BALL, vx: 0, vy: 0, vz: 0 })
    this.since = 0; this.last = -1; this.under = [0, 0]; this.touched = -9
  }
  private say(k: ArenaEvent['k'], who: number, hard: number, x: number, y: number) { if (this.events.length < 4000) this.events.push({ t: this.t, k, who, hard, x, y }) }
  step(push: Push[]) {
    // After the last whistle things only roll to a stop
    if (this.over) { this.bots.forEach((b, i) => this.drive(b, REST, i)); if (this.game === 'football') this.rollBall(); return }
    if (this.hold > 0) {
      this.hold -= TICK
      if (this.hold <= 0) { this.place(); this.say('restart', -1, 0, 0, 0) } else { this.bots.forEach((b, i) => this.drive(b, REST, i)); if (this.game === 'football') this.rollBall(); return }
    }
    this.t += TICK
    this.since += TICK
    this.bots.forEach((b, i) => this.drive(b, push[i], i))
    this.meet()
    if (this.game === 'football') {
      // Turn about, so neither side always has the last touch
      const order = this.bots.map((_, i) => i)
      for (const i of (Math.round(this.t / TICK) & 1 ? order : order.reverse())) this.touch(this.bots[i], i, push[i])
      this.rollBall()
      if (Math.abs(this.ball.x) > FIELD.w / 2 + BALL && Math.abs(this.ball.y) < FIELD.goal) this.point(this.ball.x > 0 ? 0 : 1, 'goal')
      else if (this.t >= LAST.football && !this.golden) { if (this.score[0] === this.score[1]) this.golden = true; else this.end() } else if (this.golden && this.t >= LAST.football + EXTRA) this.end()
    } else {
      const out = this.bots.map((b) => Math.hypot(b.x, b.y) > this.ring)
      if (out[0] || out[1]) {
        // Both over the line: the one further out lost
        const loser = out[0] && out[1] ? (Math.hypot(this.bots[0].x, this.bots[0].y) > Math.hypot(this.bots[1].x, this.bots[1].y) ? 0 : 1) : out[0] ? 0 : 1
        this.point(loser ? 0 : 1, 'out')
      } else if (this.since >= LAST.sumo) this.point(Math.hypot(this.bots[0].x, this.bots[0].y) <= Math.hypot(this.bots[1].x, this.bots[1].y) ? 0 : 1, 'out')
    }
  }
  private point(who: 0 | 1, k: 'goal' | 'out') {
    const o = 1 - who, b = this.bots[o], e = o ? 1 : -1
    this.losses.push({ k, who: o, t: this.t, own: k === 'goal' && this.last === o, alone: k === 'out' && this.since - this.touched > 0.9, under: this.under[o], flat: b.flat, late: this.since > RING.from + 6, away: Math.abs(b.x - e * (FIELD.w / 2)) > FIELD.w * 0.55 })
    this.score[who]++
    this.say(k, who, 1, k === 'goal' ? this.ball.x : this.bots[1 - who].x, k === 'goal' ? this.ball.y : this.bots[1 - who].y)
    if ((this.game === 'sumo' && this.score[who] >= WINS) || this.golden) this.end()
    else this.hold = this.game === 'football' ? 2 : 1.8
  }
  private end() { const [a, b] = this.score; this.over = { won: a > b ? 0 : b > a ? 1 : -1 }; this.say('over', this.over.won, 0, 0, 0) }

  private drive(b: Bot, p: Push, i: number) {
    const F = TUNE[b.kind], P = POWER[b.kind], sumo = this.game === 'sumo'
    b.power = p.boost && (b.power ? b.charge > 0 : b.charge > 0.12)
    b.charge = clamp(b.charge + (b.power ? -1 / P.last : P.fill * (this.rule === 'tired' ? 0.5 : 1.6)) * TICK, 0, 1)
    if (b.charge <= 0.001) b.flat = true; else if (b.charge > 0.33) b.flat = false
    b.rest = Math.max(0, b.rest - TICK)
    b.tipped = Math.max(0, b.tipped - TICK)
    if (i < 2) this.under[i] = Math.max(0, this.under[i] * (1 - TICK / 4) + (b.tipped > 0 ? TICK : 0))
    if (sumo) b.bite += (1 - b.bite) * 1.1 * TICK + (this.roll() - 0.5) * SLIP
    const weak = (b.tipped > 0 ? 0.22 : 1) * (sumo ? b.bite * (b.flat ? 0.86 : 1) : 1), q = b.power ? { top: Math.max(1.3, P.top), pull: Math.max(1.6, P.pull) } : { top: 1, pull: 1 }
    const s = Math.sin(b.h * rad), c = Math.cos(b.h * rad)
    let v = b.vx * s - b.vy * c, side = b.vx * c + b.vy * s
    const soft = (now: number, want: number, up: number, down: number) => { const r = (Math.abs(want) < Math.abs(now) || want * now < 0 ? down : up) * TICK; return Math.abs(want - now) <= r ? want : now + (want > now ? r : -r) }
    b.w = soft(b.w, clamp(p.turn, -1, 1) * F.spin * (1 - 0.2 * Math.min(1, Math.abs(v) / F.top)), F.spin * 6, F.spin * 9)
    const was = v
    v = soft(v, clamp(p.go, -1, 1) * F.top * q.top * (p.go < 0 ? 0.65 : 1), F.pull * q.pull * weak * (sumo ? 1.25 * TRIM[b.kind] : 1) * (0.3 + 0.7 * Math.min(1, Math.abs(p.go))),
      // Being shoved back, wheels grip no harder than they can push
      sumo && p.go * v < 0 ? F.pull * TRIM[b.kind] * q.pull * weak * 1.35 * Math.abs(p.go) : F.brake * weak * (this.rule === 'wet' ? 0.5 : 1))
    if (Math.abs(p.go) < 0.3 || p.go * v < 0) b.charge = Math.min(1, b.charge + (Math.max(0, Math.abs(was) - Math.abs(v)) / F.top) * 0.16)
    // Tyres hold sideways only so hard, so a robot can be shoved along
    const hold = this.rule === 'wet' ? 0.45 : 1
    side -= clamp(side * Math.min(1, F.grip * hold * TICK), -200 * weak * hold * TICK, 200 * weak * hold * TICK)
    b.h += b.w * TICK
    const s1 = Math.sin(b.h * rad), c1 = Math.cos(b.h * rad), k = 0.45 // some of the movement comes round with the nose
    const ox = s * v + c * side, oy = -c * v + s * side, nx = s1 * v + c1 * side, ny = -c1 * v + s1 * side
    b.vx = ox * (1 - k) + nx * k; b.vy = oy * (1 - k) + ny * k
    b.x += b.vx * TICK; b.y += b.vy * TICK
    b.v = b.vx * s1 - b.vy * c1
    if (!sumo) this.fence(b, BOT, 0.15, true)
  }
  /** Keeps something inside the boards. Returns how hard it hit them. */
  private fence(o: { x: number; y: number; vx: number; vy: number }, r: number, bounce: number, solid: boolean) {
    const W = FIELD.w / 2, H = FIELD.h / 2, C = FIELD.cut
    let hit = 0
    const off = (nx: number, ny: number, d: number) => {
      const deep = nx * o.x + ny * o.y + r - d
      if (deep <= 0) return
      o.x -= nx * deep; o.y -= ny * deep
      const v = o.vx * nx + o.vy * ny
      if (v > 0) { hit = Math.max(hit, v); o.vx -= nx * v * (1 + bounce); o.vy -= ny * v * (1 + bounce) }
    }
    off(0, 1, H); off(0, -1, H)
    // The mouth of the goal is open to the ball
    if (solid || Math.abs(o.y) > FIELD.goal - r * 0.3) { off(1, 0, W); off(-1, 0, W) }
    const q = Math.SQRT1_2, d = (W + H - C) * q
    for (const a of [q, -q]) for (const e of [q, -q]) off(a, e, d)
    return hit
  }
  /** The two robots run into each other. */
  private meet() { for (let i = 0; i < this.bots.length; i++) for (let j = i + 1; j < this.bots.length; j++) this.bump(this.bots[i], this.bots[j]) }
  private bump(a: Bot, b: Bot) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, deep = BOT * 2 - d
    if (deep <= 0) return
    this.touched = this.since
    const nx = dx / d, ny = dy / d, ma = MASS[a.kind], mb = MASS[b.kind], m = ma + mb
    a.x -= (nx * deep * mb) / m; a.y -= (ny * deep * mb) / m
    b.x += (nx * deep * ma) / m; b.y += (ny * deep * ma) / m
    const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
    if (v > 0) {
      const j = (v * 1.2 * ma * mb) / m
      a.vx -= (j * nx) / ma; a.vy -= (j * ny) / ma; b.vx += (j * nx) / mb; b.vy += (j * ny) / mb
      if (v > 22) this.say('clash', -1, Math.min(1, v / 120), (a.x + b.x) / 2, (a.y + b.y) / 2)
    }
    // Two noses never meet dead square, so a shoving match always turns into something
    if (this.game === 'sumo') { for (const p of this.bots) { const k = Math.exp(-3.2 * TICK); p.vx *= k; p.vy *= k } a.w += (this.roll() - 0.5) * 46; b.w += (this.roll() - 0.5) * 46 }
    // Whoever meets the other nose first gets under it. Nose to nose, neither does
    const face = (p: Bot, x: number, y: number) => Math.abs(wrap(to(x, y) - p.h)) < 40
    const fa = face(a, nx, ny), fb = face(b, -nx, -ny)
    if (fa && !fb) b.tipped = 0.4
    if (fb && !fa) a.tipped = 0.4
  }
  private touch(b: Bot, i: number, p: Push) {
    const o = this.ball, dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 0.01, off = Math.abs(wrap(to(dx, dy) - b.h)), tall = b.kind === 'worker' || b.kind === 'humanoid' ? 40 : 22
    if (p.kick && b.rest <= 0) {
      b.rest = 0.45
      if (d < BOT + BALL + 9 && off < 60 && o.z < tall) {
        // Mostly where the robot is facing, a little where the ball is
        this.last = i & 1
        // Standing nearly still, it is a chip: slower, and high enough to go over the robot in front
        const chip = Math.abs(b.v) < 14, s = Math.sin(b.h * rad), c = -Math.cos(b.h * rad), x = s * 0.75 + (dx / d) * 0.25, y = c * 0.75 + (dy / d) * 0.25, l = Math.hypot(x, y), heavy = this.rule === 'heavy' ? 0.84 : 1, hard = (chip ? 128 : 165 + Math.max(0, b.v) * 0.7) * heavy
        o.vx = (x / l) * hard; o.vy = (y / l) * hard; o.vz = (chip ? 152 : 62 + Math.max(0, b.v) * 0.25) * heavy
        this.say('kick', i, 1, o.x, o.y)
        return
      }
    }
    const deep = BOT + BALL - d
    if (deep <= 0 || o.z > tall) return
    this.last = i & 1
    const nx = dx / d, ny = dy / d
    o.x += nx * deep; o.y += ny * deep
    const v = (b.vx - o.vx) * nx + (b.vy - o.vy) * ny
    if (v > 0) { const lift = this.rule === 'heavy' ? 1.16 : 1.25; o.vx += nx * v * lift; o.vy += ny * v * lift; if (v > 45) o.vz += v * 0.16; b.vx -= nx * v * 0.05; b.vy -= ny * v * 0.05; if (v > 20) this.say('wall', i, Math.min(0.6, v / 160), o.x, o.y) }
  }
  private rollBall() {
    const o = this.ball
    o.vz -= G * TICK
    o.x += o.vx * TICK; o.y += o.vy * TICK; o.z += o.vz * TICK
    if (o.z < BALL) { o.z = BALL; o.vz = o.vz < -24 ? -o.vz * 0.58 : 0 }
    if (o.z <= BALL + 0.5) { const k = Math.exp(-(this.rule === 'heavy' ? 1.1 : 0.75) * TICK), v = Math.hypot(o.vx, o.vy), r = v > 0 ? Math.max(0, v - 5 * TICK) / v : 0; o.vx *= k * r; o.vy *= k * r }
    if (o.z > FIELD.high * 2.4) { o.z = FIELD.high * 2.4; o.vz = Math.min(0, o.vz) }
    const W = FIELD.w / 2
    if (Math.abs(o.x) > W - BALL && Math.abs(o.y) < FIELD.goal) {
      // Posts and bar, then the net behind
      if (o.z > FIELD.high - BALL && Math.abs(o.x) < W + 2) { if (o.vx * o.x > 0) { this.say('post', -1, 0.8, o.x, o.y); o.vx *= -0.6 } } else {
        const e = FIELD.goal - BALL
        if (Math.abs(o.y) > e) { if (Math.abs(o.x) < W + BALL * 0.5 && o.vy * o.y > 0 && Math.abs(o.vy) > 20) this.say('post', -1, 0.7, o.x, o.y); o.y = Math.sign(o.y) * e; o.vy *= -0.4 }
        if (Math.abs(o.x) > W + 24) { o.x = Math.sign(o.x) * (W + 24); o.vx *= -0.1; o.vy *= 0.6 }
      }
      return
    }
    const hit = this.fence(o, BALL, 0.72, false)
    if (hit > 25) this.say('wall', -1, Math.min(1, hit / 200), o.x, o.y)
  }
}

// ---------- brains ----------
export type ArenaSense = 'ball' | 'aim' | 'line' | 'danger' | 'race' | 'charge' | 'foe' | 'facing' | 'edge' | 'theirs' | 'cover'
export type ArenaAct = 'chase' | 'behind' | 'shoot' | 'dash' | 'guard' | 'face' | 'ram' | 'rush' | 'centre' | 'back' | 'turn'
export type Line = { when: ArenaSense; op: '<' | '>'; n: number; then: ArenaAct }
/** Read from the top: the first line that is true decides. When none is, `other` does. */
export type Brain = { lines: Line[]; other: ArenaAct }
export const MAX_LINES = 5
type Info = { name: string; unit: string; min: number; max: number; step: number; py: string }
export const FEELS: Record<ArenaSense, Info> = {
  ball: { name: 'distance to the ball', unit: 'cm', min: 10, max: 200, step: 5, py: 'ball.distance()' }, aim: { name: 'angle to the ball', unit: '°', min: 5, max: 175, step: 5, py: 'ball.angle()' },
  line: { name: 'how far I am from lined up', unit: '°', min: 5, max: 175, step: 5, py: 'shot.angle()' }, danger: { name: 'ball to my goal', unit: 'cm', min: 20, max: 300, step: 10, py: 'my_goal.distance_to(ball)' },
  race: { name: 'rival to the ball', unit: 'cm', min: 10, max: 200, step: 5, py: 'rival.distance_to(ball)' }, charge: { name: 'my battery', unit: '%', min: 10, max: 100, step: 10, py: 'battery' },
  foe: { name: 'distance to the rival', unit: 'cm', min: 15, max: 150, step: 5, py: 'rival.distance()' }, facing: { name: 'angle to the rival', unit: '°', min: 5, max: 175, step: 5, py: 'rival.angle()' },
  edge: { name: 'me to the edge', unit: 'cm', min: 5, max: 75, step: 5, py: 'edge.distance()' }, theirs: { name: 'rival to the edge', unit: 'cm', min: 5, max: 75, step: 5, py: 'rival.edge_distance()' }, cover: { name: 'rival looking away from me', unit: '°', min: 5, max: 175, step: 5, py: 'rival.looking_away()' },
}
export const DOES: Record<ArenaAct, { name: string; line: string; py: string }> = {
  chase: { name: 'go to the ball', line: 'Straight at it.', py: 'go_to(ball)' }, behind: { name: 'get behind the ball', line: 'Drives round, so the ball is between it and the goal.', py: 'go_behind(ball)' },
  shoot: { name: 'shoot', line: 'Drives through the ball at the goal, and kicks.', py: 'shoot(goal)' }, dash: { name: 'sprint to the ball', line: 'Straight at it, using the battery.', py: 'go_to(ball, boost=True)' },
  guard: { name: 'guard my goal', line: 'Stands between the ball and its own goal.', py: 'guard(my_goal)' }, face: { name: 'turn to the ball', line: 'Stays put and turns.', py: 'turn_to(ball)' },
  ram: { name: 'push the rival', line: 'Straight at it.', py: 'push(rival)' }, rush: { name: 'charge the rival', line: 'Straight at it, using the battery.', py: 'push(rival, boost=True)' },
  centre: { name: 'go to the middle', line: 'Away from the edge.', py: 'go_to(centre)' }, back: { name: 'back away', line: 'Reverses out.', py: 'back_away()' }, turn: { name: 'turn to the rival', line: 'Stays put and turns.', py: 'turn_to(rival)' },
}
export const TOOLS: Record<Game, { senses: ArenaSense[]; acts: ArenaAct[] }> = {
  football: { senses: ['ball', 'aim', 'line', 'danger', 'race', 'foe', 'charge'], acts: ['chase', 'behind', 'shoot', 'dash', 'guard', 'face'] },
  sumo: { senses: ['edge', 'foe', 'facing', 'cover', 'theirs', 'charge'], acts: ['ram', 'rush', 'centre', 'back', 'turn'] },
}
export function feel(m: Match, i: number, s: ArenaSense): number {
  const b = m.bots[i], r = rivalOf(m, i), o = m.ball, e = i & 1 ? -1 : 1, W = FIELD.w / 2
  const ang = (p: Bot, x: number, y: number) => Math.abs(wrap(to(x - p.x, y - p.y) - p.h))
  switch (s) {
    case 'ball': return Math.max(0, Math.hypot(o.x - b.x, o.y - b.y) - BOT - BALL)
    case 'aim': return ang(b, o.x, o.y)
    case 'line': return Math.abs(wrap(to(o.x - b.x, o.y - b.y) - to(e * W - o.x, -o.y)))
    case 'danger': return Math.hypot(o.x + e * W, o.y)
    case 'race': return Math.max(0, Math.hypot(o.x - r.x, o.y - r.y) - BOT - BALL)
    case 'charge': return b.charge * 100
    case 'foe': return Math.max(0, Math.hypot(r.x - b.x, r.y - b.y) - BOT * 2)
    case 'facing': return ang(b, r.x, r.y)
    case 'edge': return m.ring - Math.hypot(b.x, b.y)
    case 'theirs': return m.ring - Math.hypot(r.x, r.y)
    case 'cover': return ang(r, b.x, b.y)
  }
}
const steer = (b: Bot, x: number, y: number, fast = 1, stop = 0): Push => {
  const d = Math.hypot(x - b.x, y - b.y), a = wrap(to(x - b.x, y - b.y) - b.h)
  return { go: d < stop ? 0 : (Math.abs(a) > 100 ? 0 : Math.max(0.12, Math.cos(a * rad)) * fast) * (stop ? Math.min(1, (d - stop) / 25 + 0.25) : 1), turn: d < stop ? 0 : clamp(a / 32, -1, 1), boost: false, kick: false }
}
export function doIt(m: Match, i: number, a: ArenaAct): Push {
  const b = m.bots[i], r = rivalOf(m, i), o = m.ball, e = i & 1 ? -1 : 1, W = FIELD.w / 2, H = FIELD.h / 2
  const lead = Math.min(0.7, Math.hypot(o.x - b.x, o.y - b.y) / 160), bx = clamp(o.x + o.vx * lead, -W + 6, W - 6), by = clamp(o.y + o.vy * lead, -H + 6, H - 6)
  const gx = e * W - o.x, gy = -o.y * 0.9, gl = Math.hypot(gx, gy) || 1, inside = (x: number, y: number, k: number, l: number) => [clamp(x, -W + k, W - k), clamp(y, -H + l, H - l)] as const
  switch (a) {
    case 'chase': return steer(b, bx, by)
    case 'dash': { const p = steer(b, bx, by); return { ...p, boost: Math.abs(p.turn) < 0.5 } }
    case 'behind': {
      const [x, y] = inside(bx - (gx / gl) * 34, by - (gy / gl) * 34, 12, 12)
      // The way round, if the ball is in the way
      const dx = x - b.x, dy = y - b.y, l = Math.hypot(dx, dy) || 1, k = clamp(((bx - b.x) * dx + (by - b.y) * dy) / l, 0, l), px = b.x + (dx / l) * k - bx, py = b.y + (dy / l) * k - by, near = Math.hypot(px, py)
      if (k > 4 && k < l && near < 22) { const s = (px * -dy + py * dx) >= 0 ? 1 : -1, [ux, uy] = inside(bx + (-dy / l) * 30 * s, by + (dx / l) * 30 * s, 10, 10); return steer(b, ux, uy) }
      return l < 9 ? steer(b, bx, by, 0.3) : steer(b, x, y)
    }
    case 'shoot': { const d = Math.hypot(o.x - b.x, o.y - b.y), p = steer(b, bx, by), off = Math.abs(wrap(to(e * W - b.x, clamp(b.y, -20, 20) * 0.5 - b.y) - b.h)); return { ...p, boost: Math.abs(p.turn) < 0.4, kick: d < BOT + BALL + 7 && off < 38 } }
    case 'guard': { const hx = -e * (W - 26), x = hx + (o.x - hx) * 0.18, y = clamp(o.y * 0.55, -FIELD.goal, FIELD.goal), d = Math.hypot(o.x - b.x, o.y - b.y), p = steer(b, x, y, 1, 8); if (p.go) return { ...p, kick: d < BOT + BALL + 7 && (b.x - o.x) * e < 0 }; return { ...p, turn: clamp(wrap(to(o.x - b.x, o.y - b.y) - b.h) / 32, -1, 1), kick: d < BOT + BALL + 7 } }
    case 'face': return { ...REST, turn: clamp(wrap(to(o.x - b.x, o.y - b.y) - b.h) / 30, -1, 1) }
    case 'ram': return steer(b, r.x, r.y)
    case 'rush': { const p = steer(b, r.x, r.y); return { ...p, boost: Math.abs(p.turn) < 0.4 } }
    case 'centre': {
      // Backwards if that is the shorter way, so the nose stays towards trouble
      const d = Math.hypot(b.x, b.y), a = wrap(to(-b.x, -b.y) - b.h)
      return d < 6 ? REST : Math.abs(a) > 110 ? { ...REST, go: -1, turn: clamp(wrap(a + 180) / 32, -1, 1) } : steer(b, 0, 0)
    }
    case 'back': return { ...REST, go: -1, turn: clamp(wrap(to(r.x - b.x, r.y - b.y) - b.h) / 40, -1, 1) }
    case 'turn': return { ...REST, turn: clamp(wrap(to(r.x - b.x, r.y - b.y) - b.h) / 30, -1, 1) }
  }
}
/** What a brain does now, and which line decided it. -1 is the last line, "otherwise". */
export function think(m: Match, i: number, brain: Brain): { push: Push; line: number } {
  const line = brain.lines.findIndex((l) => { const v = feel(m, i, l.when); return l.op === '<' ? v < l.n : v > l.n })
  return { push: doIt(m, i, line < 0 ? brain.other : brain.lines[line].then), line }
}
/** The brain as the program it is. */
export const brainPython = (b: Brain) => ['while playing:', ...b.lines.flatMap((l, i) => [`    ${i ? 'elif' : 'if'} ${FEELS[l.when].py} ${l.op} ${l.n}:`, `        ${DOES[l.then].py}`]), ...(b.lines.length ? ['    else:', `        ${DOES[b.other].py}`] : [`    ${DOES[b.other].py}`])].join('\n')

export type Foe = { id: string; name: string; line: string; kind: Player; brain: Brain; /** How hard it presses, 0 to 1, and how often it looks, in ticks. */ pace: number; slow: number }
const L = (when: ArenaSense, op: '<' | '>', n: number, then: ArenaAct): Line => ({ when, op, n, then })
export const FOES: Record<Game, [Foe, Foe, Foe, Foe]> = {
  football: [
    { id: 'rookie', name: 'Rookie', line: 'Runs at the ball and hopes.', kind: 'cleaner', brain: { lines: [L('line', '>', 110, 'behind')], other: 'chase' }, pace: 0.62, slow: 14 },
    { id: 'pro', name: 'Striker', line: 'Lines up before it shoots.', kind: 'courier', brain: { lines: [L('line', '>', 120, 'behind'), L('ball', '<', 40, 'shoot')], other: 'chase' }, pace: 0.8, slow: 7 },
    { id: 'keeper', name: 'The Keeper', line: 'Stands in its goal and never leaves it. A shot off the boards goes round it.', kind: 'humanoid', brain: { lines: [], other: 'guard' }, pace: 1, slow: 4 },
    { id: 'champ', name: 'Champion', line: 'Covers its goal, shoots on sight, and never waits.', kind: 'rover', brain: { lines: [L('danger', '<', 60, 'guard'), L('line', '>', 30, 'shoot')], other: 'chase' }, pace: 0.96, slow: 4 },
  ],
  sumo: [
    { id: 'rookie', name: 'Rookie', line: 'Pushes straight ahead, edge or no edge.', kind: 'cleaner', brain: { lines: [], other: 'ram' }, pace: 0.62, slow: 14 },
    { id: 'trial', name: 'Contender', line: 'Minds the edge and pushes as hard as you do. It never boosts.', kind: 'dog', brain: { lines: [L('edge', '<', 10, 'centre')], other: 'ram' }, pace: 0.965, slow: 8 },
    { id: 'pro', name: 'Bouncer', line: 'Minds the edge and picks its moment.', kind: 'mower', brain: { lines: [L('edge', '<', 10, 'centre'), L('facing', '>', 30, 'turn'), L('charge', '>', 80, 'rush')], other: 'ram' }, pace: 0.92, slow: 8 },
    { id: 'champ', name: 'Champion', line: 'Charges hard, and stops before its battery runs flat.', kind: 'courier', brain: { lines: [L('edge', '<', 5, 'centre'), L('facing', '>', 30, 'turn'), L('charge', '>', 30, 'rush')], other: 'ram' }, pace: 1, slow: 3 },
  ],
}
/** Brains to beat, each with one clear weakness. The weakness is shown once it has been beaten. */
export const SHELF: Record<Game, (Foe & { weak: string })[]> = {
  football: [
    { id: 'sprinter', name: 'Sprinter', line: 'Boosts at the ball, always.', kind: 'dog', brain: { lines: [], other: 'dash' }, pace: 1, slow: 3, weak: 'It empties its battery early, and hits the ball whichever way it is facing. Get behind the ball and let it miss.' },
    { id: 'perfect', name: 'Perfectionist', line: 'Will not shoot until it is lined up exactly.', kind: 'worker', brain: { lines: [L('line', '>', 20, 'behind')], other: 'shoot' }, pace: 1, slow: 3, weak: 'It drives round and round looking for the right angle. Get to the ball first.' },
    { id: 'sentry', name: 'Sentry', line: 'Defends, and only comes out when the ball is close.', kind: 'courier', brain: { lines: [L('danger', '<', 110, 'shoot')], other: 'guard' }, pace: 1, slow: 4, weak: 'It gives you the whole middle of the pitch. Shoot from outside its reach.' },
    { id: 'mimic', name: 'Second Thoughts', line: 'Waits to see who is nearer the ball.', kind: 'cleaner', brain: { lines: [L('race', '<', 40, 'guard'), L('line', '>', 110, 'behind')], other: 'shoot' }, pace: 1, slow: 3, weak: 'Stay close to the ball and it runs home. It never challenges you.' },
  ],
  sumo: [
    { id: 'bull', name: 'Bull', line: 'Full charge from the first second.', kind: 'worker', brain: { lines: [], other: 'rush' }, pace: 1, slow: 3, weak: 'It empties its battery in three seconds, then it can hardly push. Hold on until then.' },
    { id: 'dancer', name: 'Dancer', line: 'Waits, facing you, until you turn your side to it.', kind: 'cleaner', brain: { lines: [L('edge', '<', 12, 'centre'), L('cover', '>', 40, 'rush'), L('foe', '<', 6, 'ram')], other: 'turn' }, pace: 1, slow: 3, weak: 'It never comes to you. Keep your nose on it, charge up, then go.' },
    { id: 'anchor', name: 'Anchor', line: 'Holds the middle and turns to face you.', kind: 'humanoid', brain: { lines: [L('edge', '<', 50, 'centre'), L('foe', '<', 8, 'ram')], other: 'turn' }, pace: 1, slow: 3, weak: 'It saves its battery and never spends it. Arrive with a boost.' },
    { id: 'miser', name: 'Miser', line: 'Pushes, but will not spend its battery until it is full.', kind: 'courier', brain: { lines: [L('edge', '<', 8, 'centre'), L('charge', '>', 90, 'rush')], other: 'ram' }, pace: 1, slow: 3, weak: 'It boosts the moment it is full, wherever it is. Wait for that, then push.' },
  ],
}
/** What went wrong, in words, for whoever lost the most points the same way. */
export function whyLost(m: Match, i: number): string {
  const l = m.losses.filter((x) => x.who === i), n = (f: (x: Loss) => boolean) => l.filter(f).length, times = (k: number) => (k === 1 ? 'once' : k === 2 ? 'twice' : `${k} times`)
  if (!l.length) return ''
  if (m.game === 'sumo') {
    const alone = n((x) => x.alone), under = l.reduce((a, x) => a + x.under, 0) / l.length, flat = n((x) => x.flat)
    if (alone) return `Nobody pushed you: you drove over the edge yourself ${times(alone)}. ${m.losses.some((x) => x.who === i && x.late) ? 'The ring gets smaller after 14 seconds, so the edge comes to you.' : 'Look at the edge before you look at the rival.'}`
    if (under > 0.7) return `It was under your side for ${under.toFixed(1)} of the last 4 seconds. From there you have hardly any grip. Keep your nose towards it.`
    if (flat) return 'Your battery was flat when it pushed you out. Save the boost for the moment you touch.'
    return 'It was nose to nose, and it pushed longer. Break away and come at its side.'
  }
  const own = n((x) => x.own), away = n((x) => x.away)
  if (own * 2 >= l.length) return `You touched the ball last before ${own === l.length ? 'every goal' : `${own} of the ${l.length} goals`} you let in. Get between the ball and your own goal before you go for it.`
  if (away * 2 >= l.length) return `You were in the other half for ${away} of the ${l.length} goals you let in. When the ball goes past you, go home first.`
  return `${l.length === 1 ? 'The goal' : 'Most goals'} went past you near your own goal. Arrive early, or kick it clear.`
}
/** Something to start from, which wins now and then. */
export const STARTER: Record<Game, Brain> = { football: { lines: [L('line', '<', 40, 'shoot')], other: 'chase' }, sumo: { lines: [L('edge', '<', 10, 'centre')], other: 'ram' } }

/** Runs a brain on a robot: it looks every so often, and presses as hard as it is allowed. */
export class Mind {
  brain: Brain
  line = -1
  private pace: number
  private slow: number
  private n = 0
  private last: Push = REST
  constructor(brain: Brain, pace = 1, slow = 2) { this.brain = brain; this.pace = pace; this.slow = slow }
  push(m: Match, i: number): Push {
    if (this.n++ % this.slow === 0) { const r = think(m, i, this.brain); this.line = r.line; this.last = { ...r.push, go: r.push.go * this.pace, boost: r.push.boost && this.pace > 0.8 } }
    return this.last
  }
}
/** Plays a whole match between two brains at once, for trying ideas out and for the tests. */
export function playOut(game: Game, a: { kind: Player; brain: Brain; pace?: number; slow?: number }, b: typeof a, seed = 1, rule: RuleId | null = null): Match {
  const m = new Match(game, [a.kind, b.kind], seed, rule), x = new Mind(a.brain, a.pace, a.slow), y = new Mind(b.brain, b.pace, b.slow)
  for (let i = 0; i < 50 * 400 && !m.over; i++) m.step([x.push(m, 0), y.push(m, 1)])
  return m
}

// ---------- a brain as a short code, to send to a classmate ----------
const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', GAMES: Game[] = ['football', 'sumo']
const check = (s: string) => A[[...s].reduce((n, c, i) => (n * 7 + A.indexOf(c) * (i + 3)) % 31, 5)]
export function brainCode(game: Game, kind: Player, b: Brain): string {
  const T = TOOLS[game]
  let s = A[GAMES.indexOf(game) * 8 + PLAYERS.indexOf(kind)] + A[T.acts.indexOf(b.other)]
  for (const l of b.lines) { const q = FEELS[l.when], n = Math.round((l.n - q.min) / q.step); s += A[T.senses.indexOf(l.when) * 2 + +(l.op === '>')] + A[n >> 3] + A[(n & 7) * 4 + (T.acts.indexOf(l.then) >> 2)] + A[T.acts.indexOf(l.then) & 3] }
  return (s + check(s)).replace(/(.{4})(?=.)/g, '$1-')
}
export function readCode(raw: string): { game: Game; kind: Player; brain: Brain } | null {
  const s = raw.toUpperCase().replace(/[^0-9A-Z]/g, ''), v = [...s].map((c) => A.indexOf(c))
  if (s.length < 3 || (s.length - 3) % 4 || s.length > 3 + MAX_LINES * 4 || v.includes(-1) || check(s.slice(0, -1)) !== s[s.length - 1]) return null
  const game = GAMES[v[0] >> 3], kind = PLAYERS[v[0] & 7], T = game && TOOLS[game], other = T?.acts[v[1]]
  if (!T || !kind || !other) return null
  const lines: Line[] = []
  for (let i = 2; i < s.length - 1; i += 4) {
    const when = T.senses[v[i] >> 1], then = T.acts[((v[i + 2] & 3) << 2) + v[i + 3]]
    if (!when || !then) return null
    const q = FEELS[when], n = q.min + ((v[i + 1] << 3) + (v[i + 2] >> 2)) * q.step
    if (n > q.max) return null
    lines.push({ when, op: v[i] & 1 ? '>' : '<', n, then })
  }
  return { game, kind, brain: { lines, other } }
}
/** Only what this game allows, whatever was in storage. */
export function cleanBrain(raw: unknown, game: Game): Brain {
  const b = raw as Partial<Brain> | null, T = TOOLS[game]
  if (!b || !Array.isArray(b.lines) || !T.acts.includes(b.other as ArenaAct)) return structuredClone(STARTER[game])
  return { other: b.other!, lines: b.lines.filter((l): l is Line => !!l && T.senses.includes(l.when) && T.acts.includes(l.then) && (l.op === '<' || l.op === '>') && Number.isFinite(l.n)).slice(0, MAX_LINES).map((l) => { const q = FEELS[l.when]; return { when: l.when, op: l.op, then: l.then, n: q.min + Math.round((clamp(l.n, q.min, q.max) - q.min) / q.step) * q.step } }) }
}
