import { Lens } from './lens.ts'
import * as T from 'three'
import type { RobotKind } from '../../engine/types.ts'
import { Batch, foliage } from './batch.ts'
import { makeFamily, STAND } from './family.ts'
import { Particles } from './fx.ts'
import { both, box, cyl, kit, plain, ring, rod, type Kit } from './kit.ts'
import { water } from './life.ts'
import { makeRobot, WHEEL, type Motion, type RobotModel } from './robot.ts'
import { studio } from './skin.ts'
import { crown, skin, type Skin } from './surface.ts'
import { U } from './units.ts'
import type { Level } from './world.ts'

// The twelve weeks as one long 3D set. Scrolling moves everything: `u` runs from 0 to 12, and week n fills n-1 to n.
// Each robot has a function of u that says where it is, so scrolling back runs the whole thing backwards. Wheels, legs
// and rotors follow from how far the robot really moved. The set runs along -Z, six units to a week.

const PI = Math.PI, D = 6
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const step = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))
const soft = (t: number, a: number, b: number) => { const k = step(t, a, b); return k * k * (3 - 2 * k) }
const zOf = (week: number) => -week * D
type P = [number, number]

/** A line on the floor, with rounded corners, that something can follow. */
class Track {
  private pts: T.Vector2[]
  len: number
  constructor(list: P[], r = 0.32, curvy = false) {
    const v = list.map(([x, z]) => new T.Vector2(x, z))
    let c: T.Curve<T.Vector2>
    if (curvy) c = new T.SplineCurve(v)
    else {
      const p = new T.CurvePath<T.Vector2>()
      let from = v[0]
      for (let i = 1; i < v.length - 1; i++) {
        const a = v[i].clone().sub(v[i - 1]), b = v[i + 1].clone().sub(v[i]), k = Math.min(r, a.length() / 2, b.length() / 2)
        const s = v[i].clone().sub(a.setLength(k)), e = v[i].clone().add(b.setLength(k))
        if (s.distanceTo(from) > 1e-3) p.add(new T.LineCurve(from, s))
        p.add(new T.QuadraticBezierCurve(s, v[i], e))
        from = e
      }
      p.add(new T.LineCurve(from, v[v.length - 1]))
      c = p
    }
    this.len = c.getLength()
    this.pts = c.getSpacedPoints(Math.max(2, Math.ceil(this.len / 0.06)))
  }
  /** Place and heading, `k` of the way along. Heading 0 looks down the set. */
  at(k: number): [number, number, number] {
    const n = this.pts.length - 1, f = Math.min(1, Math.max(0, k)) * n, i = Math.min(n - 1, Math.floor(f)), a = this.pts[i], b = this.pts[i + 1], c = this.pts[Math.min(n, i + 2)], q = f - i
    const h = (p: T.Vector2, o: T.Vector2) => Math.atan2(-(o.x - p.x), -(o.y - p.y)), h0 = h(a, b), h1 = c === b ? h0 : h(b, c)
    return [mix(a.x, b.x, q), mix(a.y, b.y, q), h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * q]
  }
  ribbon(w: number) {
    const n = this.pts.length, pos = new Float32Array(n * 6), k = new Float32Array(n * 2), side = new Float32Array(n * 2), idx: number[] = []
    for (let i = 0; i < n; i++) {
      const a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(n - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, nz = (b.x - a.x) / d, p = this.pts[i]
      pos.set([p.x + (nx * w) / 2, 0, p.y + (nz * w) / 2, p.x - (nx * w) / 2, 0, p.y - (nz * w) / 2], i * 6)
      k.set([(i / (n - 1)) * this.len, (i / (n - 1)) * this.len], i * 2)
      side.set([1, -1], i * 2)
      if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    g.setAttribute('dist', new T.BufferAttribute(k, 1))
    g.setAttribute('s', new T.BufferAttribute(side, 1))
    g.setIndex(idx)
    return g
  }
}

type Pose = { x: number; y?: number; z: number; h: number; lift?: number; reach?: number; grip?: number; hold?: number; stoop?: number; stance?: string; busy?: boolean; light?: string; /** How far apart its parts are, 0 to 1. */ apart?: number; hide?: boolean }
const from = (t: Track, k: number, o: Partial<Pose> = {}): Pose => { const [x, z, h] = t.at(k); return { x, z, h, ...o } }

// ---------- where everybody goes ----------
const OUT = new Track([[0, 1.5], [0, -6]]), ON = new Track([[0, -6], [0, -8.2], [-0.75, -9.2], [-0.75, -10.2]], 0.5)
const FLY = new Track([[0, -12], [0, -16.6]])
const MOW = new Track([[0, -16.6], [1.05, -16.8], [1.05, -19.1], [-1.05, -19.1], [-1.05, -16.95], [-0.2, -16.95], [-0.2, -20.7], [-1.45, -21.6], [-1.45, -25.8], [0, -25.8], [0, -26.35]], 0.34)
const WAIT = new Track([[0, -27.35], [0, -28.75]]), CROSS = new Track([[0, -28.75], [0, -32.35]])
const CLIMB = new Track([[0, -33.3], [0, -38.7]])
const WRONG = new Track([[0, -39.95], [0, -41.35]]), RIGHT = new Track([[0, -39.95], [0, -40.25], [1.05, -40.5], [1.05, -42.75], [0, -43.1], [0, -45]], 0.4)
const HAND = new Track([[0, -45], [0, -51]])
const FREE = new Track([[0, -51], [0.75, -52.1], [0.2, -53.3], [-0.95, -54], [-0.5, -55.2], [0.8, -55.6], [0.5, -56.2], [0.1, -56.6]], 0, true)
const CARRY = new Track([[0, -57.5], [0, -60.3]]), LAST = new Track([[0, -60.3], [0, -63.6]])
const HOUSE = new Track([[0, -57.5], [0, -59.4], [0.62, -60.3]], 0.6)
const STAGE = zOf(11) - 0.6
type Leg = [track: Track, from: number, to: number, ease?: boolean]
const LEGS: Leg[] = [[OUT, 0.12, 1.12, true], [ON, 1.86, 2.25, true], [FLY, 2.42, 3.05], [MOW, 3.05, 4.92], [WAIT, 4.92, 5.22, true], [CROSS, 5.56, 6.02, true], [CLIMB, 6.02, 7.02], [RIGHT, 7.64, 8.16, true], [HAND, 8.16, 8.98], [FREE, 8.98, 9.96], [CARRY, 9.96, 10.5], [LAST, 10.6, 11.1]]
const go = ([, a, b, ease]: Leg, u: number) => (ease ? soft(u, a, b) : step(u, a, b))

const STAIRS: [number, number][] = [[-34.5, 0.15], [-34.9, 0.3], [-35.3, 0.45], [-37, 0.3], [-37.4, 0.15], [-37.8, 0]]
const ground = (z: number) => { let h = 0; for (const [at, up] of STAIRS) if (z < at) h = up; return h }

// The arm stands beside the line, lifts three parts from the feed behind it and stacks them in front
const ARM: P = [-1.15, -48], FEED = PI, PALLET = 0, S3 = 8
const armAt = (u: number) => {
  const t = step(u, 8.1, 8.97) * 3, j = Math.min(2, Math.floor(t)), k = t >= 3 ? 1 : t - j, top = j * S3
  const down = soft(k, 0.02, 0.14) - soft(k, 0.2, 0.34), put = soft(k, 0.6, 0.72) - soft(k, 0.78, 0.92), swing = soft(k, 0.26, 0.62) - (j < 2 || t >= 3 ? soft(k, 0.84, 1) : 0)
  const has = k > 0.17 && k < 0.75
  return { j, has, h: mix(FEED, PALLET, t >= 3 ? 1 : swing), lift: 46 - down * (46 - S3) - put * (46 - S3 - top), done: k >= 0.75 ? j + 1 : j }
}
/** Where each robot stands in the last scene, and when its light comes on. */
const CAST: Record<RobotKind, [number, number, number, number]> = { worker: [0, -1.05, 0, 11.12], rover: [-0.62, 1.05, 0.35, 11.2], dog: [0.72, 0.85, -0.42, 11.28], humanoid: [-1.12, -0.35, 0.22, 11.36], courier: [1.5, -0.15, -0.5, 11.44], drone: [0.95, -0.9, -0.2, 11.52], mower: [-1.55, 0.6, 0.6, 11.6], cleaner: [0.08, 1.5, 0, 11.68], arm: [-2.05, -2.1, 0.5, 11.76] }
const cast = (kind: RobotKind, u: number): Pose => { const [x, z, a, on] = CAST[kind]; return { x, z: STAGE + z, h: PI + a, y: kind === 'worker' ? 0.24 : 0, lift: kind === 'drone' ? 30 + 24 * soft(u, on, 11.95) : kind === 'arm' ? 60 : 0, reach: 40, busy: u > on, light: u > on ? '' : 'off' } }

/** Who is where. Nothing here depends on the clock, only on how far the page has been scrolled. */
const ACT: Record<RobotKind, (u: number) => Pose> = {
  rover: (u) => u < 1.5 ? from(OUT, go(LEGS[0], u), { apart: soft(u, 1.16, 1.42) - soft(u, 1.6, 1.84), busy: u > 0.05 })
    : u < 1.86 ? from(ON, 0, { apart: 1 - soft(u, 1.6, 1.84) })
      : u < 5 ? from(ON, go(LEGS[1], u))
        : u > 10 ? cast('rover', u)
          : u < 7.4 ? from(WRONG, soft(u, 7.02, 7.26), { light: u > 7.25 ? 'red' : '' })
            : u < 7.64 ? from(WRONG, 1 - soft(u, 7.42, 7.62), { light: 'red' })
              : from(RIGHT, go(LEGS[7], u)),
  drone: (u) => { if (u > 8) return cast('drone', u); const k = soft(u, 2.42, 4.7), up = soft(u, 2.12, 2.5); return { x: Math.sin(k * 5) * 0.75 * k + soft(u, 4.6, 5.4) * 3, z: mix(-12, -28, k), h: Math.sin(k * 5 + 1.2) * -0.35 * k, lift: up * 38 + soft(u, 2.4, 2.9) * 22 + soft(u, 4.4, 5.6) * 120, busy: u > 2.02, hide: u > 5.6 } },
  mower: (u) => u < 7 ? from(MOW, go(LEGS[3], u), { busy: u > 2.6 }) : u < 10.4 ? from(FREE, go(LEGS[9], u), { busy: u > 8.6 }) : cast('mower', u),
  courier: (u) => u < 5.4 ? from(WAIT, go(LEGS[4], u), { light: u > 5.2 ? 'yellow' : '' }) : u < 8 ? from(CROSS, go(LEGS[5], u)) : cast('courier', u),
  dog: (u) => { if (u > 9) return cast('dog', u); const p = from(CLIMB, go(LEGS[6], u)); return { ...p, stance: p.z > -33.9 || p.z < -38.2 ? 'walk' : p.z < -35.35 && p.z > -36.75 ? 'crouch' : 'climb' } },
  arm: (u) => { if (u > 10) return cast('arm', u); const a = armAt(u); return { x: ARM[0], z: ARM[1], h: a.h, lift: a.lift, reach: 47, grip: a.has ? S3 : 0 } },
  humanoid: (u) => { if (u > 11) return cast('humanoid', u); const k = soft(u, 9.98, 10.5), put = soft(u, 10.52, 10.62) - soft(u, 10.66, 10.76), p = from(HOUSE, k); return { ...p, hold: u < 10.63 ? 7 : 0, stoop: put * 0.42 } },
  worker: (u) => cast('worker', u),
  cleaner: (u) => cast('cleaner', u),
}
/** The weeks each robot can be seen in, so the rest cost nothing. */
const ON_SET: Record<RobotKind, [number, number][]> = { rover: [[-1, 3.4], [6.2, 8.9], [10.6, 13]], drone: [[1, 5.6], [10.6, 13]], mower: [[2.2, 5.7], [8.1, 10.3], [10.8, 13]], courier: [[4, 6.9], [10.6, 13]], dog: [[5.2, 7.8], [10.6, 13]], arm: [[7, 9.7], [10.6, 13]], humanoid: [[9, 10.99], [11, 13]], worker: [[10.6, 13]], cleaner: [[10.6, 13]] }
const ORDER: RobotKind[] = ['rover', 'drone', 'mower', 'courier', 'dog', 'arm', 'humanoid', 'worker', 'cleaner']

// ---------- the camera ----------
/** Who the camera is with. It passes from one to the next as they hand over. */
const LEAD: [until: number, at: (u: number) => [number, number, number]][] = [
  [2.12, (u) => { const p = ACT.rover(u); return [p.x, 0.26, p.z] }], [3.12, (u) => { const p = ACT.drone(u); return [p.x, p.lift! * U + 0.12, p.z] }], [4.95, (u) => { const p = ACT.mower(u); return [p.x, 0.14, p.z] }],
  [6.02, (u) => { const p = ACT.courier(u); return [p.x, 0.3, p.z] }], [7.03, (u) => { const p = ACT.dog(u); return [p.x, 0.42 + ground(p.z), p.z] }], [8.12, (u) => { const p = ACT.rover(u); return [p.x, 0.26, p.z] }],
  [9, () => [-0.75, 0.85, -48]], [9.98, (u) => { const p = ACT.mower(u); return [p.x, 0.16, p.z] }], [10.86, (u) => { const p = ACT.humanoid(u); return [p.x, 0.9, p.z] }], [99, () => [0, 0.86, STAGE]],
]
const lead = (u: number, out: T.Vector3) => {
  // The middle of a short stretch takes the corners gently. Between two robots it slides from one to the other.
  out.set(0, 0, 0)
  for (let i = -3; i <= 3; i++) {
    const v = Math.min(12, Math.max(0, u + i * 0.05))
    let n = LEAD.findIndex((l) => v < l[0]), k = 0
    const wide = (b: number) => (b === 10.86 ? 0.3 : 0.24)
    if (n > 0 && v < LEAD[n - 1][0] + wide(LEAD[n - 1][0])) n--
    const b = LEAD[n][0], p = LEAD[n][1](v)
    if (n < LEAD.length - 1) k = soft(v, b - wide(b), b + wide(b))
    if (k) { const q = LEAD[n + 1][1](v); for (const a of [0, 1, 2]) p[a] = mix(p[a], q[a], k) }
    out.x += p[0] / 7; out.y += p[1] / 7; out.z += p[2] / 7
  }
  return out
}
/** Every half week: how far to the side of the lead robot the camera is, how high, and how far behind it. Minus is in front. */
const SHOTS: [number, number, number][] = [
  [0.95, 0.42, -1.85], [1.6, 0.75, -1.5], [1.5, 0.72, -1.9], [-1.3, 1.2, -2.5], [-1.55, 1, -3.3], [-1.5, 0.45, -2.7], [-1.2, 2.9, 3.4], [0.9, 1.5, 1.9], [1.9, 1.15, 0.5], [1.5, 1.2, -1.7], [-0.7, 1, -3.1], [1.5, 1.15, -3.1],
  [1.8, 0.8, -1.9], [1.75, 0.78, -1.5], [-0.6, 1.05, -2.3], [-1.75, 1.45, -1.1], [1.7, 1.3, -2.4], [3.9, 1.8, -3.2], [2.2, 1.4, 0.3], [0.3, 0.72, -2.3], [-1.3, 1.15, -2.9], [-2, 1.25, -2.1], [-0.1, 1.05, 4.6], [1.75, 0.75, 3.7], [0, 1.6, 5.7],
]
// Kept as a direction, a height and a distance, so the camera swings round a robot and never cuts through it
let turn = 0
const eyes = new T.CatmullRomCurve3(SHOTS.map(([x, y, z]) => { const a = Math.atan2(x, -z); turn += Math.atan2(Math.sin(a - turn), Math.cos(a - turn)); return new T.Vector3(turn, y, Math.hypot(x, z)) }), false, 'catmullrom', 0.5)

// ---------- the light, from a bright morning to a dark hall ----------
const SKY: [u: number, haze: string, sun: string, power: number, env: number, x: number, y: number][] = [
  [0, '#d9dcdf', '#fff6ea', 2.4, 0.5, -4, 6], [2, '#dde2e5', '#fff8ee', 2.6, 0.52, -5, 7], [3.4, '#cfdde4', '#fff3dc', 3, 0.5, -5, 7], [5, '#d5dbdc', '#ffeed2', 2.9, 0.48, -6, 6], [6.6, '#cbc8c2', '#ffe9c8', 2.6, 0.44, -6, 5], [8, '#c5c9cd', '#fff4e4', 2.3, 0.46, -4, 7],
  [8.9, '#d9b98f', '#ffc987', 2.9, 0.4, -7, 3.6], [9.6, '#c08d68', '#ff9f5a', 3.1, 0.34, -8, 2.4], [10.1, '#4a3b36', '#ffc48a', 1.7, 0.26, -4, 4.5], [10.6, '#2a2422', '#ffcf9b', 1.7, 0.24, -3, 5], [11.05, '#101215', '#dfe9f5', 0.35, 0.1, -3, 7], [12, '#14171b', '#fff3df', 2.1, 0.3, -3, 7],
]

const LAWN = '#5f7f45'
type Bit = (t: number, dt: number, u: number) => void

export class Journey {
  /** How far along, in weeks. */
  u = 0
  still = false
  onSlow?: () => void
  /** How far the picture is moved to leave room for the words: across and down, as a share of the screen. */
  room: [number, number] = [0, 0]
  look = { x: 0, y: 0 }
  private r: T.WebGLRenderer
  private scene = new T.Scene()
  private cam = new T.PerspectiveCamera(40, 1, 0.08, 60)
  private env: T.Texture | null = null
  private sun = new T.DirectionalLight()
  private hemi: T.HemisphereLight | null = null
  private fog = new T.Fog('#ddd', 5, 15)
  private low: boolean
  private fine: boolean
  private sets: { g: T.Object3D; z: number; reach: number }[] = []
  private bits: Bit[] = []
  private cast = new Map<RobotKind, { m: RobotModel; last: Pose | null; blob: T.Mesh; v: number; w: number; home: T.Vector3[]; light: string }>()
  private lines: { leg: Leg; u: Record<string, { value: number | T.Color }> }[] = []
  private posts: { m: T.Mesh; at: number }[] = []
  private fx = new Particles()
  private held: T.Mesh
  private ratio: number
  private t = 0
  private times: number[] = []
  private late = 0
  private todo: (() => void)[] = []
  private aim = new T.Vector3()
  private w = 1
  private h = 1
  private gone = false
  private lens: Lens | null = null
  private blobMap: T.Texture

  constructor(canvas: HTMLCanvasElement, level: Level) {
    this.low = level !== 'high'
    this.fine = level !== 'low'
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: level !== 'low', powerPreference: 'high-performance' }))
    this.ratio = Math.min(devicePixelRatio, level === 'high' ? 2 : level === 'mid' ? 1.25 : 1)
    r.setPixelRatio(this.ratio)
    if (level === 'high') this.lens = new Lens(r, false)
    r.toneMapping = T.NeutralToneMapping
    r.toneMappingExposure = 1.05
    r.shadowMap.enabled = !this.low
    r.shadowMap.type = T.PCFShadowMap
    if (!this.low) {
      this.env = studio(r)
      this.scene.environment = this.env
    } else this.scene.add((this.hemi = new T.HemisphereLight('#f2f5f7', '#5c5f63', 2.2)))
    this.scene.fog = this.fog
    this.scene.background = this.fog.color
    const s = this.sun
    s.castShadow = !this.low
    s.shadow.mapSize.set(2048, 2048)
    Object.assign(s.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 22 })
    s.shadow.normalBias = 0.025
    s.shadow.radius = 3
    this.scene.add(s, s.target, this.fx.mesh)
    this.blobMap = blob()
    this.held = new T.Mesh(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), this.mat('#fcbf1a', 0.5))
    this.held.castShadow = true
    this.held.visible = false
    this.scene.add(this.held)
    this.build()
    this.crew()
  }

  // ---------- building ----------
  private mat(color: string, roughness = 0.8, what: Skin = 'none', x: object = {}) {
    const m = this.low ? new T.MeshLambertMaterial({ color, ...x }) : new T.MeshStandardMaterial({ color, roughness, ...x })
    return what === 'none' ? m : skin(m, what, !this.low)
  }
  /** One week's piece of the set. `f` adds to a kit centred on that week. */
  private part(week: number, floor: [string, Skin], f: (k: Kit, g: T.Group) => void, reach = 1.5) { this.todo.push(() => this.lay(week, floor, f, reach)) }
  private lay(week: number, floor: [string, Skin], f: (k: Kit, g: T.Group) => void, reach: number) {
    const k = kit(this.low, '#fcbf1a', '#fff1d0'), g = new T.Group()
    g.position.z = zOf(week)
    const top = new T.Mesh(new T.PlaneGeometry(6.4, D - 0.05).rotateX(-PI / 2), this.mat(floor[0], 0.85, floor[1]))
    top.receiveShadow = true
    g.add(top)
    // The set is a long table: a dark edge, and a yellow line along it
    k.add(k.root, 'black', box(6.44, 0.5, D, 0, -0.262, 0))
    k.add(k.root, 'accent', ...both((e) => box(0.012, 0.03, D, e * 3.224, -0.07, 0)))
    f(k, g)
    k.build()
    k.root.traverse((o) => { if (o instanceof T.Mesh) o.receiveShadow = true })
    g.add(k.root)
    this.scene.add(g)
    this.sets.push({ g, z: zOf(week), reach: reach * D })
  }
  private trees(g: T.Object3D, k: Kit, list: [number, number, number][], hedges: [number, number, number, number, number][] = []) {
    const b = new Batch()
    b.lush = this.low ? 0.6 : 1
    let s = 7
    const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    for (const [x, z, h] of list) {
      k.add(k.root, 'wood', rod([x, 0, z], [x + 0.03, 1.05 * h, z], 0.055 * h, 8, 0.035 * h))
      foliage(b, R, x, 1.35 * h, z, 0.56 * h, 0.55 * h, 0.56 * h, this.fine ? 150 : 60, 0.115 * h)
    }
    for (const [x, z, w, h, d] of hedges) foliage(b, R, x, h / 2, z, w / 2, h / 2, d / 2, this.fine ? 200 : 80, 0.085, true)
    const c = crown(b.leaves, !this.low)
    g.add(c.mesh)
    this.bits.push((t) => c.tick(t))
    const core = this.mat('#2f4426', 1)
    for (const x of b.geos.get('core') ?? []) { const m = new T.Mesh(x, core); m.castShadow = !this.low; g.add(m) }
  }
  private build() {
    const add = (g: T.Object3D, geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o }
    const line = (c = '#ffffff', o = 0.8) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const paint = (g: T.Object3D, w: number, d: number, x: number, z: number, m: T.Material, ry = 0) => { const o = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-PI / 2).rotateY(ry), m); o.position.set(x, 0.006, z); g.add(o); return o }
    const white = line(), yellow = line('#fcbf1a', 0.95)

    // 1. A loading bay. The door lifts as the lights come on.
    const crates = (k: Kit, list: [number, number, number, number, number][]) => { for (const [x, y, z, s, r] of list) { k.add(k.root, 'wood', box(s, s * 0.8, s, x, y + s * 0.4, z, 0, r)); k.add(k.root, 'white', box(s * 1.005, s * 0.8, s * 0.14, x, y + s * 0.402, z, 0, r)) } }
    this.part(0, ['#9b9fa3', 'stone'], (k, g) => {
      for (const e of [-1, 1]) for (let i = 0; i < 3; i++) {
        const z = 2 - i * 1.9
        k.add(k.root, 'accent', ...[-0.8, 0.8].flatMap((a) => [box(0.06, 2.1, 0.06, e * 2.45, 1.05, z + a), box(0.06, 2.1, 0.06, e * 3, 1.05, z + a)]))
        k.add(k.root, 'mid', ...[0.12, 0.78, 1.44].map((y) => box(0.66, 0.05, 1.66, e * 2.72, y, z)))
        crates(k, [[e * 2.72, 0.145, z - 0.42, 0.5, 0.1], [e * 2.72, 0.145, z + 0.36, 0.44, -0.12], [e * 2.72, 0.805, z + 0.1, 0.52, 0.05], [e * 2.72, 1.465, z - 0.38, 0.42, 0.2], [e * 2.72, 1.465, z + 0.4, 0.48, 0]])
      }
      k.add(k.root, 'dark', box(6.4, 2.6, 0.1, 0, 1.3, 2.96), ...both((e) => box(0.16, 1.5, 0.16, e * 1.05, 0.75, 2.86)), box(2.26, 0.16, 0.16, 0, 1.5, 2.86))
      k.add(k.root, 'glow', ...both((e) => box(0.03, 1.3, 0.02, e * 0.93, 0.7, 2.78)), ...[-1, 0, 1].map((i) => box(0.9, 0.03, 0.12, i * 1.6, 2.3, 2.7)))
      for (const e of [-1, 1]) paint(g, 0.06, 5.6, e * 1.25, 0, yellow)
      for (let i = 0; i < 5; i++) paint(g, 0.1, 0.34, 0.9 - i * 0.02, 2.2 - i * 0.7, white, 0)
      const slats = kit(this.low, '#fcbf1a')
      for (let i = 0; i < 9; i++) slats.add(slats.root, i % 2 ? 'pale' : 'silver', box(1.9, 0.155, 0.05, 0, 0.08 + i * 0.158, 0))
      slats.build(); slats.root.position.set(0, 0, 2.8); g.add(slats.root)
    })

    // 2. The build bay: a ring of light passes over the robot while its parts come away and go back
    this.part(1, ['#c3c7ca', 'paint'], (k, g) => {
      k.add(k.root, 'dark', ...both((e) => box(0.16, 2.1, 0.3, e * 1.75, 1.05, 0)), box(3.66, 0.2, 0.34, 0, 2.15, 0))
      k.add(k.root, 'accent', ...both((e) => box(0.02, 1.5, 0.32, e * 1.66, 0.95, 0)))
      k.add(k.root, 'glow', box(2.9, 0.03, 0.14, 0, 2.04, 0))
      k.add(k.root, 'mid', cyl(1.12, 0.04, 0, 0.012, 0, 'y', 48)); k.add(k.root, 'accent', ring(1.12, 0.012, 0, 0.035, 0, 'y', 64))
      for (const e of [-1, 1]) { k.add(k.root, 'pale', box(0.7, 0.05, 2, e * 2.6, 0.72, 0.2)); k.add(k.root, 'dark', box(0.6, 0.7, 1.9, e * 2.6, 0.35, 0.2)); k.add(k.root, 'black', box(0.03, 0.6, 1, e * 2.92, 1.3, 0.2)); k.add(k.root, 'metal', ...[0, 1, 2, 3].map((i) => cyl(0.08, 0.05, e * 2.5, 0.77, -0.4 + i * 0.36, 'y', 14))) }
      const scan = new T.Mesh(new T.PlaneGeometry(3.3, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float e=smoothstep(.0,.12,v.x)*smoothstep(1.,.88,v.x); gl_FragColor=vec4(1.,.75,.25,(pow(1.-v.y,3.)*.5+smoothstep(.02,.0,v.y)*.9+.05)*e*k); }' }))
      scan.position.y = 1
      g.add(scan)
      this.bits.push((_, __, u) => { const k = step(u, 1.12, 1.9); scan.visible = k > 0 && k < 1; scan.position.z = Math.cos(k * PI * 4) * 0.95; (scan.material as T.ShaderMaterial).uniforms.k.value = Math.sin(k * PI) })
    })

    // 3. The launch pad, with rings to fly through
    this.part(2, ['#b4b8bb', 'stone'], (k, g) => {
      k.add(k.root, 'dark', cyl(0.62, 0.05, 0, 0.02, 0, 'y', 48)); k.add(k.root, 'accent', ring(0.6, 0.014, 0, 0.048, 0, 'y', 64))
      k.add(k.root, 'white', box(0.05, 0.01, 0.34, -0.11, 0.048, 0), box(0.05, 0.01, 0.34, 0.11, 0.048, 0), box(0.2, 0.01, 0.05, 0, 0.048, 0))
      k.add(k.root, 'glow', ...Array.from({ length: 8 }, (_, i) => cyl(0.022, 0.03, Math.cos((i * PI) / 4 + 0.2) * 0.8, 0.02, Math.sin((i * PI) / 4 + 0.2) * 0.8, 'y', 10)))
      for (const [x, z] of [[2.55, 0.9], [2.75, -1.7], [-2.75, 1.2]]) { k.add(k.root, 'silver', rod([x, 0, z], [x, 3.1, z], 0.075, 14, 0.045)); k.add(k.root, 'pale', box(0.16, 0.15, 0.36, x, 3.16, z)) }
      crates(k, [[-2.5, 0, -0.5, 0.6, 0.3], [-2.3, 0, -1.4, 0.44, 0.1]])
      for (const [x, z, sp] of [[2.55, 0.9, 1], [2.75, -1.7, 0.8], [-2.75, 1.2, 0.9]]) {
        const w = kit(this.low, '#d8382c')
        w.add(w.root, 'pale', cyl(0.07, 0.12, 0, 0, 0, 'z', 14))
        for (let i = 0; i < 3; i++) { const a = (i * PI * 2) / 3, at = (r: number) => [Math.sin(a) * r, Math.cos(a) * r, 0]; w.add(w.root, 'white', rod(at(0.05), at(1.02), 0.04, 6, 0.012)); w.add(w.root, 'accent', rod(at(0.9), at(1), 0.018, 6, 0.013)) }
        w.build(); w.root.position.set(x, 3.16, z + 0.24); g.add(w.root)
        this.bits.push((t) => void (w.root.rotation.z = t * 0.8 * sp + x))
      }
    })
    const hoop = new T.TorusGeometry(0.62, 0.022, 10, 56)
    for (const [i, u] of [2.62, 2.86, 3.1, 3.4].entries()) {
      const p = ACT.drone(u), m = new T.MeshBasicMaterial({ color: '#8b9197', transparent: true })
      const o = new T.Mesh(hoop, m)
      o.position.set(p.x, p.lift! * U + 0.16, p.z); o.rotation.y = p.h; this.scene.add(o); this.sets.push({ g: o, z: p.z, reach: 9 })
      this.bits.push((t, _, now) => { const k = step(now, u - 0.02, u + 0.03); m.color.set('#8b9197').lerp(new T.Color('#ffc21a'), k); m.opacity = 0.9 - 0.75 * soft(now, u + 0.1, u + 0.7); o.scale.setScalar(1 + 0.22 * Math.sin(k * PI) + Math.sin(t * 2 + i) * 0.012) })
    }

    // 4 and 5. The lawn, then the pool
    this.part(3, [LAWN, 'ground'], (k, g) => {
      this.trees(g, k, [[2.7, 1.7, 1.15], [2.6, -1.9, 0.95], [-2.65, 0.6, 1.25], [-2.7, -2.2, 0.9]])
      k.add(k.root, 'pale', ...[-1.35, 1.35].flatMap((x) => [-1.35, 1.35].map((z) => cyl(0.05, 0.12, x, 0.05, z, 'y', 12))))
    })
    this.part(4, [LAWN, 'ground'], (k, g) => {
      this.trees(g, k, [[-2.65, 1.9, 1.05], [2.7, -2.1, 1.2]], [[2.75, 0.4, 0.42, 0.62, 3.2], [-2.8, -0.9, 0.42, 0.62, 2.6]])
      k.add(k.root, 'silver', box(1.98, 0.06, 0.16, 0.25, 0.02, -1.22), box(1.98, 0.06, 0.16, 0.25, 0.02, 1.42), ...[-1, 1].map((e) => box(0.16, 0.06, 2.8, 0.25 + e * 0.91, 0.02, 0.1)))
      const [w, tick] = water(1.66, 2.5, '#2f7d92', '#c9eef2')
      w.position.set(0.25, 0.022, 0.1); g.add(w); this.bits.push((t) => tick(t, 0))
      k.add(k.root, 'metal', ...both((e) => rod([0.25 + e * 0.16, 0, 1.4], [0.25 + e * 0.16, 0.42, 1.42], 0.018, 8)), ...[0.14, 0.28].map((y) => rod([0.09, y, 1.4], [0.41, y, 1.4], 0.014, 8)))
      k.add(k.root, 'white', box(0.5, 0.05, 1.2, 1.85, 0.2, 0.6), box(0.5, 0.05, 0.6, 1.85, 0.38, 1.42, 0.7)); k.add(k.root, 'metal', ...[0.1, 1.1].flatMap((z) => both((e) => rod([1.85 + e * 0.2, 0, z], [1.85 + e * 0.2, 0.2, z], 0.015, 6))))
    })

    // 6. A street. The delivery robot has to see the van coming.
    this.part(5, ['#c6c5c1', 'stone'], (k, g) => {
      const road = add(g, new T.PlaneGeometry(6.4, 1.7).rotateX(-PI / 2), this.mat('#4a4e53', 0.95, 'stone'), 0, 0.004, 0.2, false)
      road.receiveShadow = true
      for (let i = 0; i < 5; i++) { const o = paint(g, 0.16, 1.5, -0.64 + i * 0.32, 0.2, white); o.position.y = 0.012 }
      k.add(k.root, 'pale', box(6.4, 0.05, 0.1, 0, 0.01, 1.1), box(6.4, 0.05, 0.1, 0, 0.01, -0.7))
      const brick = this.mat('#9c5440', 0.95, 'brick'), cream = this.mat('#d9cfbd', 0.95, 'stone')
      const house = (x: number, z: number, m: T.Material, door: string) => {
        add(g, new T.BoxGeometry(1, 2.1, 1.5), m, x, 1.05, z)
        const e = Math.sign(-x), f = x + e * 0.5
        k.add(k.root, 'dark', box(1.1, 0.08, 1.6, x, 2.13, z)); k.add(k.root, 'white', ...[-0.4, 0.4].map((a) => box(0.03, 0.52, 0.42, f, 1.55, z + a)), box(0.04, 0.95, 0.46, f, 0.47, z - 0.35)); k.add(k.root, 'black', ...[-0.4, 0.4].map((a) => box(0.034, 0.44, 0.34, f, 1.55, z + a)), box(0.034, 0.4, 0.4, f, 0.7, z + 0.36))
        add(g, new T.BoxGeometry(0.05, 0.86, 0.36), this.mat(door, 0.5), f, 0.43, z - 0.35)
      }
      house(2.75, 2.1, brick, '#1f4b5c'); house(-2.75, 2.1, cream, '#a5301f'); house(-2.75, -1.75, brick, '#e0a21b'); house(2.75, -1.75, cream, '#27323a')
      for (const [x, z] of [[-1.5, 1.35], [1.5, -0.95]]) { k.add(k.root, 'dark', rod([x, 0, z], [x, 1.9, z], 0.03, 8, 0.02), rod([x, 1.88, z], [x * 0.75, 1.95, z], 0.018, 6)); k.add(k.root, 'glow', box(0.2, 0.03, 0.07, x * 0.75, 1.93, z)) }
      const v = kit(this.low, '#fcbf1a')
      v.add(v.root, 'shell', box(1.5, 0.72, 0.68, 0.12, 0.54, 0), box(0.42, 0.44, 0.66, -0.8, 0.4, 0)); v.add(v.root, 'black', box(0.3, 0.26, 0.69, -0.78, 0.58, 0, 0, 0, 0.12), box(2, 0.1, 0.66, -0.04, 0.17, 0)); v.add(v.root, 'accent', box(1.51, 0.1, 0.69, 0.12, 0.36, 0)); v.add(v.root, 'glow', ...both((e) => box(0.02, 0.06, 0.14, -1.02, 0.32, e * 0.22)))
      const wh: T.Group[] = []
      for (const x of [-0.62, 0.55]) for (const e of [-1, 1]) { const w = v.group(v.root, x, 0.15, e * 0.3); v.add(w, 'rubber', cyl(0.15, 0.1, 0, 0, 0, 'z', 20)); v.add(w, 'silver', cyl(0.08, 0.108, 0, 0, 0, 'z', 6)); wh.push(w) }
      v.build(); v.root.position.set(0, 0, 0.2); g.add(v.root)
      this.bits.push((_, __, u) => { const x = 5.2 - 10.4 * step(u, 5.12, 5.66); v.root.visible = Math.abs(x) < 5.1; v.root.position.x = x; for (const w of wh) w.rotation.z = -x / 0.15; const s = v.root; s.scale.setScalar(Math.min(1, (5.1 - Math.abs(x)) * 1.4 + 0.01)) })
    })

    // 7. Steps, and a pipe to get under
    this.part(6, ['#a7a49e', 'stone'], (k, g) => {
      let was = 0
      STAIRS.forEach(([z], i) => { const a = z, b = STAIRS[i + 1]?.[0] ?? z, h = STAIRS[i][1]; if (h) { k.add(k.root, 'mid', box(1.5, h, a - b, 0, h / 2, (a + b) / 2 + 36)); k.add(k.root, 'accent', box(1.51, 0.02, 0.05, 0, Math.max(h, was) + 0.002, a + 36 + (h > was ? -0.025 : 0.025))) } was = h })
      k.add(k.root, 'metal', ...both((e) => [rod([e * 0.82, 0, 1.7], [e * 0.82, 0.55, 1.7], 0.018, 8), rod([e * 0.82, 0.45, 0.7], [e * 0.82, 1, 0.7], 0.018, 8), rod([e * 0.82, 0.45, -1], [e * 0.82, 1, -1], 0.018, 8), rod([e * 0.82, 0, -1.9], [e * 0.82, 0.55, -1.9], 0.018, 8), rod([e * 0.82, 0.55, 1.7], [e * 0.82, 1, 0.7], 0.018, 8), rod([e * 0.82, 1, 0.7], [e * 0.82, 1, -1], 0.018, 8), rod([e * 0.82, 1, -1], [e * 0.82, 0.55, -1.9], 0.018, 8)]))
      k.add(k.root, 'silver', cyl(0.15, 3.9, -0.95, 1.12, -0.15, 'x', 20), cyl(0.15, 1.14, -2.75, 0.56, -0.15, 'y', 20), rod([0.7, 0.45, -0.15], [0.7, 1, -0.15], 0.022, 8))
      k.add(k.root, 'dark', ...[-1.9, -1.1, 0.75].map((x) => cyl(0.185, 0.06, x, 1.12, -0.15, 'x', 20)))
      for (const [x, z, r, h] of [[-2.5, 1.7, 0.55, 1.5], [2.5, 1.9, 0.5, 1.1], [-2.45, -1.9, 0.6, 1.2], [2.55, -1.9, 0.5, 1.7]]) { k.add(k.root, 'pale', cyl(r, h, x, h / 2, z, 'y', 28)); k.add(k.root, 'accent', cyl(r + 0.008, 0.07, x, h * 0.72, z, 'y', 28)); k.add(k.root, 'mid', cyl(r * 0.9, 0.08, x, h + 0.03, z, 'y', 28)) }
      void g
    })

    // 8. The fault. The rover runs into the block, winds back, and takes the other way.
    this.part(7, ['#c9ccce', 'paint'], (k, g) => {
      const grid = line('#7a8188', 0.35)
      for (let i = -5; i <= 5; i++) { paint(g, 0.012, 5.9, i * 0.6, 0, grid); if (Math.abs(i) < 5) paint(g, 6.2, 0.012, 0, i * 0.6, grid) }
      k.add(k.root, 'dark', box(1.3, 0.5, 0.36, 0, 0.25, 0), box(0.36, 0.5, 1.4, -1.9, 0.25, 0.4), box(0.36, 0.5, 1.5, 1.95, 0.25, -0.9)); k.add(k.root, 'accent', box(1.31, 0.06, 0.37, 0, 0.42, 0), box(0.37, 0.06, 1.41, -1.9, 0.42, 0.4), box(0.37, 0.06, 1.51, 1.95, 0.42, -0.9))
      k.add(k.root, 'black', box(1.6, 0.95, 0.06, -2.2, 1.35, -1.9, 0, 0.6)); k.add(k.root, 'mid', rod([-2.2, 0, -1.92], [-2.2, 0.9, -1.92], 0.03, 8))
      const x = new T.Group(), red = new T.MeshBasicMaterial({ color: '#ff3b2f', transparent: true })
      for (const a of [1, -1]) { const b = new T.Mesh(new T.BoxGeometry(0.3, 0.05, 0.015), red); b.rotation.z = a * 0.785; x.add(b) }
      x.position.set(0, 0.74, 0.62); g.add(x)
      this.bits.push((t, _, u) => { const s = soft(u, 7.24, 7.3) - soft(u, 7.4, 7.5); x.visible = s > 0; x.quaternion.copy(this.cam.quaternion); x.scale.setScalar(s * (1 + Math.sin(t * 7) * 0.06)) })
    })

    // 9. The factory cell
    this.part(8, ['#a2a6aa', 'stone'], (k, g) => {
      const [ax] = ARM
      k.add(k.root, 'dark', box(4.2, 0.12, 0.5, ax + 1.2, 0.2 - 0.06, 47 * U), ...[-0.6, 1, 2.8].map((x) => box(0.08, 0.14, 0.4, ax + x, 0.05, 47 * U))); k.add(k.root, 'accent', ...both((e) => box(4.2, 0.05, 0.03, ax + 1.2, 0.2, 47 * U + e * 0.26)))
      k.add(k.root, 'wood', ...[-0.28, 0, 0.28].map((x) => box(0.2, 0.05, 0.9, ax + x, 0.05, -47 * U)), box(0.9, 0.04, 0.12, ax, 0.02, -47 * U))
      k.add(k.root, 'accent', ...both((e) => box(0.05, 1.05, 0.05, -2.95, 0.52, e * 2.6)), box(0.03, 0.05, 5.2, -2.95, 1, 0), box(0.03, 0.05, 5.2, -2.95, 0.5, 0))
      crates(k, [[2.6, 0, 1.6, 0.62, 0.1], [2.6, 0.5, 1.62, 0.5, -0.1], [2.65, 0, 0.7, 0.5, 0.2], [2.6, 0, -1.9, 0.6, -0.1]])
      const boxes = [0, 1, 2].map((i) => { const o = add(g, new T.BoxGeometry(S3 * U, S3 * U, S3 * U), this.mat(['#fcbf1a', '#e9e7e1', '#d8382c'][i], 0.5)); return o })
      this.bits.push((_, __, u) => { const a = armAt(u); boxes.forEach((o, i) => { const r = 47 * U, s = (S3 * U) / 2; if (i < a.done) o.position.set(ax, i * S3 * U + s + 0.07, -r); else if (i === a.j && a.has) { o.position.set(ax - Math.sin(a.h) * r, a.lift * U - s, -Math.cos(a.h) * r); o.rotation.y = a.h } else o.position.set(ax + (i - a.j) * 0.75, 0.2 + s, r); if (!(i === a.j && a.has)) o.rotation.y = 0 }) })
    }, 1.8)

    // 10. Open ground at sunset, where the mower finds its own way
    this.part(9, ['#66733f', 'ground'], (k, g) => {
      this.trees(g, k, [[-2.6, 1.8, 1.2], [2.65, 0.9, 1.3], [-2.65, -1.3, 1.05], [2.6, -2.2, 1.05]])
      for (const [x, z, s] of [[-0.35, 1.5, 0.3], [0.75, 0.1, 0.34], [-0.05, -1, 0.26], [-1.5, -1.9, 0.38]]) k.add(k.root, 'mid', plain(new T.DodecahedronGeometry(s, 0).rotateY(x * 5).scale(1.15, 0.75, 0.95).translate(x, s * 0.42, z)))
      const rings = [0, 1, 2].map(() => { const m = new T.MeshBasicMaterial({ color: '#ffd873', transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), o = new T.Mesh(new T.RingGeometry(0.965, 1, 64).rotateX(-PI / 2), m); this.scene.add(o); return o })
      this.bits.push((t, _, u) => rings.forEach((o, i) => { const p = ACT.mower(u), k2 = (t * 0.55 + i / 3) % 1, on = soft(u, 8.95, 9.1) - soft(u, 9.9, 10); o.visible = on > 0; o.position.set(p.x, 0.03 + i * 0.002, p.z); o.scale.setScalar(0.3 + k2 * 1.7); (o.material as T.MeshBasicMaterial).opacity = (1 - k2) * 0.8 * on }))
    })

    // 11. A room, a lamp, and somebody who needed a hand
    this.part(10, ['#8a6a4b', 'wood'], (k, g) => {
      const cloth = this.mat('#5a6169', 1, 'cloth'), wall = this.mat('#b9ac9a', 1), rug = this.mat('#2f343a', 1, 'cloth')
      add(g, new T.BoxGeometry(0.08, 2.4, 5.8), wall, 3.1, 1.2, 0); add(g, new T.BoxGeometry(0.08, 2.4, 5.8), wall, -3.1, 1.2, 0)
      add(g, new T.BoxGeometry(0.9, 0.36, 1.9), cloth, -2.3, 0.27, 0.2); add(g, new T.BoxGeometry(0.26, 0.5, 1.9), cloth, -2.68, 0.62, 0.2); for (const e of [-1, 1]) add(g, new T.BoxGeometry(0.86, 0.26, 0.2), cloth, -2.3, 0.56, 0.2 + e * 0.95)
      add(g, new T.PlaneGeometry(2.7, 3.1).rotateX(-PI / 2), rug, 0, 0.008, 0.2, false)
      k.add(k.root, 'accent', box(0.14, 0.34, 0.4, -2.45, 0.62, 0.7, 0, 0, 0.3)); k.add(k.root, 'wood', box(0.62, 0.05, 0.62, 0.95, 0.5, -0.92), ...both((e) => [-1, 1].map((f) => rod([0.95 + e * 0.26, 0, -0.92 + f * 0.26], [0.95 + e * 0.26, 0.5, -0.92 + f * 0.26], 0.02, 6))), box(0.24, 1.7, 1.3, 2.9, 0.85, 0.7))
      k.add(k.root, 'white', ...[0.35, 0.8, 1.25].flatMap((y) => [0, 1, 2, 3].map((i) => box(0.03, 0.26, 0.07, 2.77, y, 0.3 + i * 0.11))))
      k.add(k.root, 'dark', rod([-2.4, 0, -1.4], [-2.4, 1.35, -1.4], 0.02, 8), cyl(0.18, 0.03, -2.4, 0.015, -1.4, 'y', 20)); k.add(k.root, 'glow', cyl(0.2, 0.28, -2.4, 1.46, -1.4, 'y', 24, 0.13))
      const l = new T.PointLight('#ffb35c', 0, 6, 1.5)
      l.position.set(-2.1, 1.5, -1.2); g.add(l)
      this.bits.push((_, __, u) => void (l.intensity = 9 * (soft(u, 9.9, 10.2) - soft(u, 10.95, 11.15))))
    }, 1.3)

    // 12. The hall. Everybody is there, in the dark, until the lights find them.
    this.part(11, ['#25282d', 'paint'], (k, g) => {
      k.add(k.root, 'black', cyl(2.5, 0.05, 0, 0.0, -0.6, 'y', 64)); k.add(k.root, 'dark', cyl(0.75, 0.24, 0, 0.12, -1.65, 'y', 48)); k.add(k.root, 'accent', ring(2.5, 0.016, 0, 0.028, -0.6, 'y', 96), ring(0.75, 0.012, 0, 0.235, -1.65, 'y', 64))
      const bars: { m: T.MeshBasicMaterial; on: number }[] = []
      for (let i = 0; i < 12; i++) { const a = PI + ((i - 5.5) / 11) * 2.3, m = new T.MeshBasicMaterial({ color: '#000' }), o = new T.Mesh(new T.BoxGeometry(0.07, 2.5, 0.07), m); o.position.set(Math.sin(a) * 3.1, 1.25, -0.6 + Math.cos(a) * 3.1 + 0.3); g.add(o); bars.push({ m, on: 11.1 + i * 0.055 }) }
      const dim = new T.Color('#2b2f35'), lit = new T.Color('#ffc93c')
      this.bits.push((_, __, u) => bars.forEach((b) => b.m.color.copy(dim).lerp(lit, step(u, b.on, b.on + 0.04))))
      const cone = new T.ConeGeometry(0.62, 3.4, 28, 1, true).translate(0, -1.7, 0)
      for (const kind of ORDER) {
        const [x, z, , on] = CAST[kind], m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float y; varying float e; void main(){ y=uv.y; vec3 n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); e=pow(abs(dot(n,normalize(-q.xyz))),1.6); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float y; varying float e; uniform float k; void main(){ gl_FragColor=vec4(1.,.9,.72,(.04+.2*y*y)*e*k); }' })
        const o = new T.Mesh(cone, m), s = kind === 'arm' ? 1.5 : kind === 'worker' ? 1.15 : 0.85
        o.position.set(x, 3.4, z - 0.6); o.scale.set(s, 1, s); g.add(o)
        const pool = new T.Mesh(new T.CircleGeometry(0.62 * s, 40).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: this.blobMap, color: '#ffe2a8', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }))
        pool.position.set(x, kind === 'worker' ? 0.25 : 0.03, z - 0.6); g.add(pool)
        this.bits.push((_, __, u) => { const k2 = soft(u, on, on + 0.05); m.uniforms.k.value = k2; o.visible = pool.visible = k2 > 0; (pool.material as T.MeshBasicMaterial).opacity = k2 * 0.5 })
      }
    }, 2)

    // The line the robots leave on the floor. What has been driven is lit.
    const ribbon = (leg: Leg, w: number, y: number, on: string, off: string, dim: number, dash = 0) => {
      const u = { k: { value: 0 }, t: { value: 0 }, a: { value: new T.Color(on) }, b: { value: new T.Color(off) }, d: { value: dim }, q: { value: dash } }
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, uniforms: u, 
        vertexShader: 'attribute float dist; attribute float s; varying float v; varying float e; varying float f; void main(){ v=dist; e=s; vec4 q=modelViewMatrix*vec4(position,1.); f=1.-smoothstep(6.,14.,-q.z); gl_Position=projectionMatrix*q; }',
        fragmentShader: `uniform float k,t,d,q; uniform vec3 a,b; varying float v; varying float e; varying float f; void main(){ float on=step(v,k); float edge=smoothstep(1.,.8,abs(e)); float pulse=q>0.?.75+.25*step(.5,fract(v*2.5-t*1.2)):1.; float tip=smoothstep(.7,.0,abs(v-k))*on*step(.001,k); gl_FragColor=vec4(mix(b,a*(1.+tip*.7),on)*pulse,mix(d,1.,on)*edge*f);
      #include <colorspace_fragment>
      }` })
      const g = leg[0].ribbon(w)
      const o = new T.Mesh(g, m)
      o.position.y = y; o.renderOrder = 1
      this.scene.add(o)
      this.lines.push({ leg, u })
    }
    LEGS.forEach((l) => { if (l[0] === MOW || l[0] === FREE) ribbon(l, 0.5, 0.009, '#93b863', '#5f7f45', 0) ; if (l[0] !== CLIMB) ribbon(l, 0.055, 0.014, '#fcbf1a', '#6d737a', 0.35, 1) })
    ribbon([WRONG, 7.02, 7.26, true], 0.055, 0.016, '#ff3b2f', '#ff3b2f', 0, 1)

    // A pair of posts for each week, dark until the robot gets there
    for (let i = 1; i < 12; i++) for (const e of [-1, 1]) {
      const m = new T.Mesh(new T.BoxGeometry(0.05, 0.62, 0.05).translate(0, 0.31, 0), new T.MeshBasicMaterial({ color: '#555' }))
      m.position.set(e * 1.62, 0, 3 - i * D); this.scene.add(m); this.posts.push({ m, at: i }); this.sets.push({ g: m, z: m.position.z, reach: 9 })
    }
  }

  /** The set and the robots are made a piece at a time so the page never stops. The first weeks come first. */
  private crew() {
    const list = [...ORDER]
    const next = () => {
      if (this.gone) return
      if (this.todo.length && (this.todo.length > 9 || list.length < ORDER.length)) { this.todo.shift()!(); return void setTimeout(next, 30) }
      const kind = list.shift()
      if (!kind) return
      const m = kind === 'rover' ? makeRobot(this.low) : makeFamily(kind, this.low)
      m.root.rotation.order = 'YXZ'
      m.root.visible = false
      m.root.traverse((o) => { if (o instanceof T.Mesh) { const t = (o.material as T.Material).transparent; o.castShadow = !this.low && !t } })
      const b = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: this.blobMap, color: '#000', transparent: true, opacity: this.low ? 0.5 : 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }))
      const s = kind === 'arm' ? 1.5 : Math.max(0.62, STAND[kind] * 0.42)
      b.scale.set(s * 1.15, 1, s * 1.35)
      this.scene.add(m.root, b)
      this.cast.set(kind, { m, last: null, blob: b, v: 0, w: 0, home: m.wheels.map((x) => x.position.clone()), light: '-' })
      setTimeout(next, 40)
    }
    next()
  }

  // ---------- every frame ----------
  resize(w: number, h: number) {
    if (!w || !h) return
    this.w = w; this.h = h
    this.r.setSize(w, h, false)
    const a = (this.cam.aspect = w / h)
    // Tall screens see less to each side, so the lens widens
    this.cam.fov = Math.min(64, Math.max(38, (2 * Math.atan(Math.tan(0.42) / a) * 180) / PI))
    this.cam.setViewOffset(w, h, -this.room[0] * w, this.room[1] * h, w, h)
    this.fx.view(h * this.ratio, this.cam.fov)
    this.lens?.size(w, h, this.ratio)
  }
  frame(dt: number) {
    this.t += this.still ? 0 : dt
    const u = this.u, t = this.t
    this.sky(u)
    const k = Math.min(1, Math.max(0, u / 12)), a = lead(u, this.aim), e = eyes.getPoint(k, this.cam.position)
    { const way = e.x, far = Math.max(1.5, e.z); e.x = a.x + Math.sin(way) * far; e.z = a.z - Math.cos(way) * far }
    if (!this.still) this.cam.position.add(new T.Vector3(Math.sin(t * 0.4) * 0.025 + this.look.x * 0.22, Math.sin(t * 0.53) * 0.018 - this.look.y * 0.12, 0))
    this.cam.lookAt(a)
    this.cam.updateMatrixWorld()
    this.sun.target.position.set(a.x, 0, a.z)
    this.sun.position.add(this.sun.target.position)
    for (const s of this.sets) s.g.visible = Math.abs(s.z - e.z) < Math.max(s.reach, 15)
    for (const b of this.bits) b(t, dt, u)
    for (const l of this.lines) { l.u.k.value = go(l.leg, u) * l.leg[0].len; l.u.t.value = t }
    for (const p of this.posts) (p.m.material as T.MeshBasicMaterial).color.set('#5b6167').lerp(new T.Color('#ffc21a'), step(u, p.at - 0.02, p.at + 0.04))
    this.held.visible = false
    for (const [kind, c] of this.cast) this.act(kind, c, u, dt)
    if (u > 11.86 && this.late <= 11.86 && !this.still) for (const x of [-1.9, 1.9]) this.fx.burst({ n: 60, at: [x, 0.1, STAGE + 0.6], up: 4.4, out: 0.8, colour: ['#fcbf1a', '#ffffff', '#ffdf85'], life: 1.8, size: 0.05, fall: 4 })
    this.late = u
    this.fx.tick(dt)
    if (this.lens) this.lens.draw(this.scene, this.cam); else this.r.render(this.scene, this.cam)
    this.watch(dt)
  }
  private sky(u: number) {
    let i = SKY.findIndex((s) => s[0] > u)
    if (i < 0) i = SKY.length - 1
    const a = SKY[Math.max(0, i - 1)], b = SKY[i], k = a === b ? 1 : soft(u, a[0], b[0])
    this.fog.color.set(a[1]).lerp(tmp.set(b[1]), k)
    this.sun.color.set(a[2]).lerp(tmp.set(b[2]), k)
    this.sun.intensity = mix(a[3], b[3], k)
    this.sun.position.set(mix(a[5], b[5], k), mix(a[6], b[6], k), 3.2)
    if (u > 10.9) this.sun.position.z = 5
    const env = mix(a[4], b[4], k)
    this.scene.environmentIntensity = env * 1.3
    if (this.hemi) this.hemi.intensity = env * 4.4
    const tall = this.cam.aspect < 0.8 ? 1.15 : 1
    this.fog.near = 5.5 * tall; this.fog.far = 14.5 * tall
  }
  private act(kind: RobotKind, c: NonNullable<ReturnType<Journey['cast']['get']>>, u: number, dt: number) {
    const on = ON_SET[kind].some(([a, b]) => u > a && u < b), p = ACT[kind](u), { m } = c
    m.root.visible = c.blob.visible = on && !p.hide
    if (!on || p.hide) { c.last = null; return }
    const lift = (p.lift ?? 0) * U
    m.root.position.set(p.x, (p.y ?? 0) + (kind === 'drone' ? lift : 0), p.z)
    m.root.rotation.y = p.h
    const g = kind === 'dog' ? ground(p.z) : p.y ?? 0
    c.blob.position.set(p.x, g + 0.012, p.z)
    c.blob.rotation.y = p.h
    ;(c.blob.material as T.MeshBasicMaterial).opacity = (this.low ? 0.5 : 0.32) * (kind === 'drone' ? Math.max(0.15, 1 - lift / 3) : 1)
    // Speed along the way it faces, and turning, from how far it moved since the last frame
    const l = c.last ?? p, d = Math.max(dt, 1 / 240), jump = Math.hypot(p.x - l.x, p.z - l.z) > 1.5
    const v = jump ? 0 : (-(p.x - l.x) * Math.sin(p.h) - (p.z - l.z) * Math.cos(p.h)) / d / U
    const w = jump ? 0 : (-Math.atan2(Math.sin(p.h - l.h), Math.cos(p.h - l.h)) * 180) / PI / d
    c.v += (v - c.v) * 0.35; c.w += (w - c.w) * 0.35
    c.last = p
    const legs = kind === 'dog' || kind === 'humanoid' || kind === 'worker', vv = legs ? Math.max(-70, Math.min(70, c.v)) : c.v
    if (kind === 'rover') {
      m.wheels.forEach((x, i) => { x.rotation.x -= ((c.v * U + ((i % 2 ? -1 : 1) * c.w * PI * 0.2) / 180) * dt) / WHEEL })
      this.explode(m, c.home, p.apart ?? 0)
    }
    m.tick?.({ dt: Math.max(dt, 0.0001), t: this.t, busy: p.busy ?? true, v: vv, w: c.w, z: p.lift ?? 0, reach: p.reach ?? 45, stance: p.stance ?? 'walk', hold: p.hold ?? p.grip ?? 0, held: p.stoop ?? 0, at: [p.x, p.z, p.h], ground: (_, z) => (kind === 'dog' ? ground(p.z + z) : 0) } satisfies Motion)
    const light = p.light ?? ''
    if (light !== c.light) { c.light = light; m.setLight(light) }
    if (kind === 'humanoid' && u < 11) {
      const s = 7 * U
      this.held.visible = true
      this.held.scale.setScalar(s)
      if (p.hold) { this.held.position.set(p.x - Math.sin(p.h) * 0.42, 1 - (p.stoop ?? 0) * 0.75 - s * 0.2, p.z - Math.cos(p.h) * 0.42); this.held.rotation.y = p.h } else { this.held.position.set(0.95, 0.525, zOf(10) - 0.92); this.held.rotation.y = p.h }
    }
  }
  /** The parts of the rover float away from each other, then go back. */
  private explode(m: RobotModel, home: T.Vector3[], k: number) {
    const q = m.parts, w = Math.sin(this.t * 1.4) * 0.015 * k
    q.hub.position.y = 0.58 * k + w; q.hub.rotation.y = 0.22 * k
    q.motors.position.y = 0.24 * k - w
    q.distance.position.set(0, 0.3 * k, -0.42 * k - w); q.colour.position.set(0, 0.03 * k, -0.4 * k); q.bumper.position.set(0, 0.08 * k + w, -0.66 * k)
    m.wheels.forEach((x, i) => x.position.set(home[i].x * (1 + 1.5 * k), home[i].y + 0.05 * k, home[i].z * (1 + 0.9 * k)))
  }
  /** Fewer pixels first if it is slow, then no shadows, then the page is told. */
  private watch(dt: number) {
    if (dt > 0.3) return
    this.times.push(dt)
    if (this.times.length < 45) return
    const mid = this.times.sort((a, b) => a - b)[22]
    this.times = []
    if (mid < 0.03) return
    if (this.lens?.corners) this.lens.corners = false
    else if (this.lens) { this.lens.dispose(); this.lens = null }
    else if (this.ratio > 0.8) { this.ratio = Math.max(0.8, this.ratio * 0.75); this.r.setPixelRatio(this.ratio); this.resize(this.w, this.h) } else if (this.r.shadowMap.enabled) { this.r.shadowMap.enabled = false; this.sun.castShadow = false } else if (mid > 0.075) this.onSlow?.()
  }
  dispose() {
    this.gone = true
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments || o instanceof T.Points) { o.geometry.dispose(); for (const m of [o.material].flat() as T.Material[]) m.dispose() }
    })
    for (const c of this.cast.values()) c.m.dispose()
    this.blobMap.dispose()
    this.env?.dispose()
    this.lens?.dispose()
    this.r.dispose()
  }
}
const tmp = new T.Color()
function blob() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 32)
  r.addColorStop(0, '#ffffffff'); r.addColorStop(0.45, '#ffffffaa'); r.addColorStop(1, '#ffffff00')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(c)
}
