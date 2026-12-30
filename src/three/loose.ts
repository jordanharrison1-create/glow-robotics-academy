import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BODY } from '../../engine/sim.ts'
import { body, settle, standing, type Block, type Body, type Shape, type Clatter } from '../../engine/bodies.ts'
import { hashText, rng } from '../../engine/maths.ts'
import type { RobotKind, Site } from '../../engine/types.ts'
import { furnish } from './props.ts'
import { STAND } from './family.ts'
import { U } from './units.ts'

// Cones, cartons, drums and balls that stand round a driven course and go flying when they are hit. They are never put
// on a mission a student is coding: there, anything in the way has to be something the sensor can see.

type Kind = 'cone' | 'carton' | 'drum' | 'ball' | 'pot' | 'block' | 'can'
const SHAPE: Record<Kind, { s: Shape; m: number; grip?: number; bounce?: number; dust: string[] }> = {
  cone: { s: { k: 'cone', r: 0.1, h: 0.34 }, m: 0.7, grip: 0.7, dust: ['#e8622c', '#ffffff'] }, carton: { s: { k: 'box', half: [0.15, 0.115, 0.12] }, m: 0.8, dust: ['#c7a77c', '#e9d6b7'] },
  drum: { s: { k: 'cyl', r: 0.115, half: 0.16 }, m: 2, grip: 0.45, bounce: 0.25, dust: ['#9fb0bb', '#ffffff'] }, ball: { s: { k: 'ball', r: 0.1 }, m: 0.4, grip: 0.7, bounce: 0.55, dust: ['#ffffff'] },
  pot: { s: { k: 'cyl', r: 0.085, half: 0.075 }, m: 0.7, dust: ['#a5623f', '#4a3a2b'] }, block: { s: { k: 'box', half: [0.075, 0.075, 0.075] }, m: 0.35, bounce: 0.3, dust: ['#fcbf1a', '#ffffff'] }, can: { s: { k: 'cyl', r: 0.05, half: 0.085 }, m: 0.25, bounce: 0.35, dust: ['#d5d8da'] },
}
const KIT: Partial<Record<Site['kind'], Kind[][]>> = {
  port: [['cone', 'cone', 'cone'], ['carton', 'carton', 'carton'], ['drum', 'drum'], ['drum', 'cone'], ['carton', 'can']], street: [['cone', 'cone'], ['carton', 'carton', 'can'], ['ball'], ['can', 'can', 'can'], ['pot', 'pot']],
  plant: [['cone', 'cone'], ['drum', 'drum', 'drum'], ['carton', 'carton']], garden: [['ball'], ['pot', 'pot', 'pot'], ['ball', 'pot']], home: [['block', 'block', 'block'], ['ball'], ['block', 'block']],
  factory: [['cone', 'cone'], ['carton', 'carton'], ['can', 'can']], warehouse: [['cone', 'cone'], ['carton', 'carton', 'carton'], ['drum']],
}
/** Which modelled thing it is, how big, and how far its foot is below its middle. */
const REAL: Record<Kind, [string, number, number, number, number]> = { cone: ['cone', 0.2, 0.345, 0.2, -0.069], carton: ['crate', 0.3, 0.23, 0.24, -0.115], drum: ['drum', 0.23, 0.32, 0.23, -0.16], ball: ['football', 0.2, 0.2, 0.2, -0.1], pot: ['pot', 0.19, 0.27, 0.19, -0.075], block: ['toyblock', 0.15, 0.15, 0.15, -0.075], can: ['can', 0.1, 0.17, 0.1, -0.085] }
const paint = (g: T.BufferGeometry, c: string) => { const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g }
const join = (...l: T.BufferGeometry[]) => mergeGeometries(l)!
function shapeOf(k: Kind): T.BufferGeometry {
  if (k === 'cone') {
    const low = -0.068, at = (t: number) => 0.072 * (1 - t) + 0.014 * t, part = (a: number, b: number, c: string) => paint(new T.CylinderGeometry(at(b), at(a), (b - a) * 0.31, 20, 1, b < 1).translate(0, low + 0.025 + ((a + b) / 2) * 0.31, 0), c)
    return join(paint(new T.BoxGeometry(0.19, 0.022, 0.19).translate(0, low + 0.011, 0), '#23262b'), part(0, 0.34, '#e2561f'), part(0.34, 0.54, '#f4f3ef'), part(0.54, 0.74, '#e2561f'), part(0.74, 0.86, '#f4f3ef'), part(0.86, 1, '#e2561f'))
  }
  if (k === 'carton') return join(paint(new T.BoxGeometry(0.3, 0.23, 0.24), '#b58c5c'), paint(new T.BoxGeometry(0.302, 0.232, 0.045), '#dcc59c'), paint(new T.BoxGeometry(0.11, 0.07, 0.242).translate(0.07, -0.03, 0), '#f1efe9'), paint(new T.BoxGeometry(0.07, 0.02, 0.243).translate(0.07, -0.03, 0), '#23262b'))
  if (k === 'drum') return join(paint(new T.CylinderGeometry(0.108, 0.108, 0.32, 26), '#2f6f94'), ...[-0.15, -0.055, 0.055, 0.15].map((y) => paint(new T.CylinderGeometry(0.115, 0.115, 0.018, 26).translate(0, y, 0), '#275c7a')), paint(new T.CylinderGeometry(0.1, 0.1, 0.322, 26), '#3d4349'), paint(new T.CylinderGeometry(0.1085, 0.1085, 0.06, 26, 1, true), '#fcbf1a'))
  if (k === 'ball') {
    const g = new T.IcosahedronGeometry(0.1, 3), p = g.attributes.position, a = new Float32Array(p.count * 3), seeds = new T.IcosahedronGeometry(1, 0).attributes.position, v = new T.Vector3(), s = new T.Vector3(), dark = new T.Color('#24272c'), pale = new T.Color('#f3f2ee')
    for (let f = 0; f < p.count; f += 3) { v.set(0, 0, 0); for (let i = 0; i < 3; i++) v.add(s.fromBufferAttribute(p, f + i)); v.normalize(); let near = -1; for (let i = 0; i < seeds.count; i++) near = Math.max(near, s.fromBufferAttribute(seeds, i).normalize().dot(v)); const c = near > 0.93 ? dark : pale; for (let i = 0; i < 3; i++) a.set([c.r, c.g, c.b], (f + i) * 3) }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g
  }
  if (k === 'pot') return join(paint(new T.CylinderGeometry(0.08, 0.06, 0.12, 20).translate(0, -0.015, 0), '#a9603c'), paint(new T.CylinderGeometry(0.087, 0.087, 0.03, 20).translate(0, 0.056, 0), '#b86b45'), paint(new T.CylinderGeometry(0.072, 0.072, 0.004, 20).translate(0, 0.073, 0), '#3a2d22'), ...[0, 1, 2, 3, 4].map((i) => paint(new T.ConeGeometry(0.022, 0.14, 5).translate(0, 0.06, 0).rotateZ(0.35).rotateY(i * 1.26).translate(0, 0.07, 0), i % 2 ? '#5f7d43' : '#77964f')))
  if (k === 'block') return join(paint(new T.BoxGeometry(0.15, 0.15, 0.15), '#fcbf1a'), paint(new T.BoxGeometry(0.152, 0.1, 0.1), '#24272c'), paint(new T.BoxGeometry(0.1, 0.152, 0.1), '#f3f2ee'), paint(new T.BoxGeometry(0.1, 0.1, 0.152), '#2f6f94'))
  return join(paint(new T.CylinderGeometry(0.05, 0.05, 0.15, 18), '#d9dcde'), paint(new T.CylinderGeometry(0.0505, 0.0505, 0.09, 18, 1, true), '#c4402f'), paint(new T.CylinderGeometry(0.043, 0.05, 0.012, 18).translate(0, 0.08, 0), '#aeb4b9'), paint(new T.CylinderGeometry(0.05, 0.043, 0.012, 18).translate(0, -0.08, 0), '#aeb4b9'))
}

export class Loose {
  root = new T.Group()
  /** How many have been knocked since the start. */
  hits = 0
  private list: { k: Kind; b: Body; at: Body['p']; turn: number; n: number; hit: boolean }[] = []
  private meshes = new Map<Kind, T.InstancedMesh>()
  private walls: Block[]
  private was: { x: number; z: number; a: number } | null = null
  private left = 0
  private kind: RobotKind
  private o = new T.Object3D()
  constructor(site: Site, kind: RobotKind, gates: { x: number; y: number; r: number }[], cells: { x: number; y: number }[], few: boolean, real = false) {
    this.kind = kind
    const R = rng(hashText(`${site.id}-loose`)), X = (x: number) => (x - site.w / 2) * U, Z = (y: number) => (y - site.h / 2) * U
    this.walls = site.obstacles.filter((o) => !o.move && o.under === undefined).map((o) => ({ x0: X(o.x), x1: X(o.x + o.w), z0: Z(o.y), z1: Z(o.y + o.h), top: o.tall * U }))
    if (site.rail || site.walled) for (const [x0, x1, z0, z1] of [[-9, 0, 0, site.h], [site.w, site.w + 9, 0, site.h], [0, site.w, -9, 0], [0, site.w, site.h, site.h + 9]]) this.walls.push({ x0: X(x0), x1: X(x1), z0: Z(z0), z1: Z(z1), top: site.walled ? 9 : 0.16 })
    const sets = KIT[site.kind] ?? [], line = [site.start, ...gates], spots: [number, number][] = [], want = few ? 7 : 12
    // Beside the line, where a wide turn or a slide will find them, and never where the robot has to go
    const off = (x: number, y: number) => { let d = 1e9; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l)); d = Math.min(d, Math.hypot(x - a.x - (b.x - a.x) * t, y - a.y - (b.y - a.y) * t)) } return line.length > 1 ? d : Math.hypot(x - site.start.x, y - site.start.y) }
    for (let i = 0; i < 900 && spots.length < want && sets.length; i++) {
      const x = 9 + R() * (site.w - 18), y = 9 + R() * (site.h - 18), d = off(x, y)
      if (d < (line.length > 1 ? 15 : 34) || (line.length > 1 && d > 40)) continue
      if (site.obstacles.some((o) => x > o.x - 9 && x < o.x + o.w + 9 && y > o.y - 9 && y < o.y + o.h + 9) || site.obstacles.some((o) => o.move && x > o.x - 9 && x < o.x + o.w + Math.abs(o.move.dx) + 9 && y > o.y - 9 && y < o.y + o.h + Math.abs(o.move.dy) + 9)) continue
      if (gates.some((g) => Math.abs(Math.hypot(g.x - x, g.y - y) - g.r) < 9 || Math.hypot(g.x - x, g.y - y) < g.r) || cells.some((c) => Math.hypot(c.x - x, c.y - y) < 14) || spots.some(([a, b]) => Math.hypot(a - x, b - y) < 26)) continue
      if (site.zones.some((z) => (z.role === 'water' || z.role === 'goal') && x > z.x - 8 && x < z.x + z.w + 8 && y > z.y - 8 && y < z.y + z.h + 8) || (site.items ?? []).some((q) => Math.hypot(q.x - x, q.y - y) < 22)) continue
      spots.push([x, y])
    }
    spots.forEach(([x, y], i) => {
      const set = sets[i % sets.length], a = R() * 6
      set.forEach((k, j) => {
        const s = SHAPE[k], stack = k === 'carton' && j === 2, tall = standing(s.s)
        const at: Body['p'] = stack ? [X(x), 0.115 * 3 + 0.002, Z(y)] : [X(x) + (set.length > 1 ? Math.cos(a + (k === 'carton' ? j * Math.PI : j * 2.1)) * (k === 'carton' ? 0.165 : 0.2) : 0), tall, Z(y) + (set.length > 1 ? Math.sin(a + (k === 'carton' ? j * Math.PI : j * 2.1)) * (k === 'carton' ? 0.165 : 0.2) : 0)]
        const turn = k === 'carton' ? -a + (stack ? 0.2 : 0) : R() * 6
        this.list.push({ k, b: body(s.s, at, { m: s.m, turn, grip: s.grip, bounce: s.bounce }), at, turn, n: 0, hit: false })
      })
    })
    for (const k of new Set(this.list.map((q) => q.k))) {
      const mine = this.list.filter((q) => q.k === k), m = new T.InstancedMesh(shapeOf(k), new T.MeshStandardMaterial({ vertexColors: true, roughness: k === 'can' || k === 'drum' ? 0.35 : 0.72, metalness: k === 'can' ? 0.7 : k === 'drum' ? 0.35 : 0 }), mine.length)
      mine.forEach((q, i) => (q.n = i)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false
      this.meshes.set(k, m); this.root.add(m)
      // The modelled one takes its place as soon as it is here, and moves the same way
      const [name, w, h, d, base] = REAL[k]
      if (real) void furnish(mine.map((_, i) => ({ name, x: 0, y: base, z: 0, w, h, d, turn: 0, tint: k === 'drum' ? ['#2f6f94', '#b8432f', '#5d6670'][i % 3] : k === 'block' ? ['#c4402f', '#2f6f94', '#e0a526', '#4f8a4c'][i % 4] : '#ffffff' })), (x) => new T.MeshStandardMaterial(x)).then((l) => {
        if (!l) return
        const q = l[0] as T.InstancedMesh, at = new T.Matrix4()
        q.getMatrixAt(0, at)
        m.geometry.dispose(); (m.material as T.Material).dispose()
        m.geometry = q.geometry.applyMatrix4(at); m.material = q.material as T.MeshStandardMaterial
      })
    }
    this.draw(true)
  }
  private draw(all = false) {
    for (const q of this.list) if (all || q.b.awake) { this.o.position.set(...q.b.p); this.o.quaternion.set(...q.b.q); this.o.updateMatrix(); const m = this.meshes.get(q.k)!; m.setMatrixAt(q.n, this.o.matrix); m.instanceMatrix.needsUpdate = true }
  }
  get busy() { return this.list.some((q) => q.b.awake) }
  /** The robot has moved to here. Returns what was knocked, with the colours of the bits that fly off. */
  tick(dt: number, x: number, z: number, a: number, up: number): (Clatter & { dust: string[]; kind: Kind })[] {
    const w = this.was
    this.was = { x, z, a }
    if (dt <= 0 || !w || Math.hypot(x - w.x, z - w.z) > 0.8) return []
    const spin = Math.atan2(Math.sin(a - w.a), Math.cos(a - w.a)) / dt, vx = (x - w.x) / dt, vz = (z - w.z) / dt, r = BODY[this.kind].r * U, out: ReturnType<Loose['tick']> = []
    this.left = Math.min(0.06, this.left + dt)
    const all = this.list.map((q) => q.b)
    for (const h = 1 / 90; this.left >= h; this.left -= h) {
      const k = Math.min(1, this.left / dt)
      for (const c of settle(all, h, this.kind === 'arm' ? null : { x: x - (x - w.x) * k, z: z - (z - w.z) * k, r, y0: up, y1: up + STAND[this.kind] * 0.8, vx, vz, spin }, this.walls)) {
        const q = this.list[c.i]
        if (c.by === 'robot' && !q.hit) { q.hit = true; this.hits++ }
        out.push({ ...c, dust: SHAPE[q.k].dust, kind: q.k })
      }
    }
    this.draw()
    return out
  }
  reset() { this.hits = 0; this.was = null; this.left = 0; for (const q of this.list) { const s = SHAPE[q.k]; q.b = body(s.s, q.at, { m: s.m, turn: q.turn, grip: s.grip, bounce: s.bounce }); q.hit = false } this.draw(true) }
}
