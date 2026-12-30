import { furnish } from './props.ts'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Item, Obstacle } from '../../engine/types.ts'
import type { Set } from './dress.ts'
import { growTree } from './batch.ts'
import { FLOOR, U } from './units.ts'
import { glow, monitor, motes, smoke } from './life.ts'

// Scenery and objects for the robot family's places: wind farm, power plant, factory, home, street.
// Decoration only, like dress.ts. Sizes come from the simulator, so what looks solid is solid.

type Mat = (colour: string, rough?: number, x?: object) => T.Material
const PI = Math.PI
const flat = (g: T.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n }
const lam = (color: string, x: object = {}) => new T.MeshLambertMaterial({ color, ...x })

export function placeObstacle({ b, R, low, add, life }: Set, o: Obstacle, x: number, z: number, w: number, d: number, h: number) {
  if (o.kind === 'turbine') {
    b.put('white', new T.CylinderGeometry(0.13, 0.27, h, 28).translate(x, h / 2, z))
    b.put('warnA', new T.CylinderGeometry(0.206, 0.217, 0.24, 28).translate(x, h * 0.42, z))
    b.rod('tar', w * 0.52, 0.06, x, 0.03, z, 'y', 32)
    b.box('unit2', 0.16, 0.34, 0.02, x, 0.23, z + 0.262)
    b.box('white', 0.3, 0.3, 0.74, x, h + 0.08, z + 0.04, 0, 0.09)
    b.box('warnA', 0.304, 0.04, 0.5, x, h + 0.08, z + 0.0, 0, 0.01)
    const g = new T.Group(), m = lam('#f7f9fb'), tip = lam('#c4402f')
    const nose = new T.Mesh(new T.SphereGeometry(0.14, 20, 14).scale(1, 1, 1.25), m)
    g.add(nose)
    for (let i = 0; i < 3; i++) {
      const s = new T.Shape()
      s.moveTo(-0.045, 0.1); s.quadraticCurveTo(-0.13, 0.45, -0.05, 0.9); s.lineTo(-0.012, 1.62); s.lineTo(0.024, 1.62); s.lineTo(0.05, 0.4); s.lineTo(0.045, 0.1)
      const blade = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1 }).rotateY(0.16), m)
      const end = new T.Mesh(new T.BoxGeometry(0.05, 0.12, 0.052).translate(0.006, 1.5, 0.012), tip)
      const k = new T.Group()
      k.add(blade, end)
      k.rotation.z = (i * PI * 2) / 3 + 0.5
      g.add(k)
    }
    g.position.set(x, h + 0.08, z + 0.48)
    add(g)
    // Locked for the inspection: it only rocks a little in the wind
    life((t) => void (g.rotation.z = Math.sin(t * 0.5) * 0.02))
  } else if (o.kind === 'house') {
    b.box('render', w, h - 0.05, d, x, (h - 0.05) / 2, z)
    b.box('slab2', w + 0.05, 0.05, d + 0.05, x, h - 0.03, z)
    const n = Math.max(2, Math.round(w / 0.5))
    for (let i = 0; i < n; i++) {
      const xx = x - w / 2 + ((i + 0.5) * w) / n, door = i === Math.floor(n / 2)
      if (door) { b.box('white', 0.31, 0.62, 0.03, xx, 0.31, z + d / 2 + 0.006); b.box(R() > 0.5 ? 'c1' : 'c0', 0.25, 0.56, 0.035, xx, 0.28, z + d / 2 + 0.01); b.box('lit', 0.09, 0.04, 0.05, xx, 0.7, z + d / 2 + 0.02) } else { b.box('white', 0.33, 0.37, 0.03, xx, h * 0.55, z + d / 2 + 0.006); b.box('window', 0.27, 0.31, 0.035, xx, h * 0.55, z + d / 2 + 0.01); b.box('white', 0.27, 0.014, 0.04, xx, h * 0.55, z + d / 2 + 0.012) }
    }
    for (const e of [-1, 1]) for (let i = 0; i < 2; i++) b.box('window', 0.035, 0.3, 0.26, x + e * (w / 2 + 0.004), h * 0.55, z - d / 4 + (i * d) / 2)
    // A low edge round a flat roof
    for (const [ww, dd, ox, oz] of [[w + 0.05, 0.05, 0, d / 2], [w + 0.05, 0.05, 0, -d / 2], [0.05, d, w / 2, 0], [0.05, d, -w / 2, 0]] as const) b.box('white', ww, 0.05, dd, x + ox, h + 0.012, z + oz)
    if (o.name === 'house') { b.box('c1', 0.5, 0.16, 0.03, x + w * 0.3, h * 0.88, z + d / 2 + 0.03); b.box('white', 0.09, 0.028, 0.04, x + w * 0.3, h * 0.88, z + d / 2 + 0.035); b.box('white', 0.028, 0.09, 0.04, x + w * 0.3, h * 0.88, z + d / 2 + 0.035) }
  } else if (o.kind === 'step') {
    b.box('deck2', w, h, d, x, h / 2, z)
    b.box('stripeY', w, 0.022, 0.05, x, h - 0.004, z + d / 2 - 0.024)
    b.box('stripeY', w, 0.022, 0.05, x, h - 0.004, z - d / 2 + 0.024)
    const n = Math.round(w / 0.11)
    for (let i = 0; i < n; i++) b.box('steel2', 0.03, 0.008, d * 0.72, x - w / 2 + ((i + 0.5) * w) / n, h + 0.003, z)
    for (const e of [-1, 1]) { b.box('crane', 0.035, h + 0.42, 0.035, x + e * (w / 2 + 0.03), (h + 0.42) / 2, z); b.box('crane', 0.035, 0.035, d + 0.03, x + e * (w / 2 + 0.03), h + 0.42, z) }
  } else if (o.kind === 'pipe') {
    const lo = (o.under ?? 0) * U, r = Math.min(d / 2, (h - lo) / 2), y = lo + r
    b.rod('pipeA', r, w + 0.5, x, y, z, 'x', 28)
    b.rod('pipeB', r * 0.45, w + 0.5, x, y + r * 1.42, z - r * 0.3, 'x', 18)
    for (const k of [-0.36, 0, 0.36]) { b.rod('steel2', r * 1.18, 0.05, x + k * w, y, z, 'x', 28); for (let i = 0; i < 8; i++) b.rod('rail', 0.012, 0.075, x + k * w, y + Math.cos((i * PI) / 4) * r * 1.06, z + Math.sin((i * PI) / 4) * r * 1.06, 'x', 6) }
    for (const e of [-1, 1]) b.box('steel2', 0.07, h + 0.1, 0.12, x + e * (w / 2 + 0.12), (h + 0.1) / 2, z)
    for (let i = 0; i < 6; i++) b.box(i % 2 ? 'stripeB' : 'stripeY', 0.1, 0.05, 0.012, x - 0.25 + i * 0.1, lo + 0.05, z + r + 0.004)
    b.put('warnA', new T.TorusGeometry(0.1, 0.018, 8, 24).rotateX(PI / 2).translate(x + w * 0.2, h + 0.16, z))
    b.rod('rail', 0.014, 0.2, x + w * 0.2, h + 0.06, z, 'y', 8)
  } else if (o.kind === 'tank') {
    const long = Math.max(w, d), s = Math.min(w, d), n = Math.max(1, Math.round(long / s)), dx = w > d
    for (let i = 0; i < n; i++) {
      const k = -long / 2 + ((i + 0.5) * long) / n, r = Math.min(s, long / n) / 2 - 0.02, xx = x + (dx ? k : 0), zz = z + (dx ? 0 : k)
      b.rod(i % 2 ? 'tankA' : 'tankB', r, h * 0.84, xx, h * 0.46, zz, 'y', 32)
      b.put(i % 2 ? 'tankA' : 'tankB', new T.SphereGeometry(r, 32, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.34, 1).translate(xx, h * 0.88, zz))
      for (const y of [0.16, 0.5, 0.82]) b.rod('steel2', r + 0.012, 0.03, xx, h * y, zz, 'y', 32)
      b.rod('steel2', r + 0.03, 0.05, xx, 0.025, zz, 'y', 32)
      b.box('c4', 0.2, 0.14, 0.02, xx, h * 0.64, zz + r - 0.004)
      b.box('warnA', 0.16, 0.03, 0.026, xx, h * 0.67, zz + r)
    }
  } else if (o.kind === 'table') {
    b.box('wood2', w, 0.05, d, x, h - 0.025, z, 0, 0.018)
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.put('wood', new T.CylinderGeometry(0.024, 0.016, h - 0.04, 10).translate(x + i * (w / 2 - 0.07), (h - 0.04) / 2, z + j * (d / 2 - 0.07)))
    b.box('wood', w * 0.86, 0.02, d * 0.8, x, h * 0.34, z)
    if (R() > 0.4) { b.box('c1', 0.2, 0.03, 0.14, x - w * 0.2, h * 0.34 + 0.025, z, 0.2); b.box('c0', 0.18, 0.03, 0.13, x - w * 0.19, h * 0.34 + 0.055, z, -0.1) }
  } else if (o.kind === 'belt') {
    b.box('steel2', w, h * 0.5, d * 0.7, x, h * 0.3, z)
    b.box('tar', w, h * 0.3, d, x, h * 0.84, z, 0, 0.03)
    for (const e of [-1, 1]) b.box('crane', w, h * 0.3, 0.03, x, h * 0.9, z + e * (d / 2))
  } else if (o.kind === 'sofa') {
    b.box('sofaA', w, h * 0.5, d, x, h * 0.28, z, 0, 0.05)
    b.box('sofaA', w - 0.04, h * 0.72, d * 0.26, x, h * 0.64, z - d * 0.36, 0, 0.05)
    for (const e of [-1, 1]) b.box('sofaA', 0.17, h * 0.78, d + 0.03, x + e * (w / 2 - 0.08), h * 0.39, z, 0, 0.05)
    const n = Math.max(2, Math.round((w - 0.32) / 0.75))
    for (let i = 0; i < n; i++) b.box('sofaB', (w - 0.34) / n - 0.02, 0.12, d * 0.66, x - (w - 0.34) / 2 + ((i + 0.5) * (w - 0.34)) / n, h * 0.58, z + d * 0.12, 0, 0.04)
    b.put('c2', new RoundedBoxGeometry(0.3, 0.3, 0.09, 2, 0.04).rotateX(-0.35).rotateY(0.3).translate(x - w * 0.3, h * 0.92, z - d * 0.08))
  } else if (o.kind === 'kitchen') {
    b.box('unitW', w, h - 0.05, d - 0.03, x, (h - 0.05) / 2, z)
    b.box('wood2', w + 0.03, 0.05, d + 0.03, x, h - 0.025, z, 0, 0.01)
    const n = Math.round(w / 0.62)
    for (let i = 0; i < n; i++) { const xx = x - w / 2 + ((i + 0.5) * w) / n; b.box('unitD', w / n - 0.03, h * 0.66, 0.02, xx, h * 0.45, z + d / 2 - 0.004); b.box('rail', 0.2, 0.016, 0.03, xx, h * 0.72, z + d / 2 + 0.014) }
    b.box('rubC', w, 0.08, d * 0.8, x, 0.04, z - 0.01)
  } else if (o.kind === 'car') {
    const long = w > d, L = long ? w : d, S = long ? d : w, c = ['auto0', 'auto1', 'auto2', 'auto3'][Math.floor(R() * 4)]
    // Side view drawn as an outline, then given the width of the car
    const side = (m: string, pts: [number, number][], wide: number, bevel: number) => {
      const p = new T.Shape()
      pts.forEach(([a, y], k) => (k ? p.lineTo(a * L, y * h) : p.moveTo(a * L, y * h)))
      const g = new T.ExtrudeGeometry(p, { depth: wide * S - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(wide * S) / 2 + bevel)
      b.put(m, (long ? g : g.rotateY(-PI / 2)).translate(x, 0, z))
    }
    side(c, [[-0.47, 0.22], [0.47, 0.22], [0.48, 0.5], [0.44, 0.62], [0.28, 0.63], [-0.18, 0.62], [-0.4, 0.55], [-0.48, 0.46]], 0.98, 0.03)
    side('window', [[-0.2, 0.6], [0.4, 0.6], [0.33, 0.88], [0.24, 0.95], [0, 0.95], [-0.08, 0.9]], 0.86, 0.03)
    side(c, [[-0.08, 0.93], [0.02, 0.985], [0.25, 0.985], [0.33, 0.93]], 0.8, 0.02)
    side('stripeB', [[-0.47, 0.18], [0.47, 0.18], [0.47, 0.26], [-0.47, 0.26]], 1, 0.01)
    for (const i of [-1, 1]) for (const j of [-1, 1]) { b.rod('rubC', h * 0.21, 0.09, x + (long ? i * L * 0.31 : j * S * 0.46), h * 0.21, z + (long ? j * S * 0.46 : i * L * 0.31), long ? 'z' : 'x', 22); b.rod('rail', h * 0.12, 0.1, x + (long ? i * L * 0.31 : j * S * 0.46), h * 0.21, z + (long ? j * S * 0.46 : i * L * 0.31), long ? 'z' : 'x', 16) }
    for (const j of [-1, 1]) { if (long) { b.box('lit', 0.02, 0.06, 0.12, x - L / 2 - 0.004, h * 0.46, z + j * S * 0.33); b.box('warnA', 0.02, 0.05, 0.12, x + L / 2 + 0.004, h * 0.46, z + j * S * 0.33) } }
  } else if (o.kind === 'bench') {
    for (let i = 0; i < 4; i++) b.box('wood', w, 0.03, d / 5, x, h * 0.62, z - d / 2 + ((i + 0.5) * d) / 4)
    for (let i = 0; i < 2; i++) b.box('wood', w, d / 5, 0.03, x, h * 0.86 + i * 0.1, z - d / 2 + 0.02)
    for (const e of [-1, 1]) b.box('steel2', 0.04, h, d * 0.9, x + e * w * 0.4, h * 0.32, z, 0, 0.01)
  } else if (o.kind === 'tree') {
    b.rod('slab2', w * 0.52, 0.05, x, 0.025, z, 'y', 24)
    growTree(b, R, x, z, h, 0.5)
  } else return false
  void low
  return true
}

/** Something a robot can pick up. Its origin is the middle of its base. The modelled one takes over from the drawn one when it is here. */
export function item(i: Item, mat: Mat, ready?: () => void): T.Group {
  const g = drawnItem(i, mat), s = i.size * U, name = i.look === 'part' ? 'part' : i.look === 'cup' ? 'mug' : i.look === 'medicine' ? 'medkit' : i.look === 'toy' ? (i.name === 'car' ? 'toycar' : i.name === 'ball' ? '' : 'toyblock') : 'parcel'
  if (ready && name) {
    const [w, h, d] = { part: [1, 0.98, 1], mug: [1.02, 1, 0.8], medkit: [1, 0.96, 0.8], toycar: [0.76, 0.68, 1.02], parcel: [1, 0.8, 1], toyblock: [0.9, 0.9, 0.9] }[name]!
    void furnish([{ name, x: 0, y: 0, z: 0, w: w * s, h: h * s, d: d * s, turn: 0, tint: FLOOR[i.colour] }], (x) => mat('#ffffff', 0.6, x)).then((l) => { if (!l) return; for (const o of [...g.children]) { o.removeFromParent(); (o as T.Mesh).geometry.dispose() } g.add(...l); ready() })
  }
  return g
}
function drawnItem(i: Item, mat: Mat): T.Group {
  const g = new T.Group(), s = i.size * U, c = mat(FLOOR[i.colour], 0.5)
  const put = (m: T.Material, ...l: T.BufferGeometry[]) => { const o = new T.Mesh(l.length > 1 ? mergeGeometries(l.map(flat)) : l[0], m); o.castShadow = true; g.add(o) }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z)
  const dark = mat('#1b222e'), pale = mat('#f3f5f8')
  if (i.look === 'part') {
    // A gearbox casing: solid, square and easy to grip
    put(c, box(s, s * 0.96, s, 0, s / 2, 0, 0.03))
    put(pale, new T.CylinderGeometry(s * 0.3, s * 0.3, s * 0.06, 24).translate(0, s * 0.97, 0), ...[0, 1, 2, 3].map((k) => new T.CylinderGeometry(s * 0.05, s * 0.05, s * 0.05, 8).translate((k % 2 ? 1 : -1) * s * 0.37, s * 0.965, (k < 2 ? 1 : -1) * s * 0.37)))
    put(dark, new T.CylinderGeometry(s * 0.12, s * 0.12, s * 0.09, 6).translate(0, s * 0.98, 0), box(s * 1.01, s * 0.1, s * 1.01, 0, s * 0.3, 0, 0.004))
  } else if (i.look === 'cup') {
    put(c, new T.CylinderGeometry(s * 0.42, s * 0.34, s, 28).translate(0, s / 2, 0), new T.TorusGeometry(s * 0.26, s * 0.07, 8, 20).translate(s * 0.46, s * 0.52, 0))
    put(mat('#5a3a24'), new T.CylinderGeometry(s * 0.36, s * 0.36, 0.006, 24).translate(0, s * 1.0, 0))
  } else if (i.look === 'medicine') {
    put(c, box(s, s * 0.9, s * 0.8, 0, s * 0.45, 0, 0.03))
    put(pale, box(s * 1.01, s * 0.34, s * 0.81, 0, s * 0.45, 0, 0.006), box(s * 0.5, s * 0.1, s * 0.16, 0, s * 0.95, 0, 0.01))
    put(mat('#2c3037'), box(s * 0.26, s * 0.08, 0.008, 0, s * 0.45, s * 0.41, 0.001), box(s * 0.08, s * 0.26, 0.008, 0, s * 0.45, s * 0.41, 0.001))
  } else if (i.look === 'toy') {
    if (i.name === 'ball') { put(c, new T.SphereGeometry(s / 2, 24, 18).translate(0, s / 2, 0)); put(pale, new T.TorusGeometry(s / 2, s * 0.035, 8, 32).rotateX(PI / 2).translate(0, s / 2, 0)) } else if (i.name === 'car') {
      put(c, box(s * 0.7, s * 0.3, s, 0, s * 0.3, 0, 0.03)); put(pale, box(s * 0.56, s * 0.26, s * 0.5, 0, s * 0.56, s * 0.04, 0.03))
      put(dark, ...[-1, 1].flatMap((a) => [-1, 1].map((b) => new T.CylinderGeometry(s * 0.16, s * 0.16, s * 0.14, 16).rotateZ(PI / 2).translate(a * s * 0.34, s * 0.16, b * s * 0.3))))
    } else { put(c, box(s * 0.9, s * 0.9, s * 0.9, 0, s * 0.45, 0, 0.03)); put(pale, box(s * 0.5, s * 0.5, s * 0.92, 0, s * 0.45, 0, 0.01)) }
  } else {
    put(mat('#b08a62', 0.85), box(s, s * 0.8, s, 0, s * 0.4, 0, 0.012))
    put(c, box(s * 0.2, s * 0.81, s * 1.01, 0, s * 0.4, 0, 0.004))
  }
  return g
}

const tree = ({ b, R }: Set, x: number, z: number, k: number) => growTree(b, R, x, z, 1.75 * k, 0.6 * k)
export function placeSurround(s: Set) {
  const { site, b, W, H, R, low, add, life } = s, back = -H / 2
  if (site.kind === 'wind') {
    // Rolling hills with the rest of the wind farm turning on them, and a small substation
    for (const [x, z, sx, sy, m] of [[-6, back - 9, 1.5, 0.17, 'leaf'], [5, back - 11, 1.7, 0.22, 'hedge2'], [0, back - 15, 2.6, 0.3, 'far']] as const) b.put(m, new T.SphereGeometry(7, 28, 12).scale(sx, sy, 0.5).translate(x, -0.45, z))
    for (const [x, z, k, sp] of [[-5.2, back - 7, 1.1, 0.8], [-1.6, back - 9, 0.95, 1], [2.4, back - 8, 1.05, 0.9], [6, back - 10.5, 0.9, 1.15]]) {
      b.put('white', new T.CylinderGeometry(0.035 * k, 0.085 * k, 4 * k, 12).translate(x, 2.1 * k, z))
      b.box('white', 0.14 * k, 0.14 * k, 0.34 * k, x, 4.12 * k, z, 0, 0.04)
      const g = new T.Group(), m = lam('#f7f9fb')
      for (let i = 0; i < 3; i++) { const f = new T.Mesh(new T.ConeGeometry(0.075 * k, 1.75 * k, 4).scale(1, 1, 0.25).translate(0, 0.86 * k, 0), m); f.rotation.z = (i * PI * 2) / 3; g.add(f) }
      g.position.set(x, 4.12 * k, z + 0.2 * k)
      add(g)
      life((t) => void (g.rotation.z = -t * sp + x))
    }
    b.box('unit', 1.1, 0.7, 0.7, W / 2 + 0.9, 0.35, back - 0.3, 0, 0.02)
    b.box('roof', 1.2, 0.06, 0.8, W / 2 + 0.9, 0.72, back - 0.3)
    b.box('stripeY', 0.26, 0.26, 0.02, W / 2 + 0.9, 0.42, back + 0.06)
    for (let i = 0; i <= 10; i++) b.box('wood', 0.05, 0.4, 0.05, -W / 2 - 0.5 + (i * (W + 1)) / 10, 0.2, back - 0.5)
    for (const y of [0.17, 0.32]) b.box('wood', W + 1, 0.04, 0.025, 0, y, back - 0.5)
    for (const [x, z, k] of [[-W / 2 - 1.4, back - 0.9, 1.1], [-W / 2 - 2.6, back - 2, 1.5], [W / 2 + 2.6, back - 1.8, 1.3], [-0.6, back - 2.6, 1.2]]) tree(s, x, z, k)
    // Wind sock
    b.box('white', 0.03, 1.3, 0.03, -W / 2 - 0.4, 0.65, H * 0.2)
    const sock = new T.Mesh(new T.CylinderGeometry(0.09, 0.05, 0.5, 12, 3, true).rotateZ(PI / 2).translate(0.25, 0, 0), new T.MeshLambertMaterial({ color: '#c4402f', side: T.DoubleSide }))
    sock.position.set(-W / 2 - 0.4, 1.26, H * 0.2)
    add(sock)
    life((t) => void sock.rotation.set(0, Math.sin(t * 0.7) * 0.4, -0.2 + Math.sin(t * 3) * 0.08))
  }
  if (site.kind === 'plant') {
    for (const [y, r, m] of [[0.95, 0.1, 'pipeA'], [0.7, 0.06, 'pipeB'], [0.5, 0.05, 'pipeC']] as const) { b.rod(m, r, W, 0, y, back + 0.14, 'x', 20); for (let i = 0; i <= 5; i++) b.rod('steel2', r * 1.22, 0.05, -W / 2 + (i * W) / 5, y, back + 0.14, 'x', 20) }
    for (let i = 0; i < 4; i++) { const x = -W / 2 + ((i + 0.5) * W) / 4; b.rod('c4', 0.11, 0.05, x, 0.72, back + 0.27, 'z', 24); b.rod(i === 2 ? 'warnA' : 'c1', 0.085, 0.056, x, 0.72, back + 0.273, 'z', 24); b.box('stripeB', 0.012, 0.08, 0.06, x + 0.012, 0.74, back + 0.276) }
    for (let i = 0; i < 3; i++) b.box('cool', W / 3 - 0.8, 0.05, 0.04, -W / 2 + ((i + 0.5) * W) / 3, 1.12, back + 0.03)
    for (const e of [-1, 1]) { b.rod('pipeB', 0.06, H, e * (W / 2 - 0.08), 0.42, 0, 'z', 16); for (let i = 0; i < 4; i++) b.rod('steel2', 0.078, 0.05, e * (W / 2 - 0.08), 0.42, -H / 2 + ((i + 0.5) * H) / 4, 'z', 16) }
    const [g, f] = smoke(W * 0.34, 0.9, back + 0.3, low ? 3 : 6, '#eef3fb')
    add(g)
    life(f)
    const [m, k] = motes(W, H, '#ffe9c8', 40)
    add(m)
    life(k)
  }
  if (site.kind === 'factory') {
    // Parts ride a conveyor along the back wall behind a glass guard
    b.box('steel2', W, 0.3, 0.34, 0, 0.17, back + 0.24)
    b.box('tar', W, 0.06, 0.36, 0, 0.35, back + 0.24, 0, 0.02)
    b.box('crane', W, 0.07, 0.03, 0, 0.36, back + 0.43)
    for (let i = 0; i < 7; i++) b.box('steel2', 0.035, 0.95, 0.035, -W / 2 + ((i + 0.5) * W) / 7, 0.47, back + 0.5)
    b.box('pane2', W, 0.55, 0.012, 0, 0.66, back + 0.5)
    b.box('steel2', W, 0.03, 0.04, 0, 0.95, back + 0.5)
    for (let i = 0; i < 4; i++) b.box('cool', W / 4 - 0.7, 0.07, 0.03, -W / 2 + ((i + 0.5) * W) / 4, 1.55, back + 0.02)
    b.box('c1', W, 0.05, 0.02, 0, 1.3, back + 0.012)
    const n = 8, mesh = new T.InstancedMesh(new RoundedBoxGeometry(0.22, 0.2, 0.22, 2, 0.03), lam('#ffffff'), n), o = new T.Object3D(), c = new T.Color()
    for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(['#dfe0de', '#fcbf1a', '#4d6f82', '#8d959b'][i % 4]))
    mesh.frustumCulled = false
    add(mesh)
    life((t) => { for (let i = 0; i < n; i++) { o.position.set(((t * 0.26 + (i * W) / n) % W) - W / 2, 0.48, back + 0.24); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) } mesh.instanceMatrix.needsUpdate = true })
    if (b.real) void furnish(Array.from({ length: n }, (_, i) => ({ name: 'part', x: 0, y: 0.38, z: back + 0.24, w: 0.21, h: 0.2, d: 0.21, turn: 0, tint: ['#dfe0de', '#fcbf1a', '#4d6f82', '#8d959b'][i % 4] })), (x) => (low ? lam('#ffffff', x) : new T.MeshStandardMaterial(x))).then((l) => {
      if (!l) return
      const q = l[0] as T.InstancedMesh, m = new T.Matrix4()
      mesh.visible = false; q.frustumCulled = false
      add(q)
      life((t) => { for (let i = 0; i < n; i++) { q.getMatrixAt(i, m); m.elements[12] = ((t * 0.26 + (i * W) / n) % W) - W / 2; q.setMatrixAt(i, m) } q.instanceMatrix.needsUpdate = true })
    })
    for (const e of [-1, 1]) {
      const [m, f] = monitor(0.5, 0.28, e < 0 ? '#cfeefa' : '#fcbf1a')
      m.position.set(e * W * 0.36, 1.18, back + 0.05)
      add(m)
      life(f)
    }
  }
  if (site.kind === 'home') {
    b.box('white', W, 0.12, 0.03, 0, 0.06, back + 0.015)
    for (const e of [-1, 1]) b.box('white', 0.03, 0.12, H, e * (W / 2 - 0.015), 0.06, 0)
    const wx = -W * 0.24
    b.prop('windowset', wx, 0, back + 0.14, 2.1, 1.3, 0.26, 0, '#ffffff')
    { const q = b.aside
    q.box('sky', 1.3, 0.72, 0.02, wx, 0.86, back + 0.012)
    for (const [w, h, x, y] of [[1.42, 0.05, 0, 0.37], [1.42, 0.05, 0, -0.37], [0.05, 0.78, -0.68, 0], [0.05, 0.78, 0.68, 0], [0.03, 0.72, 0, 0]]) q.box('white', w, h, 0.05, wx + x, 0.86 + y, back + 0.025)
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) q.box(i % 2 ? 'curtA' : 'curtB', 0.075, 0.95, 0.05, wx + e * (0.76 + i * 0.07), 0.82, back + 0.05)
    }
    // Shelf, books and pictures
    const sx = W * 0.26
    b.prop('shelf', sx, 0, back + 0.17, 1.0, 1.2, 0.32)
    for (const [dx, y] of [[-0.3, 0.92], [0.03, 0.64], [0.33, 0.92], [-0.32, 0.36]]) b.prop('books', sx + dx, y, back + 0.17, 0.26, 0.17, 0.13)
    b.prop('vase', sx + 0.33, 0.64, back + 0.17, 0.09, 0.19, 0.09); b.prop('sprig', sx - 0.32, 0.64, back + 0.18, 0.16, 0.2, 0.16)
    b.prop('frame1', sx - 1.05, 0.88, back + 0.02, 0.5, 0.34, 0.03); b.prop('frame2', wx - 1.45, 0.72, back + 0.02, 0.34, 0.46, 0.03)
    b.prop('palm', wx - 1.45, 0, back + 0.35, 0.42, 0.95, 0.42)
    { const q = b.aside
    q.box('wood2', 1.2, 0.035, 0.2, sx, 0.72, back + 0.11)
    q.box('wood2', 1.2, 0.035, 0.2, sx, 1.06, back + 0.11)
    for (let k = 0; k < 2; k++) { let x = sx - 0.55; while (x < sx + 0.4) { const w = 0.03 + R() * 0.045, h = 0.16 + R() * 0.1; if (R() > 0.2) q.box(['c0', 'c1', 'c2', 'c3', 'c4'][Math.floor(R() * 5)], w - 0.004, h, 0.13, x + w / 2, 0.74 + k * 0.34 + h / 2, back + 0.1); x += w } }
    }
    const lamp = glow('#ffd9a0', 1.6, 0.5)
    lamp.position.set(W / 2 - 0.35, 1.12, back + 0.35)
    add(lamp)
    b.rod('steel2', 0.014, 1.05, W / 2 - 0.35, 0.52, back + 0.35)
    b.rod('steel2', 0.12, 0.02, W / 2 - 0.35, 0.012, back + 0.35, 'y', 24)
    b.put('lit', new T.CylinderGeometry(0.1, 0.17, 0.2, 24, 1, true).translate(W / 2 - 0.35, 1.12, back + 0.35))
  }
  if (site.kind === 'street') {
    // A terrace of town houses, each with its own door
    const n = Math.max(4, Math.round((W + 2.4) / 1.5)), w = (W + 2.4) / n, z = back - 0.95, q = b.aside
    for (let i = 0; i < n; i++) {
      const x = -W / 2 - 1.2 + (i + 0.5) * w, h = 2.05 + (i % 3) * 0.14
      q.box(['brickA', 'render', 'brickB', 'c4'][i % 4], w - 0.02, h, 1.2, x, h / 2, z)
      q.box('roof', w, 0.08, 1.3, x, h + 0.03, z)
      q.box('brickB', 0.24, 0.32, 0.3, x + w * 0.36, h + 0.2, z)
      q.box('white', 0.4, 0.8, 0.03, x - w * 0.24, 0.4, z + 0.61)
      q.box(['c1', 'c0', 'c2', 'c3'][i % 4], 0.32, 0.68, 0.045, x - w * 0.24, 0.35, z + 0.61)
      q.put('white', new T.CylinderGeometry(0.2, 0.2, 0.03, 20, 1, false, -PI / 2, PI).rotateX(PI / 2).translate(x - w * 0.24, 0.8, z + 0.61))
      q.box('rail', 0.03, 0.03, 0.06, x - w * 0.24 + 0.1, 0.36, z + 0.635)
      for (const [dx, y] of [[0.2, 0.56], [-0.24, 1.4], [0.2, 1.4]]) { q.box('white', 0.36, 0.52, 0.03, x + dx * w, y, z + 0.605); q.box(R() > 0.6 ? 'lit2' : 'window', 0.3, 0.46, 0.04, x + dx * w, y, z + 0.607); q.box('white', 0.3, 0.02, 0.05, x + dx * w, y, z + 0.61); q.box('white', 0.42, 0.035, 0.09, x + dx * w, y - 0.28, z + 0.63) }
    }
    // The modelled houses are as tall as houses are beside the people who walk past them
    const m = Math.max(3, Math.round((W + 5) / 2.7)), mw = (W + 5) / m
    for (let i = 0; i < m; i++) { const one = i % 2 === 0; b.prop(one ? 'terrace1' : 'terrace2', -W / 2 - 2.5 + (i + 0.5) * mw, 0, z + 0.6 - 1.9, mw + 0.005, 5.5 + (i % 3) * 0.12, 3.8, 0, one ? ['#ffffff', '#d8c9c0', '#f3e0cf'][(i >> 1) % 3] : ['#ffffff', '#cfd9da', '#ead9b8', '#d9b9a5'][(i >> 1) % 4]) }
    b.box('slab2', W + 5, 0.05, 0.34, 0, 0.0, back - 0.17)
    for (const x of [-W / 2 - 0.35, W / 2 + 0.35]) {
      b.rod('steel2', 0.025, 2, x, 1, H * 0.1)
      b.put('lit', new T.CylinderGeometry(0.09, 0.055, 0.17, 6).translate(x, 2.05, H * 0.1))
      b.put('steel2', new T.ConeGeometry(0.12, 0.09, 6).translate(x, 2.18, H * 0.1))
    }
    tree(s, W / 2 + 1.1, back + 0.6, 1.15)
    tree(s, -W / 2 - 1, back + 1.2, 1.05)
  }
}
