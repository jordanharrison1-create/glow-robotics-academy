import * as T from 'three'
import { familyOf, type Family } from './families.ts'

// Every badge and rank as an object. A badge is a frame (its outline says which family it belongs to, its metal says the
// grade) with a small sculpted thing standing in it. Pictures of them are made by scripts/pictures/badges, and the same
// objects are built live when a student picks one up, so what they hold is what they saw.

export type Grade = 1 | 2 | 3
type V = [number, number]
type Kit = ReturnType<typeof kit>

function kit(grade: Grade) {
  const st = (color: string, metalness: number, roughness: number, more: T.MeshPhysicalMaterialParameters = {}) => new T.MeshPhysicalMaterial({ color, metalness, roughness, ...more })
  const lamp = (color: string, k: number) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 })
  const steel = st('#c9ced3', 1, 0.24), gold = st('#ffb52e', 1, 0.23), black = st('#343a42', 0.95, 0.24, { clearcoat: 1, clearcoatRoughness: 0.12 })
  return {
    steel, gold, black, dark: st('#2a2f36', 0.8, 0.42), rubber: st('#1a1c1f', 0, 0.78), white: st('#eef0f1', 0.05, 0.3, { clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    yellow: st('#ffb800', 0.05, 0.3, { clearcoat: 0.9, clearcoatRoughness: 0.12 }), red: st('#c8281e', 0.05, 0.3, { clearcoat: 0.9, clearcoatRoughness: 0.12 }), blue: st('#1f6fb0', 0.05, 0.3, { clearcoat: 0.9, clearcoatRoughness: 0.12 }), green: st('#1c8a63', 0.05, 0.3, { clearcoat: 0.9 }),
    glow: lamp('#ffc21a', 0.3), ice: lamp('#38b4e8', 0.5), hot: lamp('#ff4a12', 0.5), glass: st('#bfe6f5', 0.1, 0.05, { transparent: true, opacity: 0.38, clearcoat: 1, depthWrite: false }),
    frame: [steel, gold, black][grade - 1], trim: [black, black, gold][grade - 1], metal: grade === 1 ? steel : gold,
  }
}

// ---------- shapes ----------
const at = (o: T.Mesh, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o }
const ring = (n: number, r: number, turn = 0): V[] => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r] })
const shapeOf = (p: V[]) => new T.Shape(p.map(([x, y]) => new T.Vector2(x, y)))
/** A flat outline given thickness and a cut edge. z is where its back sits. */
function cut(p: V[] | T.Shape, depth: number, m: T.Material, z = 0, bevel = 0.025, holes: V[][] = []) {
  const s = p instanceof T.Shape ? p : shapeOf(p)
  if (holes.length && !(p instanceof T.Shape) && T.ShapeUtils.area(p.map(([x, y]) => new T.Vector2(x, y))) < 0) return cut([...p].reverse(), depth, m, z, bevel, holes)
  for (const q of holes) { const h = T.ShapeUtils.area(q.map(([x, y]) => new T.Vector2(x, y))) > 0 ? [...q].reverse() : q; s.holes.push(new T.Path(h.map(([x, y]) => new T.Vector2(x, y)))) }
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 20 })
  return at(new T.Mesh(g, m), 0, 0, z + bevel)
}
/** A round bar standing on its own axis: along y, or facing you with face = true. */
const rod = (r0: number, r1: number, h: number, m: T.Material, face = false, n = 40) => { const g = new T.CylinderGeometry(r0, r1, h, n); if (face) g.rotateX(Math.PI / 2); return new T.Mesh(g, m) }
const hoop = (r: number, t: number, m: T.Material, arc = Math.PI * 2, n = 56) => new T.Mesh(new T.TorusGeometry(r, t, 14, n, arc), m)
const ball = (r: number, m: T.Material) => new T.Mesh(new T.SphereGeometry(r, 32, 22), m)
const block = (w: number, h: number, d: number, m: T.Material, b = 0.02) => cut([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, m, 0, Math.min(b, w / 3, h / 3, d / 3))
const pipe = (p: [number, number, number][], r: number, m: T.Material, closed = false, n = 90) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p.map((q) => new T.Vector3(...q)), closed), n, r, 12, closed), m)
const lathe = (p: V[], m: T.Material) => new T.Mesh(new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), 48), m)
const curve = (f: (s: T.Shape) => void) => { const s = new T.Shape(); f(s); return s }
const teeth = (n: number, r: number, h: number): V[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = Math.PI / n; return [[a - k * 0.62, r], [a - k * 0.38, r + h], [a + k * 0.38, r + h], [a + k * 0.62, r]].map(([q, d]) => [Math.cos(q) * d, Math.sin(q) * d] as V) }).flat()
const star = (n: number, r: number, inner: number): V[] => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + (i / n) * Math.PI, d = i % 2 ? r * inner : r; return [Math.cos(a) * d, Math.sin(a) * d] })
/** A star cut like a stone: every point rises to a ridge. */
function gem(n: number, r: number, inner: number, h: number, m: T.Material) {
  const p = star(n, r, inner), v: number[] = []
  p.forEach((q, i) => { const w = p[(i + 1) % p.length]; v.push(...q, 0, ...w, 0, 0, 0, h) })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.computeVertexNormals()
  return new T.Mesh(g, m)
}
const arrow = (m: T.Material, len: number, z = 0) => cut([[-0.09, 0], [0.09, 0], [0.09, len - 0.26], [0.23, len - 0.26], [0, len], [-0.23, len - 0.26], [-0.09, len - 0.26]], 0.16, m, z)
const flagOf = (k: Kit, tilt: number) => {
  const g = new T.Group(), w = 0.13
  g.add(at(rod(0.03, 0.03, 1.36, k.steel), 0, 0, 0.12), at(ball(0.05, k.gold), 0, 0.7, 0.12))
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.add(at(block(w, w, 0.05, (i + j) % 2 ? k.rubber : k.white, 0.004), 0.1 + i * w, 0.58 - j * w, 0.1 + Math.sin(i * 1.4) * 0.03))
  g.rotation.z = tilt
  return g
}

/** The thing that stands in each badge. All fit a circle of radius 0.72 and rise from z = 0. */
export const SUBJECTS: Record<string, (k: Kit) => T.Object3D[]> = {
  // The course
  'first-run': (k) => [at(rod(0.6, 0.66, 0.16, k.dark, true), 0, 0, 0.08), at(hoop(0.56, 0.05, k.metal), 0, 0, 0.17), at(rod(0.43, 0.47, 0.24, k.yellow, true), 0, 0, 0.26), cut([[-0.13, -0.21], [0.23, 0], [-0.13, 0.21]], 0.07, k.black, 0.36, 0.015)],
  engineer: (k) => {
    const w = cut(curve((s) => { s.moveTo(-0.1, -0.5); s.lineTo(-0.1, 0.2); s.absarc(0, 0.45, 0.27, Math.PI * 1.32, Math.PI * 0.68, true); s.lineTo(-0.1, 0.42); s.lineTo(0.1, 0.42); s.lineTo(0.1, 0.66); s.absarc(0, 0.45, 0.27, Math.PI * 0.32, -Math.PI * 0.32, true); s.lineTo(0.1, -0.5); s.absarc(0, -0.5, 0.1, 0, Math.PI, true) }), 0.13, k.steel, 0.22)
    w.rotation.z = -0.72
    w.position.x = -0.04
    return [cut(ring(6, 0.5), 0.2, k.metal, 0, 0.04, [ring(30, 0.27)]), at(hoop(0.27, 0.025, k.dark), 0, 0, 0.17), w]
  },
  'on-the-mark': (k) => {
    const o: T.Object3D[] = [cut(ring(8, 0.24, Math.PI / 8), 0.2, k.white, 0.2, 0.05), at(rod(0.1, 0.1, 0.05, k.glow, true), 0, 0, 0.41)]
    for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const b = block(0.11, 0.56, 0.09, k.dark); b.position.set(x * 0.24, y * 0.24, 0.24); b.rotation.z = -x * y * Math.PI / 4
      const p = block(0.46, 0.06, 0.02, k.white, 0.005); p.position.set(x * 0.44, y * 0.44, 0.4); p.rotation.z = x * 0.6 + y * 0.3
      o.push(b, at(hoop(0.26, 0.032, x * y > 0 ? k.yellow : k.metal), x * 0.44, y * 0.44, 0.34), at(rod(0.07, 0.08, 0.2, k.black, true), x * 0.44, y * 0.44, 0.32), p)
    }
    return o
  },
  loop: (k) => {
    const o: T.Object3D[] = [], n = 26, len = 0.62, r = 0.3, all = len * 2 + Math.PI * 2 * r
    for (let i = 0; i < n; i++) {
      let d = (i / n) * all, x: number, y: number, a: number
      if (d < len) { x = d - len / 2; y = r; a = 0 } else if ((d -= len) < Math.PI * r) { a = -d / r; x = len / 2 - Math.sin(a) * r; y = Math.cos(a) * r } else if ((d -= Math.PI * r) < len) { x = len / 2 - d; y = -r; a = Math.PI } else { d -= len; a = Math.PI - d / r; x = -len / 2 - Math.sin(a) * r; y = Math.cos(a) * r }
      const b = block(0.1, 0.12, 0.4, i % 2 ? k.metal : k.dark); b.position.set(x, y, 0.06); b.rotation.z = a; o.push(b)
    }
    for (const x of [-len / 2, len / 2]) o.push(at(rod(0.22, 0.22, 0.3, k.metal, true), x, 0, 0.22), at(rod(0.13, 0.13, 0.36, k.yellow, true), x, 0, 0.22), at(rod(0.05, 0.05, 0.4, k.black, true, 6), x, 0, 0.22))
    return o
  },
  planner: (k) => {
    const pin = cut(curve((s) => { s.moveTo(0, -0.42); s.quadraticCurveTo(-0.36, 0, -0.33, 0.3); s.absarc(0, 0.3, 0.33, Math.PI, 0, true); s.quadraticCurveTo(0.36, 0, 0, -0.42) }), 0.26, k.red, 0.12, 0.08)
    const o: T.Object3D[] = [pin, at(rod(0.15, 0.15, 0.08, k.white, true), 0, 0.3, 0.4), at(hoop(0.15, 0.025, k.metal), 0, 0.3, 0.43)]
    for (let i = 0; i < 9; i++) { const a = -2.75 + i * 0.29; o.push(at(rod(0.045, 0.045, 0.06, i > 6 ? k.glow : k.metal, true), Math.cos(a) * 0.6, -0.2 + Math.sin(a) * 0.36, 0.04)) }
    return o
  },
  sensor: (k) => {
    const o: T.Object3D[] = [at(block(1.24, 0.6, 0.12, k.blue), 0, 0, 0)]
    for (const x of [-0.31, 0.31]) { o.push(at(rod(0.25, 0.25, 0.36, k.steel, true), x, 0, 0.28), at(hoop(0.23, 0.035, k.metal), x, 0, 0.46), at(rod(0.19, 0.19, 0.02, k.rubber, true), x, 0, 0.462), at(rod(0.07, 0.07, 0.03, k.ice, true), x, 0, 0.475)); for (const r of [0.11, 0.155]) o.push(at(hoop(r, 0.008, k.steel), x, 0, 0.474)) }
    for (const x of [-0.18, -0.06, 0.06, 0.18]) o.push(at(rod(0.018, 0.018, 0.2, k.gold), x, -0.38, 0.06))
    for (const x of [-0.56, 0.56]) for (const y of [-0.24, 0.24]) o.push(at(rod(0.035, 0.035, 0.03, k.gold, true), x, y, 0.13))
    return o
  },
  decider: (k) => {
    const l = arrow(k.yellow, 0.72, 0.1), r = arrow(k.metal, 0.72, 0.1), stem = block(0.2, 0.56, 0.16, k.white); stem.position.set(0, -0.36, 0.1)
    l.rotation.z = 0.78; r.rotation.z = -0.78; l.position.set(0, -0.06, l.position.z); r.position.set(0, -0.06, r.position.z)
    const d = cut(ring(4, 0.21), 0.28, k.black, 0.08, 0.03); d.position.y = -0.06
    return [stem, l, r, d, at(ball(0.07, k.glow), 0, -0.06, 0.36)]
  },
  detective: (k) => {
    const h = rod(0.075, 0.09, 0.5, k.rubber), c = rod(0.06, 0.06, 0.16, k.metal), a = -Math.PI / 4
    at(h, 0.42, -0.42, 0.2, 0, 0, Math.PI / 4); at(c, 0.21, -0.21, 0.2, 0, 0, Math.PI / 4)
    const bug = ball(0.13, k.red); bug.scale.set(1, 1.35, 0.7); at(bug, -0.1, 0.1, 0.1)
    const o: T.Object3D[] = [h, c, at(hoop(0.4, 0.06, k.metal), -0.1, 0.1, 0.22), at(rod(0.38, 0.38, 0.04, k.glass, true), -0.1, 0.1, 0.26), bug, at(ball(0.075, k.black), -0.1, 0.3, 0.1)]
    void a
    for (const x of [-1, 1]) for (const y of [-0.12, 0, 0.12]) o.push(at(rod(0.014, 0.014, 0.18, k.black), -0.1 + x * 0.18, 0.1 + y, 0.08, 0, 0, Math.PI / 2 + x * y * 3))
    return o
  },
  python: (k) => [cut([[-0.62, -0.4], [0.62, -0.4], [0.62, 0.44], [-0.62, 0.44]], 0.16, k.metal, 0, 0.04), at(block(1.1, 0.7, 0.05, k.rubber), 0, 0.02, 0.13), at(block(1.1, 0.12, 0.06, k.dark), 0, 0.31, 0.14), ...[k.hot, k.glow, k.ice].map((m, i) => at(ball(0.032, m), -0.47 + i * 0.1, 0.31, 0.2)), at(block(0.07, 0.24, 0.06, k.glow), -0.34, 0.09, 0.18, 0, 0, 0.8), at(block(0.07, 0.24, 0.06, k.glow), -0.34, -0.055, 0.18, 0, 0, -0.8), at(block(0.34, 0.07, 0.06, k.glow), 0.06, -0.12, 0.18), at(block(0.5, 0.05, 0.05, k.dark), 0.24, 0.12, 0.17), at(block(0.5, 0.1, 0.12, k.dark), 0, -0.46, 0)],
  autonomy: (k) => {
    const o: T.Object3D[] = [at(block(0.86, 0.86, 0.18, k.black, 0.04), 0, 0, 0.08), at(block(0.5, 0.5, 0.07, k.metal, 0.03), 0, 0, 0.25), at(block(0.28, 0.28, 0.06, k.glow, 0.02), 0, 0, 0.31), at(rod(0.04, 0.04, 0.02, k.white, true), -0.34, 0.34, 0.265)]
    for (let i = 0; i < 6; i++) for (let s = 0; s < 4; s++) { const q = -0.325 + i * 0.13, p = block(0.06, 0.2, 0.05, k.gold, 0.01), v = [[q, 0.5], [q, -0.5], [0.5, q], [-0.5, q]][s]; p.position.set(v[0], v[1], 0.1); p.rotation.z = s > 1 ? Math.PI / 2 : 0; o.push(p) }
    return o
  },
  designer: (k) => {
    const leg = (s: number) => { const g = new T.Group(); g.add(at(rod(0.055, 0.035, 0.84, k.metal), 0, -0.42, 0), at(rod(0.034, 0.004, 0.2, s > 0 ? k.black : k.steel), 0, -0.94, 0), at(rod(0.062, 0.062, 0.12, k.black), 0, -0.55, 0)); g.position.set(0, 0.46, 0.24); g.rotation.z = s * 0.42; return g }
    const arc = hoop(0.62, 0.018, k.ice, 1.5); at(arc, 0, 0.12, 0.05, 0, 0, -Math.PI / 2 - 0.75)
    return [leg(1), leg(-1), arc, at(rod(0.13, 0.13, 0.2, k.yellow, true), 0, 0.46, 0.26), at(rod(0.06, 0.06, 0.24, k.black, true, 6), 0, 0.46, 0.26), at(rod(0.04, 0.05, 0.2, k.black), 0, 0.64, 0.24), at(block(0.44, 0.05, 0.05, k.steel, 0.01), 0, 0.02, 0.22)]
  },
  showcase: (k) => {
    const g = new T.Group()
    g.add(at(ball(0.27, k.metal), 0, 0.34, 0.26), at(hoop(0.275, 0.035, k.black), 0, 0.26, 0.26, Math.PI / 2), at(rod(0.2, 0.11, 0.66, k.black), 0, -0.14, 0.26), at(rod(0.115, 0.115, 0.06, k.yellow), 0, -0.48, 0.26), at(block(0.07, 0.12, 0.06, k.glow), 0, 0.02, 0.4))
    for (let i = 1; i < 6; i++) { const y = -0.27 + i * 0.09, r = Math.sqrt(0.0745 - y * y); g.add(at(hoop(r, 0.008, k.dark), 0, 0.34 + y, 0.26, Math.PI / 2)) }
    g.rotation.z = -0.5
    return [g, ...[0.5, 0.64].map((r) => { const h = hoop(r, 0.022, k.ice, 0.9); return at(h, 0.12, 0.24, 0.06, 0, 0, 0.75 + Math.PI / 2 + 0.2) })]
  },
  // Craft
  comeback: (k) => {
    const p: [number, number, number][] = Array.from({ length: 121 }, (_, i) => { const a = (i / 120) * Math.PI * 2 * 5; return [Math.cos(a) * 0.33, -0.42 + (i / 120) * 0.84, 0.36 + Math.sin(a) * 0.3] })
    return [pipe(p, 0.055, k.metal, false, 320), at(rod(0.42, 0.42, 0.1, k.black), 0, -0.5, 0.34), at(rod(0.42, 0.42, 0.1, k.yellow), 0, 0.48, 0.34), at(rod(0.09, 0.09, 0.9, k.steel), 0, 0, 0.36), at(rod(0.12, 0.16, 0.12, k.black), 0, 0.58, 0.34)]
  },
  perfect: (k) => [gem(5, 0.72, 0.42, 0.36, k.metal), at(gem(5, 0.3, 0.42, 0.3, k.white), 0, 0, 0.12)],
  stretch: (k) => {
    const peak = (x: number, y: number, r: number, h: number, m: T.Material) => { const c = new T.ConeGeometry(r, h, 5, 1).toNonIndexed(); c.computeVertexNormals(); return at(new T.Mesh(c, m), x, y, 0.22, 0, 0.5) }
    return [peak(0.06, -0.12, 0.5, 0.92, k.dark), peak(0.06, 0.2, 0.18, 0.33, k.white), peak(-0.36, -0.28, 0.32, 0.6, k.steel), peak(0.42, -0.34, 0.28, 0.48, k.steel), at(rod(0.018, 0.018, 0.36, k.metal), 0.06, 0.5, 0.24), at(cut([[0, 0], [0.26, 0.09], [0, 0.18]], 0.04, k.yellow, 0, 0.008), 0.07, 0.49, 0.24)]
  },
  streak5: (k) => {
    const f = (q: number) => curve((s) => { s.moveTo(0, -0.62 * q); s.bezierCurveTo(-0.62 * q, -0.6 * q, -0.6 * q, 0, -0.26 * q, 0.22 * q); s.bezierCurveTo(-0.24 * q, 0.08 * q, -0.16 * q, 0.02 * q, -0.1 * q, 0.04 * q); s.bezierCurveTo(-0.16 * q, 0.4 * q, 0.02 * q, 0.6 * q, 0.14 * q, 0.7 * q); s.bezierCurveTo(0.1 * q, 0.4 * q, 0.52 * q, 0.2 * q, 0.5 * q, -0.18 * q); s.bezierCurveTo(0.48 * q, -0.5 * q, 0.26 * q, -0.62 * q, 0, -0.62 * q) })
    const b = cut(f(0.64), 0.16, k.glow, 0.17, 0.06), c = cut(f(0.32), 0.12, k.white, 0.29, 0.04); b.position.y = -0.16; c.position.y = -0.32
    return [cut(f(1), 0.22, k.red, 0, 0.08), b, c]
  },
  closer: (k) => [at(hoop(0.27, 0.075, k.steel, Math.PI), 0, 0.2, 0.2), at(rod(0.075, 0.075, 0.2, k.steel), -0.27, 0.12, 0.2), at(rod(0.075, 0.075, 0.2, k.steel), 0.27, 0.12, 0.2), at(block(0.94, 0.7, 0.36, k.metal, 0.06), 0, -0.24, 0.02), at(rod(0.15, 0.15, 0.06, k.black, true), 0, -0.18, 0.4), at(rod(0.055, 0.055, 0.03, k.glow, true), 0, -0.15, 0.44), at(block(0.05, 0.16, 0.03, k.glow, 0.005), 0, -0.24, 0.425)],
  fluent: (k) => {
    const b = cut(curve((s) => { s.moveTo(-0.62, -0.1); s.lineTo(-0.62, 0.36); s.quadraticCurveTo(-0.62, 0.52, -0.46, 0.52); s.lineTo(0.46, 0.52); s.quadraticCurveTo(0.62, 0.52, 0.62, 0.36); s.lineTo(0.62, -0.1); s.quadraticCurveTo(0.62, -0.26, 0.46, -0.26); s.lineTo(-0.08, -0.26); s.lineTo(-0.36, -0.58); s.lineTo(-0.36, -0.26); s.lineTo(-0.46, -0.26); s.quadraticCurveTo(-0.62, -0.26, -0.62, -0.1) }), 0.24, k.white, 0.04, 0.06)
    const bar = (x: number, y: number, a: number, m: T.Material, l = 0.25) => at(block(0.075, l, 0.08, m), x, y, 0.27, 0, 0, a)
    return [b, bar(-0.33, 0.21, -0.75, k.black), bar(-0.33, 0.05, 0.75, k.black), bar(0.33, 0.21, 0.75, k.black), bar(0.33, 0.05, -0.75, k.black), bar(0, 0.13, -0.3, k.yellow, 0.42)]
  },
  blackout: (k) => {
    const o: T.Object3D[] = [at(lathe([[0, 0.5], [0.16, 0.47], [0.31, 0.36], [0.38, 0.18], [0.34, 0], [0.24, -0.14], [0.19, -0.28], [0, -0.28]], new T.MeshPhysicalMaterial({ color: '#ffe070', emissive: '#ffb400', emissiveIntensity: 0.4, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.9 })), 0, 0.1, 0.36)]
    for (let i = 0; i < 4; i++) o.push(at(hoop(0.185 - i * 0.012, 0.035, k.steel), 0, -0.25 - i * 0.07, 0.36, Math.PI / 2))
    o.push(at(rod(0.17, 0.12, 0.28, k.dark), 0, -0.36, 0.36), at(rod(0.09, 0.05, 0.08, k.black), 0, -0.54, 0.36))
    for (let i = 0; i < 7; i++) { const a = -0.35 + (i / 6) * (Math.PI + 0.7); o.push(at(block(0.05, 0.16, 0.05, k.glow, 0.01), Math.cos(a) * 0.62, 0.24 + Math.sin(a) * 0.5, 0.05, 0, 0, a - Math.PI / 2)) }
    return o
  },
  // Behind the wheel
  pilot: (k) => {
    const o: T.Object3D[] = [at(hoop(0.56, 0.085, k.rubber), 0, 0, 0.26), at(rod(0.19, 0.22, 0.16, k.black, true), 0, 0, 0.2), at(rod(0.12, 0.12, 0.05, k.yellow, true), 0, 0, 0.29)]
    for (const a of [Math.PI, 0, -Math.PI / 2]) { const s = block(0.42, 0.13, 0.08, k.metal); s.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.18); s.rotation.z = a; o.push(s) }
    for (const a of [0.6, Math.PI - 0.6]) { const s = hoop(0.56, 0.092, k.yellow, 0.24); at(s, 0, 0, 0.26, 0, 0, a - 0.12); o.push(s) }
    return o
  },
  weather: (k) => {
    const o: T.Object3D[] = ([[-0.3, 0.14, 0.24], [0.02, 0.28, 0.31], [0.34, 0.14, 0.23], [0.02, 0.08, 0.24]] as const).map(([x, y, r]) => at(ball(r, k.white), x, y, 0.24))
    o.push(cut([[0.02, 0], [-0.2, -0.34], [-0.03, -0.32], [-0.12, -0.66], [0.2, -0.22], [0.04, -0.24], [0.16, 0]], 0.12, k.glow, 0.26, 0.02))
    for (const [x, y] of [[-0.42, -0.26], [0.34, -0.24], [-0.3, -0.5], [0.46, -0.46]]) { const d = ball(0.05, k.ice); d.scale.y = 1.9; at(d, x, y, 0.16, 0, 0, -0.25); o.push(d) }
    return o
  },
  copilot: (k) => [at(rod(0.52, 0.6, 0.16, k.dark), 0, -0.48, 0.3), at(hoop(0.5, 0.03, k.metal), 0, -0.4, 0.3, Math.PI / 2), at(ball(0.26, k.rubber), 0, -0.34, 0.3), (() => { const g = new T.Group(); g.add(at(rod(0.06, 0.08, 0.5, k.metal), 0, 0.2, 0), at(rod(0.17, 0.12, 0.46, k.black), 0, 0.52, 0), at(ball(0.17, k.black), 0, 0.75, 0), at(rod(0.07, 0.07, 0.08, k.red, true), 0, 0.72, 0.15), at(block(0.08, 0.14, 0.05, k.yellow), 0, 0.48, 0.12)); g.position.set(0, -0.3, 0.3); g.rotation.z = -0.3; return g })(), at(ball(0.05, k.glow), -0.34, -0.38, 0.62), at(ball(0.05, k.ice), 0.34, -0.38, 0.62)],
  steady: (k) => [at(hoop(0.62, 0.045, k.metal), 0, 0, 0.3), at(hoop(0.5, 0.04, k.steel), 0, 0, 0.3, 1.1, 0.3), at(hoop(0.39, 0.035, k.yellow), 0, 0, 0.3, 0.3, 1.05), at(rod(0.27, 0.27, 0.09, k.black), 0, 0, 0.3, 0.45, 0, 0.35), at(hoop(0.27, 0.04, k.metal), 0, 0, 0.3, Math.PI / 2 + 0.45, 0.35), at(rod(0.025, 0.025, 1.14, k.steel), 0, 0, 0.3, 0.2, 0, 0.35)],
  duel: (k) => { const a = flagOf(k, 0.62), b = flagOf(k, -0.62); a.scale.x = -1; a.rotation.z = 0.62; b.rotation.z = -0.62; a.position.set(0.06, -0.06, 0); b.position.set(-0.06, -0.06, 0.06); return [a, b, at(rod(0.12, 0.12, 0.1, k.yellow, true), 0, -0.13, 0.26)] },
  arena: (k) => [at(lathe([[0, -0.08], [0.1, -0.08], [0.26, 0.06], [0.37, 0.3], [0.4, 0.58], [0.36, 0.58], [0.3, 0.3], [0, 0.1]], k.gold), 0, 0, 0.38), at(rod(0.055, 0.09, 0.2, k.gold), 0, -0.16, 0.38), at(ball(0.09, k.gold), 0, -0.12, 0.38), at(rod(0.2, 0.27, 0.12, k.gold), 0, -0.3, 0.38), at(rod(0.32, 0.34, 0.2, k.black), 0, -0.46, 0.38), at(block(0.26, 0.1, 0.03, k.gold, 0.008), 0, -0.46, 0.71), at(hoop(0.19, 0.04, k.gold, Math.PI), 0.38, 0.32, 0.38, 0, 0, -Math.PI / 2), at(hoop(0.19, 0.04, k.gold, Math.PI), -0.38, 0.32, 0.38, 0, 0, Math.PI / 2), at(gem(5, 0.15, 0.42, 0.06, k.white), 0, 0.33, 0.74)],
  // The lab
  mechanic: (k) => [cut(teeth(12, 0.5, 0.14), 0.2, k.steel, 0, 0.025, [ring(36, 0.3)]), at(cut(teeth(8, 0.22, 0.09), 0.2, k.yellow, 0, 0.02), 0.4, -0.36, 0.2), at(rod(0.09, 0.09, 0.06, k.black, true), 0.4, -0.36, 0.42), at(rod(0.26, 0.26, 0.1, k.black, true), 0, 0, 0.1), cut(ring(6, 0.2), 0.26, k.gold, 0.12, 0.035), at(rod(0.1, 0.1, 0.04, k.black, true, 6), 0, 0, 0.385)],
  tester: (k) => {
    const o: T.Object3D[] = [at(lathe([[0, -0.52], [0.5, -0.52], [0.54, -0.44], [0.15, 0.22], [0.15, 0.56]], k.glass), 0, 0, 0.42), at(lathe([[0, -0.48], [0.46, -0.48], [0.49, -0.43], [0.29, -0.1], [0, -0.1]], k.ice), 0, 0, 0.42), at(hoop(0.16, 0.035, k.metal), 0, 0.57, 0.42, Math.PI / 2), at(hoop(0.16, 0.025, k.black), 0, 0.26, 0.42, Math.PI / 2)]
    for (const [x, y, r] of [[-0.08, 0.05, 0.05], [0.05, 0.16, 0.035], [0, 0.34, 0.03], [0.1, -0.02, 0.03]]) o.push(at(ball(r, k.ice), x, y, 0.46))
    for (let i = 0; i < 3; i++) o.push(at(block(0.13, 0.025, 0.02, k.white, 0.004), 0.1 + i * 0.05, -0.12 - i * 0.12, 0.76 + i * 0.08))
    return o
  },
  inquiry: (k) => {
    const g = new T.Group()
    g.add(at(rod(0.05, 0.065, 0.86, k.metal), 0, -0.36, 0), at(rod(0.2, 0.2, 0.52, k.black), 0, 0.1, 0, 0, 0, Math.PI / 2), ...[-0.27, 0.27].map((x) => at(rod(0.23, 0.23, 0.1, k.metal), x, 0.1, 0, 0, 0, Math.PI / 2)), ...[-0.08, 0.08].map((x) => at(hoop(0.202, 0.016, k.gold), x, 0.1, 0, 0, Math.PI / 2)))
    g.position.set(-0.08, 0.2, 0.36); g.rotation.z = 0.7
    return [g, at(rod(0.4, 0.44, 0.13, k.black), -0.2, -0.5, 0.32), at(hoop(0.41, 0.022, k.gold), -0.2, -0.44, 0.32, Math.PI / 2)]
  },
  proven: (k) => {
    const s = (q: number) => curve((c) => { c.moveTo(0, -0.7 * q); c.bezierCurveTo(-0.4 * q, -0.48 * q, -0.56 * q, -0.2 * q, -0.56 * q, 0.42 * q); c.lineTo(0, 0.62 * q); c.lineTo(0.56 * q, 0.42 * q); c.bezierCurveTo(0.56 * q, -0.2 * q, 0.4 * q, -0.48 * q, 0, -0.7 * q) })
    return [cut(s(1), 0.2, k.metal, 0, 0.06), cut(s(0.8), 0.09, k.green, 0.16, 0.02), cut([[-0.29, 0.02], [-0.19, 0.12], [-0.06, -0.02], [0.2, 0.28], [0.3, 0.18], [-0.05, -0.24]], 0.1, k.white, 0.23, 0.02)]
  },
}

const oct = (r: number) => ring(8, r / Math.cos(Math.PI / 8), Math.PI / 8)
const OUTLINE: Record<Family, (r: number) => V[]> = { course: (r) => ring(6, r * 1.06, Math.PI / 6), craft: oct, drive: (r) => ring(64, r), lab: (r) => (r > 0.95 ? teeth(16, r * 0.95, 0.09) : ring(48, r)) }
const ENAMEL: Record<Family, string> = { course: '#1c2127', craft: '#5d1210', drive: '#0d3556', lab: '#0b4438' }

/** Lines pressed into the enamel, spreading from the middle, so that light has something to run along. */
function rays(color: string) {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')!; g.fillStyle = color; g.fillRect(0, 0, 256, 256)
  const glow = g.createRadialGradient(128, 118, 10, 128, 128, 128); glow.addColorStop(0, '#ffffff2e'); glow.addColorStop(1, '#00000066'); g.fillStyle = glow; g.fillRect(0, 0, 256, 256)
  g.translate(128, 128); g.fillStyle = '#ffffff0d'
  for (let i = 0; i < 24; i++) { g.rotate((Math.PI * 2) / 24); g.beginPath(); g.moveTo(0, 0); g.lineTo(190, -12); g.lineTo(190, 12); g.fill() }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.repeat.set(0.5, 0.5); t.offset.set(0.5, 0.5); t.anisotropy = 8
  return t
}
const fins = (k: Kit, n: number, m: T.Material, y = 0, len = 0.42) => [-1, 1].flatMap((s) => Array.from({ length: n }, (_, i) => { const l = len - i * 0.08, f = cut([[0, 0], [l, 0.16], [l - 0.1, -0.02], [0, -0.13]], 0.1, i % 2 ? k.trim : m, -0.12, 0.018); f.scale.x = s; f.position.set(s * 0.86, y + 0.22 - i * 0.19, f.position.z); if (s < 0) (f.material as T.Material).side = T.DoubleSide; return f }))

/** The frame alone. A better grade adds to it: gold grows fins, black is lit from inside. */
function frame(k: Kit, fam: Family, grade: Grade, enamel = ENAMEL[fam]) {
  const o = OUTLINE[fam], g = new T.Group(), floor = new T.MeshPhysicalMaterial({ map: rays(enamel), roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 })
  g.add(cut(o(1), 0.22, k.frame, -0.16, 0.045), cut(o(0.86), 0.12, k.trim, 0, 0.02, [o(0.8)]), cut(o(0.8), 0.07, floor, 0, 0.001))
  if (grade === 3) g.add(cut(o(0.905), 0.075, k.glow, 0, 0.012, [o(0.875)]))
  if (grade > 1) g.add(...fins(k, grade === 3 ? 4 : 3, k.frame, 0.06, grade === 3 ? 0.46 : 0.36))
  const bolts = fam === 'course' ? ring(6, 0.96, Math.PI / 6) : fam === 'craft' ? ring(8, 0.965, Math.PI / 8) : []
  for (const [x, y] of bolts) g.add(at(rod(0.035, 0.035, 0.05, k.trim, true, 6), x, y, 0.07))
  // The grade, counted out on a plate at the foot
  const plate = cut([[-0.36, 0.09], [0.36, 0.09], [0.28, -0.13], [-0.28, -0.13]], 0.12, k.trim, 0.06, 0.025)
  plate.position.y = -0.9
  g.add(plate)
  for (let i = 0; i < grade; i++) { const b = cut([[-0.055, -0.06], [0.015, -0.06], [0.055, 0.06], [-0.015, 0.06]], 0.05, grade === 1 ? k.steel : grade === 2 ? k.gold : k.glow, 0.16, 0.01); b.position.x = (i - (grade - 1) / 2) * 0.14; b.position.y = -0.92; g.add(b) }
  return g
}
export function badge(id: string, grade: Grade) {
  const k = kit(grade), g = frame(k, familyOf(id), grade), s = new T.Group()
  s.add(...(SUBJECTS[id] ?? SUBJECTS.perfect)(k))
  s.scale.setScalar(0.9)
  s.position.set(0, 0.04, 0.08)
  g.add(s)
  return g
}

/** A rank's insignia: chevrons count up inside each band of three, and the band changes the metal, the sign and the wings. */
export function insignia(n: number) {
  const band = n >= 10 ? 3 : Math.floor((n - 1) / 3), step = n >= 10 ? 3 : ((n - 1) % 3) + 1, k = kit(([1, 1, 2, 3] as Grade[])[band]), g = new T.Group()
  const shield = (q: number) => ([[-0.72, 0.86], [-0.5, 1], [0.5, 1], [0.72, 0.86], [0.78, 0.1], [0.5, -0.62], [0, -1.02], [-0.5, -0.62], [-0.78, 0.1]] as V[]).map(([x, y]) => [x * q, y * q] as V).reverse()
  const floor = new T.MeshPhysicalMaterial({ map: rays(['#1c2127', '#0d3556', '#6a1512', '#14171b'][band]), roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 })
  g.add(cut(shield(1), 0.22, k.frame, -0.17, 0.05), cut(shield(0.86), 0.12, band === 1 ? k.gold : k.trim, 0, 0.02, [shield(0.8)]), cut(shield(0.8), 0.07, floor, 0, 0.001))
  if (band === 3) g.add(cut(shield(0.905), 0.075, k.glow, 0, 0.012, [shield(0.83)]))
  if (band > 1) g.add(...fins(k, band === 3 ? 5 : 3, k.frame, band === 3 ? 0.34 : 0.3, band === 3 ? 0.66 : 0.5).map((f) => { f.position.x *= 0.8; return f }))
  const mark = band === 0 ? k.steel : k.gold
  for (let i = 0; i < step; i++) { const y = (band ? -0.3 : -0.1) + (band ? 0 : 0.16) - i * 0.21 + (band ? 0 : (step - 1) * 0.105), c = cut([[-0.44, 0.16], [0, -0.06], [0.44, 0.16], [0.44, 0.03], [0, -0.19], [-0.44, 0.03]].map(([x, q]) => [x * (band ? 0.86 - i * 0.12 : 1), q] as V).reverse(), 0.12, i === 0 && band === 3 ? k.glow : mark, 0.08, 0.025); c.position.y = y; g.add(c) }
  if (band === 1) g.add(at(cut(teeth(10, 0.26, 0.09), 0.14, k.gold, 0, 0.02, [ring(30, 0.15)]), 0, 0.36, 0.1), at(rod(0.09, 0.09, 0.12, k.ice, true), 0, 0.36, 0.14))
  if (band === 2) g.add(at(gem(5, 0.42, 0.42, 0.22, k.gold), 0, 0.32, 0.1))
  if (band === 3) g.add(at(gem(8, 0.52, 0.5, 0.2, k.gold), 0, 0.3, 0.08), at(gem(4, 0.34, 0.4, 0.3, k.white), 0, 0.3, 0.16), ...[-0.3, 0, 0.3].map((x) => at(gem(4, x ? 0.13 : 0.2, 0.5, 0.1, k.gold), x, x ? 1.04 : 1.1, 0.02)))
  return g
}
export function drop(o: T.Object3D) {
  o.traverse((m) => { if (m instanceof T.Mesh) { m.geometry.dispose(); const a = m.material as T.MeshStandardMaterial; a.map?.dispose(); a.dispose() } })
}
